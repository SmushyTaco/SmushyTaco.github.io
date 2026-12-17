// Rasterize the site's own artwork at build time. Text paths avoid dependence on system fonts.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { Resvg } from "@resvg/resvg-js";
import ot from "opentype.js";
import { projects } from "../src/projects.ts";
import { details } from "../src/seo.ts";

const read = (p) => readFileSync(p, "utf8");
const fonts = {};
for (const weight of [500, 700, 800]) {
  const bytes = readFileSync(
    "node_modules/@fontsource/inter/files/inter-latin-" + weight +
      "-normal.woff",
  );
  fonts[weight] = ot.parse(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  );
}
const text = (s, x, y, size, weight, color, max = 1100) => {
  const font = fonts[weight];
  const px = Math.min(size, max / font.getAdvanceWidth(s, 1));
  return '<path fill="' + color + '" d="' +
    font.getPath(s, x, y, px).toPathData(2) + '"/>';
};
const svg = (body, size) =>
  '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ' +
  (size
    ? 'width="' + size + '" height="' + size + '" viewBox="0 0 80 80"'
    : 'width="1200" height="630"') +
  ">" + body + "</svg>";
const png = (source) =>
  new Resvg(source, { font: { loadSystemFonts: false } }).render().asPng();
const mark = read("public/mark.svg").match(/<path .+?\/>/)[0];
const icon =
  '<rect width="80" height="80" rx="15" fill="#101023"/><g transform="translate(12 22)">' +
  mark + "</g>";
