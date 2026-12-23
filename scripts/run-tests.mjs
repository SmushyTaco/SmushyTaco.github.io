import { channel, pages, serve } from "./server.mjs";
import { chromium } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import { verifyPdf } from "./resume/verify.ts";
import { createHash } from "node:crypto";
import { palette, contrast, channels, hexColor, interpolateAccent } from "../src/theme/palette.ts";
import { changedPngs } from "../src/optimized-pngs.ts";
import { projects } from "../src/projects.ts";
import { general, resumeFilename } from "../src/resume.ts";

const documents = fs.readdirSync("dist", { recursive: true })
  .filter((path) => /\.(pdf|docx)$|resume-local/i.test(path));
assert.deepEqual(documents, [resumeFilename], "Only the general résumé may ship");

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
function testPalettes() {
  const blend = (a, b, weight) => {
    const other = channels(b);
    return hexColor(channels(a).map((n, i) => Math.round(n * weight + other[i] * (1 - weight))));
  };
  // The original artwork is the center of the transform. Every neighboring
  // RGB input should keep the full palette close, including the code colors.
  for (const light of [true, false]) {
    const base = palette("#B59CFF", light);
    assert.deepEqual([base.raster, base.layers, base.event], ["#FCD364", "#5DE9C8", "#A783FC"]);
    for (const hex of ["#B49CFF", "#B69CFF", "#B59BFF", "#B59DFF", "#B59CFE"]) {
      const near = palette(hex, light);
      for (const key of Object.keys(base)) {
        const rgb = channels(base[key]);
        assert.ok(channels(near[key]).every((n, i) => Math.abs(n - rgb[i]) <= 5), hex + " " + key);
      }
    }
    for (const hex of ["#000000", "#929292", "#FFFFFF"]) {
      for (const value of Object.values(palette(hex, light))) assert.equal(new Set(channels(value)).size, 1);
    }
  }
  // Exercise the sRGB cube, including grays and all eight corners.
  for (let i = 0; i < 4096; i++) {
    const hex = "#" + i.toString(16).padStart(3, "0").replace(/./g, (c) => c + c);
    for (const light of [true, false]) {
      const colors = palette(hex, light);
      const { bg, panel, code, accent, cta, btn, ink, muted, sky1 } = colors;
      for (const [name, color] of Object.entries(colors)) {
        assert.match(color, /^#[A-F0-9]{6}$/);
        if (name.startsWith("syntax")) assert.ok(contrast(color, code) >= 4.5, hex + " " + name);
      }
      for (const surface of [bg, panel, sky1, code]) {
        for (const fg of [ink, muted, accent]) assert.ok(contrast(fg, surface) >= 4.5, hex);
      }
      assert.ok(contrast(colors.codeLabel, colors.codeBadge) >= 4.5, hex);
      assert.ok(contrast(colors.lineNumber, code) >= 4.5, hex);
      for (const surface of [code, colors.codeHeader, colors.codeHover]) {
        assert.ok(contrast(colors.codeText, surface) >= 4.5, hex);
      }
      // Check the lower-contrast end of each gradient in both themes.
      const metal = light ? blend(panel, colors.shadow, .91) : blend(panel, "#ffffff", .90);
      assert.ok(contrast(accent, metal) >= 4.5, hex + " metal");
      assert.ok(contrast(ink, metal) >= 4.5, hex + " toolbar");
      assert.ok(contrast(btn, blend(cta, light ? "#ffffff" : colors.shadow, .88)) >= 4.5, hex + " enamel");
      const selection = blend(blend(panel, accent, .89), light ? "#000000" : "#ffffff", light ? .97 : .95);
      for (const fg of [accent, muted, ink]) assert.ok(contrast(fg, selection) >= 4.5, hex + " search result");
      assert.ok(contrast(cta, btn) >= 4.5, hex);
      assert.ok(contrast(blend(cta, "#ffffff", .85), btn) >= 4.5, hex);
      assert.ok(contrast(accent, blend(accent, panel, .14)) >= 4.5, hex);
    }
  }
}

function testPresetTransitions(presets) {
  for (const from of presets) {
    for (const to of presets) {
      const end = channels(to);
      let previous = channels(from);
      for (let i = 0; i <= 120; i++) {
        const current = channels(interpolateAccent(from, to, i / 120));
        for (const [channel, value] of current.entries()) {
          assert.ok(value >= Math.min(previous[channel], end[channel]) &&
            value <= Math.max(previous[channel], end[channel]),
            `${from} to ${to}: channel ${channel} reversed or overshot`);
        }
        previous = current;
      }
      assert.deepEqual(previous, end);
    }
  }
}

async function testSettings() {
  const context = await browser.newContext({
    viewport: { width: 320, height: 568 }, colorScheme: "dark", reducedMotion: "reduce",
  });
  const p = await context.newPage();
  attach(p);
  let releaseEditor;
  const pending = new Promise((resolve) => { releaseEditor = resolve; });
  let editorRequests = 0;
  await p.route("**/_astro/editor.*.js", async (route) => {
    editorRequests++;
    await pending;
    await route.continue();
  });
  await p.goto(origin);
  const menu = p.locator("#themes");
  const open = () => p.getByRole("button", { name: "Settings", exact: true }).click();
  const hex = menu.locator("#accent-hex");
  const sample = async (color) => {
    await p.waitForFunction((value) => document.documentElement.dataset.accent === value, color);
    assert.equal(await hex.inputValue(), color);
  };
  const colors = () => p.evaluate(() =>
    ["body", ".lead", ".action", ".art", "#sky stop", ".logo"].map((selector) => {
      const css = getComputedStyle(document.querySelector(selector));
      return [css.backgroundColor, css.color, css.stopColor].join(" ");
    })
  );
  const original = await colors();
  assert.equal(editorRequests, 0);
  await open();
  assert.ok(await hex.isDisabled());
  assert.ok(await menu.getByRole("radio", { name: "Light" }).isEnabled());
  releaseEditor();
  await p.waitForFunction(() => document.querySelector('#themes [type="number"]').value === "181");
  assert.equal(editorRequests, 1);
  assert.equal(await menu.getByRole("radio", { name: "System" }).isChecked(), true);
  await scan(p, "settings-dark");
  const flat = menu.getByRole("radio", { name: "Flat" });
  const dimensional = menu.getByRole("radio", { name: "Skeuomorphic" });
  assert.ok(await flat.isChecked());
  const bounds = () => menu.evaluate((element) =>
    [element.clientWidth, element.clientHeight, element.scrollWidth, element.scrollHeight]
  );
  const initialBounds = await bounds();
  await flat.press("ArrowRight");
  assert.ok(await dimensional.isChecked());
  assert.deepEqual(await bounds(), initialBounds);
  assert.ok(await p.locator(".relief").first().isVisible());
  assert.ok(await p.locator(".drawing").first().isHidden());
  assert.equal(await p.evaluate(() => localStorage.getItem("interface-style")), "skeuomorphic");
  await scan(p, "skeuomorphic-dark-settings");
  await p.emulateMedia({ forcedColors: "active" });
  assert.equal(await menu.evaluate((el) => getComputedStyle(el).boxShadow), "none");
  await p.emulateMedia({ forcedColors: "none" });
  const art = () => p.locator(".project .art").evaluateAll((els) =>
    els.slice(0, 4).map((el) => getComputedStyle(el).color)
  );
  const presets = await menu.locator("[data-color]").evaluateAll((buttons) =>
    buttons.map((button) => button.dataset.color)
  );
  assert.ok(presets.length > 1);
  testPresetTransitions(presets);
  const initialArt = await art();
  assert.deepEqual(initialArt, ["rgb(85, 215, 255)", "rgb(252, 211, 100)", "rgb(93, 233, 200)", "rgb(167, 131, 252)"]);
  await menu.getByRole("slider", { name: "Red" }).press("ArrowRight");
  await sample("#B69CFF");
  assert.deepEqual(await art(), ["rgb(87, 215, 255)", "rgb(251, 211, 100)", "rgb(92, 233, 201)", "rgb(168, 131, 252)"]);
  // With reduced motion, the very first rendered frame is the final color.
  const first = await menu.getByTitle("Mint").evaluate(async (button) => {
    if (!(button instanceof HTMLButtonElement)) throw Error("Expected a preset button");
    button.click();
    await new Promise(requestAnimationFrame);
    return document.documentElement.dataset.accent;
  });
  assert.equal(first, "#32C98A");
  await sample("#32C98A");
  const mint = await colors();
  assert.ok(mint.every((value, i) => value !== original[i]));
  await menu.getByRole("slider", { name: "Red" }).press("End");
  await sample("#FFC98A");
  const green = menu.getByRole("spinbutton", { name: "Green value" });
  await green.fill("0");
  await sample("#FF008A");
  assert.equal(await menu.getByRole("slider", { name: "Green" }).inputValue(), "0");
  await hex.fill("oops");
  await hex.press("Enter");
  assert.equal(await hex.getAttribute("aria-invalid"), "true");
  await hex.fill("fc0");
  await hex.press("Enter");
  await sample("#FFCC00");
  await menu.getByRole("radio", { name: "Light" }).check();
  assert.equal(await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--daylight")), "100%");
  await scan(p, "settings-light");
  assert.ok(await menu.evaluate((el) => el.scrollWidth <= el.clientWidth));
  await p.reload();
  assert.equal(await p.evaluate(() => document.documentElement.dataset.accent), "#FFCC00");
  assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), "light");
  await p.goto(origin + "/projects/rasterrank/");
  assert.equal(await p.evaluate(() => document.documentElement.dataset.accent), "#FFCC00");
  assert.equal(await p.evaluate(() => document.documentElement.dataset.style), "skeuomorphic");
  await scan(p, "custom-rasterrank");
  await open();
  await p.waitForFunction(() => document.querySelector("#accent-hex").value === "#FFCC00");
  await menu.getByRole("radio", { name: "System" }).check();
  for (const scheme of ["dark", "light", "dark"]) {
    await p.emulateMedia({ colorScheme: scheme });
    await p.waitForFunction((light) => getComputedStyle(document.documentElement).colorScheme === light, scheme);
  }
  await menu.getByRole("button", { name: "Restore defaults" }).click();
  await p.waitForFunction(() => !document.documentElement.hasAttribute("data-accent"));
  assert.equal(await p.evaluate(() => localStorage.getItem("palette-v2")), null);
  assert.equal(await p.evaluate(() => localStorage.getItem("interface-style")), null);
  await p.goto(origin);
  assert.equal(await p.evaluate(() => document.documentElement.dataset.style), "flat");
  assert.deepEqual(await colors(), original);
  assert.deepEqual(await art(), initialArt);
  await p.evaluate(() => localStorage.setItem("palette-v1", JSON.stringify({ color: "#B69CFF", css: "obsolete" })));
  await p.reload();
  await p.waitForFunction(() => document.documentElement.dataset.accent === "#B69CFF");
  assert.equal(await p.evaluate(() => localStorage.getItem("palette-v1")), null);
  assert.equal((await art())[0], "rgb(87, 215, 255)");
  await p.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("palette-v2"));
    saved.css = saved.css.replace(/--silicon:[^;]+;/, "");
    localStorage.setItem("palette-v2", JSON.stringify(saved));
  });
  await p.reload();
  await p.waitForFunction(() => JSON.parse(localStorage.getItem("palette-v2")).css.includes("--silicon:"));
  assert.equal((await art())[0], "rgb(87, 215, 255)");

  await p.emulateMedia({ reducedMotion: "no-preference" });
  await open();
  await dimensional.check();
  await p.waitForFunction(() => document.documentElement.dataset.style === "skeuomorphic");
  const midway = await menu.evaluate(async (panel) => {
    const root = document.documentElement;
    const start = root.dataset.accent;
    panel.querySelector('[title="Mint"]').click();
    for (let i = 0; i < 20; i++) {
      await new Promise(requestAnimationFrame);
      if (root.dataset.accent && root.dataset.accent !== start) break;
    }
    const state = {
      visible: root.dataset.accent,
      sample: panel.querySelector("#accent-hex").value,
      stored: JSON.parse(localStorage.getItem("palette-v2")).color,
    };
    panel.querySelector('[title="Amber"]').click();
    return state;
  });
  assert.equal(midway.stored, "#B69CFF");
  assert.equal(midway.sample, midway.visible);
  assert.ok(!["#B69CFF", "#32C98A"].includes(midway.visible));
  await p.waitForFunction(() => !document.documentElement.hasAttribute("data-accent-transition"));
  await sample("#FFB538");
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem("palette-v2")).color), "#FFB538");
  await menu.getByTitle("Rose").click();
  await hex.fill("#123456");
  await p.waitForFunction(() => document.documentElement.hasAttribute("data-accent-transition"));
  assert.equal(await hex.inputValue(), "#123456");
  await sample("#123456");
  await p.waitForFunction(() => !document.documentElement.hasAttribute("data-accent-transition"));

  // A reset from a non-default light theme should animate both dimensions.
  const modeProgress = () => p.waitForFunction(() => {
    const value = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--daylight"));
    return value > 0 && value < 100;
  });
  await menu.getByRole("radio", { name: "Light" }).check();
  await modeProgress();
  await p.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue("--daylight") === "100%");
  await menu.getByRole("button", { name: "Restore defaults" }).click();
  await modeProgress();
  await p.waitForFunction(() => document.documentElement.hasAttribute("data-accent-transition"));
  await p.waitForFunction(() => !document.documentElement.hasAttribute("data-accent-transition") &&
    getComputedStyle(document.documentElement).getPropertyValue("--daylight") === "0%");
  await p.waitForFunction(() => document.documentElement.dataset.style === "flat");
  assert.equal(await hex.inputValue(), "#B59CFF");
  assert.ok(await menu.getByRole("radio", { name: "System" }).isChecked());
  assert.equal(await p.evaluate(() => localStorage.getItem("palette-v2")), null);
  await context.close();
}

