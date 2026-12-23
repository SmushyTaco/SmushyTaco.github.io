import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { renderPdf } from "./pdf.ts";
import { renderWord } from "./word.ts";
import { verifyPdf, verifyWord } from "./verify.ts";
import { general, resume, resumeFilename } from "../../src/resume.ts";

const all = process.argv.includes("--all");
const docs = new Map([[resumeFilename.slice(0, -4), general]]);

// The public build only renders the general PDF.
if (all) {
  const { default: variants } = await import("./variants.ts");
  for (const [key, selection] of Object.entries(variants)) {
    const stem = "Nikan-Radan-" + key + "-Resume";
    if (!/^[A-Za-z0-9]+(-[A-Za-z0-9]+)*$/.test(key) ||
        [...docs.keys()].some((s) => s.toLowerCase() === stem.toLowerCase())) {
      throw new Error("Invalid or duplicate résumé name: " + key);
    }
    docs.set(stem, resume(selection));
  }
}

// Stage the entire batch in memory. A failed render or check leaves existing files alone.
const files = new Map<string, Uint8Array>();
const folder = join("resume-local", "files");
for (const [stem, data] of docs) {
  try {
    const { pdf, paragraphs } = await renderPdf(data);
    await verifyPdf(pdf, paragraphs);
    if (all) {
      const word = await renderWord(data, paragraphs);
      verifyWord(word, paragraphs);
      files.set(join(folder, stem + ".pdf"), pdf);
      files.set(join(folder, stem + ".docx"), word);
    }
    if (data === general) files.set(join("public", resumeFilename), pdf);
    console.log(stem + ": one-page PDF, structure, text and links verified" + (all ? " + DOCX verified" : ""));
  } catch (cause) {
    throw new Error(stem + ": résumé generation failed. Existing documents were left unchanged.", { cause });
  }
}
if (all) mkdirSync(folder, { recursive: true });
for (const [path, bytes] of files) {
  if (!existsSync(path) || !readFileSync(path).equals(bytes)) writeFileSync(path, bytes);
}
