import { defineConfig } from "astro/config";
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
  ],
  devToolbar: { enabled: false },
  vite: { plugins: [tailwind()] },
});
