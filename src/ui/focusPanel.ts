import { bandHzAt, bandPosOf, FOCUS_MODES, type Focus, type FocusMode } from "../audio/focus";
import { $ } from "./dom";

export interface FocusPanel {
  /** `F`: Off → Bass → Mid → Treble → Band → Off. */
  cycle(): void;
  /** Back to Off (a new file; the setting is never saved, Decision #23). */
  reset(): void;
}

const fmtHz = (hz: number) => (hz >= 1000 ? `${(hz / 1000).toFixed(hz >= 10000 ? 0 : 1)} kHz` : `${Math.round(hz)} Hz`);

/** The Focus field in the Mix card: mode buttons, and the Band centre slider. */
export function setupFocus(focus: Focus, paintRange: (el: HTMLInputElement) => void): FocusPanel {
  const buttons = [...document.querySelectorAll<HTMLButtonElement>("[data-focus]")];
  const band = $<HTMLInputElement>("focus-band");
  const bandRow = $("focus-band-row");

  function setMode(mode: FocusMode): void {
    focus.setMode(mode);
    refresh();
  }

  function refresh(): void {
    for (const b of buttons) b.classList.toggle("on", b.dataset.focus === focus.mode);
    bandRow.hidden = focus.mode !== "band";
    $("focus-val").textContent = focus.mode === "band" ? fmtHz(focus.bandHz) : "";
  }

  for (const b of buttons) b.addEventListener("click", () => setMode(b.dataset.focus as FocusMode));

  const onBand = () => {
    focus.setBandHz(bandHzAt(Number(band.value) / 1000));
    paintRange(band);
    refresh();
  };
  band.addEventListener("input", onBand);
  band.addEventListener("dblclick", () => {
    band.value = band.defaultValue;
    onBand();
  });
  band.value = String(Math.round(bandPosOf(focus.bandHz) * 1000));
  onBand();

  return {
    cycle() {
      setMode(FOCUS_MODES[(FOCUS_MODES.indexOf(focus.mode) + 1) % FOCUS_MODES.length]);
    },
    reset() {
      setMode("off");
    },
  };
}
