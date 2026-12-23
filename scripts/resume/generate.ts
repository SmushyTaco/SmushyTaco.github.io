import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { renderPdf } from "./pdf.ts";
import { renderWord } from "./word.ts";
import { verifyPdf, verifyWord } from "./verify.ts";
import { general, resume, resumeFilename, type Selection } from "../../src/resume.ts";

const local = "resume-local";
const all = process.argv.includes("--all");
const docs = new Map([[resumeFilename.slice(0, -4), general]]);

// The public build never imports a private variant or writes a Word file.
if (all) {
  const file = resolve(local, "variants.ts");
  if (!existsSync(file)) throw new Error("Create resume-local/variants.ts first (see README).");
  const variants: Record<string, Selection> = (await import(pathToFileURL(file).href)).default;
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
const folder = join(local, "files");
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
