import { channels, createStyles, defaultColor, hexColor, hexPattern, interpolateAccent } from "./palette";
import { setupSharing } from "./sharing";

export function setup(panel: HTMLElement, syncMode: () => void, resetMode: () => void, storeAppearance: () => void) {
  const root = document.documentElement;
  const sheet = document.getElementById("custom-palette")!;
  const hex = panel.querySelector<HTMLInputElement>("#accent-hex")!;
  const error = panel.querySelector<HTMLElement>("#color-error")!;
  const swatches = panel.querySelectorAll<HTMLButtonElement>("[data-color]");
  const sliders = panel.querySelectorAll<HTMLInputElement>('[type="range"]');
  const numbers = panel.querySelectorAll<HTMLInputElement>('[type="number"]');
  let color = root.dataset.previewAccent ?? root.dataset.accent ?? root.dataset.previousAccent ?? defaultColor;
  let frame = 0;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let transition: { from: string; start: number; keepHex: boolean } | undefined;

  function paint(now?: number) {
    frame = 0;
    let visible = color;
    if (transition) {
      const t = now === undefined || reduced.matches
        ? 1
        : Math.min(1, Math.max(0, (now - transition.start) / 360));
      visible = interpolateAccent(transition.from, color, t * t * (3 - 2 * t));
      // The typed value and caret belong to the user while the palette catches up.
      showFields(visible, transition.keepHex ? hex : undefined);
      if (t < 1) frame = requestAnimationFrame(paint);
      else transition = undefined;
    }
    root.toggleAttribute("data-accent-transition", !!transition);
    const css = visible === defaultColor ? "" : createStyles(visible);
    if (css) root.dataset.accent = visible;
    else delete root.dataset.accent;
    sheet.textContent = css ? `:root[data-accent]{${css}}` : "";
    // Only persist the destination, never an intermediate frame.
    if (transition) return;
    syncMode();
    if (root.dataset.previewAccent) return;
    try { storePalette(css); } catch { /* Storage may be unavailable in private browsing. */ }
  }

  function storePalette(css: string) {
    if (css) localStorage.setItem("palette-v2", JSON.stringify({ color, css }));
    else localStorage.removeItem("palette-v2");
    localStorage.removeItem("palette-v1");
    delete root.dataset.previousAccent;
  }

  function showFields(visible: string, editing?: HTMLInputElement) {
    const rgb = channels(visible);
    panel.style.setProperty("--sample", visible);
    if (editing !== hex) hex.value = visible;
    sliders.forEach((slider, i) => {
      slider.value = String(rgb[i]);
      const number = numbers[i]!;
      if (editing !== number) number.value = slider.value;
      slider.style.setProperty("--from", hexColor(rgb.with(i, 0)));
      slider.style.setProperty("--to", hexColor(rgb.with(i, 255)));
    });
  }

  function update(next: string, editing?: HTMLInputElement, animate = false) {
    const from = root.dataset.accent ?? defaultColor;
    hex.removeAttribute("aria-invalid");
    error.textContent = "";
    // Committing a complete value with Enter or blur shouldn't restart its animation.
    if (transition && animate && color === next) {
      if (editing === hex) transition.keepHex = true;
      return;
    }
    color = next;
    for (const button of swatches) {
      button.setAttribute("aria-pressed", String(button.dataset.color === color));
    }
    transition = animate && !reduced.matches && from !== next
      ? { from, start: performance.now(), keepHex: editing === hex }
      : undefined;
    if (!transition) showFields(color, editing);
    if (!frame && from !== next) {
      frame = requestAnimationFrame(paint);
    }
  }

  function changeChannel(i: number, value: number, editing?: HTMLInputElement) {
    update(hexColor(channels(color).with(i, value)), editing);
  }

  for (const button of swatches) {
    button.addEventListener("click", () => update(button.dataset.color!, undefined, true));
  }
  sliders.forEach((slider, i) => {
    slider.addEventListener("input", () => changeChannel(i, slider.valueAsNumber));
    const number = numbers[i]!;
    number.addEventListener("input", () => {
      if (number.value && number.validity.valid) changeChannel(i, number.valueAsNumber, number);
    });
    number.addEventListener("blur", () => {
      const n = number.valueAsNumber;
      if (Number.isFinite(n)) changeChannel(i, Math.max(0, Math.min(255, Math.round(n))));
      else number.value = slider.value;
    });
    number.addEventListener("keydown", (event) => {
      if (event.key === "Enter") number.blur();
    });
  });

  function readHex(commit: boolean) {
    let raw = hex.value.trim().replace(/^#/, "").toUpperCase();
    if (commit && raw.length === 3) raw = [...raw].map((c) => c + c).join("");
    if (hexPattern.test("#" + raw)) {
      if (commit) hex.value = "#" + raw;
      update("#" + raw, hex, true);
    } else if (commit) {
      hex.setAttribute("aria-invalid", "true");
      error.textContent = "Use 3 or 6 hexadecimal digits, such as #B59CFF.";
    }
  }
  hex.addEventListener("input", () => readHex(false));
  hex.addEventListener("blur", () => readHex(true));
  hex.addEventListener("keydown", (event) => {
    if (event.key === "Enter") readHex(true);
  });
  panel.querySelector("#reset-colors")!.addEventListener("click", () => {
    resetMode();
    update(defaultColor, undefined, true);
  });
  panel.addEventListener("toggle", () => {
    if (!panel.matches(":popover-open")) {
      if (transition?.keepHex) hex.value = color;
      if (!transition) update(color);
    }
  });
  function finish() {
    if (!frame) return;
    cancelAnimationFrame(frame);
    paint();
  }
  // Prevent a running preset from overwriting a partially edited input.
  panel.addEventListener("focusin", (event) => {
    const field = event.target;
    if (!transition || !(field instanceof HTMLInputElement) || field.type === "radio") return;
    finish();
    // Setting the final value resets the selection. Keep it ready for typing.
    if (field === hex || field.type === "number") field.select();
  });
  globalThis.addEventListener("pagehide", finish);
  setupSharing(panel, () => color, () => {
    finish();
    storeAppearance();
    storePalette(color === defaultColor ? "" : createStyles(color));
  });
  if (root.dataset.previewAccent || root.dataset.previousAccent) paint();
  update(color);
}
