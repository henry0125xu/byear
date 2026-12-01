import type { Player } from "../audio/player";
import { chordLabel, resolveChordInput } from "../music/degrees";
import {
  adjacent,
  chartSections,
  clampTime,
  currentOf,
  insertAnnotation,
  moveAnnotation,
  newId,
  pinTime,
  placeChord,
  removeAnnotation,
  spans,
  updateAnnotation,
} from "../workspace/annotations";
import { MAX_ANNOTATIONS, MAX_NOTE_TEXT, type Annotation, type ChordEntry } from "../workspace/workspace";
import { workspaceChanged } from "./changes";
import { display, onDisplayChange } from "./display";
import { $, fmt } from "./dom";

export interface Notebook {
  /** `M`: adds a marker at A (loop on) or the playhead, and opens its label for typing. */
  addMarker(): void;
  /** `N`: adds a text note there, and opens it for typing. */
  addNote(): void;
  /** `P` / Shift+click a chord button: pins a copy of the chord at A (loop on) or the playhead. */
  pinChord(chord: ChordEntry): void;
  /** Delete key: removes the selected annotation. False if none is selected. */
  deleteSelected(): boolean;
  /** Alt+←/→: moves the selected annotation. False if none is selected. */
  nudgeSelected(delta: number): boolean;
  deselect(): void;
  /** `,` / `.`: seeks to the previous / next annotation of any type and selects it. */
  jump(dir: -1 | 1): void;
  entries(): Annotation[];
  /** Replaces all annotations without notifying (restoring a workspace). */
  applyEntries(list: Annotation[]): void;
}

const DRAG_THRESHOLD_PX = 4;
/** Two presses on the same annotation within this time edit it (the lane is rebuilt on each press, so "dblclick" can't be used). */
const DOUBLE_PRESS_MS = 400;

/**
 * Lane rows, top to bottom. Each item's label may run to the next one of its type.
 * The note row only shows when the song has notes.
 */
const ROWS = ["marker", "chord", "note"] as const;

export interface NotebookHooks {
  /** Marker times to draw on the waveform. */
  onMarks(times: number[]): void;
  /** Shift+click: loop this range and jump to its start. */
  onLoop(a: number, b: number): void;
}

/** Shorter spans than this can't be looped. */
const MIN_LOOP = 0.05;

/** The stored (absolute) text, used for editing. */
const textOf = (a: Annotation) => (a.type === "marker" ? a.label : a.type === "chord" ? a.symbol : a.text);
/** The text shown: chords follow the display mode (Decision #21). */
const shownOf = (a: Annotation) => (a.type === "chord" ? chordLabel(a.symbol, display()) : textOf(a));
/** Tooltip: the shown text, the absolute chord if different, and the time. */
const tipOf = (a: Annotation) => [shownOf(a), ...(shownOf(a) !== textOf(a) ? [textOf(a)] : []), fmt(a.time, 2)].join(" · ");

/**
 * Annotations (v0.3, Decisions #16–19), shown twice: in the lane above the
 * waveform (markers on the top row, chords below, then notes) and in the chart
 * panel (sections by marker, chords as chips, notes as lines). In both, click
 * seeks and selects, Shift+click loops to the next of its type, double press
 * edits; the lane also drags. The chord and section at the playhead are marked current.
 */
