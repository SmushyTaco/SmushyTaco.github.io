import { channel, pages, serve } from "./server.mjs";
import { chromium } from "@playwright/test";
import lighthouse from "lighthouse";
import fs from "node:fs";
import net from "node:net";
const { origin, stop } = await serve();
const candidate = net.createServer();
await new Promise((r) => candidate.listen(0, "127.0.0.1", r));
const port = candidate.address().port;
await new Promise((r) => candidate.close(r));
const browser = await chromium.launch({
  channel,
  args: ["--remote-debugging-port=" + port],
});
const report = {};
fs.mkdirSync("reports", { recursive: true });
try {
  const subset = process.argv.slice(2);
  for (const path of subset.length ? subset : pages) {
    if (!pages.includes(path)) throw Error("Unknown local route");
    const result = await lighthouse(origin + path, {
      port,
      hostname: "127.0.0.1",
      logLevel: "error",
      onlyCategories: ["accessibility", "best-practices", "performance", "seo"],
    });
    if (!result || result.lhr.runtimeError) {
      throw Error(result?.lhr.runtimeError?.message ?? "No Lighthouse report");
    }
    const { categories, audits } = result.lhr;
    const scores = Object.fromEntries(
      Object.entries(categories).map((
        [k, v],
      ) => [k, Math.round(v.score * 100)]),
    );
    const metrics = Object.fromEntries(
      [
        "largest-contentful-paint",
        "cumulative-layout-shift",
        "total-blocking-time",
        "total-byte-weight",
      ].map((k) => [k, audits[k].numericValue]),
    );
    const review = Object.values(audits).filter((a) =>
      a.score !== null && a.score < .90
    ).map((a) => a.id);
    report[path] = { scores, metrics, review };
    console.log(path, JSON.stringify(report[path]));
    fs.writeFileSync(
      "reports/lighthouse.json",
      JSON.stringify(report, null, 2),
    );
  }
} finally {
  await browser.close();
  stop();
}
