import {
  AlignmentType, Document, ExternalHyperlink, LevelFormat, LineRuleType, Packer,
  Paragraph, Tab, TabStopType, TextRun, UnderlineType,
} from "docx";
import { ink, type Layout, lineWidth, linkColor, page, type Resume, type Run } from "./layout.ts";

const font = "Times New Roman";
const twips = (points: number) => Math.round(points * 20);

// Preserve the original Word theme's shaded title and section headings.
const headingInk = "0E0E0E";

function text(run: Run, color = ink) {
  const span = new TextRun({
    text: run.text, font, size: run.size * 2, bold: run.face === "bold", italics: run.face === "italic",
    color: run.url ? linkColor : color,
    ...(run.url && { underline: { type: UnderlineType.SINGLE } }),
  });
  return run.url ? new ExternalHyperlink({ link: run.url, children: [span] }) : span;
}

export function renderWord(data: Resume, paragraphs: Layout) {
  const indent = { left: twips(page.indent), hanging: twips(page.indent - 1) };
  const style = { run: { font, size: 23, color: ink } };
  const heading = (outlineLevel: number) => ({
    run: { ...style.run, bold: true },
    paragraph: { outlineLevel, keepNext: true, keepLines: true },
  });
  const children = paragraphs.map((row) => {
    const bullet = row.style === "ListBullet";
    const color = row.style === "Title" || row.style === "Heading1" ? headingInk : ink;
    const spans = row.runs.map((run) => text(run, color));
    if (row.right) spans.push(new TextRun({ children: [new Tab()] }), text(row.right));
    return new Paragraph({
      children: spans,
      style: row.style === "Summary" ? "Normal" : row.style,
      spacing: { before: twips(row.before), after: 0, line: twips(row.height), lineRule: LineRuleType.EXACT },
      widowControl: false,
      ...(row.centered && { alignment: AlignmentType.CENTER }),
      ...(bullet && { indent, numbering: { reference: "bullets", level: 0 } }),
      ...(row.right && { tabStops: [{ type: TabStopType.RIGHT, position: twips(lineWidth) }] }),
    });
  });
  const doc = new Document({
    creator: data.name, lastModifiedBy: data.name, title: data.name + " | " + data.role,
    styles: {
      default: { document: style, title: style, heading1: heading(0), heading2: heading(1) },
      paragraphStyles: [
        { id: "Normal", name: "Normal", ...style },
        { id: "ListBullet", name: "List Bullet", basedOn: "Normal", ...style },
      ],
    },
    numbering: { config: [{
      reference: "bullets",
      levels: [{
        level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT,
        style: { paragraph: { indent }, run: { font, size: 23 } },
      }],
    }] },
    sections: [{
      properties: {
        page: {
          size: { width: twips(page.width), height: twips(page.height) },
          margin: {
            top: twips(page.top), bottom: twips(page.bottom - 5),
            left: twips(page.margin), right: twips(page.margin),
          },
        },
      },
      children,
    }],
  });
  return Packer.toBuffer(doc);
}
