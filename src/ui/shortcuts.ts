import type { HeldNotes } from "../audio/tones";
import { isRelative } from "../music/degrees";
import { DEFAULT_BASE, keyLabels, noteForCode, OCTAVE_DOWN, OCTAVE_UP, rangeName, shiftBase, tonicBase } from "../music/keyboard";
import type { ChordPanel } from "./chordPanel";
import type { Controls } from "./controls";
import { display, onDisplayChange, toggleDisplayMode } from "./display";
import type { FocusPanel } from "./focusPanel";
import { $ } from "./dom";
import { helpOpen, toggleHelp } from "./help";
import type { Notebook } from "./notebook";
import type { NotePad } from "./notePad";
import { NUDGE, type Transport } from "./transport";

/**
 * Global keyboard shortcuts. Ignored while a text input or select has focus.
 *
 * Two modes (Decision #8), switched with Tab:
 * - command mode (default): letter shortcuts such as L; chord keys 1–9;
 * - play mode: two rows of letter + digit keys play notes (Decision #12),
 *   - / = shift the octave, chords move to Shift+1–9. In Movable with a tonic,
 *   Z is Do on the tonic closest to C3 (Decision #26) unless "Z = Do" is off (#27).
 * Space, [ ], Enter, arrows, Esc and numpad 1–9 (chords) work in both.
 */
