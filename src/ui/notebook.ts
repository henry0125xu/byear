import type { Player } from "../audio/player";
import {
  clampTime,
  insertAnnotation,
  moveAnnotation,
  newId,
  pinTime,
  removeAnnotation,
  spans,
  updateAnnotation,
} from "../workspace/annotations";
import { MAX_ANNOTATIONS, type Annotation } from "../workspace/workspace";
import { workspaceChanged } from "./changes";
import { $, fmt } from "./dom";

export interface Notebook {
  /** `M`: adds a marker at A (loop on) or the playhead, and opens its label for typing. */
  addMarker(): void;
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
/** Two presses on the same annotation within this time rename it (the lane is rebuilt on each press, so "dblclick" can't be used). */
const DOUBLE_PRESS_MS = 400;

/**
 * Annotations (v0.3, Decisions #16–19). Step 1: markers in the lane above the
 * waveform. Click seeks and selects, drag moves, double-click renames.
 */
export function setupNotebook(player: Player, onMarks: (times: number[]) => void): Notebook {
  const lane = $("lane");
  let list: Annotation[] = [];
  let selected: string | null = null;
  /** The annotation being renamed; `isNew` removes it on cancel. */
  let editing: { id: string; isNew: boolean } | null = null;

  const changed = () => {
    workspaceChanged();
    render();
  };

  function render(): void {
    const d = player.duration;
    lane.replaceChildren();
    onMarks(list.filter((a) => a.type === "marker").map((a) => a.time));
    if (!d) return;
    const sorted = [...list].sort((x, y) => x.time - y.time); // a drag can leave `list` out of order
    for (const { a, end } of spans(sorted, "marker", d)) {
      const el = document.createElement("div");
      el.className = "ann marker";
      el.classList.toggle("selected", a.id === selected);
      el.style.left = `${(a.time / d) * 100}%`;
      el.style.width = `${(Math.max(0, end - a.time) / d) * 100}%`;
      const flag = document.createElement("span");
      flag.className = "flag";
      flag.textContent = a.label;
      flag.title = `${a.label} · ${fmt(a.time, 2)}`;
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

  function editor(a: Extract<Annotation, { type: "marker" }>): HTMLInputElement {
    const input = document.createElement("input");
    input.className = "ann-edit";
    input.maxLength = 40;
    input.placeholder = "Section name";
    input.value = editing?.isNew ? "" : a.label;
    let done = false;
    const finish = (commit: boolean) => {
      if (done || !editing) return;
      done = true;
      const { id, isNew } = editing;
      editing = null;
      const label = input.value.trim();
      if (commit && label) list = updateAnnotation(list, id, { label });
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

  // ---- pointer: click seeks and selects, drag moves, double-click renames ----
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

  return {
    addMarker() {
      const d = player.duration;
      if (!d || editing || list.length >= MAX_ANNOTATIONS) return;
      const id = newId(list);
      list = insertAnnotation(list, { id, time: pinTime(player.loop, player.currentTime, d), type: "marker", label: "" });
      startEdit(id, true);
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
