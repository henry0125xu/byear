import { $, icon } from "./dom";

type ThemePref = "system" | "light" | "dark";

const THEME_KEY = "byear.theme";
const ORDER: ThemePref[] = ["system", "light", "dark"];
const LABEL: Record<ThemePref, string> = { system: "Auto", light: "Light", dark: "Dark" };

const ICONS: Record<ThemePref, string> = { system: icon("contrast"), light: icon("sun"), dark: icon("moon") };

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
