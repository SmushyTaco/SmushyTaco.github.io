import { defineConfig } from "astro/config";
import rasterRank from "@rasterrank/core/astro";
import { imageOptions } from "./src/rasterrank.ts";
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
    rasterRank(imageOptions),
  ],
  devToolbar: { enabled: false },
  vite: {
    plugins: [tailwind()],
    // Keep native codec resolution relative to the installed RasterRank package.
    ssr: { external: ["@rasterrank/core"] },
  },
});
