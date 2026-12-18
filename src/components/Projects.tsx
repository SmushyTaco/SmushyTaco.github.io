import Emblem from "./Emblem";
import { projectHref } from "../links";
import type { CSSProperties } from "react";
import { ArrowUpRight } from "lucide-react";
import { projects } from "../projects";

function projectStyle(icon: string): CSSProperties & { "--illustration": string } {
  return { "--illustration": `var(--${icon})` };
}

export default function Projects() {
  return (
    <>
      <div className="projectbar">
        <h2>Selected projects</h2>
        <div
          className="filters flex flex-wrap"
          role="group"
          aria-label="Filter projects"
        >
          {["All", "Applications", "Libraries", "Gradle plugins"].map((f) => (
            <button
              type="button"
              key={f}
              aria-pressed={f === "All"}
              data-filter={f}
            >
              {f}
            </button>
          ))}
        </div>
      </div>
      <span className="sr-only" id="project-count" role="status">
        {projects.length} projects shown
      </span>
      <div
        id="project-grid"
        className="grid md:grid-cols-2 lg:grid-cols-3 gap-5 showcase"
      >
        {projects.map((p) => (
          <a
            data-category={p.type}
            href={projectHref(p.repo)}
            key={p.repo}
            className="project"
            style={projectStyle(p.icon)}
          >
            <span className="art">
              <Emblem icon={p.icon} />
            </span>
            <div className="cardbody">
              <h3>
                {p.name}
                <ArrowUpRight size={19} />
              </h3>
              <span className="desc">{p.summary}</span>
              <span className="tags">
                {p.tags.map((t) => <span key={t}>{t}</span>)}
              </span>
            </div>
          </a>
        ))}
      </div>
    </>
  );
}