async function testThemeLinks() {
  const context = await browser.newContext({ reducedMotion: "reduce", colorScheme: "dark" });
  const page = await context.newPage();
  attach(page);
  const open = () => page.click("#theme");
  const settings = page.locator("#themes");
  const stored = () => page.evaluate(() => ({ ...localStorage }));
  const accent = (hex) => page.waitForFunction((color) => document.documentElement.dataset.accent === color, hex);
  const filters = "?category=Libraries&technology=C%2B%2B&technology=Java&match=any";
  await page.goto(origin + "/" + filters + "&unrelated=ignore#projects");
  await open();
  await settings.getByTitle("Mint").click();
  await accent("#32C98A");
  await settings.getByRole("radio", { name: "Light" }).check();
  await settings.getByRole("radio", { name: "Skeuomorphic" }).check();
  // Capture the copy without changing the machine's clipboard.
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {
    value: { writeText: async (url) => { window.copied = url; } },
  }));
  await page.click("#share-theme");
  const link = await page.evaluate(() => window.copied);
  assert.equal(link, origin + "/" + filters + "&theme=light-skeuomorphic-32C98A#projects");
  await settings.getByRole("button", { name: "Restore defaults" }).click();
  await settings.getByTitle("Blue").click();
  await accent("#5085FF");
  const before = await stored();

  await page.goto(link);
  await accent("#32C98A");
  await open();
  assert.ok(await settings.getByRole("radio", { name: "Light" }).isChecked());
  assert.ok(await settings.getByRole("radio", { name: "Skeuomorphic" }).isChecked());
  await scan(page, "shared theme preview");
  await settings.getByTitle("Rose").click();
  await settings.getByRole("radio", { name: "Dark" }).check();
  await accent("#F25594");
  assert.deepEqual(await stored(), before);
  await page.click("#exit-preview");
  await page.waitForURL(origin + "/" + filters + "#projects");
  await accent("#5085FF");

  await page.goto(link);
  await accent("#32C98A");
  await open();
  await page.click("#save-theme");
  assert.equal(page.url(), origin + "/" + filters + "#projects");
  await page.reload();
  await accent("#32C98A");
  assert.equal((await stored()).theme, "light");
  assert.equal((await stored())["interface-style"], "skeuomorphic");
  await page.goto(origin + "/projects/rasterrank/?theme=dark-flat-xyz#resources");
  await accent("#32C98A");
  await open();
  assert.ok(await page.locator("#theme-preview").isHidden());
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  await page.click("#share-theme");
  const manual = page.locator("#theme-fallback input");
  assert.equal(await manual.inputValue(), origin + "/projects/rasterrank/?theme=light-skeuomorphic-32C98A#resources");
  assert.ok(await manual.evaluate((field) =>
    field instanceof HTMLInputElement && field.selectionStart === 0 && field.selectionEnd === field.value.length
  ));
  await context.close();
}

