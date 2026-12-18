// Compare the two startup paths with the same records, queries and Fuse release.
import { chromium } from "@playwright/test";
import Fuse from "fuse.js";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { gzipSync } from "node:zlib";
import assert from "node:assert/strict";
import { searchData } from "../src/search/data.ts";
import { options, limit } from "../src/search/options.ts";

const entries = JSON.parse(searchData);
const index = Fuse.createIndex(options.keys, entries);
const saved = JSON.stringify({ entries, index: index.toJSON() });
const queries = ["Kotlin", "Kotln", "C++", "JPEG XL", "AWS", "PostgresSQL", "Kotlin Gradle", "reflection", "Event Library", "resume"];
const assets = new Map([
  ["/", ["text/html", gzipSync("<!doctype html><title>Search benchmark</title>")]],
  ["/fuse.js", ["text/javascript", gzipSync(readFileSync(new URL("../node_modules/fuse.js/dist/fuse.min.mjs", import.meta.url)))]],
  ["/runtime", ["application/json", gzipSync(searchData)]],
  ["/prebuilt", ["application/json", gzipSync(saved)]],
]);
const server = createServer((req, res) => {
  const asset = assets.get(req.url);
  if (!asset) return res.writeHead(404).end();
  res.writeHead(200, {
    "Content-Type": asset[0], "Content-Encoding": "gzip",
    "Content-Length": asset[1].length, "Cache-Control": "no-store",
  }).end(asset[1]);
});
const browser = await chromium.launch({
  channel: process.env.PORTFOLIO_BROWSER || "chrome",
  args: ["--enable-precise-memory-info"],
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = "http://127.0.0.1:" + server.address().port;

async function sample(mode, mobile) {
  const page = await browser.newPage();
  try {
    await page.goto(origin);
    const cdp = await page.context().newCDPSession(page);
    if (mobile) {
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false, latency: 80, downloadThroughput: 200000, uploadThroughput: 100000,
      });
    }
    async function heap() {
      await cdp.send("HeapProfiler.collectGarbage");
      return (await cdp.send("Runtime.getHeapUsage")).usedSize;
    }
    const baseline = await heap();
    const run = await page.evaluate(async ({ mode, config, limit, queries }) => {
      config.tokenize = new RegExp(config.tokenize, "gu");
      const start = performance.now();
      const [{ default: Fuse }, bytes] = await Promise.all([
        import("/fuse.js"), fetch("/" + mode).then((r) => r.text()),
      ]);
      const loaded = performance.now();
      const data = JSON.parse(bytes);
      const engine = mode === "runtime" ? new Fuse(data, config)
        : new Fuse(data.entries, config, Fuse.parseIndex(data.index));
      const ready = performance.now();
      window.engine = engine; // Keep the search engine live for the heap measurement.
      const search = (q) => engine.search(q, { limit }).map(({ refIndex }) => refIndex);
      const first = search(queries[0]);
      const firstResult = performance.now() - start;
      const results = queries.map(search);
      const t = performance.now();
      for (let i = 0; i < 4; i++) queries.forEach(search);
      return { results, first, init: ready - loaded, firstResult, query: (performance.now() - t) / (4 * queries.length) };
    }, { mode, config: { ...options, tokenize: options.tokenize.source }, queries, limit });
    return { ...run, heapKiB: ((await heap()) - baseline) / 1024 };
  } finally {
    await page.close();
  }
}

try {
  console.log(entries.length, "entries. Gzip bytes", Object.fromEntries([...assets].slice(1).map(([key, [, body]]) => [key, body.length])));
  const stats = [];
  let reference;
  for (const mobile of [false, true]) {
    const runs = { runtime: [], prebuilt: [] };
    for (let i = 0; i < 8; i++) {
      const modes = Object.keys(runs);
      if (i % 2) modes.reverse();
      for (const mode of modes) {
        const { results, first, ...times } = await sample(mode, mobile);
        reference ??= results;
        assert.deepEqual(results, reference);
        assert.deepEqual(first, reference[0]);
        runs[mode].push(times);
      }
    }
    for (const [mode, samples] of Object.entries(runs)) {
      const median = (key) => {
        const values = samples.map((s) => s[key]).sort((a, b) => a - b);
        return +((values[3] + values[4]) / 2).toFixed(2);
      };
      stats.push({ profile: mobile ? "4x CPU, 1.6 Mbps" : "local", mode,
        initMs: median("init"), firstResultMs: median("firstResult"),
        queryMs: median("query"), heapKiB: median("heapKiB") });
    }
  }
  console.table(stats);
} finally {
  server.close();
  await browser.close();
}
