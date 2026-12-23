import { buffer } from "node:stream/consumers";
import PDFDocument from "pdfkit";
import { ink, layout, linkColor, page, type Resume, type Run } from "./layout.ts";

const fonts = "node_modules/@expo-google-fonts/tinos/";
const roles = { Title: "H1", Heading1: "H2", Heading2: "H3", Summary: "P", Normal: "P" };

// Match the original unkerned Tinos metrics. PDFKit accepts a feature map, but
// @types/pdfkit only declares the older list of enabled features.
const textOptions: PDFKit.Mixins.TextOptions = {
  baseline: "alphabetic", lineBreak: false,
  features: { kern: false, liga: false, clig: false } as unknown as PDFKit.Mixins.OpenTypeFeatures[],
};

export async function renderPdf(data: Resume) {
  const doc = new PDFDocument({
    size: [page.width, page.height], margin: 0, pdfVersion: "1.7",
    tagged: true, lang: "en-US", displayTitle: true,
    font: fonts + "400Regular/Tinos_400Regular.ttf",
    info: {
      Title: data.name + " | " + data.role, Author: data.name,
      // Template creation date keeps the tracked PDF reproducible across builds.
      CreationDate: new Date("2026-12-22T12:00:00Z"),
    },
  });
  doc.registerFont("regular", fonts + "400Regular/Tinos_400Regular.ttf");
  doc.registerFont("bold", fonts + "700Bold/Tinos_700Bold.ttf");
  doc.registerFont("italic", fonts + "400Regular_Italic/Tinos_400Regular_Italic.ttf");
  function measure(run: Run) {
    return doc.font(run.face).fontSize(run.size).widthOfString(run.text, textOptions);
  }
  const paragraphs = layout(data, measure);
  const output = buffer(doc);
  const root = doc.struct("Document");
  doc.addStructure(root);

  function child(parent: PDFKit.PDFStructureElement, role: string) {
    const element = doc.struct(role);
    parent.add(element);
    return element;
  }

  function draw(parent: PDFKit.PDFStructureElement, role: string, run: Run, x: number, y: number) {
    const width = measure(run);
    const node = run.url ? child(parent, "Link") : parent;
    node.add(doc.markStructureContent(run.url ? "Link" : role));
    doc.fillColor("#" + (run.url ? linkColor : ink)).text(run.text, x, y, textOptions);
    doc.endMarkedContent();
    if (run.url) {
      // PDFKit treats primitive strings as PDF names. Contents must be a text
      // string, and structParent associates the annotation with this Link tag.
      const annotation = { Contents: Object(run.text), structParent: node };
      doc.link(x, y - run.size, width, run.size + 2, run.url, annotation);
      doc.markContent("Artifact");
      doc.lineWidth(.4).strokeColor("#" + linkColor).moveTo(x, y + 1.5).lineTo(x + width, y + 1.5).stroke();
      doc.endMarkedContent();
    }
    return x + width;
  }

  let y = page.top - 3;
  let list: PDFKit.PDFStructureElement | undefined;
  for (const row of paragraphs) {
    y += row.before;
    let parent: PDFKit.PDFStructureElement;
    let role: string;
    if (row.style === "ListBullet") {
      list ??= child(root, "L");
      const item = child(list, "LI");
      draw(child(item, "Lbl"), "Lbl", { text: "•", face: "regular", size: 11.5 }, page.margin + 1, y + row.height);
      role = "LBody";
      parent = child(item, role);
    } else {
      list = undefined;
      role = roles[row.style];
      parent = child(root, role);
    }
    for (const line of row.lines) {
      y += row.height;
      let x = line.x;
      for (const run of line.runs) x = draw(parent, role, run, x, y);
      if (row.right) draw(parent, role, row.right, page.width - page.margin - measure(row.right), y);
    }
  }
  root.end();
  doc.end();
  return { paragraphs, pdf: await output };
}