async function testReadingProgress() {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  attach(page);
  await page.goto(origin);
  assert.equal(await page.getByRole("progressbar").count(), 0);
  await page.goto(origin + "/projects/rasterrank/");
  const bar = page.getByRole("progressbar", { name: "Reading progress" });
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 810 });
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForFunction(() => document.querySelector("#reading-percent").textContent === "0%");
    assert.equal(await bar.getAttribute("aria-valuenow"), "0");
    await page.evaluate(() => scrollTo(0, (document.querySelector("article").getBoundingClientRect().bottom - innerHeight) / 2));
    await page.waitForFunction(() => Math.abs(parseInt(document.querySelector("#reading-percent").textContent) - 50) <= 1);
    const halfway = Number(await bar.getAttribute("aria-valuenow"));
    await page.waitForFunction((small) => {
      const track = document.querySelector("#reading-track").getBoundingClientRect();
      const fill = document.querySelector("#reading-progress").getBoundingClientRect();
      const article = document.querySelector("article").getBoundingClientRect();
      return small
        ? track.right < article.left && track.width === 3 && Math.abs(fill.height / track.height - .5) < .01
        : track.top === 0 && track.height === 3 && Math.abs(fill.width / innerWidth - .5) < .01;
    }, width === 390);
    await page.locator(".source-index").evaluate((details) => details.open = true);
    await page.waitForFunction((value) => parseInt(document.querySelector("#reading-percent").textContent) < value, halfway);
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await page.waitForFunction(() => document.querySelector("#reading-percent").textContent === "100%");
    assert.equal(await bar.getAttribute("aria-valuenow"), "100");
    assert.equal(await page.locator(".contents [aria-current]").getAttribute("href"), "#resources");
    await page.locator(".source-index").evaluate((details) => details.open = false);
  }

  await page.click("#theme");
  const option = (name) => page.getByRole("group", { name: "Reading indicator" }).getByRole("radio", { name });
  const track = page.locator("#reading-track");
  assert.ok(await option("Auto").isChecked());
  for (const side of ["Top", "Bottom", "Left", "Right"]) {
    await option(side).check();
    const bounds = await track.boundingBox();
    if (side === "Top" || side === "Bottom") {
      assert.equal(bounds.width, 390);
      assert.equal(bounds.y, side === "Top" ? 0 : 810 - bounds.height);
    } else {
      assert.equal(bounds.width, 3);
      assert.ok(side === "Left" ? bounds.x < 20 : bounds.x > 370);
    }
  }
  await page.setViewportSize({ width: 1280, height: 810 });
  await page.goto(origin + "/projects/car-shop/?theme=dark-skeuomorphic-FF7057");
  assert.ok((await track.boundingBox()).x > 1250);
  await page.click("#theme");
  assert.ok(await option("Right").isChecked());
  await option("Off").check();
  await page.reload();
  assert.ok(await track.isHidden());
  assert.ok(await page.locator("#reading-percent").isHidden());
  assert.equal(await bar.count(), 0);
  await page.click("#theme");
  assert.ok(await option("Off").isChecked());
  await page.click("#reset-colors");
  assert.ok(await option("Auto").isChecked());
  assert.equal(await page.evaluate(() => localStorage.getItem("reading-indicator")), null);
  assert.equal((await track.boundingBox()).width, 1280);
  await context.close();
}

