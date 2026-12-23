# Nikan Radan · Software engineering portfolio

Static Astro site with React, Motion, Tailwind CSS, Lucide, TypeScript and Deno. SVG artwork is generated during the build. All fonts and the résumé are hosted with the site. No database, analytics service or API key is required.

The responsive résumé at `/resume/` and the downloadable PDF use the same general selection in `src/resume.ts`. The About section and résumé share education and certifications via `src/profile.ts`.

## Local development

Install Deno 2.9.9 and Node.js 24 or later. From the project root run

```sh
deno install --frozen
deno task dev
```

The project extends `astro/tsconfigs/strictest`. The GitHub Pages workflow runs the same lint and type checks before building the site.

To check a production build run

```sh
deno task lint
deno task check
deno task build
deno task preview
```

## Résumés

Edit project evidence in the catalog in `src/resume.ts`. Each selection specifies the summary, ordered skills, projects and bullet keys. Project names and contact links come from `src/projects.ts`. Project titles link to the corresponding portfolio pages.

- `deno task resume` refreshes the tracked general PDF in `public/`. Use it after editing content during development. The development server uses the existing PDF.
- `deno task build` automatically refreshes that PDF before building Astro. GitHub Pages only receives the general résumé.
- `deno task resumes` generates the general version and the private selections as PDF and editable DOCX files under `resume-local/files/`. It also refreshes the public general PDF. Make lasting changes in the source selections because regeneration overwrites the documents.

The private input is `resume-local/variants.ts`, excluded from Git along with the generated application files. Keep a separate backup and restore it on a new machine. A minimal example follows.

```ts
import { general, project, type Selection } from "../src/resume.ts";

export default {
  "Backend-Engineer": {
    role: "Backend Software Engineer",
    summary: "Software engineer building Java applications with Spring Boot and PostgreSQL.",
    skills: { Languages: "Java, Kotlin, SQL", Backend: "Spring Boot, Spring Data JPA, PostgreSQL" },
    projects: [
      project("Car-Shop", "model", "transaction", "stock"),
      ...general.projects.filter(({ repo }) => repo !== "Car-Shop"),
    ],
  },
} satisfies Record<string, Selection>;
```

The TypeScript generator in `scripts/resume/` runs under Node.js. The normal `deno install --frozen` installs its dependencies. PDFKit embeds Tinos and tags headings, lists and links. The `docx` renderer uses Times New Roman with native Word paragraphs, headings, lists and tab stops. Both renderers share the same US Letter layout and spacing rules.

Generation validates the entire batch before writing files. PDF.js checks page count, reading order, accessibility tags and links. The Word checks inspect text, styles, bullets and hyperlink targets in the saved OOXML. Layout fails if the content exceeds one page at minimum spacing. Word can reflow text depending on installed fonts and edits, so check pagination in the destination editor after editing a DOCX.

## Appearance

Open Settings in the header to select System, Light or Dark and choose an accent. The color editor loads on first open or when a shared or legacy palette needs to be applied. Presets, RGB sliders, numeric fields and three- or six-digit hex input all update the same color. Presets, valid hex edits and Restore defaults ease each RGB channel toward its target. The editor derives the OKLCH palette from the displayed RGB values on each frame. Appearance changes blend the light and dark palettes over the same 360 ms. RGB sliders and numeric fields respond immediately. Reduced motion skips the animations.

Interface style is independent of appearance and color. Flat is the default. Skeuomorphic adds directional lighting, tactile controls and dimensional vector artwork. The browser remembers the selection locally. Restore defaults returns to Flat, System and lavender. Forced colors bypass the material effects. Edit the shared lighting in `src/theme/materials.css` and the project illustrations in `src/components/Relief.tsx`.

The original colors in `src/theme/palette.ts` supply both the static design and the editor. The editor rotates each hue by the change from lavender in OKLCH, scales chroma toward grayscale for neutral selections and adjusts lightness for contrast after conversion to sRGB. The browser saves both palettes locally under `palette-v2` for restoration before paint. Older settings retain the selected RGB value and regenerate the colors once.

Choose **Copy theme link** in Settings to share the current page, section and project filters with the chosen appearance, style and accent. For example, `?theme=dark-skeuomorphic-32C98A` previews Mint in dark mode. System follows the recipient’s device. The preview applies to that page only. **Save theme** keeps the current settings on this device and **Use my settings** reloads the saved preferences. If clipboard access is unavailable, the link appears in a selectable field.

## Reading progress

In **Settings → Reading indicator**, **Auto** places the bar at the top on desktop and in the left margin on narrow screens (900 px or less) and touch devices with a coarse pointer and no hover. Choose **Top**, **Bottom**, **Left** or **Right** to pin the bar to an edge. **Off** hides both the bar and the percentage in **On this page**. This preference stays on the device and is independent of shared theme links. **Restore defaults** returns it to Auto.

