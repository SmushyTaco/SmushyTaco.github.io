import type { Project } from "./projects";

export type Screenshot = {
  shot: string;
  width: number;
  height: number;
  alt: string;
  caption: string;
};
export const libraryShot: Screenshot = {
  shot: "shelf",
  width: 2160,
  height: 1230,
  alt: "APK Shelf library showing two variants of the same app version across three device profiles.",
  caption: "APK Shelf on desktop. Two distinct file sets share the same package name and version.",
};

export type CodeBlock = {
  code: string;
  language: "typescript" | "bash" | "java" | "kotlin" | "dotenv" | "properties" | "text";
  caption: string;
};
type Block =
  | string
  | Screenshot
  | CodeBlock
  | { rows: string[][]; caption: string }
  | { example: true }
  | { benchmark: true }
  | { encodings: true };
export type Study = {
  kind: string;
  stack: string[];
  intro: string;
  chapters: { id: string; label: string; title: string; blocks: Block[] }[];
  references: { topic: string; files: [string, string][] }[];
  related?: [Project["repo"], string];
};
export const benchmarkSources = {
  "baseline":
    "https://github.com/SmushyTaco/Event-Library/blob/9a90c1d062f2129095c30a11152ba0ae2ecea527/src/jmh/kotlin/com/smushytacco/event_library/BaselinePostBenchmark.kt",
  "results":
    "https://github.com/SmushyTaco/Event-Library/blob/9a90c1d062f2129095c30a11152ba0ae2ecea527/benchmarks/results/results-2025-12-11.json",
};
const rasterSource = "https://github.com/SmushyTaco/RasterRank/blob/v1.0.2/";
const siliconSource = "https://github.com/SmushyTaco/SiliconRandom/blob/90d6aeafb12c5aae65f8ba8c2a6d291cf8f8aa77/";
const siliconCore = siliconSource + "silicon-random/src/main/java/com/smushytaco/siliconrandom/";
export const studies: Record<Project["repo"], Study> = {
  SiliconRandom: {
    kind: "JVM systems library",
    stack: [
      "Java 25", "Kotlin", "C", "JVM", "FFM API", "JCA", "JFR", "GraalVM",
      "Native Image", "JPMS", "x86-64", "ARM64", "LLVM", "JUnit 6", "JMH",
      "Gradle", "Gradle Kotlin DSL", "Dokka", "GitHub Actions",
    ],
    intro:
      "SiliconRandom lets Java and Kotlin applications request fresh entropy with RDSEED on x86-64 or RNDRRS on ARM64. For sustained output, RDRAND and RNDR use hardware pseudorandom number generators (PRNGs) seeded by true random number generators (TRNGs). SiliconRandom reports which sources supplied the bytes in each request.",
    chapters: [
      {
        id: "selection",
        label: "Source selection",
        title: "How x86-64 and ARM64 use physical randomness",
        blocks: [
          "A true random number generator (TRNG) draws entropy from a physical process such as electrical noise. A pseudorandom number generator (PRNG) uses an algorithm to expand a seed into a sequence of values. A CPU can combine the two, using physical randomness to seed a cryptographically secure PRNG that supplies many values between reseeds.",
          "On x86-64, ~RDSEED~ returns fresh seed material after the processor conditions the physical noise to reduce bias. ~RDRAND~ returns output from a hardware PRNG that the processor automatically reseeds with conditioned entropy. Multiple reads can share one seed.",
          "On ARM64, ~RNDRRS~ requests fresh entropy. Arm permits either a nondeterministic generator or a deterministic generator that reseeds from an entropy source before the read when possible. ~RNDR~ uses a hardware PRNG whose reseeding schedule depends on the processor implementation.",
          "I exposed these choices through the JDK’s ~RandomGenerator~ interface. An application seeding its own generator can call ~SiliconRandom.freshEntropy()~ to restrict selection to ~RDSEED~ or ~RNDRRS~. If the selected instruction stalls beyond the retry limits, the request fails without falling back to ~RDRAND~ or ~RNDR~.",
          "For applications that allow fallback, ~SiliconRandom.auto()~ tries CPU instructions first at startup, then the operating system, then the JDK’s deterministic random bit generator (DRBG).",
          {
            language: "java",
            caption: "Compare the startup choice with the sources used for one request",
            code: "import com.smushytaco.siliconrandom.SiliconRandom;\n\nvar rng = SiliconRandom.auto();\nvar buffer = new byte[32];\nvar report = rng.generate(buffer);\n\nSystem.out.println(rng.source());\nSystem.out.println(report.bytesBySource());",
          },
          "The startup choice stays fixed for the life of the generator. The byte counts belong to a single call, so another thread using the same generator cannot change the attribution of that request.",
        ],
      },
      {
        id: "recovery",
        label: "Fallback and recovery",
        title: "Recovering from a hardware stall",
        blocks: [
          "A processor can support a fresh entropy request and still have no value ready for a particular read. When the policy allows fallback, SiliconRandom keeps the bytes already written and switches from ~RDSEED~ to ~RDRAND~ on x86-64 or from ~RNDRRS~ to ~RNDR~ on ARM64. It can return to the preferred instruction within the same request.",
          "The example models one thread on x86-64 using the default recovery policy. Each successful instruction supplies eight bytes.",
          { example: true },
          "After the first miss, the generator tries ~RDSEED~ again after eight fallback bytes. Consecutive misses double that interval up to 4 KiB. A one-millisecond time limit also makes the next read retry the preferred instruction, even if a low-volume caller has used only part of the allowance.",
          "The same recovery schedule applies to ~RNDRRS~ and ~RNDR~ on ARM64. On both architectures, fallback during a request stays within the CPU pair. The generator can select the OS or JDK only at startup.",
        ],
      },
      {
        id: "native",
        label: "Native integration",
        title: "Calling native code from Java 25",
        blocks: [
          "I used Java’s Foreign Function & Memory API (FFM) to call a small C library that executes the CPU instructions. Each call fills a batch of bytes and returns the number written. Java uses that count to resume at the next unwritten byte after a partial read.",
          "The operating system path calls ~getrandom~ on Linux and FreeBSD, ~SecRandomCopyBytes~ on macOS, and ~BCryptGenRandom~ on Windows. The JDK path uses the SUN provider’s DRBG and works without native access.",
          "Windows on ARM64 required a separate detection strategy. I isolated the instruction checks in a helper process and tested both instructions across processor groups. The library enables an instruction only when every logical processor supports it. A failed affinity check or an incomplete scan leaves CPU reads disabled and records why discovery was inconclusive.",
        ],
      },
      {
        id: "diagnostics",
        label: "Failure reporting",
        title: "Distinguishing discovery from a failed read",
        blocks: [
          "In version 2.0 I separated the stage of a failure from its cause. A machine can advertise an instruction, open its reader, and then exhaust the retry budget while taking the first sample. The selection report records ~STARTUP_PROBE~ and ~RETRY_LIMIT_EXCEEDED~ together, while the cached CPU capability remains unchanged.",
          {
            language: "kotlin",
            caption: "Inspect a rejected OS source when the JVM falls back to the JDK",
            code: 'import com.smushytaco.siliconrandom.Source\nimport com.smushytaco.siliconrandom.kotlin.*\n\nval rng = siliconRandom {\n    sources(Source.OS, Source.JDK)\n}\n\nfor (attempt in rng.selectionReport().attempts()) {\n    val failure = attempt.failureOrNull ?: continue\n    println("${attempt.source} ${failure.stage} ${failure.reason}")\n}',
          },
          "Without native access, the OS attempt reports ~DISCOVERY~ and ~NATIVE_ACCESS_DISABLED~. If every candidate fails, ~NoAvailableSourceException~ preserves the rejections in preference order. An application can check for a retryable discovery error or a native integrity failure without parsing diagnostic text.",
        ],
      },
      {
        id: "verification",
        label: "Testing and tracing",
        title: "Testing recovery across platforms",
        blocks: [
          "Real processors rarely stall on demand. I wrote scripted readers that return partial batches or report a miss at a specific point. The tests can then check the exact byte counts, fallback transitions, and recovery events for a request on any host.",
          "I also added Java Flight Recorder (JFR) events for source selection, generation, transitions, sustained stalls, and failures. The events record operational details such as request size and latency without recording the generated bytes.",
          "The GitHub Actions workflow builds GraalVM Native Image executables for Linux x64 and ARM64, macOS ARM64, and Windows x64. The smoke checks exercise native memory writes, the Kotlin adapter, and the Java Cryptography Architecture (JCA) provider. On Linux and macOS, a separate JVM reads the native recording and checks the event fields.",
        ],
      },
    ],
    references: [
      {
        topic: "Generation and recovery",
        files: [
          ["Java API", siliconCore + "SiliconRandom.java"],
          ["Source selection", siliconCore + "internal/SourceSelector.java"],
          ["Paired instructions", siliconCore + "internal/HardwarePair.java"],
          ["Generation engine", siliconCore + "internal/Engine.java"],
        ],
      },
      {
        topic: "Native integration",
        files: [
          ["FFM bindings", siliconCore + "internal/ffm/NativeAccess.java"],
          ["CPU helper", siliconSource + "silicon-random-native/src/random.c"],
          ["Windows ARM64 probe", siliconSource + "silicon-random-native/src/windows-probe.c"],
        ],
      },
      {
        topic: "Diagnostics and verification",
        files: [
          ["Aggregate failures", siliconCore + "exception/NoAvailableSourceException.java"],
          ["Flight Recorder events", siliconCore + "internal/jfr/JfrEvents.java"],
          ["Fallback tests", siliconSource + "silicon-random/src/test/java/com/smushytaco/siliconrandom/internal/DynamicFallbackTest.java"],
          ["Native Image checks", siliconSource + "silicon-random/src/graalvmTest/java/com/smushytaco/siliconrandom/NativeImageSmoke.java"],
        ],
      },
    ],
  },
  RasterRank: {
    kind: "Image optimization library & CLI",
    stack: [
      "TypeScript",
      "C++",
      "Node.js",
      "Deno",
      "CMake",
      "vcpkg",
      "libwebp",
      "libavif",
      "libjxl",
      "libpng",
      "libjpeg-turbo",
      "giflib",
      "Little CMS",
      "zlib",
      "Astro",
      "Vite",
      "parse5",
      "npm",
      "TypeDoc",
      "GitHub Actions",
    ],
    intro:
      "RasterRank is a TypeScript library and command-line tool that finds the smallest lossless encoding of an image. It compares WebP, AVIF, JPEG XL and PNG, verifies each candidate against the source and returns the results in order of file size.",
    chapters: [
      {
        id: "results",
        label: "Compression results",
        title: "Image compression on this site",
        blocks: [
          "I built RasterRank to choose an image format separately for each asset in a static site build. A format that compresses a photograph well can produce a much larger file for a screenshot with sharp text and flat colors.",
          { encodings: true },
        ],
      },
      {
        id: "architecture",
        label: "Native codecs",
        title: "TypeScript API and native codecs",
        blocks: [
          "I separated the ranking logic from the codec implementations. TypeScript plans the search, tracks memory limits and orders the results. A C++ executable calls the native libraries for each format. The two processes exchange binary data through standard input and output.",
          "I published the API and CLI as ~@rasterrank/core~ on npm. Six optional packages provide native executables for x64 and ARM64 on Windows, macOS and Linux. The library resolves the executable for the host operating system and processor at runtime.",
          {
            language: "typescript",
            caption: "Rank a screenshot and select PNG-compatible fallbacks",
            code: 'import { rank } from "@rasterrank/core";\n\nconst results = await rank("public/apk-shelf/shelf.png", {\n  effort: "exhaustive",\n  cache: true,\n});\n\nfor (const image of results.fallbacks({ baseline: "png" })) {\n  console.log(image.format, image.size);\n}',
          },
          "The API retains the smallest verified result for each format and includes the original file by default. The ~fallbacks()~ method selects the formats smaller than the requested baseline and places that baseline last.",
        ],
      },
      {
        id: "precision",
        label: "Bit depth",
        title: "Exact bit-depth selection",
        blocks: [
          "An image’s bit depth describes the range available to each channel. A 16-bit PNG can store 65,536 different values per channel, but a particular image may use only values that an 8-bit codec can represent exactly.",
          "I implemented a precision check before encoding. For integer channels, RasterRank finds the greatest common divisor of the sample values and the maximum channel value. Dividing the maximum by that divisor gives a common denominator for all the normalized samples. A candidate depth qualifies only if its maximum value is divisible by that denominator.",
          "For a 16-bit to 8-bit conversion, the maximum values are 65,535 and 255. Their ratio is 257, so every 16-bit sample must be a multiple of 257.",
          { example: true },
          "The same calculation works for other integer depths. Floating-point inputs use separate checks. For example, an image can move from 32-bit to 16-bit floating point only when every sample survives the conversion exactly.",
        ],
      },
      {
        id: "verification",
        label: "Lossless verification",
        title: "Verifying the decoded output",
        blocks: [
          "I made lossless verification a condition for entering the ranking. RasterRank decodes the encoded bytes and compares dimensions, color information and channel values against the source. It checks RGB values even when alpha is zero, so a codec cannot silently discard color data in transparent pixels.",
          "For animations, RasterRank compares the fully composited frames, frame durations, loop count and any separate poster image. This matters for GIF and animated PNG inputs because a frame may update only a small region of the previous image.",
          "JPEG XL also supports reversible recompression of existing JPEG files. RasterRank checks that it can reconstruct the original JPEG byte for byte and that the decoded pixels match. These checks cover different failure modes because JPEG decoders can round the same coefficients differently.",
        ],
      },
      {
        id: "search",
        label: "Encoder search",
        title: "Searching JPEG XL settings",
        blocks: [
          "The exhaustive preset spends more build time testing encoder settings. For JPEG XL, I varied the size of pixel groups, the use of palettes for repeated colors, patch detection for repeated regions and the predictor used to estimate a pixel from its neighbors.",
          "A predictor changes the differences that the encoder has to store. A left-neighbor predictor can describe a horizontal run of identical pixels with zeros, while a predictor based on the row above can do the same for vertical repetition.",
          "Some combinations produce identical byte streams. RasterRank hashes each stream so it only needs to decode a distinct result once per search. If a stream fails verification, the search continues with the remaining candidates and keeps the smallest verified result.",
        ],
      },
      {
        id: "cache",
        label: "Build caching",
        title: "Reusing verified encodings",
        blocks: [
          "I added a content-addressed cache so changing a page’s text does not repeat an exhaustive image search. The key includes the source hash, codec version, precision choices and compression settings. A file rename leaves the key intact.",
          "This portfolio stores the verified encodings for each optimized image in Git. A fresh build can reuse those entries even when the GitHub Actions cache is empty. RasterRank verifies each cached image against the original before reuse.",
          {
            language: "typescript",
            caption: "Astro integration with a read-only seed in CI",
            code: 'import rasterRank from "@rasterrank/core/astro";\nimport { env } from "node:process";\n\nexport default {\n  integrations: [\n    rasterRank({\n      effort: "exhaustive",\n      output: "compatible",\n      cache: {\n        directory: ".rasterrank",\n        seedDirectory: "rasterrank-cache",\n        updateSeed: env.CI !== "true",\n        project: "portfolio",\n      },\n    }),\n  ],\n};',
          },
          "RasterRank records the entries a project uses during a complete build. A successful run can retire obsolete entries while preserving files that another project still uses. Failed runs and individual image rankings leave the previous set intact.",
        ],
      },
    ],
    references: [
      {
        topic: "Ranking and verification",
        files: [
          ["Ranking pipeline", rasterSource + "src/core.ts"],
          ["Precision analysis", rasterSource + "src/precision.ts"],
          ["JPEG XL search", rasterSource + "src/jxl.ts"],
        ],
      },
      {
        topic: "Native implementation",
        files: [
          ["TypeScript codec adapter", rasterSource + "src/codecs.ts"],
          ["C++ executable", rasterSource + "native/codec.cpp"],
          ["JPEG XL encoder", rasterSource + "native/jxl.hpp"],
        ],
      },
      {
        topic: "Build integration",
        files: [
          ["HTML optimization", rasterSource + "src/html.ts"],
          ["Cache management", rasterSource + "src/management.ts"],
          ["Cache tests", rasterSource + "tests/cache.test.mjs"],
          ["Portfolio configuration", "https://github.com/SmushyTaco/SmushyTaco.github.io/blob/main/astro.config.mjs"],
        ],
      },
    ],
    related: ["APK-Shelf", "View the optimized APK Shelf screenshots"],
  },
  "APK-Shelf": {
    "kind": "Desktop application & CLI",
    "stack": [
      "Kotlin",
      "JVM",
      "JavaFX",
      "SQLite",
      "SQL",
      "JDBC",
      "Coroutines",
      "kotlinx.serialization",
      "OkHttp",
      "Okio",
      "ICU4J",
      "OkapiBarcode",
      "Picocli",
      "ARSCLib",
      "GPlayApi",
      "JUnit",
      "Gradle",
      "Gradle Kotlin DSL",
      "jpackage",
      "GitHub Actions",
    ],
    "intro":
      "APK Shelf is a cross-platform desktop application and command-line tool for managing Android application packages on Windows, macOS, and Linux. It imports local APKs, downloads device-specific builds from Google Play, and maintains a versioned library for inspection, export, and installation.",
    "chapters": [
      {
        "id": "architecture",
        "label": "Architecture",
        "title": "Desktop and CLI architecture",
        "blocks": [
          "I built the JavaFX interface and command-line client on a shared Kotlin library. Both clients use the same import validation, SQLite catalog, and export logic. A release downloaded through the desktop interface is immediately available to scripts, with the same identifier and component files.",
          "The desktop interface groups releases by application, device profile, and collection. The CLI exposes structured JSON output and a file-based protocol for communicating with an active download queue. This lets automation inspect transfer state without coupling it to the JavaFX application thread.",
          {
            "caption": "Import and query split packages",
            "language": "bash",
            "code":
              "apk-shelf import ./downloads/\napk-shelf list --type split --json",
          },
        ],
      },
      {
        "id": "identity",
        "label": "Release identity",
        "title": "Content-based deduplication",
        "blocks": [
          "An Android release can include a base APK, configuration splits for a processor or language, and expansion files. Google Play can deliver different combinations for the same package name and version code. Using those two fields as a unique key would cause one device variant to overwrite another.",
          "I separated release identity from delivery metadata. The importer validates the package and version across components, requires a single base APK, and verifies the copied manifests. It sorts component names and combines them with the SHA-256 digest of each file to produce a deterministic fingerprint.",
          {
            "shot": "details",
            "width": 1476,
            "height": 1166,
            "alt":
              "Release details showing three files and two device profiles with distinct language selections.",
            "caption":
              "One stored release serves two device profiles. APK Shelf retains the requested languages for each profile.",
          },
          "SQLite enforces uniqueness on the fingerprint, including when two imports race. Identical files share a catalog entry even if the requests came from different devices. A change to one language split produces a distinct entry.",
          {
            "example": true,
          },
        ],
      },
      {
        "id": "play",
        "label": "Google Play",
        "title": "Device-specific update resolution",
        "blocks": [
          "I implemented update checks around the combination of package, device profile, and requested languages. Each check compares the most recent local version for that combination against the build available to the same target. A newer build for one device can coexist with a pending update for another.",
          {
            "shot": "google-play",
            "width": 1080,
            "height": 720,
            "alt":
              "Google Play package search with Pixel 9a and US English selected.",
            "caption":
              "The Google Play client scopes package searches and delivery requests to a device profile and language selection.",
          },
          "For historical downloads, Aptoide supplies candidate versions. The Play client checks which of those versions Google Play can actually deliver. If a lookup times out, the client can return the versions it has already confirmed.",
        ],
      },
      {
        "id": "transfers",
        "label": "Transfer reliability",
        "title": "Concurrent downloads and recovery",
        "blocks": [
          "I used Kotlin coroutines to bound the number of active transfers. A paused transfer releases its slot so another download can start. On resume, the client validates the returned byte range before appending data. A full response replaces the partial file, preventing duplicate bytes.",
          {
            "shot": "downloads",
            "width": 1080,
            "height": 720,
            "alt":
              "Downloads panel showing transfer progress, download speed, device profile and the current APK.",
            "caption":
              "The queue tracks progress across the files in a release and identifies the component currently in transit.",
          },
          "The downloader stages and verifies files before importing them. The CLI stops automatic retries once import begins because repeating a network request and repeating a catalog mutation have different consequences. Archive validation also checks entry sizes and CRCs before accepting packaged releases.",
        ],
      },
      {
        "id": "delivery",
        "label": "Platform support",
        "title": "Native integration and distribution",
        "blocks": [
          "APK Shelf installs packages through Android Debug Bridge and exports multi-file releases as XAPK, APKM, APKS, or ZIP archives. I integrated profile storage with Windows DPAPI, macOS Keychain, and Linux Secret Service.",
          "The localization layer resolves region and script variants and supports right-to-left layouts. The application ships with 59 message catalogs, each containing the same 499 keys.",
          {
            "shot": "arabic",
            "width": 1080,
            "height": 720,
            "alt":
              "Arabic interface with right-aligned navigation and mirrored columns for the local library.",
            "caption":
              "Arabic localization mirrors the navigation and table layout while preserving package identifiers and version numbers.",
          },
          "Regression tests cover simultaneous imports of identical packages, corrupt archives, mismatched downloads, and export and reimport of split releases. GitHub Actions builds five desktop packages across Windows x64 and the x64 and ARM64 variants of Linux and macOS.",
        ],
      },
    ],
    "references": [
      {
        "topic": "Catalog and device profiles",
        "files": [
          [
            "Library.kt",
            "https://github.com/SmushyTaco/APK-Shelf/blob/4d36122d5c937b82423ce73bcb21dca00390596a/src/main/kotlin/com/smushytaco/apkshelf/Library.kt",
          ],
          [
            "Devices.kt",
            "https://github.com/SmushyTaco/APK-Shelf/blob/4d36122d5c937b82423ce73bcb21dca00390596a/src/main/kotlin/com/smushytaco/apkshelf/Devices.kt",
          ],
          [
            "Shelf.kt",
            "https://github.com/SmushyTaco/APK-Shelf/blob/4d36122d5c937b82423ce73bcb21dca00390596a/src/main/kotlin/com/smushytaco/apkshelf/cli/Shelf.kt",
          ],
        ],
      },
      {
        "topic": "Release identity and update checks",
        "files": [
          [
            "Library.kt",
            "https://github.com/SmushyTaco/APK-Shelf/blob/4d36122d5c937b82423ce73bcb21dca00390596a/src/main/kotlin/com/smushytaco/apkshelf/Library.kt#L263-L338",
          ],
          [
            "PlayUpdates.kt",
            "https://github.com/SmushyTaco/APK-Shelf/blob/4d36122d5c937b82423ce73bcb21dca00390596a/src/main/kotlin/com/smushytaco/apkshelf/PlayUpdates.kt",
          ],
        ],
      },
      {
        "topic": "Transfer queue",
        "files": [
          [
            "Transfers.kt",
            "https://github.com/SmushyTaco/APK-Shelf/blob/4d36122d5c937b82423ce73bcb21dca00390596a/src/main/kotlin/com/smushytaco/apkshelf/Transfers.kt",
          ],
          [
            "Queue.kt",
            "https://github.com/SmushyTaco/APK-Shelf/blob/4d36122d5c937b82423ce73bcb21dca00390596a/src/main/kotlin/com/smushytaco/apkshelf/cli/Queue.kt",
          ],
        ],
      },
      {
        "topic": "Regression tests and native packaging",
        "files": [
          [
            "LibraryTest.kt",
            "https://github.com/SmushyTaco/APK-Shelf/blob/4d36122d5c937b82423ce73bcb21dca00390596a/src/test/kotlin/com/smushytaco/apkshelf/LibraryTest.kt",
          ],
          [
            "I18nTest.kt",
            "https://github.com/SmushyTaco/APK-Shelf/blob/4d36122d5c937b82423ce73bcb21dca00390596a/src/test/kotlin/com/smushytaco/apkshelf/I18nTest.kt",
          ],
          [
            "desktop.yml",
            "https://github.com/SmushyTaco/APK-Shelf/blob/4d36122d5c937b82423ce73bcb21dca00390596a/.github/workflows/desktop.yml",
          ],
        ],
      },
    ],
  },
  "Event-Library": {
    "kind": "JVM library & IntelliJ plugin",
    "stack": [
      "Kotlin",
      "JVM",
      "Caffeine",
      "IntelliJ Platform",
      "PSI",
      "UAST",
      "SLF4J",
      "JMH",
      "JUnit",
      "Gradle",
      "Gradle Kotlin DSL",
      "Dokka",
      "GitHub Actions",
    ],
    "related": [
      "dotenv",
      "Publishing configuration in Dotenv",
    ],
    "intro":
      "Event Library is a synchronous JVM event bus that routes typed events to annotated Java and Kotlin methods. I built the runtime and a companion IntelliJ IDEA plugin that checks handler signatures and offers corrections in the editor.",
    "chapters": [
      {
        "id": "usage",
        "label": "Event dispatch",
        "title": "Subscription and event dispatch",
        "blocks": [
          "The bus decouples the code that publishes an event from the components that respond to it. A publisher calls ~post~ with an event object. The bus matches the object’s runtime type against registered handlers, including handlers for parent classes and interfaces, and invokes them in priority order on the publishing thread.",
          "I optimized for applications that publish events more frequently than they change subscriptions. At registration, the bus scans the subscriber’s class hierarchy, validates annotated methods, and constructs reusable invokers. It uses JVM method handles and ~LambdaMetafactory~ where access permits, with a reflective fallback for inaccessible call sites.",
          "On the first post of an event type, the bus resolves and sorts the matching handlers. Caffeine caches the resulting list. Repeated posts reuse that list, eliminating method discovery, hierarchy traversal, and sorting from the common dispatch path. Registration changes invalidate cached resolutions.",
        ],
      },
      {
        "id": "performance",
        "label": "Performance",
        "title": "Dispatch cost measured with JMH",
        "blocks": [
          "I used the Java Microbenchmark Harness to isolate the cost of event delivery. The baseline invokes the same counter increment in two ways, directly and through a warmed bus with one registered subscriber. The benchmark retains a subscriber in a field and reuses a single event instance throughout each trial.",
          {
            "benchmark": true,
          },
          "For this workload, routing the event added 19.40 nanoseconds per post. Handler execution is synchronous, so any additional work in a subscriber contributes directly to the time the publisher spends in ~post~.",
        ],
      },
      {
        "id": "api",
        "label": "Kotlin API",
        "title": "Handler priority and cancellation",
        "blocks": [
          "The ~Publish~ event implements ~Cancelable~ through Kotlin delegation. The validation handler runs first and rejects an empty artifact name. The publishing handler runs only for accepted events under the default policy. The audit handler explicitly receives canceled events.",
          {
            "caption": "Event Library 4.1.1",
            "language": "kotlin",
            "code":
              'import com.smushytaco.event_library.api.*\n\nclass Publish(val artifact: String) :\n    Event, Cancelable by Cancelable()\n\nclass ReleaseHandlers {\n    @EventHandler(priority = 20)\n    fun validate(event: Publish) {\n        if (event.artifact.isBlank()) event.markCanceled()\n    }\n\n    @EventHandler(priority = 10)\n    fun publish(event: Publish) {\n        println("Publishing " + event.artifact)\n    }\n\n    @EventHandler(runIfCanceled = true)\n    fun audit(event: Publish) {\n        println("Canceled: " + event.canceled)\n    }\n}\n\nfun main() {\n    val bus = Bus()\n    val handlers = ReleaseHandlers()\n    bus.subscribe(handlers)\n    bus.post(Publish("library.jar"))\n    bus.post(Publish(""))\n}',
          },
          {
            "caption": "Default cancellation policy",
            "language": "text",
            "code": "Publishing library.jar\nCanceled: false\nCanceled: true",
          },
          "The posting API supports three cancellation policies. ~RESPECT~ checks each handler’s opt-in flag, ~IGNORE~ continues delivery to all matches, and ~ENFORCE~ stops dispatch immediately. For an empty artifact name, the policy determines which handlers receive the canceled event.",
          {
            "example": true,
          },
        ],
      },
      {
        "id": "ide",
        "label": "IntelliJ plugin",
        "title": "Static analysis in IntelliJ IDEA",
        "blocks": [
          "The runtime supports exception handlers that accept an event, a throwable, or both. In the two-parameter form the event must precede the throwable. The JVM type system accepts either order, so a reversed signature can compile and still fail the bus’s registration checks.",
          {
            "caption": "Corrected exception handler",
            "language": "kotlin",
            "code":
              '@ExceptionHandler\nfun onFailure(event: Publish, cause: IOException) {\n    println(event.artifact + " failed: " + cause.message)\n}',
          },
          "I built Event Library Helper to detect these errors before execution. Three inspections analyze event parameters, exception signatures, and return types through IntelliJ’s Unified Abstract Syntax Tree. The plugin locates the corresponding source elements through PSI and implements separate Java and Kotlin edits for the parameter-swap fix.",
          "The plugin marks handlers as implicitly used so IntelliJ recognizes references that exist only through runtime dispatch.",
        ],
      },
      {
        "id": "lifecycle",
        "label": "Concurrency",
        "title": "Subscriber lifetime and concurrency",
        "blocks": [
          "The bus holds weak references to instance subscribers, allowing the JVM to collect a listener once the application releases it. Static subscriptions have a separate lifecycle. Registration changes are synchronized, and dispatch skips collected targets.",
          "The concurrency suite verifies that duplicate subscriptions of the same instance are idempotent and that stable subscribers continue receiving events while other threads subscribe and unsubscribe. Separate tests exercise exception dispatch under load. I published the runtime on Maven Central and the IDE plugin on JetBrains Marketplace.",
        ],
      },
    ],
    "references": [
      {
        "topic": "API and dispatch implementation",
        "files": [
          [
            "Bus.kt",
            "https://github.com/SmushyTaco/Event-Library/blob/9a90c1d062f2129095c30a11152ba0ae2ecea527/src/main/kotlin/com/smushytaco/event_library/api/Bus.kt",
          ],
          [
            "EventHandler.kt",
            "https://github.com/SmushyTaco/Event-Library/blob/9a90c1d062f2129095c30a11152ba0ae2ecea527/src/main/kotlin/com/smushytaco/event_library/api/EventHandler.kt",
          ],
          [
            "EventManager.kt",
            "https://github.com/SmushyTaco/Event-Library/blob/9a90c1d062f2129095c30a11152ba0ae2ecea527/src/main/kotlin/com/smushytaco/event_library/internal/EventManager.kt",
          ],
        ],
      },
      {
        "topic": "Cancellation policies",
        "files": [
          [
            "EventManager.kt",
            "https://github.com/SmushyTaco/Event-Library/blob/9a90c1d062f2129095c30a11152ba0ae2ecea527/src/main/kotlin/com/smushytaco/event_library/internal/EventManager.kt#L888-L935",
          ],
          [
            "CancelMode.kt",
            "https://github.com/SmushyTaco/Event-Library/blob/9a90c1d062f2129095c30a11152ba0ae2ecea527/src/main/kotlin/com/smushytaco/event_library/api/CancelMode.kt",
          ],
          [
            "CancelModeTest.kt",
            "https://github.com/SmushyTaco/Event-Library/blob/9a90c1d062f2129095c30a11152ba0ae2ecea527/src/test/kotlin/com/smushytaco/event_library/CancelModeTest.kt",
          ],
        ],
      },
      {
        "topic": "IntelliJ inspections and quick fixes",
        "files": [
          [
            "EventLibraryExceptionHandlerSignatureInspection.kt",
            "https://github.com/SmushyTaco/Event-Library-Plugin/blob/1a1b6a376571131b82cd5443e5f1ea16d20578ba/src/main/kotlin/com/smushytaco/event_library_plugin/inspections/EventLibraryExceptionHandlerSignatureInspection.kt",
          ],
          [
            "SwapExceptionHandlerParametersFix.kt",
            "https://github.com/SmushyTaco/Event-Library-Plugin/blob/1a1b6a376571131b82cd5443e5f1ea16d20578ba/src/main/kotlin/com/smushytaco/event_library_plugin/quickfixes/SwapExceptionHandlerParametersFix.kt",
          ],
          [
            "EventLibraryReturnTypeInspection.kt",
            "https://github.com/SmushyTaco/Event-Library-Plugin/blob/1a1b6a376571131b82cd5443e5f1ea16d20578ba/src/main/kotlin/com/smushytaco/event_library_plugin/inspections/EventLibraryReturnTypeInspection.kt",
          ],
        ],
      },
      {
        "topic": "Concurrency and JMH benchmarks",
        "files": [
          [
            "ConcurrencyTest.kt",
            "https://github.com/SmushyTaco/Event-Library/blob/9a90c1d062f2129095c30a11152ba0ae2ecea527/src/test/kotlin/com/smushytaco/event_library/ConcurrencyTest.kt",
          ],
          [
            "ExceptionHandlerTest.kt",
            "https://github.com/SmushyTaco/Event-Library/blob/9a90c1d062f2129095c30a11152ba0ae2ecea527/src/test/kotlin/com/smushytaco/event_library/ExceptionHandlerTest.kt",
          ],
          [
            "PostScalingBenchmark.kt",
            "https://github.com/SmushyTaco/Event-Library/blob/9a90c1d062f2129095c30a11152ba0ae2ecea527/src/jmh/kotlin/com/smushytacco/event_library/PostScalingBenchmark.kt",
          ],
          [
            "BaselinePostBenchmark.kt",
            "https://github.com/SmushyTaco/Event-Library/blob/9a90c1d062f2129095c30a11152ba0ae2ecea527/src/jmh/kotlin/com/smushytacco/event_library/BaselinePostBenchmark.kt",
          ],
          [
            "JMH results",
            "https://github.com/SmushyTaco/Event-Library/blob/9a90c1d062f2129095c30a11152ba0ae2ecea527/benchmarks/results/results-2025-12-11.json",
          ],
        ],
      },
    ],
  },
  "embedded-postgres": {
    "kind": "Open-source library fork",
    "stack": [
      "Java 25",
      "JVM",
      "PostgreSQL",
      "SQL",
      "JDBC",
      "Flyway",
      "Liquibase",
      "JUnit 6",
      "SLF4J",
      "Gradle",
      "Gradle Kotlin DSL",
      "Dokka",
      "GitHub Actions",
    ],
    "related": [
      "Car-Shop",
      "PostgreSQL integration in Car Shop",
    ],
    "intro":
      "Embedded Postgres is a Java library that starts a native PostgreSQL server inside an application’s lifecycle. My fork of Zonky’s project adds explicit control over shared server lifetimes, cleanup after failed startup, and recovery of abandoned data directories.",
    "chapters": [
      {
        "id": "scope",
        "label": "Scope of the fork",
        "title": "PostgreSQL process management",
        "blocks": [
          "The upstream library launches PostgreSQL as a local process and exposes JDBC connections without requiring a separately provisioned database service. It supports direct server startup and a prepared database mode that creates isolated databases from a reusable template.",
          "My work focused on the resources shared by those isolated databases. Preparing a template can involve starting the server and applying a complete Flyway or Liquibase migration history. Sharing that work across tests reduces repeated setup, but the clients can finish in any order. If a provider shuts the server down when its own tests finish, other tests can lose their connections.",
        ],
      },
      {
        "id": "ownership",
        "label": "Cluster ownership",
        "title": "Reference counting and retention",
        "blocks": [
          "I implemented a cluster manager that tracks active provider handles. A provider represents one client’s access to a prepared cluster. The manager reuses a compatible cluster when another client requests the same preparation, server configuration, and retention policy.",
          "Each handle releases its reference exactly once. Subsequent calls to ~close()~ leave the reference count unchanged, and a closed handle rejects new database requests. The retention policy determines what happens when the count reaches zero.",
          {
            "example": true,
          },
          "~CLOSE_ON_LAST_RELEASE~ shuts down the cluster as soon as its final handle closes. ~KEEP_UNTIL_CLOSE_ALL~ keeps the prepared cluster available between test classes. An explicit ~PreparedDbProvider.closeAll()~ ends that reuse window and invalidates the outstanding handles.",
        ],
      },
      {
        "id": "api",
        "label": "Java API",
        "title": "Scoped access to a prepared database",
        "blocks": [
          "The provider implements ~AutoCloseable~, so Java’s try-with-resources statement defines the lifetime of a handle. In this example, the preparer initializes the schema in the template. Each call to ~createDataSource()~ provisions a separate database from that template.",
          {
            "caption": "Prepared database lifecycle",
            "language": "java",
            "code":
              'DatabasePreparer schema = source -> {\n    try (var c = source.getConnection();\n         var s = c.createStatement()) {\n        s.execute("CREATE TABLE orders (id int PRIMARY KEY)");\n    }\n};\n\nvar policy = ClusterRetentionPolicy.CLOSE_ON_LAST_RELEASE;\ntry (var provider = PreparedDbProvider.forPreparer(schema, policy)) {\n    var first = provider.createDataSource();\n    var second = provider.createDataSource();\n    // Both databases contain the schema and have independent rows.\n}',
          },
          "In an isolation test, inserting the same primary key into both copies succeeds because each database has its own rows. The server remains available until the last compatible provider closes. JUnit 6 extensions expose prepared databases and single-instance servers to test classes.",
        ],
      },
      {
        "id": "cleanup",
        "label": "Failure recovery",
        "title": "Failed initialization and stale data",
        "blocks": [
          "A template migration can throw after PostgreSQL starts and before the caller receives a provider. I added a cleanup path that closes the new server and propagates the preparation error. If shutdown also fails, the original exception retains the cleanup failure as a suppressed exception.",
          "An interrupted JVM can also leave a data directory without its original lock file. I added a persistent ownership marker alongside managed directories. Cleanup verifies the recorded location, age, and lock state before removing stale data. This lets a later process identify directories managed by the library even when the lock file is missing.",
        ],
      },
      {
        "id": "verification",
        "label": "Tests and adoption",
        "title": "Lifecycle tests and application integration",
        "blocks": [
          "I tested cluster reuse by counting template preparations across provider acquisitions. Two overlapping providers trigger one preparation. After the last release, a third acquisition triggers a second preparation under the immediate shutdown policy. With retention enabled, the count stays at one until global shutdown.",
          "I migrated the build to Gradle Kotlin DSL and published the Java 25 fork on Maven Central. Car Shop uses version 4.0.1 through the direct server API. A Spring bean owns that instance for the lifetime of the application.",
        ],
      },
    ],
    "references": [
      {
        "topic": "Database preparation",
        "files": [
          [
            "PreparedDbProvider.java",
            "https://github.com/SmushyTaco/embedded-postgres/blob/6d4db51637d312f982c1ee6ad8e79b32d268ceb4/src/main/java/com/smushytaco/postgres/embedded/PreparedDbProvider.java",
          ],
          [
            "FlywayPreparer.java",
            "https://github.com/SmushyTaco/embedded-postgres/blob/6d4db51637d312f982c1ee6ad8e79b32d268ceb4/src/main/java/com/smushytaco/postgres/embedded/FlywayPreparer.java",
          ],
          [
            "LiquibasePreparer.java",
            "https://github.com/SmushyTaco/embedded-postgres/blob/6d4db51637d312f982c1ee6ad8e79b32d268ceb4/src/main/java/com/smushytaco/postgres/embedded/LiquibasePreparer.java",
          ],
        ],
      },
      {
        "topic": "Reference counting and retention",
        "files": [
          [
            "ClusterRetentionPolicy.java",
            "https://github.com/SmushyTaco/embedded-postgres/blob/6d4db51637d312f982c1ee6ad8e79b32d268ceb4/src/main/java/com/smushytaco/postgres/embedded/ClusterRetentionPolicy.java",
          ],
          [
            "PreparedDbProvider.java",
            "https://github.com/SmushyTaco/embedded-postgres/blob/6d4db51637d312f982c1ee6ad8e79b32d268ceb4/src/main/java/com/smushytaco/postgres/embedded/PreparedDbProvider.java#L216-L336",
          ],
          [
            "PreparedDbProviderLifecycleTest.java",
            "https://github.com/SmushyTaco/embedded-postgres/blob/6d4db51637d312f982c1ee6ad8e79b32d268ceb4/src/test/java/com/smushytaco/postgres/embedded/PreparedDbProviderLifecycleTest.java",
          ],
        ],
      },
      {
        "topic": "Startup and directory cleanup",
        "files": [
          [
            "EmbeddedPostgres.java",
            "https://github.com/SmushyTaco/embedded-postgres/blob/6d4db51637d312f982c1ee6ad8e79b32d268ceb4/src/main/java/com/smushytaco/postgres/embedded/EmbeddedPostgres.java#L443-L515",
          ],
          [
            "PreparedDbProviderFailureCleanupTest.java",
            "https://github.com/SmushyTaco/embedded-postgres/blob/6d4db51637d312f982c1ee6ad8e79b32d268ceb4/src/test/java/com/smushytaco/postgres/embedded/PreparedDbProviderFailureCleanupTest.java",
          ],
          [
            "EmbeddedPostgresCleanupBehaviorTest.java",
            "https://github.com/SmushyTaco/embedded-postgres/blob/6d4db51637d312f982c1ee6ad8e79b32d268ceb4/src/test/java/com/smushytaco/postgres/embedded/EmbeddedPostgresCleanupBehaviorTest.java",
          ],
        ],
      },
      {
        "topic": "JUnit and Spring integration",
        "files": [
          [
            "EmbeddedPostgresShutdownHookTest.java",
            "https://github.com/SmushyTaco/embedded-postgres/blob/6d4db51637d312f982c1ee6ad8e79b32d268ceb4/src/test/java/com/smushytaco/postgres/embedded/EmbeddedPostgresShutdownHookTest.java",
          ],
          [
            "PreparedDbExtension.java",
            "https://github.com/SmushyTaco/embedded-postgres/blob/6d4db51637d312f982c1ee6ad8e79b32d268ceb4/src/main/java/com/smushytaco/postgres/junit/PreparedDbExtension.java",
          ],
          [
            "DatabaseConfiguration.java",
            "https://github.com/SmushyTaco/Car-Shop/blob/46df82f91ea6bcccab0721a77303e98c77f16ee8/src/main/java/com/smushytaco/car_shop/configuration/DatabaseConfiguration.java",
          ],
        ],
      },
    ],
  },
  "lwjgl3-gradle-plugin": {
    "kind": "Gradle plugin",
    "stack": [
      "Kotlin",
      "JVM",
      "Gradle",
      "Gradle Kotlin DSL",
      "Maven Resolver",
      "LWJGL",
      "SLF4J",
      "Gradle TestKit",
      "kotlin.test",
      "Dokka",
      "GitHub Actions",
    ],
    "intro":
      "LWJGL3 Gradle Plugin resolves Java bindings and platform-specific native libraries for the Lightweight Java Game Library. I built a Kotlin DSL and a code generator that translate module selections into Gradle dependencies for a host machine or a set of distribution targets.",
    "chapters": [
      {
        "id": "architecture",
        "label": "Dependency model",
        "title": "Compile and runtime dependencies",
        "blocks": [
          "LWJGL exposes native graphics, audio, and asset-processing libraries through Java APIs. For a module such as Assimp, Java compilation requires the bindings JAR. Loading the library at runtime also requires a binary compiled for the target operating system and processor.",
          "The published binaries vary by module and release. A build that requests the same list of native artifacts for every module can reference files that were never published. I split resolution into two stages. A generator records the combinations available in Maven Central, and the Gradle plugin uses that catalog to select dependencies for a particular build.",
        ],
      },
      {
        "id": "dsl",
        "label": "Kotlin DSL",
        "title": "Module selection and expansion",
        "blocks": [
          "The extension accepts individual modules and presets. It expands each preset, removes duplicates, adds the LWJGL core module if necessary, and checks the first supported version for each module. Java dependencies and native artifacts can be assigned to separate Gradle configurations.",
          {
            "caption":
              "build.gradle.kts · Assimp bindings and native dependencies",
            "language": "kotlin",
            "code":
              'import com.smushytaco.lwjgl_gradle.Module\n\nplugins {\n    java\n    id("com.smushytaco.lwjgl3") version "1.0.3"\n}\n\nrepositories {\n    mavenCentral()\n}\n\nlwjgl {\n    version = "3.3.5"\n    implementation(Module.ASSIMP)\n}',
          },
          "On Windows x64 this declaration resolves four files. Both modules contribute a Java binding and a Windows native artifact. The same build script on an ARM64 Mac retains the two Java JARs and selects the macOS ARM64 variants.",
          {
            "caption": "Resolved runtime classpath · Windows x64",
            "language": "text",
            "code":
              "lwjgl-3.3.5.jar\nlwjgl-3.3.5-natives-windows.jar\nlwjgl-assimp-3.3.5.jar\nlwjgl-assimp-3.3.5-natives-windows.jar",
          },
        ],
      },
      {
        "id": "targets",
        "label": "Platform selection",
        "title": "Host detection and cross-platform builds",
        "blocks": [
          "I combined Gradle providers for ~os.name~ and ~os.arch~ to identify the host. The resolver normalizes equivalent architecture names such as ~aarch64~ and ~arm64~ and maps them to LWJGL’s artifact classifiers. A classifier is the suffix that distinguishes native builds of the same module and version.",
          {
            "example": true,
          },
          "Explicit platform lists allow a single build machine to resolve dependencies for multiple distribution targets. The plugin intersects that list with the native artifacts recorded for each module, so the target set can differ across dependencies in the same build.",
        ],
      },
      {
        "id": "generation",
        "label": "Code generation",
        "title": "Generating the compatibility catalog",
        "blocks": [
          "The generator reads LWJGL’s bill of materials, includes legacy modules, and uses Maven Resolver to discover published versions and verify native artifacts. It emits Kotlin source that ships with the plugin. Consumer builds can select coordinates locally without repeating the discovery process.",
          "The generated catalog covers 51 modules, 21 versions, and 11 native classifiers. It records 4,393 published combinations. The catalog establishes which artifacts are available, while runtime compatibility still requires testing on the target platforms.",
        ],
      },
      {
        "id": "validation",
        "label": "Versioning and tests",
        "title": "Version boundaries and resolution tests",
        "blocks": [
          "For an LWJGL release newer than the catalog, the resolver uses the latest known native mapping while preserving the requested dependency version. This permits early adoption of a release, with the limitation that newly introduced or discontinued binaries require a catalog refresh.",
          "Gradle TestKit tests apply the plugin to sample builds and inspect resolved filenames. They cover automatic core inclusion, Assimp artifacts across multiple platforms, and snapshot resolution. The optional snapshot repository is restricted to snapshots in the ~org.lwjgl~ group.",
        ],
      },
    ],
    "references": [
      {
        "topic": "Extension and presets",
        "files": [
          [
            "LwjglPlugin.kt",
            "https://github.com/SmushyTaco/lwjgl3-gradle-plugin/blob/48b15b271cdf7d902abf803eceb6c82961762550/plugin/src/main/kotlin/com/smushytaco/lwjgl_gradle/LwjglPlugin.kt",
          ],
          [
            "Preset.kt",
            "https://github.com/SmushyTaco/lwjgl3-gradle-plugin/blob/48b15b271cdf7d902abf803eceb6c82961762550/plugin/src/main/kotlin/com/smushytaco/lwjgl_gradle/Preset.kt",
          ],
          [
            "LwjglExtension.kt",
            "https://github.com/SmushyTaco/lwjgl3-gradle-plugin/blob/48b15b271cdf7d902abf803eceb6c82961762550/plugin/src/main/kotlin/com/smushytaco/lwjgl_gradle/LwjglExtension.kt",
          ],
        ],
      },
      {
        "topic": "Target selection",
        "files": [
          [
            "LwjglExtension.kt",
            "https://github.com/SmushyTaco/lwjgl3-gradle-plugin/blob/48b15b271cdf7d902abf803eceb6c82961762550/plugin/src/main/kotlin/com/smushytaco/lwjgl_gradle/LwjglExtension.kt",
          ],
          [
            "LwjglPluginFunctionalTest.kt",
            "https://github.com/SmushyTaco/lwjgl3-gradle-plugin/blob/48b15b271cdf7d902abf803eceb6c82961762550/plugin/src/test/kotlin/com/smushytaco/lwjgl_gradle/LwjglPluginFunctionalTest.kt",
          ],
        ],
      },
      {
        "topic": "Metadata generator and catalog",
        "files": [
          [
            "Codegen.kt",
            "https://github.com/SmushyTaco/lwjgl3-gradle-plugin/blob/48b15b271cdf7d902abf803eceb6c82961762550/codegen/src/main/kotlin/com/smushytaco/codegen/Codegen.kt",
          ],
          [
            "Module.kt",
            "https://github.com/SmushyTaco/lwjgl3-gradle-plugin/blob/48b15b271cdf7d902abf803eceb6c82961762550/plugin/src/main/kotlin/com/smushytaco/lwjgl_gradle/Module.kt",
          ],
        ],
      },
      {
        "topic": "Dependency resolution tests",
        "files": [
          [
            "LwjglExtension.kt",
            "https://github.com/SmushyTaco/lwjgl3-gradle-plugin/blob/48b15b271cdf7d902abf803eceb6c82961762550/plugin/src/main/kotlin/com/smushytaco/lwjgl_gradle/LwjglExtension.kt#L323-L350",
          ],
          [
            "LwjglPluginFunctionalTest.kt",
            "https://github.com/SmushyTaco/lwjgl3-gradle-plugin/blob/48b15b271cdf7d902abf803eceb6c82961762550/plugin/src/test/kotlin/com/smushytaco/lwjgl_gradle/LwjglPluginFunctionalTest.kt",
          ],
        ],
      },
    ],
  },
  "Car-Shop": {
    "kind": "Full-stack web application",
    "stack": [
      "Java",
      "JVM",
      "Spring Boot",
      "Spring MVC",
      "Spring Data JPA",
      "JPA",
      "PostgreSQL",
      "Embedded Postgres",
      "SQL",
      "JDBC",
      "jOOQ",
      "Thymeleaf",
      "Bootstrap",
      "TypeScript",
      "Node.js",
      "npm",
      "Manifold",
      "Jakarta Validation",
      "AspectJ",
      "SLF4J",
      "Log4j 2",
      "JUnit",
      "Mockito",
      "Gradle",
      "Gradle Kotlin DSL",
    ],
    "related": [
      "embedded-postgres",
      "Inside the Embedded Postgres fork",
    ],
    "intro":
      "Car Shop is a full-stack inventory management application for automotive parts and assembled products. I built the application with Spring Boot, Spring Data JPA, PostgreSQL, Thymeleaf, and TypeScript. It tracks component sourcing, product composition, assembly, and sales.",
    "chapters": [
      {
        "id": "model",
        "label": "Data model",
        "title": "Inventory and product composition",
        "blocks": [
          "The domain model distinguishes individual parts from finished products. A part carries a price, stock count, and minimum and maximum inventory levels. In-house parts have an internal part number, while outsourced parts identify their supplier. I mapped both subtypes to a single table through JPA inheritance so shared queries can operate on the base ~Part~ entity.",
          "Products and parts have a bidirectional many-to-many relationship. A component can appear in several products, and each product can contain a set of components. Membership represents one unit of a given part per finished product. The current schema has no separate quantity field on the association.",
        ],
      },
      {
        "id": "persistence",
        "label": "Service layer",
        "title": "Transactional relationship updates",
        "blocks": [
          "Spring MVC controllers bind the form data and pass product and part identifiers to the service layer. I used repository queries that load each entity with its corresponding collection. The association service updates both sides of the relationship in a single transaction, keeping the Java objects consistent with the change persisted by JPA.",
          {
            "caption": "ProductServiceImpl.java · association update",
            "language": "java",
            "code":
              "product.parts.add(part);\npart.products.add(product);\nproductRepository.save(product);",
          },
          "The service also evaluates whether a candidate component fits within the product’s selling price. It sums the prices of existing parts, adds the candidate price, and compares that total with the product price. The controller passes the result to Thymeleaf to determine whether the form offers the association.",
        ],
      },
      {
        "id": "pricing",
        "label": "Pricing rule",
        "title": "Component cost validation",
        "blocks": [
          "For a product priced at $250 with $180 in existing components, the maximum additional component cost is $70. The comparison accepts equality. A component priced at $85 exceeds the remaining amount by $15 and removes the Add action for that candidate.",
          {
            "example": true,
          },
          "The rule checks component costs only. Labor and overhead are outside the application’s pricing model.",
        ],
      },
      {
        "id": "inventory",
        "label": "Stock accounting",
        "title": "Assembly and purchase accounting",
        "blocks": [
          "The product controller calculates the increase in finished inventory from the submitted quantity and the stored quantity. A positive increase consumes that number of units from every associated part. A purchase decrements finished inventory only, because the application has already deducted the components during assembly.",
          {
            "caption":
              "Sample inventory · one spoiler and one mounting set per kit",
            "rows": [
              [
                "Before assembly",
                "10",
                "10",
                "0",
              ],
              [
                "After assembling three",
                "7",
                "7",
                "3",
              ],
              [
                "After selling one",
                "7",
                "7",
                "2",
              ],
            ],
          },
          "This distinction prevents the purchase operation from charging inventory twice for the same components.",
        ],
      },
      {
        "id": "database",
        "label": "Database lifecycle",
        "title": "PostgreSQL and Spring configuration",
        "blocks": [
          "I integrated my Embedded Postgres fork through a Spring configuration class. The application starts a native PostgreSQL server, takes the assigned port from the running instance, and uses jOOQ to query ~pg_database~ before creating the application database if necessary.",
          "A configured ~PGSimpleDataSource~ supplies JDBC connections to the persistence layer. Spring calls ~close()~ on the server bean during shutdown. Port selection, data directory, and cleanup behavior are configurable through application properties.",
        ],
      },
      {
        "id": "frontend",
        "label": "Web layer and tests",
        "title": "Rendering, build integration, and tests",
        "blocks": [
          "Thymeleaf renders the three searchable inventory lists and the component association form. TypeScript preserves filters between searches and updates the theme when the operating system preference changes. I integrated TypeScript compilation into the Gradle build so the generated scripts ship with the Spring application.",
          "The test suite includes domain tests for parts and products, a Spring context startup check, and tests that use mocked repositories and services.",
        ],
      },
    ],
    "references": [
      {
        "topic": "Entity model and controllers",
        "files": [
          [
            "Part.java",
            "https://github.com/SmushyTaco/Car-Shop/blob/46df82f91ea6bcccab0721a77303e98c77f16ee8/src/main/java/com/smushytaco/car_shop/domain/Part.java",
          ],
          [
            "Product.java",
            "https://github.com/SmushyTaco/Car-Shop/blob/46df82f91ea6bcccab0721a77303e98c77f16ee8/src/main/java/com/smushytaco/car_shop/domain/Product.java",
          ],
          [
            "MainScreenController.java",
            "https://github.com/SmushyTaco/Car-Shop/blob/46df82f91ea6bcccab0721a77303e98c77f16ee8/src/main/java/com/smushytaco/car_shop/controller/MainScreenController.java",
          ],
        ],
      },
      {
        "topic": "Component price checks",
        "files": [
          [
            "ProductController.java",
            "https://github.com/SmushyTaco/Car-Shop/blob/46df82f91ea6bcccab0721a77303e98c77f16ee8/src/main/java/com/smushytaco/car_shop/controller/ProductController.java",
          ],
          [
            "ProductServiceImpl.java",
            "https://github.com/SmushyTaco/Car-Shop/blob/46df82f91ea6bcccab0721a77303e98c77f16ee8/src/main/java/com/smushytaco/car_shop/service/ProductServiceImpl.java",
          ],
          [
            "update-product-form.html",
            "https://github.com/SmushyTaco/Car-Shop/blob/46df82f91ea6bcccab0721a77303e98c77f16ee8/src/main/resources/templates/update-product-form.html",
          ],
        ],
      },
      {
        "topic": "Services and repositories",
        "files": [
          [
            "ProductServiceImpl.java",
            "https://github.com/SmushyTaco/Car-Shop/blob/46df82f91ea6bcccab0721a77303e98c77f16ee8/src/main/java/com/smushytaco/car_shop/service/ProductServiceImpl.java",
          ],
          [
            "PartRepository.java",
            "https://github.com/SmushyTaco/Car-Shop/blob/46df82f91ea6bcccab0721a77303e98c77f16ee8/src/main/java/com/smushytaco/car_shop/repository/PartRepository.java",
          ],
          [
            "ProductRepository.java",
            "https://github.com/SmushyTaco/Car-Shop/blob/46df82f91ea6bcccab0721a77303e98c77f16ee8/src/main/java/com/smushytaco/car_shop/repository/ProductRepository.java",
          ],
        ],
      },
      {
        "topic": "Database lifecycle and testing",
        "files": [
          [
            "DatabaseConfiguration.java",
            "https://github.com/SmushyTaco/Car-Shop/blob/46df82f91ea6bcccab0721a77303e98c77f16ee8/src/main/java/com/smushytaco/car_shop/configuration/DatabaseConfiguration.java",
          ],
          [
            "BootstrapData.java",
            "https://github.com/SmushyTaco/Car-Shop/blob/46df82f91ea6bcccab0721a77303e98c77f16ee8/src/main/java/com/smushytaco/car_shop/bootstrap/BootstrapData.java",
          ],
          [
            "DemoApplicationTests.java",
            "https://github.com/SmushyTaco/Car-Shop/blob/46df82f91ea6bcccab0721a77303e98c77f16ee8/src/test/java/com/smushytaco/car_shop/DemoApplicationTests.java",
          ],
        ],
      },
    ],
  },
  "dotenv": {
    "kind": "Gradle plugin",
    "stack": [
      "Kotlin",
      "JVM",
      "Gradle",
      "Gradle Kotlin DSL",
      "Dotenvy",
      "Gradle TestKit",
      "kotlin.test",
      "Dokka",
      "GitHub Actions",
    ],
    "related": [
      "Event-Library",
      "Event Library publishing integration",
    ],
    "intro":
      "Dotenv is a Kotlin Gradle plugin that exposes values from .env files through Gradle’s Provider API. I published separate plugins for settings and project scripts so builds can use the same configuration source during initialization, dependency management, and artifact publishing.",
    "chapters": [
      {
        "id": "integration",
        "label": "Publishing integration",
        "title": "Configuration across Gradle phases",
        "blocks": [
          "I use Dotenv in Event Library’s Maven Central publishing configuration. The settings script configures the Central Portal connection before Gradle evaluates the individual project scripts. The project build later loads a PGP key and uses its passphrase to sign publications.",
          "A project extension is unavailable during settings evaluation. I implemented ~Plugin<Settings>~ and ~Plugin<Project>~ adapters that register the same ~EnvExtension~ against their respective targets. Both adapters receive Gradle’s provider factory and the build root, so the filename and lookup semantics stay consistent across phases.",
          {
            "caption": "Event Library · settings.gradle.kts",
            "language": "kotlin",
            "code":
              'nmcpSettings {\n    centralPortal {\n        username = env.fetch("USERNAME_TOKEN").getOrElse("")\n        password = env.fetch("PASSWORD_TOKEN").getOrElse("")\n        publishingType = publishingStrategy\n    }\n}',
          },
          'The project script uses ~env.fetch("PASSPHRASE")~ inside its signing configuration. The repository contains an example file with the expected names and empty values. The actual credentials remain external to the committed build logic.',
        ],
      },
      {
        "id": "implementation",
        "label": "Provider implementation",
        "title": "Deferred reads through ValueSource",
        "blocks": [
          "The public API returns a ~Provider<String>~ for a variable name and an optional filename. The extension validates both arguments, resolves relative paths against the build root, and passes the file and variable name into a Gradle ~ValueSource~.",
          "The source reads and parses the file when Gradle requests the value. A missing file produces a provider with no value, leaving fallback behavior to the consumer. A syntax error raises a ~GradleException~ with the source path and the original parsing exception. This distinction keeps malformed configuration visible even when the consumer defines a default.",
        ],
      },
      {
        "id": "parsing",
        "label": "Parsing semantics",
        "title": "Interpolation and environment precedence",
        "blocks": [
          "I configured the parser for Dotenvy syntax, including quoted values and variable interpolation. File entries take precedence over matching system environment variables during parsing. Command substitution is disabled, so expanding a reference does not execute shell commands in the configuration file.",
          {
            "caption": ".env · dependent values",
            "language": "dotenv",
            "code": "BASE_URL=https://example.com\nAPI_URL=${BASE_URL}/api/v1",
          },
          "The parser resolves ~API_URL~ to ~https://example.com/api/v1~. The comparison below isolates file behavior with no ~API_URL~ supplied by the process environment.",
          {
            "example": true,
          },
        ],
      },
      {
        "id": "api",
        "label": "Task integration",
        "title": "Declaring a task input",
        "blocks": [
          "The following build registers the provider as a named task input. Gradle resolves the endpoint for the task, and the task reads that resolved input without retaining a reference to the project or manually reopening the file.",
          {
            "caption": "build.gradle.kts · configuration of a task input",
            "language": "kotlin",
            "code":
              'plugins {\n    id("com.smushytaco.dotenv") version "1.0.1"\n}\n\nval endpoint = env.fetch("API_URL").orElse("http://localhost:8080")\n\ntasks.register("showEndpoint") {\n    inputs.property("endpoint", endpoint)\n    doLast {\n        println(inputs.properties["endpoint"])\n    }\n}',
          },
        ],
      },
      {
        "id": "testing",
        "label": "Functional testing",
        "title": "Configuration cache behavior",
        "blocks": [
          "I wrote nine functional tests using Gradle TestKit. The tests run builds against temporary projects and verify both plugin entry points, custom paths, provider defaults, and variable interpolation.",
          "The cache tests cover two distinct conditions. Repeated runs with unchanged inputs can reuse the configuration cache. A separate test edits the source file between builds and verifies that the next run observes the revised value. Together they check that caching preserves the build’s dependency on external configuration.",
        ],
      },
    ],
    "references": [
      {
        "topic": "Settings and project plugins",
        "files": [
          [
            "DotenvPlugin.kt",
            "https://github.com/SmushyTaco/dotenv/blob/6ab2239236f7eb58a915f3fb2444af0c40b8b42e/src/main/kotlin/com/smushytaco/dotenv/DotenvPlugin.kt",
          ],
          [
            "DotenvSettingsPlugin.kt",
            "https://github.com/SmushyTaco/dotenv/blob/6ab2239236f7eb58a915f3fb2444af0c40b8b42e/src/main/kotlin/com/smushytaco/dotenv/DotenvSettingsPlugin.kt",
          ],
          [
            "settings.gradle.kts",
            "https://github.com/SmushyTaco/Event-Library/blob/9a90c1d062f2129095c30a11152ba0ae2ecea527/settings.gradle.kts",
          ],
        ],
      },
      {
        "topic": "Providers and paths",
        "files": [
          [
            "EnvExtension.kt",
            "https://github.com/SmushyTaco/dotenv/blob/6ab2239236f7eb58a915f3fb2444af0c40b8b42e/src/main/kotlin/com/smushytaco/dotenv/EnvExtension.kt",
          ],
          [
            "DotenvValueSource.kt",
            "https://github.com/SmushyTaco/dotenv/blob/6ab2239236f7eb58a915f3fb2444af0c40b8b42e/src/main/kotlin/com/smushytaco/dotenv/DotenvValueSource.kt",
          ],
        ],
      },
      {
        "topic": "Parser configuration",
        "files": [
          [
            "DotenvValueSource.kt",
            "https://github.com/SmushyTaco/dotenv/blob/6ab2239236f7eb58a915f3fb2444af0c40b8b42e/src/main/kotlin/com/smushytaco/dotenv/DotenvValueSource.kt",
          ],
        ],
      },
      {
        "topic": "Functional tests and publishing",
        "files": [
          [
            "DotenvPluginFunctionalTest.kt",
            "https://github.com/SmushyTaco/dotenv/blob/6ab2239236f7eb58a915f3fb2444af0c40b8b42e/src/test/kotlin/com/smushytaco/dotenv/DotenvPluginFunctionalTest.kt",
          ],
          [
            "build.gradle.kts",
            "https://github.com/SmushyTaco/Event-Library/blob/9a90c1d062f2129095c30a11152ba0ae2ecea527/build.gradle.kts",
          ],
        ],
      },
    ],
  },
  "properties": {
    "kind": "Gradle plugin",
    "stack": [
      "Kotlin",
      "JVM",
      "Gradle",
      "Gradle Kotlin DSL",
      "Java Properties",
      "Gradle TestKit",
      "kotlin.test",
      "Dokka",
      "GitHub Actions",
    ],
    "related": [
      "dotenv",
      "Variable interpolation in Dotenv",
    ],
    "intro":
      "Properties is a Kotlin Gradle plugin that reads named values from Java properties files. It exposes file-specific lookups through Gradle’s Provider API in settings and project scripts and preserves Java’s parsing rules.",
    "chapters": [
      {
        "id": "source",
        "label": "Configuration source",
        "title": "File lookup and Gradle property precedence",
        "blocks": [
          "Gradle’s project property API can draw a value from several sources, including command-line flags and user-level configuration. That precedence is useful for build overrides. A packaging task that inspects an application configuration file needs the value encoded in the file itself.",
          "I implemented ~props.fetch~ with an explicit filename parameter. The default source is ~gradle.properties~ in the build root. An absolute path selects a file directly, and a relative path resolves from the same root in every subproject. An identically named property in a subproject directory therefore cannot silently change the source of a shared lookup.",
        ],
      },
      {
        "id": "api",
        "label": "API and output",
        "title": "Isolating the packaged configuration",
        "blocks": [
          "The following build exposes the value of ~MODE~ from ~application.properties~ as a task input. The task reports the application configuration independently of Gradle’s project property with the same name.",
          {
            "caption": "application.properties",
            "language": "properties",
            "code": "MODE=development\nLOG_LEVEL=info",
          },
          {
            "caption": "build.gradle.kts · explicit configuration source",
            "language": "kotlin",
            "code":
              'plugins {\n    id("com.smushytaco.properties") version "1.0.1"\n}\n\nval mode = props.fetch("MODE", "application.properties").orElse("local")\n\ntasks.register("showMode") {\n    inputs.property("mode", mode)\n    doLast {\n        println(inputs.properties["mode"])\n    }\n}',
          },
          {
            "caption": "Gradle · conflicting project property",
            "language": "text",
            "code":
              "$ ./gradlew -q showMode\ndevelopment\n\n$ ./gradlew -q showMode -PMODE=production\ndevelopment",
          },
          "The second invocation sets the Gradle project property to ~production~. Both invocations report ~development~ because the input provider reads the named file. Editing the file changes the task’s input without requiring a change to the build script.",
        ],
      },
      {
        "id": "parser",
        "label": "Java compatibility",
        "title": "Duplicate keys and escaped characters",
        "blocks": [
          "I delegated parsing to ~java.util.Properties.load(InputStream)~. This preserves the JDK’s handling of separators, escaped spaces, continuation lines, and repeated keys. It also keeps the plugin consistent with applications that use the same Java API to read the packaged configuration.",
          {
            "caption": "PropertiesValueSource.kt · file access",
            "language": "kotlin",
            "code":
              "val properties = Properties()\nfile.inputStream().use { properties.load(it) }\nreturn properties.getProperty(parameters.name.get())",
          },
          "A duplicate key resolves to its last assignment. A missing key produces an absent provider, allowing the build to define the fallback. In the example, ~local~ comes from ~orElse~ in the task configuration.",
          {
            "example": true,
          },
        ],
      },
      {
        "id": "design",
        "label": "Plugin architecture",
        "title": "Shared implementation for two build phases",
        "blocks": [
          "I published a settings plugin and a project plugin. Both register ~PropsExtension~ with the target’s provider factory and root directory. The extension rejects blank keys and filenames before constructing a parameterized ~PropertiesValueSource~.",
          "The file and key are separate Gradle inputs to the value source. The extension can return a provider without opening the file during plugin application. A consuming task can map the result, define a fallback, or require a value when it executes.",
        ],
      },
      {
        "id": "testing",
        "label": "Functional tests",
        "title": "Testing the plugin inside Gradle",
        "blocks": [
          "I wrote ten TestKit tests that apply the plugins to Gradle settings and project scripts. They cover custom files in both phases, missing files and keys, duplicate assignments, and escaped spaces. The escape test checks that ~hello\\ world~ is read as ~hello world~.",
          "Two tests cover Gradle’s configuration cache. One runs the build twice with the same inputs and checks cache reuse. The other changes the value in a custom file between runs and verifies that the build reports the updated property.",
        ],
      },
    ],
    "references": [
      {
        "topic": "File selection",
        "files": [
          [
            "PropsExtension.kt",
            "https://github.com/SmushyTaco/properties/blob/85cf002d32a012e9370b2ecab6bf19ec55ad4c96/src/main/kotlin/com/smushytaco/properties/PropsExtension.kt",
          ],
          [
            "PropertiesPlugin.kt",
            "https://github.com/SmushyTaco/properties/blob/85cf002d32a012e9370b2ecab6bf19ec55ad4c96/src/main/kotlin/com/smushytaco/properties/PropertiesPlugin.kt",
          ],
        ],
      },
      {
        "topic": "Properties loader",
        "files": [
          [
            "PropertiesValueSource.kt",
            "https://github.com/SmushyTaco/properties/blob/85cf002d32a012e9370b2ecab6bf19ec55ad4c96/src/main/kotlin/com/smushytaco/properties/PropertiesValueSource.kt",
          ],
          [
            "PropertiesPluginFunctionalTest.kt",
            "https://github.com/SmushyTaco/properties/blob/85cf002d32a012e9370b2ecab6bf19ec55ad4c96/src/test/kotlin/com/smushytaco/properties/PropertiesPluginFunctionalTest.kt",
          ],
        ],
      },
      {
        "topic": "Settings and provider implementation",
        "files": [
          [
            "PropertiesSettingsPlugin.kt",
            "https://github.com/SmushyTaco/properties/blob/85cf002d32a012e9370b2ecab6bf19ec55ad4c96/src/main/kotlin/com/smushytaco/properties/PropertiesSettingsPlugin.kt",
          ],
          [
            "PropsExtension.kt",
            "https://github.com/SmushyTaco/properties/blob/85cf002d32a012e9370b2ecab6bf19ec55ad4c96/src/main/kotlin/com/smushytaco/properties/PropsExtension.kt",
          ],
          [
            "PropertiesValueSource.kt",
            "https://github.com/SmushyTaco/properties/blob/85cf002d32a012e9370b2ecab6bf19ec55ad4c96/src/main/kotlin/com/smushytaco/properties/PropertiesValueSource.kt",
          ],
        ],
      },
      {
        "topic": "Gradle TestKit",
        "files": [
          [
            "PropertiesPluginFunctionalTest.kt",
            "https://github.com/SmushyTaco/properties/blob/85cf002d32a012e9370b2ecab6bf19ec55ad4c96/src/test/kotlin/com/smushytaco/properties/PropertiesPluginFunctionalTest.kt",
          ],
        ],
      },
    ],
  },
};
