import { createHash } from "node:crypto";
import { projects, email } from "../projects.ts";
import { studies } from "../studies.ts";
import { examples } from "../examples.ts";
import { biography, certifications, degrees } from "../profile.ts";
import type { Entry } from "./options.ts";

// One result per destination. Keep code samples and markup out of the payload.
const entries: Entry[] = [];
for (const { name, repo, tags, icon, summary } of projects) {
  const study = studies[repo];
  entries.push({
    title: name, repo, cardTagCount: tags.length, tags: [...new Set([...tags, ...study.stack])],
    text: [study.kind, summary, study.intro].join(" "),
  });
  for (const { title, label, id, blocks } of study.chapters) {
    const parts = blocks.flatMap((block) => {
      if (typeof block === "string") return [block];
      if ("rows" in block) return [block.caption, ...block.rows.flat()];
      if ("caption" in block) return [block.caption];
      if ("example" in block) {
        const example = examples[icon];
        return [example.title, ...example.choices.flatMap(([choice,, note]) => [choice, note])];
      }
      return [];
    });
    if (label !== title) parts.unshift(label);
    entries.push({ title, repo, id, parent: name, text: parts.join(" ").replaceAll("~", "") });
  }
}
entries.push(
  { title: "All projects", id: "projects", text: "Applications, libraries and Gradle plugins" },
  { title: "About me", id: "about", tags: ["Nikan Radan", "Rodeo", "California"], text: biography.join(" ") },
  { title: "Résumé", resume: true, tags: ["CV", "PDF"], text: "View online or download the one-page résumé" },
  { title: "Education", id: "education", tags: ["WGU", "LSUS", "MBA", "MSCS", "BSCS", "AI", "ML"], text: degrees.flat().join(" · ") },
  { title: "Certifications", id: "certifications", tags: ["AWS", "ITIL", "Linux", "LPI"], text: certifications.join(" · ") },
  { title: "Contact", id: "contact", tags: ["Email", "LinkedIn", "GitHub", email], text: "Software engineering, backend and JVM roles" },
);

export const searchData = JSON.stringify(entries);
export const searchHash = createHash("sha256").update(searchData).digest("hex").slice(0, 16);
