import { rank } from "@rasterrank/core";
import { imageOptions } from "./rasterrank";
import { join } from "node:path";
import { projects } from "./projects";
import { libraryShot } from "./studies";

const labels: Record<string, string> = {
  webp: "WebP",
  avif: "AVIF",
  jxl: "JPEG XL",
  png: "PNG",
};

type Row = { format: string; size: number };
type Sample = {
  path: string;
  name: string;
  source: number;
  rows: Row[];
  best: Row;
};

export function summarize(samples: Sample[]): Sample {
  const source = samples.reduce((sum, item) => sum + item.source, 0);
  const size = samples.reduce((sum, item) => sum + item.best.size, 0);
  // Compare whole-set totals only for formats available for every image.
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
  return { path: "", name: "All images", source, rows, best };
}

const library = `apk-shelf/${libraryShot.shot}.png`;

function imageName(path: string) {
  const parts = path.split("/");
  const file = parts.pop()!;
  const project = projects.find(({ repo }) => repo.toLowerCase() === parts[0]);
  if (project) parts[0] = project.name;
  const label = path === library ? "Library" :
    file.replace(/\.png$/i, "").replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  return [...parts, label].join(" · ");
}

export async function measureImages(root: string, paths: readonly string[]) {
  const names = paths.map(imageName);
  const samples: Sample[] = [];
  let libraryFallbacks: Row[] = [];
  let hits = 0;
  let candidates = 0;
  const row = ({ format, size }: Row): Row => ({
    format: labels[format] ?? format,
    size,
  });

  // Standalone rankings reuse the build cache without starting a second cleanup session.
  // Keep just the measurements so encoded buffers can be released after each image.
  for (const [index, path] of paths.entries()) {
    const results = await rank(join(root, path), imageOptions);
    const winner = results[0];
    if (!winner) throw new Error(`No verified result for ${path}`);
    const source = winner.originalSize;
    const original = { format: "Original", size: source };
    const encoded = results.filter((item) => !item.isOriginal);
    candidates += encoded.length;
    hits += encoded.filter((item) => item.cached).length;
    if (path === library) libraryFallbacks = results.fallbacks().map(row);
    const name = names[index]!;
    samples.push({
      path,
      name: names.indexOf(name) === names.lastIndexOf(name) ? name : path,
      source,
      rows: [original, ...encoded.map(row)],
      best: winner.isOriginal ? original : row(winner),
    });
  }
  console.log(
    `[rasterrank] Portfolio PNG comparison: ${hits}/${candidates} encodings reused`,
  );
  return { samples, total: summarize(samples), libraryFallbacks };
}