export function setupNotebook(player: Player, hooks: NotebookHooks): Notebook {
  const lane = $("lane");
  const chart = $("chart");
  let list: Annotation[] = [];
  let selected: string | null = null;
  /** The annotation being edited; `isNew` removes it on cancel. */
  let editing: { id: string; isNew: boolean } | null = null;

  const changed = () => {
    workspaceChanged();
    render();
  };

  function render(): void {
    const d = player.duration;
    lane.replaceChildren();
    lane.classList.toggle("has-notes", list.some((a) => a.type === "note"));
    hooks.onMarks(list.filter((a) => a.type === "marker").map((a) => a.time));
    const sorted = [...list].sort((x, y) => x.time - y.time); // a drag can leave `list` out of order
    renderChart(sorted);
    current = { chord: null, marker: null };
    if (!d) return;
    for (const type of ROWS) {
      for (const { a, end } of spans(sorted, type, d)) {
        const el = document.createElement("div");
        el.className = `ann ann-${type}`; // prefixed: a bare "chord" would pick up the chord button style
        el.classList.toggle("selected", a.id === selected);
        el.style.left = `${(a.time / d) * 100}%`;
        el.style.width = `${(Math.max(0, end - a.time) / d) * 100}%`;
        const flag = document.createElement("span");
        flag.className = "flag";
        flag.textContent = shownOf(a);
        flag.title = tipOf(a);
        flag.dataset.id = a.id;
        el.append(flag);
        if (editing?.id === a.id) {
          const input = editor(a);
          input.classList.toggle("flip", a.time / d > 0.75); // open leftwards near the end
          el.append(input);
        }
        lane.append(el);
      }
    }
  }

  function renderChart(sorted: Annotation[]): void {
    chart.replaceChildren(
      ...chartSections(sorted).map(({ marker, items }) => {
        const sec = document.createElement("div");
        sec.className = "sec";
        if (marker) {
          const head = document.createElement("div");
          head.className = "sec-head";
          head.dataset.id = marker.id;
          head.classList.toggle("selected", marker.id === selected);
          head.title = "Click: jump · Shift+click: loop this section · double-click: rename";
          const name = document.createElement("span");
          name.textContent = marker.label;
          const time = document.createElement("span");
          time.className = "num sec-time";
          time.textContent = fmt(marker.time);
          head.append(name, time);
          sec.append(head);
        }
        if (items.length) {
          const body = document.createElement("div");
          body.className = "sec-body";
          for (const a of items) {
            const el = document.createElement("span");
            el.className = a.type === "chord" ? "chip" : "cnote";
            el.classList.toggle("custom", a.type === "chord" && !!a.voicing);
            el.classList.toggle("selected", a.id === selected);
            el.dataset.id = a.id;
            el.textContent = shownOf(a);
            el.title = tipOf(a);
            body.append(el);
          }
          sec.append(body);
        }
        return sec;
      }),
    );
  }

  let lastPress = { id: "", at: 0 };

  // ---- the chord and section at the playhead ----
  let current: { chord: string | null; marker: string | null } = { chord: null, marker: null };

  function markCurrent(): void {
    const t = player.currentTime;
    const next = { chord: currentOf(list, "chord", t), marker: currentOf(list, "marker", t) };
    if (!player.duration || (next.chord === current.chord && next.marker === current.marker)) return;
    current = next;
    for (const el of lane.querySelectorAll<HTMLElement>(".flag")) {
      el.parentElement!.classList.toggle("current", el.dataset.id === current.chord || el.dataset.id === current.marker);
    }
    let chip: HTMLElement | null = null;
    for (const el of chart.querySelectorAll<HTMLElement>("[data-id]")) {
      const on = el.dataset.id === current.chord || el.dataset.id === current.marker;
      el.classList.toggle("current", on);
      if (on && el.classList.contains("chip")) chip = el;
    }
    if (chip && player.playing) keepVisible(chip);
  }

  /** Scrolls the chart (only the chart, not the page) so `el` is in view. */
  function keepVisible(el: HTMLElement): void {
    const c = chart.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    if (r.top < c.top) chart.scrollTop -= c.top - r.top + 6;
    else if (r.bottom > c.bottom) chart.scrollTop += r.bottom - c.bottom + 6;
  }

  /** Shift+click: loops from `id` to the next annotation of its type (or the end). */
  function loopFrom(id: string): void {
    const a = list.find((x) => x.id === id);
    if (!a) return;
    const span = spans(list, a.type, player.duration).find((s) => s.a.id === id);
    if (span && span.end - a.time >= MIN_LOOP) hooks.onLoop(a.time, span.end);
  }

  /** A press on an annotation in the lane or the chart; true if it was handled without a drag. */
  function pressed(id: string, e: PointerEvent): boolean {
    if (lastPress.id === id && e.timeStamp - lastPress.at < DOUBLE_PRESS_MS) {
      lastPress = { id: "", at: 0 };
      startEdit(id, false);
      return true;
    }
    lastPress = { id, at: e.timeStamp };
    selected = id;
    if (e.shiftKey) {
      render();
      loopFrom(id);
      return true;
    }
    return false;
  }

  /**
   * New text for an annotation, or why it isn't acceptable. A chord without a
   * voicing must parse or be a numeral (Decision #24, stored as the absolute
   * symbol); a builder chord's name is only a label (as on its button), but a
   * numeral that converts is still converted.
   */
  function validate(a: Annotation, text: string): { patch: Partial<Annotation> } | { error: string } {
    if (!text) return { error: "" };
    if (a.type === "marker") return { patch: { label: text } };
    if (a.type === "note") return { patch: { text } };
    const r = resolveChordInput(text, display().tonic);
    if ("symbol" in r) return { patch: { symbol: r.symbol } };
    return a.voicing ? { patch: { symbol: text } } : r;
  }

  function editor(a: Annotation): HTMLInputElement {
    const input = document.createElement("input");
    input.className = "ann-edit";
    input.maxLength = a.type === "note" ? MAX_NOTE_TEXT : 40;
    input.classList.toggle("wide", a.type === "note");
    input.placeholder = a.type === "marker" ? "Section name" : a.type === "chord" ? (display().tonic ? "Chord or numeral" : "Chord") : "Note";
    input.value = editing?.isNew ? "" : textOf(a);
    let done = false;
    const finish = (commit: boolean) => {
      if (done || !editing) return;
      const { id, isNew } = editing;
      const result = commit ? validate(a, input.value.trim()) : null;
      const patch = result && "patch" in result ? result.patch : null;
      if (result && "error" in result && result.error && document.activeElement === input) {
        input.classList.add("invalid"); // Enter on a bad chord: keep editing
        input.title = result.error;
        return;
      }
      done = true;
      editing = null;
      if (patch) list = updateAnnotation(list, id, patch);
      else if (isNew) list = removeAnnotation(list, id);
      else return render();
      changed();
    };
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        finish(e.key === "Enter");
      }
    });
    input.addEventListener("input", () => {
      input.classList.remove("invalid");
      input.title = "";
    });
    input.addEventListener("blur", () => finish(true));
    requestAnimationFrame(() => {
      input.focus();
      input.select();
    });
    return input;
  }

  function startEdit(id: string, isNew: boolean): void {
    editing = { id, isNew };
    selected = id;
    render();
  }

  const timeAt = (clientX: number) => {
    const r = lane.getBoundingClientRect();
    return clampTime(((clientX - r.left) / r.width) * player.duration, player.duration);
  };

  // ---- pointer: click seeks and selects, drag moves, double press edits ----
  let drag: { id: string; startX: number; moved: boolean } | null = null;

  lane.addEventListener("pointerdown", (e) => {
    if (editing) return; // the editor's blur commits it
    const id = (e.target as HTMLElement).closest<HTMLElement>(".flag")?.dataset.id;
    if (!id) {
      if (selected) {
        selected = null;
        render();
      }
      return;
    }
    e.preventDefault(); // no text selection while dragging
    if (pressed(id, e)) return;
    lane.setPointerCapture(e.pointerId);
    drag = { id, startX: e.clientX, moved: false };
    render();
  });

  // The chart: no dragging, otherwise like the lane.
  chart.addEventListener("pointerdown", (e) => {
    if (editing) return;
    const id = (e.target as HTMLElement).closest<HTMLElement>("[data-id]")?.dataset.id;
    if (!id) return;
    e.preventDefault();
    if (pressed(id, e)) return;
    render();
    const a = list.find((x) => x.id === id);
    if (a) player.seek(a.time);
  });

  lane.addEventListener("pointermove", (e) => {
    if (!drag) return;
    if (Math.abs(e.clientX - drag.startX) > DRAG_THRESHOLD_PX) drag.moved = true;
    if (!drag.moved) return;
    const t = timeAt(e.clientX);
    list = list.map((a) => (a.id === drag!.id ? { ...a, time: t } : a));
    render();
  });

  const endDrag = (e: PointerEvent) => {
    if (!drag) return;
    const { id, moved } = drag;
    drag = null;
    if (moved) {
      const a = list.find((x) => x.id === id);
      if (a) list = moveAnnotation(list, id, a.time, player.duration); // re-sort
      changed();
    } else if (e.type === "pointerup") {
      const a = list.find((x) => x.id === id);
      if (a) player.seek(a.time);
    }
  };
  lane.addEventListener("pointerup", endDrag);
  lane.addEventListener("pointercancel", endDrag);

  const full = () => !player.duration || editing !== null || list.length >= MAX_ANNOTATIONS;
  const here = () => pinTime(player.loop, player.currentTime, player.duration);

  /** Adds an empty marker or note and opens it; it is removed again if left empty. */
  function addText(type: "marker" | "note"): void {
    if (full()) return;
    const id = newId(list);
    const time = here();
    list = insertAnnotation(list, type === "marker" ? { id, time, type, label: "" } : { id, time, type, text: "" });
    startEdit(id, true);
  }

  onDisplayChange(render);

  (function frame() {
    if (!drag) markCurrent();
    requestAnimationFrame(frame);
  })();

  return {
    addMarker: () => addText("marker"),
    addNote: () => addText("note"),
    pinChord(chord) {
      if (full()) return;
      const r = placeChord(list, chord, here());
      list = r.list;
      selected = r.id;
      changed();
    },
    deleteSelected() {
      if (!selected || !list.some((a) => a.id === selected)) return false;
      list = removeAnnotation(list, selected);
      selected = null;
      changed();
      return true;
    },
    nudgeSelected(delta) {
      const a = list.find((x) => x.id === selected);
      if (!a) return false;
      list = moveAnnotation(list, a.id, a.time + delta, player.duration);
      changed();
      if (player.playing) player.seek(list.find((x) => x.id === a.id)!.time);
      return true;
    },
    deselect() {
      if (!selected) return;
      selected = null;
      render();
    },
    jump(dir) {
      if (editing) return;
      const a = adjacent(list, player.currentTime, dir);
      if (!a) return;
      selected = a.id;
      player.seek(a.time);
      render();
    },
    entries: () => list.map((a) => ({ ...a })),
    applyEntries(entries) {
      list = entries.map((a) => ({ ...a }));
      selected = null;
      editing = null;
      render();
    },
  };
}
