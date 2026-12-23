import assert from "node:assert/strict";
import { test } from "node:test";
import { general } from "../../src/resume.ts";
import { renderPdf } from "./pdf.ts";
import { verifyPdf, verifyWord } from "./verify.ts";
import { renderWord } from "./word.ts";

test("PDF and editable Word preserve résumé text, structure and link destinations", async () => {
  const { pdf, paragraphs } = await renderPdf(general);
  const word = await renderWord(general, paragraphs);
  await verifyPdf(pdf, paragraphs);
  verifyWord(word, paragraphs);

  const changed = structuredClone(paragraphs);
  const link = changed.flatMap((row) => row.runs).find((run) => run.url);
  assert.ok(link);
  link.url = "https://example.org/";
  await assert.rejects(verifyPdf(pdf, changed), /PDF link mismatch/);
  assert.throws(() => verifyWord(word, changed), /Word link mismatch/);
  link.text = "Unexpected text";
  await assert.rejects(verifyPdf(pdf, changed), /PDF text/);
  assert.throws(() => verifyWord(word, changed), /Word text/);
});

test("reject overflowing content without truncating or shrinking text", async () => {
  await assert.rejects(renderPdf({ ...general, name: "N".repeat(100) }), /Line too wide/);
  await assert.rejects(renderPdf({ ...general, projects: [...general.projects, ...general.projects] }),
    /exceeds one page/);
});
