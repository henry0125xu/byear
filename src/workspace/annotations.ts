import { nextIdNumber, roundTime, type Annotation } from "./workspace";

// Pure helpers for editing a song's annotations. Lists are kept sorted by time;
// each helper returns a new list.

/** Where a new annotation goes (Decision #17): loop A while the loop is on, else the playhead. */
export function pinTime(loop: { a: number; on: boolean }, now: number, duration: number): number {
  return clampTime(loop.on ? loop.a : now, duration);
}

export function clampTime(t: number, duration: number): number {
  return roundTime(Math.min(Math.max(0, t), Math.max(0, duration)));
}

export function newId(list: readonly Annotation[]): string {
  return `a${nextIdNumber(list)}`;
}

/** Adds `a` after any annotation at the same time. */
export function insertAnnotation(list: readonly Annotation[], a: Annotation): Annotation[] {
  const i = list.findIndex((x) => x.time > a.time);
  return i < 0 ? [...list, a] : [...list.slice(0, i), a, ...list.slice(i)];
}

export function removeAnnotation(list: readonly Annotation[], id: string): Annotation[] {
  return list.filter((a) => a.id !== id);
}

/** Moves one annotation to `time` (clamped to the file), keeping the list sorted. */
export function moveAnnotation(list: readonly Annotation[], id: string, time: number, duration: number): Annotation[] {
  const a = list.find((x) => x.id === id);
  if (!a) return [...list];
  return insertAnnotation(removeAnnotation(list, id), { ...a, time: clampTime(time, duration) });
}

/** Replaces one annotation's fields (not its id, type or time). */
export function updateAnnotation<T extends Annotation>(list: readonly Annotation[], id: string, patch: Partial<Omit<T, "id" | "type" | "time">>): Annotation[] {
  return list.map((a) => (a.id === id ? ({ ...a, ...patch } as Annotation) : a));
}

/**
 * Each annotation of one type with the time it lasts until: the next one of that
 * type, or the end of the file (Decision #10).
 */
export function spans<K extends Annotation["type"]>(
  list: readonly Annotation[],
  type: K,
  duration: number,
): { a: Extract<Annotation, { type: K }>; end: number }[] {
  const of = list.filter((a): a is Extract<Annotation, { type: K }> => a.type === type);
  return of.map((a, i) => ({ a, end: i + 1 < of.length ? of[i + 1].time : duration }));
}

/** Chord annotations closer than this are at the same time. */
const SAME_TIME = 0.0005;

/**
 * Pins a chord at `time` (Decision #17). A chord already pinned at that time is
 * replaced (keeping its id), so pinning a better guess at A corrects it.
 * Returns the new list and the id of the pinned annotation.
 */
export function placeChord(
  list: readonly Annotation[],
  chord: { symbol: string; voicing?: number[] },
  time: number,
): { list: Annotation[]; id: string } {
  const pinned = { symbol: chord.symbol, ...(chord.voicing ? { voicing: [...chord.voicing] } : {}) };
  const same = list.find((a) => a.type === "chord" && Math.abs(a.time - time) < SAME_TIME);
  if (same) {
    return { list: list.map((a) => (a === same ? { id: a.id, time: a.time, type: "chord", ...pinned } : a)), id: same.id };
  }
  const id = newId(list);
  return { list: insertAnnotation(list, { id, time, type: "chord", ...pinned }), id };
}