async function testProjectFilters() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 880 }, reducedMotion: "reduce" });
  const page = await context.newPage();
  attach(page);
  await page.goto(origin + "/#projects");
  const tech = page.locator("#technology");
  const picker = page.locator("#technology-menu");
  const search = picker.getByRole("searchbox");
  const check = (name) => picker.getByRole("checkbox", { name, exact: true });
  const titles = page.locator(".project h3 a");
  const category = (name) => page.getByRole("button", { name, exact: true });
  const badge = (name) => page.locator(`.project [data-technology="${name}"]:visible`).first();
  const all = await titles.allTextContents();
  assert.equal(all[0], "SiliconRandom");
  const pressed = () => page.locator('[data-filter][aria-pressed=true]').allTextContents();

  // Force input between opening the popover and delivery of its queued toggle event.
  await picker.evaluate(async (menu) => {
    const opened = new Promise((resolve) => menu.addEventListener("toggle", resolve, { once: true }));
    menu.showPopover();
    const input = menu.querySelector('input[type="search"]');
    input.value = "postGREsql";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await opened;
  });
  assert.equal(await search.inputValue(), "postGREsql");
  assert.equal(await picker.getByRole("checkbox").count(), 1);
  assert.ok(await check("PostgreSQL").isVisible());
  await page.keyboard.press("Escape");

  await category("Applications").click();
  await category("Libraries").press("Space");
  assert.deepEqual(await pressed(), ["Applications", "Libraries"]);
  assert.deepEqual(await titles.allTextContents(), [
    "SiliconRandom", "RasterRank", "APK Shelf", "Event Library", "Embedded Postgres", "Car Shop",
  ]);
  assert.deepEqual(new URL(page.url()).searchParams.getAll("category"), ["Applications", "Libraries"]);
  await page.reload();
  assert.deepEqual(await pressed(), ["Applications", "Libraries"]);
  await category("Gradle plugins").click();
  assert.deepEqual(await titles.allTextContents(), all);
  await category("Applications").click();
  assert.deepEqual(await pressed(), ["Libraries", "Gradle plugins"]);
  await category("All").click();
  assert.deepEqual(await pressed(), ["All"]);
  assert.equal(new URL(page.url()).searchParams.has("category"), false);

  await badge("Kotlin").focus();
  await page.keyboard.press("Enter");
  assert.equal(await tech.innerText(), "Technologies (1)");
  assert.equal(await titles.count(), 6);
  assert.equal(await badge("Kotlin").getAttribute("aria-pressed"), "true");
  await category("Libraries").click();
  assert.deepEqual(await titles.allTextContents(), ["SiliconRandom", "Event Library"]);
  await category("Applications").click();
  await page.reload();
  assert.deepEqual(await titles.allTextContents(), ["SiliconRandom", "APK Shelf", "Event Library"]);
  await category("Applications").click();
  assert.deepEqual(await titles.allTextContents(), ["SiliconRandom", "Event Library"]);
  await category("Clear all technologies").click();
  assert.equal(await titles.count(), 4);
  await tech.click();
  await search.fill("C++");
  await check("C++").click();
  await picker.getByRole("button", { name: "Done" }).click();
  assert.deepEqual(await titles.allTextContents(), ["RasterRank"]);
  assert.equal(new URL(page.url()).searchParams.get("technology"), "C++");
  await category("Applications").click();
  assert.deepEqual(await titles.allTextContents(), ["RasterRank"]);
  await category("Libraries").click();
  assert.equal(await titles.count(), 0);
  await category("Clear filters").click();
  assert.deepEqual(await titles.allTextContents(), all);

  // Match technologies beyond the three featured tags, then toggle the extra badge off.
  await tech.click();
  assert.equal(await search.inputValue(), "");
  await search.fill("postGREsql");
  assert.equal(await picker.getByRole("checkbox").count(), 1);
  await check("PostgreSQL").check();
  await search.fill("no such technology");
  assert.ok(await picker.getByText("No technologies found").isVisible());
  await search.fill("java");
  await search.press("ArrowDown");
  await page.keyboard.press("Space");
  assert.ok(await check("Java").isChecked());
  assert.deepEqual(new URL(page.url()).searchParams.getAll("technology"), ["PostgreSQL", "Java"]);
  assert.ok(await picker.isVisible());
  await search.fill("spring");
  await search.press("Enter");
  assert.equal(await search.inputValue(), "");
  assert.deepEqual(await titles.allTextContents(), ["Car Shop"]);
  const any = picker.getByRole("radio", { name: "Match any" });
  const every = picker.getByRole("radio", { name: "Match all" });
  assert.ok(await every.isChecked());
  await any.check();
  const javaOrPostgres = ["SiliconRandom", "Embedded Postgres", "Car Shop"];
  assert.deepEqual(await titles.allTextContents(), javaOrPostgres);
  assert.equal(new URL(page.url()).searchParams.get("match"), "any");
  await page.reload();
  assert.deepEqual(await titles.allTextContents(), javaOrPostgres);
  await category("Libraries").click();
  assert.deepEqual(await titles.allTextContents(), ["SiliconRandom", "Embedded Postgres"]);
  await category("Applications").click();
  assert.deepEqual(await titles.allTextContents(), javaOrPostgres);
  await category("Libraries").click();
  await category("Applications").click();
  assert.deepEqual(await pressed(), ["All"]);
  assert.deepEqual(await titles.allTextContents(), javaOrPostgres);
  await tech.click();
  assert.ok(await any.isChecked());
  await any.focus();
  await page.keyboard.press("ArrowLeft");
  assert.ok(await every.isChecked());
  assert.deepEqual(await titles.allTextContents(), ["Car Shop"]);
  assert.equal(new URL(page.url()).searchParams.has("match"), false);
  await scan(page, "technology dropdown");
  await page.keyboard.press("Escape");
  await picker.waitFor({ state: "hidden" });
  await page.reload();
  assert.deepEqual(await titles.allTextContents(), ["Car Shop"]);
  await category("Remove Spring Boot").click();
  await badge("Java").click();
  assert.deepEqual(await titles.allTextContents(), ["Embedded Postgres", "Car Shop"]);
  await page.locator(".project").last().getByRole("button", { name: "Filter by PostgreSQL" }).click();
  assert.deepEqual(await titles.allTextContents(), all);
  await page.locator(".project").first().click({ position: { x: 48, y: 48 } });
  await page.waitForURL(origin + "/projects/siliconrandom/");
  assert.equal(await page.locator(".next").getAttribute("href"), "/projects/rasterrank/");
  await page.locator(".stack a").filter({ hasText: "GitHub Actions" }).click();
  await page.waitForURL(/technology=GitHub(%20|\+)Actions#projects/);
  assert.deepEqual(await titles.allTextContents(), all.filter((name) => name !== "Car Shop"));
  await page.goto(origin + "/?technology=JVM#projects");
  assert.deepEqual(await titles.allTextContents(), all.filter((name) => name !== "RasterRank"));
  await badge("Gradle").click();
  assert.equal(await titles.count(), 8);
  await scan(page, "filtered projects");
  await context.close();
}

