import { channel, pages, serve } from "./server.mjs";
import { chromium } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { changedPngs } from "../src/optimized-pngs.ts";

// The optimizer may replace the PNG, keep it as a fallback, or skip it.
const unchanged = '<img data-rasterrank-skip src="skip.png"><picture><img src="manual.png"></picture>';
const input = '<img src="../art/map%20view.PNG"><img src="/base/chart.png"><img src="a.jpg">';
const output = '<picture><source srcset="../art/rr-1.webp"><img src="../art/map%20view.PNG"></picture>' +
  '<img src="/base/rr-2.png"><picture><img src="a.jpg"></picture>';
assert.deepEqual(changedPngs(unchanged + input, unchanged + output, "about/index.html", "/base/"),
  ["art/map view.PNG", "chart.png"]);

const { origin, stop } = await serve();
const browser = await chromium.launch({ channel });
const errors = new Set(),
  manual = new Set(),
  outside = new Set(),
  titles = new Set(),
  cards = new Set();
const expect = (pass, message) => {
  if (!pass) errors.add(message);
};
async function scan(p, id) {
  const result = await new AxeBuilder({ page: p }).withTags([
    "wcag2a",
    "wcag2aa",
    "wcag21a",
    "wcag21aa",
    "wcag22aa",
    "best-practice",
  ]).analyze();
  for (const test of result.violations) {
    for (const node of test.nodes) {
      errors.add(
        [id, test.id, node.target.join(" "), node.failureSummary.slice(0, 185)]
          .join(" "),
      );
    }
  }
  for (const t of result.incomplete) manual.add(t.id);
}
function attach(p) {
  p.setDefaultTimeout(5000);
  p.on("pageerror", (e) => errors.add(e.message));
  p.on("response", (r) => {
    if (r.status() >= 400 && !r.url().includes("missing-test")) {
      errors.add("Failed resource " + r.url());
    }
  });
}
async function testSearch() {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 840 }, colorScheme: "light", reducedMotion: "reduce",
  });
  const page = await context.newPage();
  attach(page);
  const requests = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith("/search/") || path.startsWith("/_astro/engine.")) requests.push(path);
  });
  await page.goto(origin);
  const dialog = page.locator("#portfolio-search");
  const trigger = page.locator("#search-open");
  const field = dialog.getByRole("combobox");
  const results = dialog.getByRole("option");
  const active = dialog.locator('[role="option"][aria-selected=true]');
  const data = await dialog.getAttribute("data-src");
  const raw = fs.readFileSync("dist" + data);
  const hash = createHash("sha256").update(raw).digest("hex").slice(0, 16);
  assert.equal(data, "/search/" + hash + ".json");
  for (const { repo, id } of JSON.parse(raw)) {
    const url = repo ? "/projects/" + repo.toLowerCase() + "/" : "/";
    assert.ok(pages.includes(url), url);
    if (id) assert.ok(fs.readFileSync("dist" + url + "index.html", "utf8").includes('id="' + id + '"'), id);
  }
  assert.deepEqual(requests, []);
  await page.keyboard.press("Control+k");
  await results.first().waitFor();
  assert.equal(requests.length, 2);
  assert.ok(requests.includes(data));
  assert.equal(await results.count(), pages.length - 1);
  assert.ok(await field.evaluate((input) => input === document.activeElement));
  await page.keyboard.press("ArrowUp");
  assert.equal(await results.last().getAttribute("aria-selected"), "true");
  await page.keyboard.press("ArrowDown");
  assert.equal(await results.first().getAttribute("id"), await field.getAttribute("aria-activedescendant"));
  await page.keyboard.press("Escape");
  await trigger.click();
  await field.fill("Kotln");
  assert.ok((await active.innerText()).includes("Kotlin"));
  await scan(page, "search-light");
  await page.keyboard.press("Escape");
  assert.ok(await trigger.evaluate((button) => document.activeElement === button));
  await page.keyboard.press("Meta+k");
  assert.equal(requests.length, 2);
  await page.setViewportSize({ width: 320, height: 600 });
  await page.emulateMedia({ colorScheme: "dark" });
  for (const [query, title] of [
    ["C++", "RasterRank"], ["PostgresSQL", "Embedded Postgres"], ["Event Library", "Event Library"],
    ["WGU", "Education"], ["résumé", "About me"], ["LinkedIn", "Contact"], ["AWS", "Certifications"],
  ]) {
    await field.fill(query);
    assert.equal(await active.locator(".result-label").innerText(), title);
  }
  await scan(page, "search-dark-mobile");
  assert.ok(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth));
  await field.press("Enter");
  await page.waitForURL(origin + "/#certifications");
  assert.equal(await page.evaluate(() => document.activeElement.id), "certifications");
  await page.keyboard.press("Control+k");
  await field.fill("zzzzzzznomatches");
  assert.equal(await results.count(), 0);
  assert.match(await dialog.getByRole("status").innerText(), /No results/);
  await field.fill("jpeg xl");
  const href = await active.getAttribute("href");
  assert.ok(href.startsWith("/projects/rasterrank/#"));
  await active.click();
  await page.waitForURL(origin + href);
  await page.locator(new URL(page.url()).hash).waitFor();

  // A temporary network error must allow a fresh attempt, even while typing.
  await page.route("**/search/*.json", (route) => route.abort(), { times: 1 });
  await page.keyboard.press("Control+k");
  await field.fill("Kotlin Gradle");
  await dialog.getByRole("button", { name: "Retry" }).click();
  await results.first().waitFor();
  assert.match(await active.innerText(), /Kotlin/);
  assert.ok(await results.count() <= 10);
  await dialog.getByRole("button", { name: "Close search" }).click();
  await context.close();
}