Progress starts at the top of the page and reaches 100% when the bottom of the article is visible. The indicator adjusts when content expands or the viewport changes.

## Project filters

Select one or more project types to include projects from any of those types. Select a type again to remove it. **All** resets only the project types.

Use the searchable dropdown or select badges on cards to combine technologies. **Match all** (default) requires every checked technology. **Match any** requires at least one. Both modes respect the selected project types. Remove individual technologies using the chips above the grid, or choose **Clear all** to keep only the project types. The URL preserves selections, for example `/?technology=Java&technology=Kotlin&match=any&category=Applications&category=Libraries#projects`.

The dropdown combines each project's featured tags in `src/projects.ts` with its full stack in `src/studies.ts`. Equivalent labels are grouped in `src/technologies.ts`. On project pages, the **Built with** badges link to matching projects. On small screens, expand **On this page** to see them.

## Portfolio search

Open the search dialog from the header or press Ctrl+K (⌘K on macOS). Arrow keys select a result, Enter opens it and Escape closes the dialog. A blank query lists projects. Two or more characters search across projects, technologies, technical sections and profile information. The list shows up to ten matches.

Astro builds a compact JSON file from `src/search/data.ts` and puts a hash of its contents in the URL. The data and Fuse.js load in parallel when the dialog first opens. Search queries stay in the browser. The page reuses its Fuse instance until navigation. The data contains descriptions, technology names, captions and explanations. Code samples and HTML are excluded.

Run `deno task benchmark:search` with Chrome installed to compare runtime indexing against loading the same documents with a serialized `Fuse.createIndex()` index. Set `PORTFOLIO_BROWSER=chromium` to use Playwright Chromium. The benchmark alternates the two modes over eight fresh browser contexts each, checks result parity and reports medians for local and throttled runs. The throttled run uses 4× CPU slowdown, 80 ms latency and 1.6 Mbps download bandwidth. First-result time includes parallel module and data loading, JSON parsing, index setup and a first query. It excludes rendering. Heap deltas are approximate. Runtime indexing keeps the transfer smaller and was faster on the throttled profile.

## Portfolio image optimization

