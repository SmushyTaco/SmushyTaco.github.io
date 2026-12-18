import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, resolve, sep } from "node:path";
import { gzipSync } from "node:zlib";
export const pages = [
  ...readFileSync("dist/sitemap-0.xml", "utf8").matchAll(/<loc>(.*?)<\/loc>/g),
].map((m) => new URL(m[1]).pathname);
export const channel = process.env.PORTFOLIO_BROWSER || "chrome";
export async function serve() {
  const root = resolve("dist");
  const server = createServer((req, res) => {
    let path;
    try {
      path = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    } catch {
      res.writeHead(400).end();
      return;
    }
    let file = resolve(root, "." + path);
    if (file !== root && !file.startsWith(root + sep)) {
      res.writeHead(403).end();
      return;
    }
    if (existsSync(file) && statSync(file).isDirectory()) {
      if (!path.endsWith("/")) {
        res.writeHead(301, { Location: path + "/" }).end();
        return;
      }
      file = resolve(file, "index.html");
    }
    if (!existsSync(file)) {
      res.statusCode = 404;
      file = resolve(root, "404.html");
    }
    const type = extname(file).slice(1);
    res.setHeader(
      "Content-Type",
      ({
        html: "text/html; charset=utf-8",
        css: "text/css",
        js: "text/javascript",
        json: "application/json",
        svg: "image/svg+xml",
        png: "image/png",
        webp: "image/webp",
        avif: "image/avif",
        jxl: "image/jxl",
        ico: "image/x-icon",
        pdf: "application/pdf",
        woff2: "font/woff2",
        xml: "application/xml",
        txt: "text/plain",
      })[type] || "application/octet-stream",
    );
    let data = readFileSync(file);
    if (
      ["html", "css", "js", "svg", "xml", "json"].includes(type) &&
      req.headers["accept-encoding"]?.includes("gzip")
    ) {
      data = gzipSync(data);
      res.setHeader("Content-Encoding", "gzip");
    }
    res.setHeader("Content-Length", data.length);
    res.end(data);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    origin: "http://127.0.0.1:" + server.address().port,
    stop: () => server.close(),
  };
}