async function testTouchPicker() {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
  });
  const page = await context.newPage();
  attach(page);
  await page.goto(origin + "/projects/rasterrank/");
  const chart = page.locator(".encodings");
  const trigger = chart.locator(".trigger");
  const options = chart.locator(".popup button");
  // Model WebKit's default focus transfer to the nearest focusable ancestor
  // on a button tap. Chromium normally focuses the button itself.
  await chart.locator(".picker").evaluate((picker) => {
    picker.addEventListener("mousedown", (event) => {
      if (!event.defaultPrevented) picker.closest("main").focus({ preventScroll: true });
    });
  });
  await chart.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  for (const style of ["skeuomorphic", "flat"]) {
    await page.evaluate((value) => document.documentElement.dataset.style = value, style);
    for (const index of [1, 0]) {
      await trigger.tap();
      const option = options.nth(index);
      await option.tap();
      assert.equal(await trigger.getAttribute("aria-expanded"), "false");
      assert.equal(await trigger.innerText(), await option.textContent());
      assert.ok(await chart.locator("[data-result]").nth(index).isVisible());
    }
    await trigger.tap();
    await trigger.tap();
    assert.equal(await trigger.getAttribute("aria-expanded"), "false");
  }
  await context.close();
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
  for (const { repo, id, resume } of JSON.parse(raw)) {
    const url = repo ? "/projects/" + repo.toLowerCase() + "/" : resume ? "/resume/" : "/";
    assert.ok(pages.includes(url), url);
    if (id) assert.ok(fs.readFileSync("dist" + url + "index.html", "utf8").includes('id="' + id + '"'), id);
  }
  assert.deepEqual(requests, []);
  await page.keyboard.press("Control+k");
  await results.first().waitFor();
  assert.equal(requests.length, 2);
  assert.ok(requests.includes(data));
  assert.equal(await results.count(), projects.length);
  assert.deepEqual(await dialog.locator(".result-context").allTextContents(),
    await page.locator(".project .tags").evaluateAll((groups) =>
      groups.map((group) => Array.from(group.querySelectorAll("button:not([hidden])"), (tag) => tag.textContent).join(" · "))));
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
  const checkSearchFrame = async (name) => {
    await page.evaluate(() => document.documentElement.dataset.style = "skeuomorphic");
    await field.fill("");
    for (const key of ["ArrowUp", "ArrowDown"]) {
      await field.press(key);
      assert.ok(await active.evaluate((link) => {
        const row = link.getBoundingClientRect();
        const list = link.parentElement.getBoundingClientRect();
        return row.top >= list.top + 4 && row.bottom <= list.bottom - 4;
      }), name + " selected row has room for its outline");
    }
    await dialog.click({ position: { x: 5, y: 110 } });
    assert.ok(await dialog.isVisible(), "Clicking the frame should keep search open");
    await scan(page, name);
    await page.evaluate(() => document.documentElement.dataset.style = "flat");
  };
  await checkSearchFrame("search-skeuomorphic-light");
  await page.keyboard.press("Escape");
  assert.ok(await trigger.evaluate((button) => document.activeElement === button));
  await page.keyboard.press("Meta+k");
  assert.equal(requests.length, 2);
  await page.setViewportSize({ width: 320, height: 600 });
  await page.emulateMedia({ colorScheme: "dark" });
  for (const [query, title] of [
    ["SiliconRandom", "SiliconRandom"],
    ["C++", "RasterRank"], ["PostgresSQL", "Embedded Postgres"], ["Event Library", "Event Library"],
    ["WGU", "Education"], ["résumé", "Résumé"], ["LinkedIn", "Contact"], ["AWS", "Certifications"],
  ]) {
    await field.fill(query);
    assert.equal(await active.locator(".result-label").innerText(), title);
  }
  await scan(page, "search-dark-mobile");
  await checkSearchFrame("search-skeuomorphic-mobile");
  await field.fill("AWS");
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
      x["@type"] === (path.startsWith("/projects/") ? "SoftwareSourceCode" : "ProfilePage")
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
  assert.equal(pages.length, projects.length + 2);
  assert.ok(pages.includes("/resume/"));
  testPalettes();
  await testSettings();
  await testThemeLinks();
  await testReadingProgress();
  await testSearch();
  await testTouchPicker();
  await testProjectFilters();
  assert.ok(pages.includes("/projects/rasterrank/"));
  assert.ok(pages.includes("/projects/siliconrandom/"));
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
        const layout = (style) => p.evaluate((name) => {
          document.documentElement.dataset.style = name;
          const sections = document.querySelectorAll("header,main,h1,h2,section,figure,.project,.art,footer");
          return [document.documentElement.scrollWidth, ...Array.from(sections, (el) =>
            [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight]
          )];
        }, style);
        const baseline = await layout("flat");
        await scan(p, path + " flat " + colorScheme + " " + width);
        assert.deepEqual(await layout("skeuomorphic"), baseline, "Style changed geometry at " + path + " " + width);
        await scan(p, path + " skeuomorphic " + colorScheme + " " + width);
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
        await layout("flat");
        expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path + " flat spaced text");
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
  const pdf = "Nikan-Radan-Software-Engineer-Resume.pdf";
  const requests = [];
  p.on("request", (r) => { if (r.url().endsWith(".pdf")) requests.push(r.url()); });
  await p.goto(origin);
  for (const area of ["header", "#about"]) {
    assert.equal(await p.locator(area + ' a[href="/resume/"]:not([download])').count(), 1);
    assert.equal(await p.locator(area + ' a[download]').getAttribute("href"), "/" + pdf);
  }
  await p.locator('header a[href="/resume/"]').click();
  await p.waitForURL(origin + "/resume/");
  assert.equal((await p.locator("article h3").first().innerText()).trim(), "SiliconRandom");
  assert.equal(await p.locator("main section p").first().textContent(), general.summary);
  assert.deepEqual(await p.locator("main article h3 a").evaluateAll((links) => links.map((a) => a.pathname)),
    general.projects.map(({ url }) => new URL(url).pathname));
  assert.deepEqual(await p.locator("main article li").allTextContents(),
    general.projects.flatMap(({ bullets }) => bullets));
  assert.deepEqual(requests, []);
  const printed = await p.pdf({ preferCSSPageSize: true });
  await verifyPdf(printed);
  const [file] = await Promise.all([p.waitForEvent("download"), p.locator("main a[download]").click()]);
  assert.equal(file.suggestedFilename(), pdf);
  assert.deepEqual(fs.readFileSync(await file.path()), fs.readFileSync("public/" + pdf));
  for (const path of ["/", "/resume/", "/projects/apk-shelf/"]) {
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
  await p.click("#theme");
  assert.ok(await p.locator("[data-choice=light]").isChecked());
  await p.click("[data-choice=system]");
  await p.emulateMedia({ colorScheme: "dark" });
  assert.ok(await p.locator("[data-choice=system]").isChecked());
  assert.equal(await p.evaluate(() => getComputedStyle(document.documentElement).colorScheme), "dark");
  await p.emulateMedia({ forcedColors: "active" });
  await p.goto(origin);
  await p.locator(".filters button").nth(2).click();
  await p.waitForFunction(() =>
    document.querySelectorAll(".project").length === 4
  );
  expect(
    await p.locator(".filters [aria-pressed=true]").innerText() === "Libraries",
    "Filters",
  );
  assert.equal(await p.locator(".project h3").first().innerText(), "SiliconRandom");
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
    if (!path.startsWith("/projects/")) continue;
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
