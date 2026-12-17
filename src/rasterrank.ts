import type { HtmlOptions } from "@rasterrank/core/html";
import { env } from "node:process";

// Both the project page and the Astro optimizer must request the same cache keys.
export const imageOptions = {
  effort: "exhaustive",
  output: "compatible",
  cache: {
    directory: ".rasterrank",
    seedDirectory: "rasterrank-cache",
    updateSeed: env.CI !== "true",
    project: "portfolio",
  },
  onWarning: (message) => console.warn("[rasterrank]", message),
  timeoutMs: 180_000,
} as const satisfies HtmlOptions;
