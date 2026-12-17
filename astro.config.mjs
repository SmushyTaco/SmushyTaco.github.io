import { defineConfig } from "astro/config";
import rasterRank from "@rasterrank/core/astro";
import { env } from "node:process";
import react from "@astrojs/react";
import tailwind from "@tailwindcss/vite";
import sitemap from "@astrojs/sitemap";
export default defineConfig({
  site: "https://nikanradan.com",
  base: "/",
  trailingSlash: "always",
  output: "static",
  integrations: [
    react(),
    sitemap({
      filter: (url) => !/\/404(?:\.html|\/)?$/.test(new URL(url).pathname),
    }),
    rasterRank({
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
    }),
  ],
  devToolbar: { enabled: false },
  vite: { plugins: [tailwind()] },
});
