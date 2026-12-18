import rasterRank from "@rasterrank/core/astro";
import type { AstroIntegration } from "astro";
import { changedPngs } from "./optimized-pngs";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { renderComparison } from "./components/Comparison";
import { imageOptions } from "./rasterrank";

const marker = '<template id="portfolio-images"></template>';

export function portfolioImages(): AstroIntegration {
  const optimizer = rasterRank(imageOptions);
  let base = "/";
  return {
    name: optimizer.name,
    hooks: {
      "astro:config:done": (event) => {
        base = event.config.base.replace(/\/*$/, "/");
        optimizer.hooks["astro:config:done"](event);
      },
      "astro:build:done": async (event) => {
        const root = fileURLToPath(event.dir);
        const pages = new Map<string, string>();
        for (const file of (await readdir(root, { recursive: true })).sort()) {
          if (/\.html?$/i.test(file)) pages.set(file, await readFile(join(root, file), "utf8"));
        }
        await optimizer.hooks["astro:build:done"](event);

        const paths = new Set<string>();
        const targets: string[] = [];
        for (const [file, before] of pages) {
          const after = await readFile(join(root, file), "utf8");
          if (after.includes(marker)) targets.push(file);
          if (before === after) continue;
          for (const path of changedPngs(before, after, file.split(sep).join("/"), base)) paths.add(path);
        }
        if (!targets.length) throw new Error("Missing portfolio image comparison marker");
        const chart = await renderComparison(root, [...paths]);
        for (const file of targets) {
          const target = join(root, file);
          const html = await readFile(target, "utf8");
          await writeFile(target, html.replaceAll(marker, () => chart));
        }
        await writeFile(".astro/portfolio-images.html", chart);
      },
    },
  };
}
