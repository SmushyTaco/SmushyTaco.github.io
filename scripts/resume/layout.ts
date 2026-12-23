import type { general } from "../../src/resume.ts";

export type Resume = typeof general;
export const page = { width: 612, height: 792, margin: 41, top: 35, bottom: 35, indent: 15 };
export const lineWidth = page.width - 2 * page.margin;
export const ink = "111111";
export const linkColor = "152F4B";

export interface Run {
  text: string;
  face: "regular" | "bold" | "italic";
  size: number;
  url?: string;
}

interface Row {
  style: "Title" | "Heading1" | "Heading2" | "ListBullet" | "Normal" | "Summary";
  runs: Run[];
  right?: Run;
  centered?: boolean;
  gap?: number;
}

function run(text: string, face: Run["face"] = "regular", size = 11.5): Run {
  return { text, face, size };
}

function section(title: string): Row {
  return { style: "Heading1", runs: [run(title, "bold", 13)], centered: true, gap: 6 };
}

function rows(data: Resume): Row[] {
  const contacts = [run(data.location, "regular", 10.5)];
  for (const key of ["email", "site", "github", "linkedin"] as const) {
    const value = data[key];
    const label = value.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, "");
    contacts.push(run("  •  ", "regular", 10.5), {
      ...run(label, "regular", 10.5), url: key === "email" ? "mailto:" + value : value,
    });
  }
  const result: Row[] = [
    { style: "Title", runs: [run(data.name, "bold", 22)], centered: true },
    { style: "Normal", runs: contacts, centered: true, gap: 1 },
    section("Professional Summary"),
    { style: "Summary", runs: [run(data.summary)] },
    section("Technical Skills"),
  ];
  for (const { label, items } of data.skills) {
    result.push({ style: "Normal", runs: [run(label + "  ", "bold"), run(items)] });
  }
  result.push(section("Open-Source Software Engineering Projects"));
  for (const { name, url, tech, bullets } of data.projects) {
    result.push({
      style: "Heading2", runs: [{ ...run(name, "bold", 12), url }],
      right: run(tech, "italic", 11), gap: 4,
    });
    for (const text of bullets) result.push({ style: "ListBullet", runs: [run(text)] });
  }
  result.push(section("Education"));
  let previous = "";
  for (const { school, degree, date, specialization, gpa } of data.education) {
    if (school !== previous) {
      result.push({ style: "Normal", runs: [run(school, "bold")], gap: previous ? 2 : 0 });
      previous = school;
    }
    let title = degree;
    if (specialization) title += ", " + specialization;
    if (gpa) title += ", GPA " + gpa + "/4.0";
    result.push({ style: "Normal", runs: [run(title)], right: run(date) });
  }
  result.push(section("Certifications"), {
    style: "Normal", runs: [run(data.certifications.join("   •   "), "regular", 11)], centered: true,
  });
  return result;
}

type Measure = (run: Run) => number;

function wrap(row: Row, measure: Measure): Run[][] {
  if (row.style !== "Summary" && row.style !== "ListBullet") return [row.runs];
  const width = lineWidth - (row.style === "ListBullet" ? page.indent : 0);
  const lines: Run[][] = [];
  let line = "";
  for (const word of row.runs[0]!.text.trim().split(/\s+/)) {
    const next = line ? line + " " + word : word;
    if (line && measure(run(next)) > width) {
      lines.push([run(line)]);
      line = word;
    } else line = next;
  }
  lines.push([run(line)]);
  return lines;
}

// Both formats use the same paragraph metrics. Only the PDF needs explicit line breaks.
export function layout(data: Resume, measure: Measure) {
  const content = rows(data).map((row) => {
    const lines = wrap(row, measure).map((runs) => {
      const width = runs.reduce((sum, item) => sum + measure(item), 0);
      const indent = row.style === "ListBullet" ? page.indent : 0;
      const right = row.right ? measure(row.right) + 8 : 0;
      if (width + indent + right > lineWidth + 0.001) {
        throw new Error("Line too wide: " + runs.map((r) => r.text).join(""));
      }
      return { runs, x: row.centered ? (page.width - width) / 2 : page.margin + indent };
    });
    return { ...row, lines };
  });

  // Reduce whitespace before rejecting overflow. Never shrink fonts or omit bullets.
  for (const [leading, scale] of [[15, 1.5], [14.5, 1.25], [14, 1], [13.5, .8], [13, .65]] as const) {
    const paragraphs = content.map((row) => ({
      ...row,
      before: Math.round((row.gap ?? 0) * scale * 10) / 10,
      height: row.style === "Title" ? 26 : row.style === "Heading1" ? 16 : row.style === "Heading2" ? 15 : leading,
    }));
    const total = paragraphs.reduce((sum, row) => sum + row.before + row.height * row.lines.length, 0);
    if (total <= page.height - page.top - page.bottom - 6) return paragraphs;
  }
  throw new Error("Résumé exceeds one page. Shorten the content.");
}

export type Layout = ReturnType<typeof layout>;
