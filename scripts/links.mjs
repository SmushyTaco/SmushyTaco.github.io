// Check public links separately. Some hosts block automated requests.
import { readFileSync, writeFileSync } from "node:fs";
const urls = JSON.parse(readFileSync("reports/external-links.json", "utf8"));
const checked = [];
const pending = urls.slice();
await Promise.all(Array.from({ length: 3 }, async () => {
  while (pending.length) {
    const url = pending.shift();
    let status;
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(12000),
        redirect: "follow",
      });
      status = response.status;
      await response.body?.cancel();
    } catch (e) {
      status = e.cause?.code || e.name;
    }
    checked.push({ url, status });
  }
}));
writeFileSync("reports/links.json", JSON.stringify(checked, null, 2));
console.log(
  "External checks",
  checked.length,
  "HTTP 200",
  checked.filter((x) => x.status === 200).length,
);
const missing = checked.filter((x) => [404, 410].includes(x.status));
if (missing.length) {
  console.error(missing);
  process.exitCode = 1;
}
