import { $ } from "./dom";

type ThemePref = "system" | "light" | "dark";

const THEME_KEY = "byear.theme";
const ORDER: ThemePref[] = ["system", "light", "dark"];
const LABEL: Record<ThemePref, string> = { system: "Auto", light: "Light", dark: "Dark" };

const ICONS: Record<ThemePref, string> = {
  system:
    '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2.5a5.5 5.5 0 0 1 0 11z"/></svg>',
  light:
    '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3"/><g stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1"/></g></svg>',
  dark: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 9.6A5.8 5.8 0 0 1 6.4 2.5a5.8 5.8 0 1 0 7.1 7.1z"/></svg>',
};

/**
 * Theme: follows the system by default, or forced light / dark (localStorage `byear.theme`).
 * Always resolves to `data-theme="light" | "dark"` on <html>, so the CSS has one dark block.
 * index.html runs the same resolution inline before first paint.
 */
export function setupTheme(): void {
  const media = matchMedia("(prefers-color-scheme: dark)");
  const btn = $("theme");
  const stored = localStorage.getItem(THEME_KEY) as ThemePref | null;
  let pref: ThemePref = stored && ORDER.includes(stored) ? stored : "system";

  function apply(): void {
    const dark = pref === "dark" || (pref === "system" && media.matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    btn.innerHTML = ICONS[pref];
    btn.title = `Theme: ${LABEL[pref]} (click to change)`;
  }

  btn.addEventListener("click", () => {
    pref = ORDER[(ORDER.indexOf(pref) + 1) % ORDER.length];
    if (pref === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, pref);
    apply();
  });
  media.addEventListener("change", apply);
  apply();
}
