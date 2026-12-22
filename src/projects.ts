export const github = "https://github.com/SmushyTaco";
export const linkedin = "https://www.linkedin.com/in/nikan-radan/";
export const email = "business@nikanradan.com";
export const projects = [
  {
    name: "SiliconRandom",
    repo: "SiliconRandom",
    type: "Libraries",
    icon: "silicon",
    tags: ["Java", "Kotlin", "C"],
    summary:
      "A JVM library for x86-64 and ARM64 that lets apps request fresh entropy or use a hardware PRNG seeded by a TRNG.",
    links: [
      ["API documentation", "https://smushytaco.github.io/SiliconRandom/"],
      ["Security model", github + "/SiliconRandom/blob/HEAD/SECURITY.md"],
    ],
  },
  {
    name: "RasterRank",
    repo: "RasterRank",
    type: "Libraries",
    icon: "raster",
    tags: ["TypeScript", "C++", "Node.js"],
    summary:
      "An image optimization library and CLI that verify lossless encodings and rank them by file size.",
    links: [
      ["npm package", "https://www.npmjs.com/package/@rasterrank/core"],
      ["API documentation", "https://smushytaco.github.io/RasterRank/"],
    ],
  },
  {
    name: "APK Shelf",
    repo: "APK-Shelf",
    type: "Applications",
    icon: "layers",
    tags: ["Kotlin", "JavaFX", "SQLite"],
    summary:
      "A cross-platform desktop application and CLI for managing Android packages and device-specific releases.",
    links: [
      ["Desktop guide", github + "/APK-Shelf/blob/HEAD/docs/desktop.md"],
      ["CLI guide", github + "/APK-Shelf/blob/HEAD/docs/cli.md"],
    ],
  },
  {
    name: "Event Library",
    repo: "Event-Library",
    type: "Libraries",
    icon: "event",
    tags: ["Kotlin", "JVM", "IntelliJ"],
    summary:
      "A synchronous JVM event bus with cached dispatch and an IntelliJ plugin for static analysis.",
    links: [["IDE source", github + "/Event-Library-Plugin"], [
      "JetBrains Marketplace",
      "https://plugins.jetbrains.com/plugin/29413-event-library-helper",
    ], [
      "Maven Central",
      "https://central.sonatype.com/artifact/com.smushytaco/event-library",
    ]],
  },
  {
    name: "Embedded Postgres",
    repo: "embedded-postgres",
    type: "Libraries",
    icon: "db",
    tags: ["Java", "PostgreSQL", "JUnit"],
    summary:
      "A Java library fork with reference-counted PostgreSQL clusters and configurable shutdown policies.",
    links: [[
      "Maven Central",
      "https://central.sonatype.com/artifact/com.smushytaco/embedded-postgres",
    ], ["Upstream", "https://github.com/zonkyio/embedded-postgres"]],
  },
  {
    name: "LWJGL3 Gradle Plugin",
    repo: "lwjgl3-gradle-plugin",
    type: "Gradle plugins",
    icon: "cube",
    tags: ["Kotlin", "Gradle", "Maven Resolver"],
    summary:
      "A Gradle plugin that resolves LWJGL bindings and native libraries by version, operating system, and CPU.",
    links: [[
      "Gradle Plugin Portal",
      "https://plugins.gradle.org/plugin/com.smushytaco.lwjgl3",
    ]],
  },
  {
    name: "Car Shop",
    repo: "Car-Shop",
    type: "Applications",
    icon: "gear",
    tags: ["Java", "Spring Boot", "TypeScript"],
    summary:
      "A Spring Boot inventory application for managing parts, product assembly, and sales.",
    links: [["Database fork", github + "/embedded-postgres"]],
  },
  {
    name: "Dotenv",
    repo: "dotenv",
    type: "Gradle plugins",
    icon: "terminal",
    tags: ["Kotlin", "Gradle", "TestKit"],
    summary:
      "A Gradle plugin for lazy .env lookups in settings and project scripts.",
    links: [[
      "Gradle Plugin Portal",
      "https://plugins.gradle.org/plugin/com.smushytaco.dotenv",
    ]],
  },
  {
    name: "Properties",
    repo: "properties",
    type: "Gradle plugins",
    icon: "file",
    tags: ["Kotlin", "Gradle", "TestKit"],
    summary:
      "A Gradle plugin that reads a specific .properties file while preserving Java’s parsing rules.",
    links: [[
      "Gradle Plugin Portal",
      "https://plugins.gradle.org/plugin/com.smushytaco.properties",
    ]],
  },
] as const;

export type Project = (typeof projects)[number];
