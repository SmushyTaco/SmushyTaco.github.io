import Fuse, { type FuseResultMatch } from "fuse.js";
import { homeHref, projectHref, resumeHref } from "../links";
import { type Entry, limit, options } from "./options";

type Matches = readonly FuseResultMatch[];

function context(item: Entry, matches: Matches) {
  const tags = matches.filter((m) => m.key === "tags").map((m) => m.value);
  if (tags.length) return tags.join(" · ");
  const start = matches.find((m) => m.key === "text")?.indices[0]?.[0];
  if (start !== undefined && !matches.some((m) => m.key === "title")) {
    const offset = Math.max(0, start - 22);
    const excerpt = (offset ? "…" : "") + item.text.slice(offset, offset + 110);
    return item.parent ? item.parent + " · " + excerpt : excerpt;
  }
  return item.parent ?? item.tags?.slice(0, item.cardTagCount ?? 5).join(" · ") ?? item.text;
}

// Highlight literal text only. Never interpret a query as markup or a regular expression.
function highlight(element: Element, text: string, query: string) {
  const start = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1;
  if (start < 0) {
    element.textContent = text;
    return;
  }
  const mark = document.createElement("mark");
  mark.textContent = text.slice(start, start + query.length);
  element.append(text.slice(0, start), mark, text.slice(start + query.length));
}

export function setupSearch(dialog: HTMLDialogElement, entries: Entry[]) {
  const engine = new Fuse(entries, options);
  const projects = entries.filter((item) => item.repo && !item.id);
  const input = dialog.querySelector("input")!;
  const list = dialog.querySelector<HTMLElement>("#search-results")!;
  const status = dialog.querySelector<HTMLElement>('[role="status"]')!;
  const template = dialog.querySelector("template")!.content.querySelector("a")!;
  let links: HTMLAnchorElement[] = [];
  let active = -1;

  function select(index: number, scroll = false) {
    links[active]?.setAttribute("aria-selected", "false");
    active = index;
    const link = links[index];
    if (!link) {
      input.removeAttribute("aria-activedescendant");
      return;
    }
    link.setAttribute("aria-selected", "true");
    input.setAttribute("aria-activedescendant", link.id);
    if (scroll) {
      const row = link.getBoundingClientRect();
      const panel = list.getBoundingClientRect();
      // Leave room for the selection outline when navigating by keyboard.
      const padding = getComputedStyle(list);
      const top = panel.top + parseFloat(padding.paddingTop);
      const bottom = panel.bottom - parseFloat(padding.paddingBottom);
      if (row.top < top) list.scrollTop += row.top - top;
      else if (row.bottom > bottom) list.scrollTop += row.bottom - bottom;
    }
  }

  function render() {
    const query = input.value.trim();
    const results = !query ? projects.map((item) => ({ item, matches: [] }))
      : query.length < 2 ? [] : engine.search(query, { limit });
    links = results.map(({ item, matches }, i) => {
      const link = template.cloneNode(true) as HTMLAnchorElement;
      const base = item.repo ? projectHref(item.repo) : item.resume ? resumeHref : homeHref;
      link.href = item.id ? base + "#" + item.id : base;
      link.id = "search-option-" + i;
      highlight(link.querySelector(".result-label")!, item.title, query);
      highlight(link.querySelector(".result-context")!, context(item, matches ?? []), query);
      link.addEventListener("pointermove", (event) => {
        if (event.pointerType === "mouse" && active !== i) select(i);
      });
      link.addEventListener("mousedown", (event) => event.preventDefault());
      link.addEventListener("click", (event) => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        dialog.close();
        if (item.id && link.pathname === location.pathname && link.search === location.search) {
          const target = document.getElementById(item.id);
          if (target) {
            target.tabIndex = -1;
            target.focus({ preventScroll: true });
          }
        }
      });
      return link;
    });
    list.replaceChildren(...links);
    list.scrollTop = 0;
    select(links.length ? 0 : -1);
    status.textContent = !query ? "Projects"
      : query.length < 2 ? "Type at least two characters."
      : !links.length ? "No results. Try a project, technology or topic."
      : links.length === limit ? `Top ${limit} results`
      : `${links.length} result${links.length === 1 ? "" : "s"}`;
  }

  input.addEventListener("input", (event) => {
    if (!(event instanceof InputEvent && event.isComposing)) render();
  });
  input.addEventListener("compositionend", render);
  input.addEventListener("keydown", (event) => {
    if (event.isComposing || !links.length) return;
    if (event.key === "Enter") {
      event.preventDefault();
      links[active]?.click();
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      select((active + step + links.length) % links.length, true);
    }
  });
  render();
}
