import assert from "node:assert/strict";
import { DOMParser } from "@xmldom/xmldom";
import { strFromU8, unzipSync } from "fflate";
import { getDocument, type PDFPageProxy } from "pdfjs-dist/legacy/build/pdf.mjs";
import type { Layout } from "./layout.ts";

function expected(paragraphs: Layout) {
  const runs = paragraphs.flatMap((row) => row.right ? [...row.runs, row.right] : row.runs);
  return {
    text: runs.map((r) => r.text).join(""),
    links: runs.filter((r) => r.url).map((r) => [r.text, r.url]),
  };
}

// Extractors can insert whitespace at tab stops and line wraps. Word supplies
// its own list labels, while PDF stores the bullet as a separate text item.
function normalize(text: string) {
  return text.replace(/[\s•]+/gu, "");
}

type Structure = Awaited<ReturnType<PDFPageProxy["getStructTree"]>>;

function checkTags(tree: Structure, paragraphs: Layout, ids: string[]) {
  const roles: string[] = [];
  const annotations: string[] = [];
  function visit(node: Structure) {
    roles.push(node.role);
    for (const child of node.children) {
      if ("role" in child) visit(child);
      else if (child.type === "annotation") {
        assert.equal(node.role, "Link");
        annotations.push(child.id);
      }
    }
  }
  visit(tree);
  const count = (role: string) => roles.filter((r) => r === role).length;
  assert.equal(count("Document"), 1);
  assert.equal(count("H1"), 1);
  assert.equal(count("H2"), paragraphs.filter((row) => row.style === "Heading1").length);
  assert.equal(count("H3"), paragraphs.filter((row) => row.style === "Heading2").length);
  const bullets = paragraphs.filter((row) => row.style === "ListBullet").length;
  for (const role of ["LI", "Lbl", "LBody"]) assert.equal(count(role), bullets, "Missing PDF list tags");
  assert.equal(count("Link"), ids.length);
  assert.deepEqual(annotations, ids.map((id) => "pdfjs_internal_id_" + id), "Untagged or reordered PDF links");
}

// The browser printout has its own layout. Both paths must fit the complete
// résumé on one page, while the generated PDF has a stricter structure contract.
export async function verifyPdf(bytes: Uint8Array, paragraphs?: Layout) {
  const task = getDocument({ data: new Uint8Array(bytes) });
  try {
    const pdf = await task.promise;
    assert.equal(pdf.numPages, 1, "Résumé must fit on one page");
    const page = await pdf.getPage(1);
    const text = (await page.getTextContent()).items.map((item) => "str" in item ? item.str : "").join("");
    if (!paragraphs) {
      assert.match(text, /Certifications/, "Printed résumé is missing its final section");
      return;
    }
    const source = expected(paragraphs);
    assert.equal(normalize(text), normalize(source.text), "PDF text is missing or out of order");
    const mark = await pdf.getMarkInfo();
    // PDF.js 6 returns a Map even though its declaration describes an object.
    assert.equal(mark instanceof Map ? mark.get("Marked") : mark?.Marked, true, "PDF must be tagged");
    const links = await page.getAnnotations();
    assert.deepEqual(links.map((a) => [a.contentsObj?.str, a.unsafeUrl]), source.links, "PDF link mismatch");
    checkTags(await page.getStructTree(), paragraphs, links.map((a) => a.id));
  } finally {
    await task.destroy();
  }
}

export function verifyWord(bytes: Uint8Array, paragraphs: Layout) {
  const files = unzipSync(bytes);
  function parse(name: string) {
    const file = files[name];
    assert.ok(file, "Missing " + name);
    return new DOMParser().parseFromString(strFromU8(file), "application/xml");
  }
  const document = parse("word/document.xml");
  const relationships = parse("word/_rels/document.xml.rels");
  const targets = new Map(Array.from(relationships.getElementsByTagName("Relationship"))
    .filter((rel) => rel.getAttribute("Type")?.endsWith("/hyperlink") && rel.getAttribute("TargetMode") === "External")
    .map((rel) => [rel.getAttribute("Id"), rel.getAttribute("Target")]));
  const source = expected(paragraphs);
  assert.equal(document.getElementsByTagName("w:tbl").length, 0, "Word résumé must be single-column text");
  const text = Array.from(document.getElementsByTagName("w:t"), (el) => el.textContent).join("");
  assert.equal(normalize(text), normalize(source.text), "Word text is missing or out of order");
  const links = Array.from(document.getElementsByTagName("w:hyperlink"),
    (el) => [el.textContent, targets.get(el.getAttribute("r:id"))]);
  assert.deepEqual(links, source.links, "Word link mismatch");
  const styles = Array.from(document.getElementsByTagName("w:pStyle"), (el) => el.getAttribute("w:val"));
  assert.deepEqual(styles, paragraphs.map((row) => row.style === "Summary" ? "Normal" : row.style));
  assert.equal(document.getElementsByTagName("w:numPr").length,
    paragraphs.filter((row) => row.style === "ListBullet").length, "Missing Word list formatting");
}
