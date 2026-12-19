// Keep navigation and filters, but don't forward unrelated query parameters.
function themeLink(panel: HTMLElement, accent: string) {
  const url = new URL(location.href);
  url.search = "";
  const params = new URLSearchParams(location.search);
  for (const key of ["project", "category", "technology", "match"]) {
    for (const value of params.getAll(key)) url.searchParams.append(key, value);
  }
  const mode = panel.querySelector<HTMLInputElement>("[name=appearance]:checked")!.value;
  const style = panel.querySelector<HTMLInputElement>("[name=interface-style]:checked")!.value;
  url.searchParams.set("theme", `${mode}-${style}-${accent.slice(1)}`);
  return url.href;
}

export function setupSharing(panel: HTMLElement, accent: () => string, save: () => void) {
  const copy = panel.querySelector<HTMLButtonElement>("#share-theme")!;
  const label = copy.querySelector("span")!;
  const status = panel.querySelector<HTMLElement>("#theme-status")!;
  const fallback = panel.querySelector<HTMLElement>("#theme-fallback")!;
  const field = fallback.querySelector("input")!;
  let timer = 0;
  function clear() {
    clearTimeout(timer);
    label.textContent = "Copy theme link";
    status.textContent = "";
    fallback.hidden = true;
  }
  panel.addEventListener("input", clear);
  panel.addEventListener("beforetoggle", clear);
  panel.addEventListener("click", (event) => {
    if ((event.target as Element).closest("[data-color],#reset-colors")) clear();
  });
  copy.disabled = false;
  copy.addEventListener("click", async () => {
    clear();
    // Share the selected destination, even during an animated color change.
    const url = themeLink(panel, accent());
    try {
      await navigator.clipboard.writeText(url);
      label.textContent = "Link copied";
      status.textContent = "Theme link copied";
      timer = self.setTimeout(clear, 2400);
    } catch {
      fallback.hidden = false;
      field.value = url;
      field.focus();
      field.select();
    }
  });

  const root = document.documentElement;
  if (!root.dataset.previewAccent) return;
  const preview = panel.querySelector<HTMLElement>("#theme-preview")!;
  const keep = panel.querySelector<HTMLButtonElement>("#save-theme")!;
  const exit = panel.querySelector<HTMLButtonElement>("#exit-preview")!;
  const trigger = document.querySelector<HTMLButtonElement>("#theme")!;
  trigger.title = "Settings · Previewing a shared theme";
  preview.hidden = false;
  function withoutTheme() {
    const url = new URL(location.href);
    url.searchParams.delete("theme");
    return url;
  }
  exit.addEventListener("click", () => location.replace(withoutTheme()));
  keep.addEventListener("click", () => {
    try {
      save();
    } catch {
      preview.querySelector("p")!.textContent = "Couldn’t save this theme. Check browser storage permissions.";
      return;
    }
    history.replaceState(history.state, "", withoutTheme());
    delete root.dataset.previewAccent;
    trigger.title = "Settings";
    preview.hidden = true;
    status.textContent = "Theme saved";
    copy.focus({ preventScroll: true });
  });
}
