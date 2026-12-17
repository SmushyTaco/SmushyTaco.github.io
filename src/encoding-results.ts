import { rank } from "@rasterrank/core";
import { imageOptions } from "./rasterrank";
import { libraryShot, studies } from "./studies";

const labels: Record<string, string> = {
  webp: "WebP",
  avif: "AVIF",
  jxl: "JPEG XL",
  png: "PNG",
};

type Row = { format: string; size: number };
type Sample = {
  name: string;
  source: number;
  rows: Row[];
  best: Row;
};

export function summarize(samples: Sample[]): Sample {
  const source = samples.reduce((sum, item) => sum + item.source, 0);
  const size = samples.reduce((sum, item) => sum + item.best.size, 0);
  // Compare whole-set totals only for formats available for every screenshot.
  const totals = new Map<string, number>();
  for (const { rows } of samples) {
    for (const row of rows) {
      totals.set(row.format, (totals.get(row.format) ?? 0) + row.size);
    }
  }
  const rows: Row[] = [];
  for (const [format, bytes] of totals) {
    if (
      samples.every((item) => item.rows.some((row) => row.format === format))
    ) {
      rows.push({ format, size: bytes });
    }
  }
  // The sum of per-image minima can beat every single-format total.
  const best = rows.find((row) => row.size === size) ??
    { format: "Best mix", size };
  if (!rows.includes(best)) rows.push(best);
  return { name: "All screenshots", source, rows, best };
}

export async function measureScreenshots() {
  const shots = new Set([libraryShot.shot]);
  for (const chapter of studies["APK-Shelf"].chapters) {
    for (const block of chapter.blocks) {
      if (typeof block !== "string" && "shot" in block) shots.add(block.shot);
    }
  }

  const samples: Sample[] = [];
  let libraryFallbacks: Row[] = [];
  let hits = 0;
  let candidates = 0;
  const row = ({ format, size }: Row): Row => ({
    format: labels[format] ?? format,
    size,
  });

  // Standalone rankings warm the same cache without starting a second cleanup session.
  // Keep just the measurements so encoded buffers can be released after each image.
  for (const shot of shots) {
    const results = await rank(`public/apk-shelf/${shot}.png`, imageOptions);
    const winner = results[0];
    if (!winner) throw new Error(`No verified result for ${shot}`);
    const source = winner.originalSize;
    const original = { format: "Original", size: source };
    const encoded = results.filter((item) => !item.isOriginal);
    candidates += encoded.length;
    hits += encoded.filter((item) => item.cached).length;
    const library = shot === libraryShot.shot;
    if (library) libraryFallbacks = results.fallbacks().map(row);
    samples.push({
      name: library
        ? "Library"
        : shot.replaceAll("-", " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      source,
      rows: [original, ...encoded.map(row)],
      best: winner.isOriginal ? original : row(winner),
    });
  }
  console.log(
    `[rasterrank] Screenshot comparison: ${hits}/${candidates} encodings reused`,
  );
  return { samples, total: summarize(samples), libraryFallbacks };
}