export function setupShortcuts(
  transport: Transport,
  controls: Controls,
  chords: ChordPanel,
  pad: NotePad,
  notebook: Notebook,
  focus: FocusPanel,
): void {
  // Don't leave buttons, checkboxes or selects focused, or Space would toggle them instead of playing.
  document.addEventListener("click", (e) => (e.target as HTMLElement).closest("button")?.blur());
  document.addEventListener("change", (e) => {
    const el = e.target as HTMLElement;
    if (el.tagName === "SELECT" || (el as HTMLInputElement).type === "checkbox") el.blur();
  });

  // Keys that are sounding while held, by `code` (so Shift coming up first doesn't strand a chord).
  const heldChords = new Map<string, HeldNotes>();
  const heldNotes = new Map<string, HeldNotes>();
  let playMode = false;

  /** Z plays Do: Movable with a tonic and "Z = Do" on (Decisions #26–27). */
  function keysOnDo(): boolean {
    const o = display();
    return isRelative(o) && o.keysOnDo;
  }
  /** Note of Z before any octave shift: C3, or the tonic closest to C3 when Z = Do. */
  function origin(): number {
    const o = display();
    return (keysOnDo() && o.tonic && tonicBase(o.tonic)) || DEFAULT_BASE;
  }
  let base = origin();

  function releaseAll(): void {
    for (const h of heldChords.values()) h.release();
    for (const h of heldNotes.values()) h.release();
    heldChords.clear();
    heldNotes.clear();
  }

  function refreshMode(): void {
    const el = $("kb-mode");
    el.classList.toggle("on", playMode);
    const doKey = keysOnDo() ? " · Z = Do" : "";
    el.textContent = playMode
      ? `Play mode ${rangeName(base)}${doKey} · -/= octave · Shift+1–9 chords · Tab to exit`
      : "Tab: play with keyboard";
    document.body.classList.toggle("play-mode", playMode);
    pad.setKeyLabels(playMode ? keyLabels(base) : null);
  }

  function setPlayMode(on: boolean): void {
    playMode = on;
    for (const h of heldNotes.values()) h.release();
    heldNotes.clear();
    refreshMode();
  }

  // Changing the tonic, the mode or "Z = Do" re-bases the keys, keeping the octave shift, and releases held notes.
  let from = base;
  onDisplayChange(() => {
    const next = origin();
    if (next === from) return;
    let octaves = Math.round((base - from) / 12);
    base = next;
    while (octaves !== 0 && shiftBase(base, octaves) === base) octaves -= Math.sign(octaves);
    base = shiftBase(base, octaves);
    from = next;
    for (const h of heldNotes.values()) h.release();
    heldNotes.clear();
    refreshMode();
  });

  window.addEventListener("keydown", (e) => {
    if (helpOpen()) {
      // The dialog closes itself on Esc; "?" closes it too. Nothing else while it is open.
      if (e.key === "?") {
        e.preventDefault();
        toggleHelp();
      }
      return;
    }
    const tag = (e.target as HTMLElement).tagName;
    if (tag === "SELECT") return;
    if (tag === "INPUT" && (e.target as HTMLInputElement).type !== "range") {
      if (e.key === "Escape") (e.target as HTMLElement).blur();
      return;
    }
    if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && (e.shiftKey || e.ctrlKey) && !e.altKey) {
      e.preventDefault();
      transport.nudgeLoop(e.shiftKey ? "a" : "b", e.key === "ArrowLeft" ? -NUDGE : NUDGE);
      return;
    }
    // Alt+←/→ moves the selected annotation (preventDefault also stops the browser's Back / Forward).
    if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && e.altKey && !e.shiftKey && !e.ctrlKey) {
      e.preventDefault();
      notebook.nudgeSelected(e.key === "ArrowLeft" ? -NUDGE : NUDGE);
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (e.code === "Tab" && !e.shiftKey) {
      e.preventDefault();
      setPlayMode(!playMode);
      return;
    }

    // Chord buttons: digits in command mode, Shift+digits in play mode, the numpad in both.
    const chordKey = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    if (chordKey && (!playMode || e.shiftKey || e.code.startsWith("Numpad"))) {
      if (!e.repeat && !heldChords.has(e.code)) {
        const held = chords.press(Number(chordKey[1]) - 1);
        if (held) heldChords.set(e.code, held);
      }
      return;
    }

    if (playMode) {
      const midi = noteForCode(e.code, base);
      if (midi !== null) {
        e.preventDefault();
        if (!e.repeat && !heldNotes.has(e.code)) heldNotes.set(e.code, pad.press(midi));
        return;
      }
      if (e.code === OCTAVE_DOWN || e.code === OCTAVE_UP) {
        if (!e.repeat) {
          base = shiftBase(base, e.code === OCTAVE_UP ? 1 : -1);
          refreshMode();
        }
        return;
      }
      if (/^(?:Key[A-Z]|Digit\d)$/.test(e.code)) return; // other letters and digits do nothing in play mode
    }

    switch (e.key) {
      case " ":
        e.preventDefault();
        transport.togglePlay();
        break;
      case "Escape":
        transport.stop();
        notebook.deselect();
        break;
      case "Delete":
      case "Backspace":
        if (notebook.deleteSelected()) e.preventDefault();
        break;
      case "[":
        transport.setA();
        break;
      case "]":
        transport.setB();
        break;
      case "l":
      case "L":
        transport.toggleLoop();
        break;
      case "f":
      case "F":
        focus.cycle();
        break;
      case "v":
      case "V":
        toggleDisplayMode();
        break;
      case "m":
      case "M":
        e.preventDefault(); // keep the "m" out of the label input that opens
        notebook.addMarker();
        break;
      case ",":
      case ".":
        notebook.jump(e.key === "," ? -1 : 1);
        break;
      case "n":
      case "N":
        e.preventDefault(); // keep the "n" out of the note input that opens
        notebook.addNote();
        break;
      case "p":
      case "P": {
        const chord = chords.lastPlayed();
        if (chord) notebook.pinChord(chord);
        break;
      }
      case "Enter":
        transport.jumpToLoopStart();
        break;
      case "?":
        toggleHelp();
        break;
      case "Home":
        e.preventDefault();
        transport.seekTo(0);
        break;
      case "End":
        e.preventDefault();
        transport.seekTo(Infinity); // clamped to the end
        break;
      case "-":
        controls.stepSpeed(-1);
        break;
      case "=":
      case "+":
        controls.stepSpeed(1);
        break;
      case "0":
        controls.stepSpeed(0);
        break;
      case "ArrowLeft":
        e.preventDefault();
        transport.seekBy(-2);
        break;
      case "ArrowRight":
        e.preventDefault();
        transport.seekBy(2);
        break;
    }
  });

  window.addEventListener("keyup", (e) => {
    heldChords.get(e.code)?.release();
    heldChords.delete(e.code);
    heldNotes.get(e.code)?.release();
    heldNotes.delete(e.code);
  });
  window.addEventListener("blur", releaseAll);

  refreshMode();
}