Production builds use [RasterRank](https://github.com/SmushyTaco/RasterRank) through `@rasterrank/core/astro`. The `exhaustive` preset compares lossless WebP, AVIF, JPEG XL and PNG encodings by file size. The `compatible` output orders verified alternatives from smallest to largest in a `<picture>` and keeps a PNG fallback for each PNG input. The zoom viewer reuses the browser's selected image. SVG artwork, social preview PNGs and icons stay separate.

The RasterRank project page includes every local PNG that RasterRank rewrites anywhere on the site. The integration in `src/portfolio-images.ts` compares the generated HTML before and after optimization. Replacing a PNG or adding a `<picture>` counts once per original file path, even when several pages reference it. Unused files, skipped images and images that stay unchanged are excluded. Adding a PNG to an eligible `<img>` updates the dropdown and totals on the next build.

The chart uses the public `rank()` API with the same cache and settings as the optimizer. The build log reports cache hits. Overall savings use the smallest verified file per image. Astro ships the rendered chart in the static HTML. During development, `deno task dev` displays the most recent build’s chart from `.astro/portfolio-images.html`. Run `deno task build` to generate or refresh it.

The repository includes precomputed encodings in `rasterrank-cache/` so a fresh checkout can build quickly even if GitHub Actions has evicted its cache. Only `dist/` is deployed.

After changing images, codecs or compression settings, run `deno task build` locally. Include the resulting changes to `rasterrank-cache/*.bin` and `rasterrank-cache/rasterrank-usage.json` in the same commit. RasterRank uses the index to remove unused entries after a successful build. The `portfolio` project name keeps that history consistent across checkouts.

The Astro integration in `astro.config.mjs` checks the ignored `.rasterrank/` working cache first, then the repository cache. It verifies each candidate against the original pixels. Missing or invalid entries trigger a new search, which can take several minutes per image. With `CI=true`, the repository cache is read-only and GitHub Actions saves the working cache for future builds. To force a full local recompression, move both cache directories aside before building.

## Publishing at nikanradan.com

The build targets the root of https://nikanradan.com/ and indexes the homepage and each project page. The production archive contains the contents of dist. The single HTML preview is for local viewing only. It uses query links and omits production-only search metadata.

1. Use the source archive at the root of the GitHub repository. Include the hidden .github directory. In Settings → Pages, select GitHub Actions. Verify ownership and set the custom domain to nikanradan.com in Pages settings before switching web DNS. The included CNAME is useful for static hosts, and the Actions deployment also requires the Pages setting.
2. The Publish portfolio workflow runs on pushes to main or manual dispatch. It installs dependencies, checks types and lint, generates images and HTML, runs the browser tests and Lighthouse, and uploads the build to Pages. Only a successful build can deploy. The reports are a separate Actions artifact.
3. Follow [GitHub's custom domain guide](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site) when ready to switch. Preserve the existing site backup and mail records. Configure www to resolve to the primary domain, enable Enforce HTTPS once available and confirm redirects from HTTP and www. A host using the ready-built archive should serve 404.html with status 404, compress text, and cache versioned assets separately from HTML.
4. Five static redirect pages cover /contact/, /portfolio/, /other-projects/, /portfolio/car-shop/ and /portfolio-category/spring-boot/. They are excluded from the sitemap. Where the host supports server redirects, prefer permanent redirects to the same targets. The omitted WordPress projects do not have equivalent detail pages.
5. After launch, inspect the homepage and one project with [LinkedIn Post Inspector](https://www.linkedin.com/post-inspector/) and [Sharing Debugger](https://developers.facebook.com/tools/debug/). Verify the previews in messaging clients without sending a message. The homepage and all projects use different hashed PNGs. Each card has a 1200 × 630 canvas.
6. Verify ownership in [Google Search Console](https://search.google.com/search-console) and [Bing Webmaster Tools](https://www.bing.com/webmasters/). Submit https://nikanradan.com/sitemap-index.xml to both. Inspect the canonical URLs and check crawl status, redirects and traffic after indexing. Validate the production pages in [Schema Markup Validator](https://validator.schema.org/). No tracker or service credential is included.

## Build and test

Use Node.js 24 or later for browser tooling and Deno 2.9.9 for project tasks. The development server renders the original inline SVG. The production build generates share cards, icons, hashed background SVGs and legacy redirects after Astro finishes. Use the full build command to check these files.

    deno install --frozen
    deno task lint
    deno task check
    deno task build
    deno task test
    deno task audit
    node scripts/links.mjs

The tests use a temporary local server and the installed Chrome browser. On CI, install Chromium using the Playwright CLI and set PORTFOLIO_BROWSER to chromium as shown in the workflow. Test reports go to reports/. The optional external link checker reads the URL list from the browser tests. It records access restrictions separately from HTTP 404 and 410 results.

The color scheme, navigation, semantic headings, local fragments, static metadata, keyboard controls, accessible names, narrow layouts, and WCAG checks are exercised in the browser tests. Use NVDA or VoiceOver for final assisted reading, especially for screenshot zoom, copied code, and the PDF reading order. Lighthouse performance scores are lab samples. INP needs real-user data.

Edit page descriptions and schema in src/seo.ts, metadata in src/components/Metadata.astro, and the image generator in scripts/cards.mjs. The build uses the original SVG art and the APK Shelf screenshot. Inter glyphs are converted to paths during rasterization. Runtime fonts are self-hosted.


## Editing

- Edit contact information and project copy in `src/projects.ts`. Project cards link to static pages at `/projects/<slug>/`. Edit the overview, walkthroughs, examples and source links for each page in `src/studies.ts`. Astro builds the pages from `src/pages/projects/[slug].astro`. The interactive examples in `src/components/Example.tsx` illustrate behavior with local sample data.
- Edit shared education and certifications in `src/profile.ts`, landing page content in `src/pages/index.astro` and navigation in `src/components/Header.astro`. See Résumés above for the download.
- Edit the theme and responsive layout in `src/site.css`. System mode follows the OS and defaults to dark if color scheme detection is unavailable. A visitor's override stays in browser storage.
- The mountain landscape is in `src/components/Horizon.astro`. The project illustrations are in `src/components/Emblem.tsx`. Font licenses are under `public/licenses/`.

The source archive is the editable version. The separate single-file HTML preview is for offline viewing.

## Code examples

Each block in `src/studies.ts` with a `code` field also has a `caption` and a `language`. Supported values are `kotlin`, `java`, `bash`, `dotenv`, `properties`, and `text`. Use `text` for plain output. The interactive input examples are in `src/examples.ts`.

The shared `Snippet.astro` component uses Astro’s Shiki integration at build time. Catppuccin Latte and Mocha follow the page color scheme. JetBrains Mono is served locally. Source snippets with eight or more lines use CSS counters so line numbers stay out of copied text. If a browser denies clipboard access, the button selects the text for manual copying.

## Project evidence

- The five original APK Shelf screenshots in `public/apk-shelf/` come from [the application's documentation](https://github.com/SmushyTaco/APK-Shelf/tree/HEAD/docs/screenshots). These are PNG captures of the desktop application. The other project artwork, logo, icons, and landscape remain vector graphics.
- The Event Library figures in `src/components/Benchmark.astro` use the single-thread BaselinePostBenchmark in the linked December 2025 JMH results. The displayed overhead is the difference between the two unrounded means. The page links to the source and raw results at the reviewed revision.
- Text between tilde characters in project paragraphs is rendered as inline code. Code blocks, inventory rows, interactive examples, and screenshots are typed separately in `src/studies.ts`.
