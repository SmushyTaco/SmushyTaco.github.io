const root = document.documentElement;
const panel = document.querySelector<HTMLElement>("#themes")!;
const modes = panel.querySelectorAll<HTMLInputElement>("[name=appearance]");
const styles = panel.querySelectorAll<HTMLInputElement>("[name=interface-style]");
const system = matchMedia("(prefers-color-scheme: light)");

// The reading position is device-specific and independent of shared theme links.
const indicators = Array.from(panel.querySelectorAll<HTMLInputElement>("[name=reading-indicator]"));
const mobile = matchMedia("(max-width: 900px), (hover: none) and (pointer: coarse)");
function positionIndicator() {
  const position = indicators.find((input) => input.checked)!.value;
  root.dataset.reading = position === "auto" ? (mobile.matches ? "left" : "top") : position;
}
function restoreIndicator() {
  let saved = null;
  try { saved = localStorage.getItem("reading-indicator"); } catch { /* Use Auto. */ }
  const selected = indicators.find((input) => input.value === saved) ?? indicators[0]!;
  selected.checked = true;
  positionIndicator();
}
function setIndicator(position: string) {
  const selected = indicators.find((input) => input.value === position)!;
  selected.checked = true;
  positionIndicator();
  try {
    if (position === "auto") localStorage.removeItem("reading-indicator");
    else localStorage.setItem("reading-indicator", position);
  } catch { /* Keep the selection on this page. */ }
}
restoreIndicator();
mobile.addEventListener("change", positionIndicator);
for (const radio of indicators) radio.addEventListener("change", () => setIndicator(radio.value));
globalThis.addEventListener("pageshow", (event) => {
  if (event.persisted) restoreIndicator();
});

function syncMode() {
  const mode = root.dataset.theme;
  const light = mode === "light" || (mode === "system" && system.matches);
  for (const radio of modes) radio.checked = radio.value === mode;
  const colors = document.getElementById("custom-palette")!.textContent?.match(
    /--bg:color-mix\(in srgb,(#\w{6}) var\(--daylight\),(#\w{6})\)/,
  );
  const bg = light ? colors?.[1] ?? "#f9f9ff" : colors?.[2] ?? "#0c0c17";
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    meta.content = bg;
  }
}

function setMode(mode: string) {
  root.dataset.theme = mode;
  syncMode();
  rememberAppearance();
}

function setStyle(style: string) {
  for (const radio of styles) radio.checked = radio.value === style;
  const apply = () => { root.dataset.style = style; };
  if (document.startViewTransition && matchMedia("(prefers-reduced-motion: no-preference) and (forced-colors: none)").matches) {
    document.startViewTransition(apply);
  } else apply();
  rememberAppearance();
}

// Read checked controls so a pending view transition can't supply the old style.
function storeAppearance() {
  const mode = panel.querySelector<HTMLInputElement>("[name=appearance]:checked")!.value;
  const style = panel.querySelector<HTMLInputElement>("[name=interface-style]:checked")!.value;
  if (mode === "system") localStorage.removeItem("theme");
  else localStorage.setItem("theme", mode);
  if (style === "flat") localStorage.removeItem("interface-style");
  else localStorage.setItem("interface-style", style);
}

function rememberAppearance() {
  if (root.dataset.previewAccent) return;
  try { storeAppearance(); } catch { /* Preferences still work for this page. */ }
}

for (const radio of styles) {
  radio.checked = radio.value === root.dataset.style;
  radio.addEventListener("change", () => setStyle(radio.value));
}

// Keep link and button hover transitions from lagging behind the page colors.
for (const event of ["transitionrun", "transitionend", "transitioncancel"] as const) {
  root.addEventListener(event, (e) => {
    if (e.target === root && e.propertyName === "--daylight") {
      root.toggleAttribute("data-mode-transition", event === "transitionrun");
    }
  });
}

syncMode();
system.addEventListener("change", syncMode);
for (const mode of modes) mode.addEventListener("change", () => setMode(mode.value));

// A shared link or a legacy palette needs the color math before Settings opens.
let editor: Promise<void> | undefined;
function loadEditor() {
  editor ??= import("./editor").then(({ setup }) => {
    setup(panel, syncMode, () => {
      if (!panel.querySelector<HTMLInputElement>('[value="flat"]')!.checked) setStyle("flat");
      setMode("system");
      setIndicator("auto");
    }, storeAppearance);
    panel.querySelector<HTMLFieldSetElement>(".color-controls")!.disabled = false;
    panel.querySelector<HTMLButtonElement>("#reset-colors")!.disabled = false;
    panel.querySelector<HTMLElement>("#color-loading")!.hidden = true;
  }).catch(() => {
    editor = undefined;
    panel.querySelector("#color-loading")!.textContent = "Couldn’t load colors. Reopen settings to retry.";
  });
}
if (root.dataset.previewAccent || root.dataset.previousAccent) loadEditor();
panel.addEventListener("beforetoggle", (event) => {
  if ((event as ToggleEvent).newState === "open") loadEditor();
});
