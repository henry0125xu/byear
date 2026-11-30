import type { Player } from "../audio/player";
import { parseChord } from "../music/chords";
import {
  clampTime,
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

const textOf = (a: Annotation) => (a.type === "marker" ? a.label : a.type === "chord" ? a.symbol : a.text);

/**
 * Annotations (v0.3, Decisions #16–19), shown in the lane above the waveform:
 * markers on the top row, chords below, then notes. Click seeks and selects, drag moves,
 * double press edits.
 */
export function setupNotebook(player: Player, onMarks: (times: number[]) => void): Notebook {
  const lane = $("lane");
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
    onMarks(list.filter((a) => a.type === "marker").map((a) => a.time));
    if (!d) return;
    const sorted = [...list].sort((x, y) => x.time - y.time); // a drag can leave `list` out of order
    for (const type of ROWS) {
      for (const { a, end } of spans(sorted, type, d)) {
        const el = document.createElement("div");
        el.className = `ann ann-${type}`; // prefixed: a bare "chord" would pick up the chord button style
        el.classList.toggle("selected", a.id === selected);
        el.style.left = `${(a.time / d) * 100}%`;
        el.style.width = `${(Math.max(0, end - a.time) / d) * 100}%`;
        const flag = document.createElement("span");
        flag.className = "flag";
        flag.textContent = textOf(a);
        flag.title = `${textOf(a)} · ${fmt(a.time, 2)}`;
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

  /**
   * New text for an annotation, or null if it isn't acceptable. A chord without a
   * voicing must parse; a builder chord's name is only a label (as on its button).
   */
  function validate(a: Annotation, text: string): Partial<Annotation> | null {
    if (!text) return null;
    if (a.type === "marker") return { label: text };
    if (a.type === "chord") return a.voicing || parseChord(text) ? { symbol: text } : null;
    return { text };
  }

  function editor(a: Annotation): HTMLInputElement {
    const input = document.createElement("input");
    input.className = "ann-edit";
    input.maxLength = a.type === "note" ? MAX_NOTE_TEXT : 40;
    input.classList.toggle("wide", a.type === "note");
    input.placeholder = a.type === "marker" ? "Section name" : a.type === "chord" ? "Chord" : "Note";
    input.value = editing?.isNew ? "" : textOf(a);
    let done = false;
    const finish = (commit: boolean) => {
      if (done || !editing) return;
      const { id, isNew } = editing;
      const patch = commit ? validate(a, input.value.trim()) : null;
      if (commit && !patch && input.value.trim() && document.activeElement === input) {
        input.classList.add("invalid"); // Enter on a bad chord: keep editing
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
    input.addEventListener("input", () => input.classList.remove("invalid"));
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
  let lastPress = { id: "", at: 0 };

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
    if (lastPress.id === id && e.timeStamp - lastPress.at < DOUBLE_PRESS_MS) {
      lastPress = { id: "", at: 0 };
      return startEdit(id, false);
    }
    lastPress = { id, at: e.timeStamp };
    lane.setPointerCapture(e.pointerId);
    drag = { id, startX: e.clientX, moved: false };
    selected = id;
    render();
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
    entries: () => list.map((a) => ({ ...a })),
    applyEntries(entries) {
      list = entries.map((a) => ({ ...a }));
      selected = null;
      editing = null;
      render();
    },
  };
}