async function metadata(p, path) {
  const canonical = "https://nikanradan.com" + path;
  const info = await p.evaluate(() => ({
    title: document.title,
    lang: document.documentElement.lang,
    canonical: document.querySelector("link[rel=canonical]")?.href,
    tags: Object.fromEntries(
      [...document.querySelectorAll("meta")].map(
        (x) => [x.name || x.getAttribute("property"), x.content],
      ),
    ),
    graph: JSON.parse(
      document.querySelector('script[type="application/ld+json"]')
        .textContent,
    )["@graph"],
    links: [
      ...document.querySelectorAll("a[href],img[src],script[src],link[href]"),
    ].map((el) => el.href || el.src),
    headings: document.querySelectorAll("h1").length,
  }));
  titles.add(info.title);
  const m = info.tags;
  expect(
    info.canonical === canonical && m["og:url"] === canonical &&
      info.lang === "en" && info.headings === 1,
    path + " canonical or heading",
  );
  expect(
    info.title === m["og:title"] && info.title === m["twitter:title"] &&
      m.description === m["og:description"] &&
      m.description === m["twitter:description"],
    path + " metadata",
  );
  expect(
    info.graph.some((x) =>
      x["@type"] === (path === "/" ? "ProfilePage" : "SoftwareSourceCode")
    ),
    path + " JSON-LD",
  );
  const img = m["og:image"];
  cards.add(img);
  expect(
    img === m["twitter:image"] &&
      m["og:image:alt"] === m["twitter:image:alt"] &&
      m["og:image:alt"]?.length > 5 &&
      img.startsWith("https://nikanradan.com/social/") && img.endsWith(".png"),
    path + " preview",
  );
  const png = fs.readFileSync("dist" + new URL(img).pathname);
  expect(
    png.readUInt32BE(16) === 1200 && png.readUInt32BE(20) === 630,
    img + " size",
  );
  for (const link of info.links) {
    const u = new URL(link);
    if (u.origin !== origin && u.hostname !== "nikanradan.com") {
      if (u.protocol === "https:") outside.add(link);
      continue;
    }
    const file = "dist" + u.pathname +
      (u.pathname.endsWith("/") ? "index.html" : "");
    expect(fs.existsSync(file), "Missing " + file);
    if (u.hash && fs.existsSync(file)) {
      expect(
        fs.readFileSync(file, "utf8").includes('id="' + u.hash.slice(1) + '"'),
        "Missing fragment " + link,
      );
    }
  }
}
try {
  assert.equal(pages.length, 9);
  await testSearch();
  assert.ok(pages.includes("/projects/rasterrank/"));
  for (const colorScheme of ["light", "dark"]) {
    const ctx = await browser.newContext({
      colorScheme,
      reducedMotion: "reduce",
    });
    const p = await ctx.newPage();
    attach(p);
    for (const path of [...pages, "/missing-test/"]) {
      const is404 = path.includes("missing-test");
      await p.setViewportSize({ width: 1280, height: 900 });
      const res = await p.goto(origin + path);
      expect(res.status() === (is404 ? 404 : 200), path + " status");
      await p.evaluate(() => document.fonts.ready);
      if (!is404 && colorScheme === "light") await metadata(p, path);
      if (is404) {
        expect(
          (await p.locator("meta[name=robots]").getAttribute("content"))
            .includes("noindex"),
          "404 indexing",
        );
      }
      for (const width of [1280, 320]) {
        await p.setViewportSize({ width, height: width === 320 ? 720 : 900 });
        if (width === 320 && path.includes("projects")) {
          await p.locator(".source-index").evaluate((d) => d.open = true);
        }
        expect(
          await p.evaluate(() =>
            document.documentElement.scrollWidth <= innerWidth
          ),
          path + " overflow " + width,
        );
        await scan(p, path + " " + colorScheme + " " + width);
        await p.addStyleTag({
          content:
            "*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}",
        });
        expect(
          await p.evaluate(() =>
            document.documentElement.scrollWidth <= innerWidth
          ),
          path + " spaced text " + width,
        );
        await p.evaluate(() =>
          document.head.lastElementChild?.tagName === "STYLE" &&
          document.head.lastElementChild.remove()
        );
      }
      console.log("Audited", colorScheme, path);
    }
    await ctx.close();
  }
  assert.equal(titles.size, pages.length);
  assert.equal(cards.size, pages.length);
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  const p = await ctx.newPage();
  attach(p);
  for (const path of ["/", "/projects/apk-shelf/"]) {
    await p.goto(origin + path);
    await p.keyboard.press("Tab");
    assert.equal(
      await p.evaluate(() => document.activeElement.className),
      "skip",
    );
    await p.keyboard.press("Enter");
    assert.equal(
      await p.evaluate(() => document.activeElement.id),
      path === "/" ? "intro" : "content",
    );
    for (const [trigger, menu] of [["hamburger", "nav"], ["theme", "themes"]]) {
      await p.focus("#" + trigger);
      await p.keyboard.press("Enter");
      await p.keyboard.press("Tab");
      assert.ok(
        await p.evaluate(
          (id) => document.getElementById(id).contains(document.activeElement),
          menu,
        ),
      );
      await scan(p, menu);
      await p.keyboard.press("Escape");
      assert.equal(await p.evaluate(() => document.activeElement.id), trigger);
    }
  }
  const screenshots = await p.locator(".product-shot img").evaluateAll((images) =>
    images.map((img) => ({
      shot: img.closest(".product-shot").dataset.shot,
      fallback: new URL(img.src).pathname,
      sources: Array.from(img.closest("picture")?.querySelectorAll("source") ?? [], (source) => ({
        path: new URL(source.srcset, document.baseURI).pathname,
        type: source.type,
      })),
    }))
  );
  assert.ok(screenshots.length > 0, "Missing APK Shelf screenshots");
  for (const { fallback, sources } of screenshots) {
    assert.match(fallback, /^\/apk-shelf\/.+\.png$/);
    let previous = 0;
    for (const { path, type } of sources) {
      assert.match(path, /^\/apk-shelf\/.+\.(webp|avif|jxl)$/);
      assert.equal(type, "image/" + path.split(".").pop());
      const size = fs.statSync("dist" + path).size;
      assert.ok(size > 0 && size >= previous, "Out-of-order image " + path);
      previous = size;
    }
    assert.ok(previous <= fs.statSync("dist" + fallback).size, fallback);
  }
  const shot = p.locator(".hero-shot button");
  const selected = await shot.locator("img").evaluate(async (img) => {
    await img.decode();
    return img.currentSrc;
  });
  await shot.focus();
  await p.keyboard.press("Enter");
  await p.locator("dialog[open]").waitFor();
  const enlarged = await p.locator(".viewer-image img").evaluate(async (img) => {
    await img.decode();
    return img.currentSrc;
  });
  assert.equal(enlarged, selected);
  await scan(p, "screenshot");
  await p.click(".zoom");
  await p.keyboard.press("ArrowRight");
  assert.ok(
    await p.locator(".viewer-image").evaluate((el) => el.scrollLeft > 0),
  );
  await p.keyboard.press("Escape");
  assert.ok(await shot.evaluate((el) => el === document.activeElement));
  // Keyboard zoom, focus containment, the selected theme, and announcement text.
  await p.click("#theme");
  await p.click("[data-choice=light]");
  await p.reload();
  assert.ok(await p.locator("#theme [data-mode=light]").isVisible());
  await p.click("#theme");
  await p.click("[data-choice=system]");
  await p.emulateMedia({ colorScheme: "dark" });
  assert.ok(await p.locator("#theme [data-mode=system]").isVisible());
  assert.equal(
    await p.evaluate(() =>
      getComputedStyle(document.documentElement).colorScheme
    ),
    "dark",
  );
  await p.emulateMedia({ forcedColors: "active" });
  await p.goto(origin);
  await p.locator(".filters button").nth(2).click();
  await p.waitForFunction(() =>
    document.querySelectorAll(".project").length === 3
  );
  expect(
    await p.locator(".filters [aria-pressed=true]").innerText() === "Libraries",
    "Filters",
  );
  assert.equal(await p.locator(".project h3").first().innerText(), "RasterRank");
  await p.emulateMedia({ forcedColors: "none", colorScheme: "light" });
  for (const path of pages) {
    await p.goto(origin + path);
    // 1280 CSS pixels at 200% and 400% zoom have 640 and 320 CSS pixels of available width.
    for (const [width, height] of [[640, 400], [320, 200], [844, 390]]) {
      await p.setViewportSize({ width, height });
      expect(
        await p.evaluate(() =>
          document.documentElement.scrollWidth <= innerWidth
        ),
        path + " reflow " + width,
      );
    }
    const tree = await p.locator("body").ariaSnapshot();
    expect(
      tree.includes('heading "') && tree.includes('link "Skip to content"') &&
        !tree.includes("undefined"),
      path + " accessibility tree",
    );
    if (path === "/") continue;
    if (path === "/projects/rasterrank/") {
      const chart = p.locator(".encodings");
      // Check unique inputs across all pages, including the APK Shelf pictures
      // whose preferred outputs we inspected directly in the browser.
      const expected = await chart.locator("[data-path]:not([data-path=''])").evaluateAll((panels) =>
        panels.map((panel) => ({
          file: panel.dataset.path,
          best: Number(panel.querySelector(".winner data").value),
        }))
      );
      const optimized = new Map(expected.map(({file, best}) => [file, best]));
      assert.equal(optimized.size, expected.length);
      for (const {shot, sources, fallback} of screenshots) {
        if (sources.length || fallback.includes("/rr-")) {
          assert.equal(optimized.get("apk-shelf/" + shot + ".png"),
            fs.statSync("dist" + (sources[0]?.path ?? fallback)).size);
        }
      }
      for (const item of expected) {
        assert.match(item.file, /\.png$/i);
        item.source = fs.statSync("dist/" + item.file).size;
        assert.ok(item.best < item.source, item.file);
      }
      const combined = expected.reduce((sum, item) => ({
        source: sum.source + item.source,
        best: sum.best + item.best,
      }), { source: 0, best: 0 });
      const trigger = chart.getByRole("button", { name: /^Image / });
      const options = chart.locator(".popup button");
      assert.equal(await options.count(), expected.length + 1);
      await chart.evaluate((el) => el.scrollIntoView({ block: "center" }));
      await trigger.click();
      const scrollY = await p.evaluate(() => window.scrollY);
      await p.mouse.wheel(0, 55);
      await p.waitForFunction((y) => window.scrollY > y, scrollY, { timeout: 3000 });
      assert.equal(await trigger.getAttribute("aria-expanded"), "true");
      await p.keyboard.press("Escape");
      assert.equal(await trigger.getAttribute("aria-expanded"), "false");
      assert.ok(await trigger.evaluate((el) => el === document.activeElement));
      await p.keyboard.press("ArrowDown");
      await p.keyboard.press("End");
      await p.keyboard.press("Enter");
      assert.equal(await options.last().getAttribute("aria-pressed"), "true");
      for (const [index, {source, best}] of [combined, ...expected].entries()) {
        await trigger.click();
        await options.nth(index).click();
        assert.equal(await options.nth(index).getAttribute("aria-pressed"), "true");
        const panel = chart.locator("[data-result]:visible");
        const rows = await panel.locator("dl > div").evaluateAll((items) =>
          items.map((item) => ({
            size: Number(item.querySelector("dd").textContent.replaceAll(",", "")),
            width: item.querySelector(".track").getBoundingClientRect().width,
          }))
        );
        assert.ok(rows.length > 0 && rows.every((row, i) =>
          row.width > 0 && row.width === rows[0].width && (!i || row.size >= rows[i - 1].size)
        ));
        assert.equal(rows[0].size, best);
        assert.equal(await panel.locator(".original dd").innerText(), source.toLocaleString("en-US"));
        assert.equal(await panel.locator(".winner dd").innerText(), best.toLocaleString("en-US"));
        if (best < source) {
          assert.equal(await panel.locator("strong").innerText(), ((1 - best / source) * 100).toFixed(1) + "% smaller");
        }
      }
      assert.equal(await chart.evaluate((el) => el.getAnimations({ subtree: true }).length), 0);
      assert.deepEqual(await chart.evaluate((el) =>
        [el.previousElementSibling, el.nextElementSibling].map((p) => getComputedStyle(p).borderTopWidth)
      ), ["0px", "0px"]);

      // The real images can have identical rankings. Simulate a change in
      // the browser and sample the motion without depending on wall-clock timing.
      await p.emulateMedia({ reducedMotion: "no-preference" });
      const frames = await chart.evaluate(async (el) => {
        const buttons = Array.from(el.querySelectorAll(".popup button"));
        const panels = el.querySelectorAll("[data-result]");
        const current = buttons.findIndex((button) => button.matches("[aria-pressed=true]"));
        const target = panels[0].querySelector(".original");
        const list = target.parentElement;
        const sibling = target.nextElementSibling;
        const bar = target.querySelector(".track span");
        const width = bar.style.width;
        const measure = () => {
          const panel = el.querySelector("[data-result]:not([hidden])");
          const rect = panel.querySelector(".original .track span").getBoundingClientRect();
          return [
            rect.top - el.getBoundingClientRect().top, rect.width,
            Number(panel.querySelector(".original data").textContent.replaceAll(",", "")),
            Number(panel.querySelector("strong data")?.textContent ?? 0),
          ];
        };
        const change = (index) => {
          el.querySelector(".trigger").click();
          buttons[index].click();
        };
        const before = measure();
        if (panels[current].querySelector("dl").firstElementChild.matches(".original")) {
          list.append(target);
        } else {
          list.prepend(target);
        }
        bar.style.width = "0%";
        change(0);
        const animations = el.getAnimations({ subtree: true });
        for (const animation of animations) {
          animation.pause();
          animation.currentTime = animation.effect.getTiming().duration / 2;
        }
        await new Promise(requestAnimationFrame);
        const midway = measure();
        const progress = animations[0].effect.getComputedTiming().progress;
        const goal = [Number(target.querySelector("data").value), Number(panels[0].querySelector("strong data")?.value ?? 0)];
        change(current);
        const interrupted = measure();
        el.getAnimations({ subtree: true }).forEach((animation) => animation.finish());
        await new Promise(requestAnimationFrame);
        list.insertBefore(target, sibling);
        bar.style.width = width;
        return { before, midway, interrupted, after: measure(), progress, goal };
      });
      assert.notEqual(frames.midway[0], frames.before[0]);
      assert.ok(frames.midway[1] > 0 && frames.midway[1] < frames.before[1]);
      for (const axis of [0, 1]) {
        assert.ok(Math.abs(frames.interrupted[axis] - frames.midway[axis]) < 1);
        assert.ok(Math.abs(frames.after[axis] - frames.before[axis]) < 1);
      }
      for (const axis of [2, 3]) {
        const start = frames.before[axis];
        const expected = start + (frames.goal[axis - 2] - start) * frames.progress;
        assert.ok(Math.abs(frames.midway[axis] - expected) <= (axis === 2 ? 0.51 : 0.051));
        assert.equal(frames.interrupted[axis], frames.midway[axis]);
        assert.equal(frames.after[axis], start);
      }
      await p.emulateMedia({ reducedMotion: "reduce" });
      assert.equal(await p.locator(".syntax-lang").first().innerText(), "TypeScript");
    }
    const example = p.locator(".example");
    await example.scrollIntoViewIfNeeded();
    await p.waitForSelector("astro-island:not([ssr]) .example");
    for (const button of await example.locator(".filters button").all()) {
      await button.focus();
      await p.keyboard.press("Space");
      await button.locator("xpath=self::*[@aria-pressed='true']").waitFor();
    }
    await p.evaluate(() => {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: async (t) => {
            window.snippetText = t;
          },
        },
      });
    });
    const snippet = p.locator(".snippet:visible").first();
    await snippet.locator("button").focus();
    await p.keyboard.press("Enter");
    await snippet.locator(".copied").waitFor();
    assert.equal(
      await p.evaluate(() => window.snippetText),
      await snippet.locator("code").textContent(),
    );
  }
  await ctx.close();
  fs.mkdirSync("reports", { recursive: true });
  fs.writeFileSync(
    "reports/external-links.json",
    JSON.stringify([...outside], null, 2),
  );
  fs.writeFileSync(
    "reports/accessibility.json",
    JSON.stringify(
      { pages, manual: [...manual], errors: [...errors] },
      null,
      2,
    ),
  );
  console.log("Manual review", ...manual);
  console.log("Findings:", errors.size, ...[...errors].slice(0, 4));
  if (errors.size) process.exitCode = 1;
} finally {
  await browser.close();
  stop();
}
