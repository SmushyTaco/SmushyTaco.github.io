// The server renders the cards and all available technologies. Keep the full
// list in its original order while only the matches are mounted in the grid.
const section = document.querySelector<HTMLElement>("#projects")!;
const grid = section.querySelector<HTMLElement>("#project-grid")!;
const cards = Array.from(grid.querySelectorAll<HTMLElement>(".project"), (card) => ({
  card,
  tags: Array.from(card.querySelectorAll<HTMLButtonElement>("[data-technology]"), (button) => ({
    button,
    name: button.dataset.technology!,
    featured: !button.hidden,
  })),
}));
const filters = section.querySelectorAll<HTMLButtonElement>("[data-filter]");
const trigger = section.querySelector<HTMLButtonElement>("#technology")!;
const menu = section.querySelector<HTMLElement>("#technology-menu")!;
const matchAll = menu.querySelector<HTMLInputElement>('input[value="all"]')!;
const matchAny = menu.querySelector<HTMLInputElement>('input[value="any"]')!;
const choices = Array.from(menu.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'));
const active = section.querySelector<HTMLElement>("#active-technologies")!;
const chip = active.querySelector("template")!.content.querySelector("button")!;
const clear = active.querySelector("button")!;
const resultCount = menu.querySelector<HTMLElement>("#technology-results")!;
const empty = section.querySelector<HTMLElement>("#no-projects")!;
const status = section.querySelector<HTMLElement>("#project-count")!;
const motion = matchMedia("(prefers-reduced-motion: no-preference)");
// An empty set means All. Each project belongs to exactly one category.
const categories = new Set<string>();
const selected = new Set<string>();

function updateControls() {
  const count = selected.size;
  trigger.querySelector("span")!.textContent = count ? `Technologies (${count})` : "All technologies";
  menu.querySelector<HTMLButtonElement>(".clear-technologies")!.disabled = !count;
  for (const choice of choices) choice.checked = selected.has(choice.value);

  active.hidden = !count;
  active.querySelector("span")!.textContent = count < 2 ? "Using" : matchAny.checked ? "Using any of" : "Using all of";
  for (const button of active.querySelectorAll("[data-remove]")) button.remove();
  for (const name of selected) {
    const button = chip.cloneNode(true) as HTMLButtonElement;
    button.dataset.remove = name;
    button.querySelector("span")!.textContent = name;
    button.setAttribute("aria-label", `Remove ${name}`);
    clear.before(button);
  }
}

function render(animate: boolean) {
  const before = animate && motion.matches
    ? new Map([...grid.children].map((card) => [card, card.getBoundingClientRect()]))
    : null;
  const names = [...selected];
  updateControls();
  for (const filter of filters) {
    const type = filter.dataset.filter!;
    filter.setAttribute("aria-pressed", String(type === "All" ? !categories.size : categories.has(type)));
  }
  const visible: HTMLElement[] = [];
  for (const { card, tags } of cards) {
    if (categories.size && !categories.has(card.dataset.category!)) continue;
    const hasTag = (name: string) => tags.some((tag) => tag.name === name);
    if (names.length && !(matchAny.checked ? names.some(hasTag) : names.every(hasTag))) continue;
    for (const tag of tags) {
      const matched = selected.has(tag.name);
      tag.button.hidden = !tag.featured && !matched;
      tag.button.setAttribute("aria-pressed", String(matched));
    }
    visible.push(card);
  }

  grid.classList.toggle("showcase", !selected.size && visible.length === cards.length);
  grid.replaceChildren(...visible);
  empty.hidden = visible.length > 0;
  const count = `${visible.length} ${visible.length === 1 ? "project" : "projects"}`;
  resultCount.textContent = count;
  const relation = matchAny.checked ? "any of" : "all of";
  const using = names.length > 1 ? ` using ${relation} ${names.join(", ")}` : names.length ? " using " + names[0] : "";
  status.textContent = count + " shown" + using;

  if (!before) return;
  for (const card of visible) {
    const old = before.get(card);
    const next = card.getBoundingClientRect();
    const frame = old
      ? { transform: `translate(${old.left - next.left}px,${old.top - next.top}px)` }
      : { opacity: 0 };
    card.animate([frame, { transform: "none", opacity: 1 }], { duration: 260, easing: "ease-out" });
  }
}

function apply() {
  render(true);
  const url = new URL(location.href);
  url.searchParams.delete("technology");
  for (const name of selected) url.searchParams.append("technology", name);
  if (matchAny.checked) url.searchParams.set("match", "any");
  else url.searchParams.delete("match");
  url.searchParams.delete("category");
  for (const type of categories) url.searchParams.append("category", type);
  url.hash = "projects";
  history.replaceState(history.state, "", url);
}

function restore() {
  const params = new URLSearchParams(location.search);
  (params.get("match") === "any" ? matchAny : matchAll).checked = true;
  categories.clear();
  const types = params.getAll("category");
  for (const filter of filters) {
    const type = filter.dataset.filter!;
    if (type !== "All" && types.includes(type)) categories.add(type);
  }
  selected.clear();
  for (const name of params.getAll("technology")) {
    if (choices.some((choice) => choice.value === name)) selected.add(name);
  }
  render(false);
}

function toggle(name: string) {
  if (selected.has(name)) selected.delete(name);
  else selected.add(name);
  apply();
}

for (const filter of filters) {
  filter.addEventListener("click", () => {
    const type = filter.dataset.filter!;
    if (type === "All") categories.clear();
    else if (categories.has(type)) categories.delete(type);
    else categories.add(type);
    apply();
  });
}

for (const mode of [matchAll, matchAny]) mode.addEventListener("change", apply);
for (const choice of choices) choice.addEventListener("change", () => toggle(choice.value));
function clearTechnology() {
  selected.clear();
  apply();
  (menu.matches(":popover-open") ? search : trigger).focus({ preventScroll: true });
}
for (const button of section.querySelectorAll(".clear-technologies")) {
  button.addEventListener("click", clearTechnology);
}
empty.querySelector("button")!.addEventListener("click", () => {
  categories.clear();
  matchAll.checked = true;
  clearTechnology();
});
active.addEventListener("click", (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>("[data-remove]");
  if (!button) return;
  const index = Array.from(active.querySelectorAll("button")).indexOf(button);
  toggle(button.dataset.remove!);
  (active.hidden ? trigger : active.querySelectorAll("button")[index] ?? clear).focus();
});
grid.addEventListener("click", (event) => {
  const name = (event.target as Element).closest<HTMLButtonElement>("[data-technology]")?.dataset.technology;
  if (!name) return;
  toggle(name);
  // The clicked badge may have moved offscreen or disappeared.
  trigger.focus({ preventScroll: true });
  if (section.getBoundingClientRect().top < 0) section.scrollIntoView();
});

const search = menu.querySelector<HTMLInputElement>('input[type="search"]')!;
const list = menu.querySelector<HTMLElement>(".technology-list")!;
function filterChoices() {
  const query = search.value.trim().toLowerCase();
  for (const choice of choices) {
    choice.parentElement!.hidden = !choice.value.toLowerCase().includes(query);
  }
  list.querySelector("p")!.hidden = choices.some((choice) => !choice.parentElement!.hidden);
  list.scrollTop = 0;
  if (menu.matches(":popover-open")) positionMenu();
}
search.addEventListener("input", filterChoices);
menu.addEventListener("keydown", (event) => {
  if (event.isComposing) return;
  if (event.key === "Escape") {
    event.preventDefault();
    menu.hidePopover();
    trigger.focus({ preventScroll: true });
    return;
  }
  // Leave all four arrow keys to the native radio group.
  if (event.target === matchAny || event.target === matchAll) return;
  const rows = choices.filter((choice) => !choice.parentElement!.hidden);
  if (event.key === "Enter" && event.target === search && rows.length) {
    event.preventDefault();
    const exact = rows.find((row) => row.value.toLowerCase() === search.value.trim().toLowerCase());
    (exact ?? rows[0]!).click();
    search.value = "";
    filterChoices();
  } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    const targets = [search, ...rows];
    const current = targets.indexOf(document.activeElement as HTMLInputElement);
    const step = event.key === "ArrowDown" ? 1 : -1;
    targets[(current + step + targets.length) % targets.length]?.focus();
  }
});

