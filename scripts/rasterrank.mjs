import rasterRank from "@rasterrank/core/astro";
import { formats, nativeCodec, selectPrecisions } from "@rasterrank/core";
import { mkdir, readdir, readFile, unlink } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { basename, join, sep } from "node:path";

const seed = "rasterrank-cache";
const entry = /^[a-f0-9]{64}\.bin$/;
const options = {
  effort: "exhaustive",
  output: "compatible",
  cache: true,
  timeoutMs: 180_000,
};

// RasterRank 1.0.1 has no public cache-key API. Use its own key and input
// helpers so the schema, codec versions and precision plans stay in sync.
const core = import.meta.resolve("@rasterrank/core");
const { cacheDir, cacheFile, cached, digest, remember } = await import(new URL("./cache.js", core).href);
const { detect, limits, sourcePixels } = await import(new URL("./pixels.js", core).href);
const work = cacheDir(options.cache);
const settings = limits(options);

/** Find the local raster images referenced by Astro before RasterRank rewrites their URLs. */
async function liveEntries(root) {
  const files = await readdir(root, { recursive: true });
  const sources = new Set();
  for (const file of files.filter((name) => /\.html?$/i.test(name))) {
    const html = await readFile(join(root, file), "utf8");
    const plain = html.replace(/<(picture|template|noscript|svg)\b[^>]*>[\s\S]*?<\/\1>/gi, "");
    for (const [tag] of plain.matchAll(/<img\b[^>]*>/gi)) {
      if (/\s(?:srcset|sizes|data-rasterrank-skip)\b/i.test(tag)) continue;
      const src = tag.match(/\ssrc=["']([^"']+)["']/i)?.[1];
      if (src) sources.add(src);
    }
  }
  const keys = new Set();
  for (const file of files) {
    if (!/\.(?:a?png|gif|jpe?g|webp|avif|jxl)$/i.test(file)) continue;
    const url = "/" + file.split(sep).map(encodeURIComponent).join("/");
    if (!sources.has(url) || /\/social\/|\/(?:rr-|favicon|apple-touch-icon)/i.test(url)) continue;
    const bytes = await readFile(join(root, file));
    const hash = digest(bytes);
    const pixels = await sourcePixels(bytes, detect(bytes), settings);
    for (const format of formats) {
      const codec = await nativeCodec(pixels.animation && format === "png" ? "apng" : format);
      const plan = selectPrecisions(pixels, codec, settings);
      if (plan.length) keys.add(basename(cacheFile(hash, codec, plan, options)));
    }
  }
  return keys;
}

/** Copy only intact entries, leaving a warm, identical destination untouched. */
async function syncEntries(keys, from, to) {
  await mkdir(to, { recursive: true });
  let count = 0;
  for (const key of keys) {
    const source = join(from, key);
    const data = await cached(source, settings.memoryBytes / 3);
    if (!data) continue;
    const target = join(to, key);
    const existing = await cached(target, settings.memoryBytes / 3);
    if (!existing?.equals(data)) {
      await remember(target, data);
    }
    count++;
  }
  return count;
}

/** Remove only RasterRank entries, leaving unrelated files and temporary writes alone. */
async function prune(directory, keys) {
  let removed = 0;
  for (const file of await readdir(directory, { withFileTypes: true })) {
    if (file.isFile() && entry.test(file.name) && !keys.has(file.name)) {
      await unlink(join(directory, file.name));
      removed++;
    }
  }
  return removed;
}

/** Seed the existing Astro integration and refresh both caches after a successful search. */
export default function portfolioImages() {
  let warned = false;
  const integration = rasterRank({
    ...options,
    onWarning(message) {
      warned = true;
      console.warn("[rasterrank]", message);
    },
  });
  const optimize = integration.hooks["astro:build:done"];
  integration.hooks["astro:build:done"] = async (event) => {
    const keys = await liveEntries(fileURLToPath(event.dir));
    const available = await syncEntries(keys, seed, work);
    console.log(`[rasterrank] Found ${available}/${keys.size} precomputed entries`);
    await optimize(event);
    if (warned) {
      console.warn("[rasterrank] Skipping cache refresh after an optimization warning");
      return;
    }
    const saved = await syncEntries(keys, work, seed);
    if (saved !== keys.size) {
      console.warn("[rasterrank] Incomplete cache, skipping cleanup");
      return;
    }
    const removed = (await prune(seed, keys)) + (await prune(work, keys));
    console.log(`[rasterrank] Kept ${saved} entries, removed ${removed} stale files`);
  };
  return integration;
}
