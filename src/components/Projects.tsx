import type { CSSProperties } from "react";
import { ArrowUpRight, ChevronDown, ListFilter, Search, X } from "lucide-react";
import { projectHref } from "../links";
import { projects } from "../projects";
import { studies } from "../studies";
import { technologyName } from "../technologies";
import Emblem from "./Emblem";

function projectStyle(icon: string): CSSProperties & { "--illustration": string } {
  return { "--illustration": `var(--${icon})` };
}

const cards = projects.map((project) => ({
  ...project,
  technologies: [...new Set([...project.tags, ...studies[project.repo].stack].map(technologyName))],
}));
const technologies = [...new Set(cards.flatMap((card) => card.technologies))]
  .sort((a, b) => a.localeCompare(b, "en"));

export default function Projects() {
  return (
    <>
      <div className="projectbar">
        <h2>Selected projects</h2>
        <div className="project-filters">
          <div className="filters flex flex-wrap" role="group" aria-label="Project types">
            {["All", "Applications", "Libraries", "Gradle plugins"].map((type) => (
              <button type="button" key={type} aria-pressed={type === "All"} data-filter={type}>
                {type}
              </button>
            ))}
          </div>
          <div className="technology">
            <button type="button" id="technology" popoverTarget="technology-menu">
              <ListFilter size={16} aria-hidden="true" />
              <span>All technologies</span>
              <ChevronDown size={16} aria-hidden="true" />
            </button>
            <div id="technology-menu" popover="auto" role="group" aria-label="Filter by technology">
              <label className="technology-search">
                <Search size={18} aria-hidden="true" />
                <input type="search" aria-label="Search technologies" placeholder="Search technologies…"
                  spellCheck={false} autoComplete="off" autoCapitalize="none" autoFocus />
              </label>
              <div className="technology-match" role="radiogroup" aria-label="Technology matching">
                <label><input type="radio" name="match" value="all" defaultChecked />Match all</label>
                <label><input type="radio" name="match" value="any" />Match any</label>
              </div>
              <div className="technology-list" role="group" aria-label="Technologies">
                {technologies.map((name) => (
                  <label key={name}>
                    <input type="checkbox" value={name} autoComplete="off" />
                    {name}
                  </label>
                ))}
                <p role="status" hidden>No technologies found</p>
              </div>
              <div className="technology-footer">
                <span id="technology-results" />
                <button type="button" className="clear-technologies" disabled>Clear</button>
                <button type="button" popoverTarget="technology-menu" popoverTargetAction="hide">Done</button>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div id="active-technologies" hidden>
        <span>Using all of</span>
        <template>
          <button type="button"><span /><X size={14} aria-hidden="true" /></button>
        </template>
        <button type="button" className="clear-technologies" aria-label="Clear all technologies">Clear all</button>
      </div>
      <span className="sr-only" id="project-count" role="status">
        {projects.length} projects shown
      </span>
      <div id="project-grid" className="grid md:grid-cols-2 lg:grid-cols-3 gap-5 showcase">
        {cards.map((p) => (
          <article
            data-category={p.type}
            key={p.repo}
            className="project"
            style={projectStyle(p.icon)}
          >
            <span className="art">
              <Emblem icon={p.icon} />
            </span>
            <div className="cardbody">
              <h3>
                <a href={projectHref(p.repo)}>{p.name}</a>
                <ArrowUpRight size={19} aria-hidden="true" />
              </h3>
              <span className="desc">{p.summary}</span>
              <div className="tags">
                {p.technologies.map((name, index) => (
                  <button key={name} type="button" data-technology={name} aria-pressed="false"
                    aria-label={`Filter by ${name}`} hidden={index >= p.tags.length}>
                    {name}
                  </button>
                ))}
              </div>
            </div>
          </article>
        ))}
      </div>
      <div id="no-projects" hidden>
        <p>No projects match these filters.</p>
        <button type="button">Clear filters</button>
      </div>
    </>
  );
}