// Anchor the popover to the trigger, leaving room for the on-screen keyboard.
function positionMenu() {
  const rect = trigger.getBoundingClientRect();
  const top = visualViewport?.offsetTop ?? 0;
  const height = visualViewport?.height ?? innerHeight;
  const bottom = top + height;
  const below = bottom - rect.bottom - 16;
  const above = rect.top - top - 16;
  const flip = below < 300 && above > below;
  const space = Math.min(height - 16, Math.max(266, flip ? above : below));
  menu.style.maxHeight = `${Math.min(426, space)}px`;
  const y = flip ? rect.top - menu.offsetHeight - 8 : rect.bottom + 8;
  menu.style.top = `${Math.max(top + 8, Math.min(y, bottom - menu.offsetHeight - 8))}px`;
  menu.style.left = `${Math.max(8, rect.right - menu.offsetWidth)}px`;
}
// Reset synchronously. The queued toggle event can run after the first input.
menu.addEventListener("beforetoggle", (event) => {
  if (event.newState !== "open") return;
  search.value = "";
  filterChoices();
});
menu.addEventListener("toggle", () => {
  const open = menu.matches(":popover-open");
  if (open) positionMenu();
  for (const target of [globalThis, visualViewport]) {
    for (const event of ["resize", "scroll"]) {
      if (open) target?.addEventListener(event, positionMenu);
      else target?.removeEventListener(event, positionMenu);
    }
  }
});
addEventListener("popstate", restore);
restore();

export {};
