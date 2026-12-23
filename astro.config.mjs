import { defineConfig } from "astro/config";
import { portfolioImages } from "./src/portfolio-images.ts";
import { site } from "./src/profile.ts";
import react from "@astrojs/react";
import tailwind from "@tailwindcss/vite";
import sitemap from "@astrojs/sitemap";
export default defineConfig({
  site,
  base: "/",
  trailingSlash: "always",
  output: "static",
  integrations: [
    react(),
    sitemap({
      filter: (url) => !/\/404(?:\.html|\/)?$/.test(new URL(url).pathname),
    }),
    portfolioImages(),
  ],
  devToolbar: { enabled: false },
  vite: {
    server: {
      fs: {
        deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/resume-local/**"],
      },
    },
    plugins: [tailwind()],
    // Keep native codec resolution relative to the installed RasterRank package.
    ssr: { external: ["@rasterrank/core"] },
  },
});