for (const [name, size] of [["favicon-32", 32], ["apple-touch-icon", 180]]) {
  writeFileSync("dist/" + name + ".png", png(svg(icon, size)));
}
const small = png(svg(icon, 32));
const header = new Uint8Array(22), v = new DataView(header.buffer);
header.set([0, 0, 1, 0, 1, 0, 32, 32, 0, 0, 1, 0, 32, 0]);
v.setUint32(14, small.length, true);
v.setUint32(18, 22, true);
writeFileSync("dist/favicon.ico", new Uint8Array([...header, ...small]));
mkdirSync("dist/social", { recursive: true });
const colors = {
  raster: "#fcd564",
  event: "#ba9aff",
  db: "#73c5ff",
  layers: "#7aefd3",
  gear: "#ff829a",
  terminal: "#71e69d",
  file: "#d19afa",
  cube: "#ffbd72",
};
// Put the landscape in a cacheable vector asset so its many paths stay out of
// the document tree. Make both palettes at build time for immediate theme changes.
const css = read("src/site.css");
function horizon(html, light) {
  const declarations = css.match(
    light ? /:root\[data-theme=light\]\s*\{([^}]+)/ : /:root\s*\{([^}]+)/,
  )[1];
  const palette = Object.fromEntries(
    [...declarations.matchAll(/--([a-z0-9]+): *(#[a-fA-F0-9]+);/g)].map(
      (m) => [m[1], m[2]],
    ),
  );
  palette.front ??= palette.bg;
  return html.match(/<svg class="horizon"[^>]*>([\s\S]+?)<\/svg>/)[1]
    .replaceAll(" href=", " xlink:href=").replace(/var\(--(\w+)\)/g, (_, k) => {
      if (!palette[k]) throw Error("Unknown landscape color " + k);
      return palette[k];
    });
}
function emitLandscape(markup) {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 1440 660" preserveAspectRatio="none"><style>@media(prefers-reduced-motion:no-preference){.stars-1{animation:shine 2s alternate 2}.stars-2{animation:shine 1.8s .3s alternate 2}@keyframes shine{to{opacity:.15}}}</style>' +
    markup + "</svg>";
  const hash = createHash("sha256").update(svg).digest("hex").slice(0, 12);
  const path = "/_astro/horizon-" + hash + ".svg";
  writeFileSync("dist" + path, svg);
  return path;
}
for (const p of [null, ...projects]) {
  const slug = p?.repo.toLowerCase() ?? "home";
  const file = "dist/" + (p ? "projects/" + slug + "/" : "") + "index.html";
  let html = read(file);
  const accent = p ? colors[p.icon] : "#c7afff";
  let body = '<rect width="1200" height="630" fill="#101020"/>';
  if (!p) {
    const landscape = horizon(html, false);
    if (process.env.PUBLIC_OFFLINE !== "1") {
      const night = emitLandscape(landscape),
        day = emitLandscape(horizon(html, true));
      const styles = "<style>.hero>.horizon{background:url(" + night +
        ") center/100% 100% no-repeat}:root[data-theme=light] .hero>.horizon{background-image:url(" +
        day +
        ")}@media(prefers-color-scheme: light){:root[data-theme=system] .hero>.horizon{background-image:url(" +
        day + ")}}</style>";
      html = html.replace(
        /<svg class="horizon"[\s\S]*?<\/svg>/,
        '<div class="horizon" aria-hidden="true"></div>',
      ).replace("</head>", styles + "</head>");
    }
    body += '<g transform="scale(.833333 .954545)">' + landscape + "</g>";
  } else {
    body += '<defs><radialGradient id="halo"><stop stop-color="' + accent +
      '" stop-opacity=".22"/><stop offset="1" stop-color="' + accent +
      '" stop-opacity="0"/></radialGradient><pattern id="dot" width="21" height="21" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.15" fill="' +
      accent +
      '" opacity=".25"/></pattern></defs><ellipse cx="910" cy="312" rx="495" ry="500" fill="url(#halo)"/><rect x="654" y="0" width="546" height="630" fill="url(#dot)"/>';
    if (p.icon === "layers") {
      body +=
        '<rect x="580" y="155" width="554" height="319" rx="14" fill="#141822" stroke="#72ceab" stroke-width="2"/><image x="585" y="162" width="544" height="306" xlink:href="data:image/png;base64,' +
        readFileSync("public/apk-shelf/shelf.png").toString("base64") + '"/>';
    } else {
      const art = html.match(
        /<svg [^>]*class="emblem"[^>]*>([\s\S]+?)<\/svg>/,
      )[1].replaceAll("currentColor", accent);
      body += '<g transform="translate(534 130) scale(2.2)" fill="none">' +
        art + "</g>";
    }
  }
  if (p) {
    body +=
      '<defs><linearGradient id="mask"><stop offset=".78" stop-color="#101020"/><stop offset="1" stop-color="#101020" stop-opacity="0"/></linearGradient></defs>';
    if (p.icon !== "layers") {
      body += '<rect width="792" height="630" fill="url(#mask)"/>';
    }
    body += text(
      ({
        Applications: "APPLICATION",
        Libraries: "LIBRARY",
        "Gradle plugins": "GRADLE PLUGIN",
      })[p.type],
      74,
      220,
      20,
      700,
      accent,
    );
    body += text(
      p.name,
      70,
      318,
      86,
      800,
      "#faf9ff",
      p.icon === "layers" ? 485 : 610,
    );
    body += text(
      details[p.repo].topic,
      74,
      378,
      35,
      500,
      "#dddcec",
      p.icon === "layers" ? 472 : 610,
    );
    body += text(p.tags.join("   /   "), 74, 454, 25, 700, accent, 550);
  } else {
    body += text("Nikan Radan", 66, 290, 97, 800, "#faf9ff", 655);
    body += text("Software Engineer", 72, 365, 50, 700, accent);
    body += text(
      "Kotlin & Java   /   Backend systems   /   Developer tools",
      74,
      428,
      23,
      500,
      "#eeecff",
      539,
    );
  }
  body += '<path d="M74 539H115" stroke="' + accent + '" stroke-width="4"/>' +
    text("nikanradan.com", 136, 547, 23, 700, "#eeeaff");
  body += '<g transform="translate(72 64) scale(1.22)">' + mark + "</g>";
  body += text(p ? "Nikan Radan" : "Portfolio", 164, 96, 26, 700, "#f5f3ff");
  const bytes = png(svg(body));
  const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 12);
  const target = slug + "-" + hash + ".png";
  writeFileSync("dist/social/" + target, bytes);
  writeFileSync(
    file,
    html.replaceAll("/social/" + slug + ".png", "/social/" + target),
  );
}
console.log(
  "Generated " + (projects.length + 1) + " share cards and three icon sizes.",
);

// Static fallbacks for former WordPress paths with clear equivalents.
// A host-level permanent redirect is preferable where supported.
for (
  const [route, target] of Object.entries({
    "portfolio": "/#projects",
    "other-projects": "/#projects",
    "contact": "/#contact",
    "portfolio/car-shop": "/projects/car-shop/",
    "portfolio-category/spring-boot": "/projects/car-shop/",
  })
) {
  const folder = "dist/" + route;
  mkdirSync(folder, { recursive: true });
  const canonical = "https://nikanradan.com" + target.split("#")[0];
  writeFileSync(
    folder + "/index.html",
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,follow"><link rel="canonical" href="' +
      canonical + '"><meta http-equiv="refresh" content="0;url=' + target +
      '"><title>Page moved | Nikan Radan</title></head><body><main><h1>Page moved</h1><a href="' +
      target + '">Continue to Nikan Radan’s portfolio</a></main></body></html>',
  );
}
