import type { Project } from "./projects";

type Scenario = [
  option: string,
  values: string[],
  note: string,
  input?: string,
];
export const examples: Record<
  Project["icon"],
  { title: string; labels: string[]; choices: Scenario[] }
> = {
  silicon: {
    title: "Which instruction supplied each byte in a 32-byte request?",
    labels: ["RDSEED", "RDRAND", "Last active"],
    choices: [
      [
        "No stall",
        ["32 bytes", "0 bytes", "RDSEED"],
        "RDSEED supplies four 64-bit words. The generator never calls RDRAND.",
      ],
      [
        "Brief stall",
        ["24 bytes", "8 bytes", "RDSEED"],
        "RDSEED supplies the first word, then stalls. RDRAND supplies one word before RDSEED recovers and supplies the last two.",
      ],
      [
        "Longer stall",
        ["8 bytes", "24 bytes", "RDRAND"],
        "After the first word, RDSEED stalls twice. RDRAND supplies 8 bytes on the first miss and 16 on the second, completing the request.",
      ],
    ],
  },
  raster: {
    title: "Can an 8-bit channel preserve this 16-bit value?",
    labels: ["16-bit input", "Nearest 8-bit", "Restored"],
    choices: [
      [
        "Exact match",
        ["32,896", "128", "32,896"],
        "128 × 257 restores the original value. WebP can compete if every other channel also passes the test.",
      ],
      [
        "One step higher",
        ["32,897", "128", "32,896"],
        "The restored value is off by one. RasterRank rules out 8-bit encoding for the entire image.",
      ],
    ],
  },
  layers: {
    title: "Release identity by language split",
    labels: ["Phone", "Tablet", "Releases"],
    choices: [
      [
        "Same files",
        ["English", "English", "1"],
        "Both devices point to one release because every filename and digest matches.",
      ],
      [
        "Different splits",
        ["English", "French", "2"],
        "The tablet receives a French language split. Its fingerprint differs, so both releases stay in the library.",
      ],
    ],
  },
  event: {
    title: "Dispatch after a canceled publication",
    labels: ["Validate", "Publish", "Audit"],
    choices: [
      [
        "Respect",
        ["Cancels", "Skipped", "Runs"],
        "The audit handler opts in to receive canceled events.",
      ],
      [
        "Ignore",
        ["Cancels", "Runs", "Runs"],
        "The bus ignores the canceled flag and calls every matching handler.",
      ],
      [
        "Enforce",
        ["Cancels", "Skipped", "Skipped"],
        "Cancellation stops dispatch before the publish and audit handlers.",
      ],
    ],
  },
  db: {
    title: "Two providers share one server",
    labels: ["Both active", "One left", "None left"],
    choices: [
      [
        "Close on last release",
        ["Open", "Open", "Closed"],
        "The first provider releases its share while the other keeps working. The second release shuts down PostgreSQL.",
      ],
      [
        "Keep until closeAll",
        ["Open", "Open", "Idle"],
        "The idle cluster stays available until the suite calls closeAll().",
      ],
    ],
  },
  cube: {
    title: "Assimp 3.3.5",
    labels: ["Native library filename"],
    choices: [
      [
        "Linux ARM64",
        ["lwjgl-assimp-3.3.5-natives-linux-arm64.jar"],
        "Gradle adds the Linux library compiled for 64-bit ARM.",
      ],
      [
        "macOS ARM64",
        ["lwjgl-assimp-3.3.5-natives-macos-arm64.jar"],
        "The macOS ARM64 classifier selects the Apple silicon build.",
      ],
      [
        "Windows x64",
        ["lwjgl-assimp-3.3.5-natives-windows.jar"],
        "The default Windows classifier covers this x64 target.",
      ],
    ],
  },
  gear: {
    title: "Component costs · $250 selling price",
    labels: ["Parts total", "Balance", "Add action"],
    choices: [45, 70, 85].map((price): Scenario => {
      const spare = 250 - 180 - price;
      return [
        "$" + price + " part",
        [
          "$" + (180 + price),
          spare < 0 ? "−$" + (-spare) : "$" + spare,
          spare < 0 ? "Hidden" : "Shown",
        ],
        spare < 0
          ? "The candidate would push component costs above the selling price."
          : spare === 0
          ? "The price exactly covers the components, so the form still offers Add."
          : "The combined component cost is $25 below the selling price.",
      ];
    }),
  },
  terminal: {
    title: "Resolving API_URL",
    labels: ["Resolved task input"],
    choices: [
      [
        "Direct value",
        ["https://example.com"],
        "The plugin reads the requested key from the file.",
        "API_URL=https://example.com",
      ],
      [
        "Interpolation",
        ["https://example.com/api/v1"],
        "Dotenvy expands BASE_URL before the provider returns the URL.",
        "BASE_URL=https://example.com\nAPI_URL=${BASE_URL}/api/v1",
      ],
      [
        "Missing key",
        ["http://localhost:8080"],
        "API_URL is absent, so the build uses its orElse value.",
        "BASE_URL=https://example.com",
      ],
    ],
  },
  file: {
    title: "Reading MODE from application.properties",
    labels: ["Resolved task input"],
    choices: [
      [
        "One entry",
        ["development"],
        "The file supplies the value directly.",
        "MODE=development",
      ],
      [
        "Duplicate key",
        ["production"],
        "The later assignment replaces the earlier one.",
        "MODE=development\nMODE=production",
      ],
      [
        "Missing key",
        ["local"],
        "The build script supplies its default because the file contains no MODE entry.",
        "LOG_LEVEL=info",
      ],
    ],
  },
};
