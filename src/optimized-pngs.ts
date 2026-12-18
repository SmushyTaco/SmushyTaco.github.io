import { parse, type DefaultTreeAdapterTypes } from "parse5";

function images(html: string) {
  const result: { src: string; picture: boolean }[] = [];
  function visit(node: DefaultTreeAdapterTypes.Node) {
    if ("tagName" in node && node.tagName === "img") {
      const src = node.attrs.find((a) => a.name === "src")?.value ?? "";
      const parent = node.parentNode;
      const picture = !!parent && "tagName" in parent && parent.tagName === "picture";
      result.push({ src, picture });
    }
    if ("childNodes" in node) node.childNodes.forEach(visit);
  }
  visit(parse(html));
  return result;
}

// RasterRank preserves img order. It can either change src (smaller PNG)
// or add a picture around the original fallback (smaller alternatives).
export function changedPngs(before: string, after: string, page: string, base: string) {
  const original = images(before);
  const optimized = images(after);
  if (original.length !== optimized.length) throw new Error(`Image count changed in ${page}`);
  const paths: string[] = [];
  for (const [i, { src, picture }] of original.entries()) {
    const next = optimized[i]!;
    if (src === next.src && picture === next.picture) continue;
    const url = new URL(src, "https://build.invalid" + base + page.split("/").map(encodeURIComponent).join("/"));
    const path = decodeURIComponent(url.pathname.slice(base.length));
    if (/\.png$/i.test(path)) paths.push(path);
  }
  return paths;
}
