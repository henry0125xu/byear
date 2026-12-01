import { DEFAULT_DISPLAY, type DisplayMode, type DisplayOptions } from "../music/degrees";
import { $ } from "./dom";

// Display mode (v0.4, Decisions #20–21): global, in localStorage. The tonic comes
// from the song (controls.ts calls setDisplayTonic); it is not saved here.

const KEY = "byear.display";

type Saved = Omit<DisplayOptions, "tonic">;

function load(): Saved {
  const d: Saved = { mode: DEFAULT_DISPLAY.mode, showAbsolute: DEFAULT_DISPLAY.showAbsolute, fixedDo: DEFAULT_DISPLAY.fixedDo, flats: DEFAULT_DISPLAY.flats, keysOnDo: DEFAULT_DISPLAY.keysOnDo };
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (v && typeof v === "object") {
      if (v.mode === "fixed" || v.mode === "movable") d.mode = v.mode;
      for (const k of ["showAbsolute", "fixedDo", "flats", "keysOnDo"] as const) if (typeof v[k] === "boolean") d[k] = v[k];
    }
  } catch {
    /* defaults */
  }
  return d;
}

let opts: DisplayOptions = { ...load(), tonic: null };
const listeners = new Set<() => void>();

/** The current display options (mode, options and the song's tonic). */
export const display = (): DisplayOptions => opts;

/** Called after any change, to redraw labels. */
export function onDisplayChange(fn: () => void): void {
  listeners.add(fn);
}

function set(patch: Partial<DisplayOptions>): void {
  opts = { ...opts, ...patch };
  const { tonic: _, ...saved } = opts;
  localStorage.setItem(KEY, JSON.stringify(saved));
  refreshControls();
  for (const fn of listeners) fn();
}

export function setDisplayTonic(tonic: string | null): void {
  if (tonic !== opts.tonic) set({ tonic });
}

export function setDisplayMode(mode: DisplayMode): void {
  if (mode !== opts.mode) set({ mode });
}

/** `V`: Fixed ↔ Movable. */
export function toggleDisplayMode(): void {
  set({ mode: opts.mode === "fixed" ? "movable" : "fixed" });
}

function refreshControls(): void {
  const movable = opts.mode === "movable";
  $("disp-fixed").classList.toggle("on", !movable);
  $("disp-movable").classList.toggle("on", movable);
  $<HTMLInputElement>("disp-names").checked = opts.showAbsolute;
  $<HTMLInputElement>("disp-fixeddo").checked = opts.fixedDo;
  $<HTMLInputElement>("disp-flats").checked = opts.flats;
  $<HTMLInputElement>("disp-keysondo").checked = opts.keysOnDo;
  $("disp-names-wrap").hidden = !movable;
  $("disp-fixeddo-wrap").hidden = movable;
  $("disp-flats-wrap").hidden = movable;
  $("disp-keysondo-wrap").hidden = !movable;
  $("disp-hint").textContent = movable && !opts.tonic ? "Set a tonic" : "";
}

/** The Display controls in the Tonic card. */
export function setupDisplay(): void {
  $("disp-fixed").addEventListener("click", () => setDisplayMode("fixed"));
  $("disp-movable").addEventListener("click", () => setDisplayMode("movable"));
  const check = (id: string, key: "showAbsolute" | "fixedDo" | "flats" | "keysOnDo") =>
    $<HTMLInputElement>(id).addEventListener("change", (e) => set({ [key]: (e.target as HTMLInputElement).checked }));
  check("disp-names", "showAbsolute");
  check("disp-fixeddo", "fixedDo");
  check("disp-flats", "flats");
  check("disp-keysondo", "keysOnDo");
  refreshControls();
}
