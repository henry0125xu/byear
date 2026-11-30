import { parseChord } from "../music/chords";

/**
 * Per-song state, saved automatically and exportable as JSON.
 * Global preferences (sound, engine, volumes, views) are not part of it.
 *
 * Adding an optional field with a default in `parseWorkspace` needs no new
 * version; renaming or changing the meaning of a field does.
 */
export const WORKSPACE_VERSION = 1;

export interface Workspace {
  version: typeof WORKSPACE_VERSION;
  /** The audio file this belongs to; matched by name and length (Decision #11). */
  file: { name: string; duration: number };
  loop: { a: number; b: number; on: boolean };
  /** Playback rate, 1 = 100%. */
  speed: number;
  semitones: number;
  cents: number;
  /** Chord buttons, in order. */
  chords: ChordEntry[];
  /** Pitch class such as "A" or "Bb"; null until set (v0.2 step 2). */
  tonic: string | null;
  /** Timeline annotations, sorted by time (v0.3, Decisions #16–19). */
  annotations: Annotation[];
}

/**
 * A chord button. `symbol` is the name shown; it must parse as a chord unless
 * `voicing` is given (builder chords), in which case it is only a label.
 */
export interface ChordEntry {
  symbol: string;
  /** Exact MIDI notes, low to high (chord builder). Without it the voicing follows the sound. */
  voicing?: number[];
}

/**
 * Something pinned to a time in the song. A marker lasts until the next marker,
 * a chord until the next chord (Decision #10). A chord annotation carries its own
 * copy of the chord (Decision #16), with the same rules as `ChordEntry`.
 */
export type Annotation =
  | { id: string; time: number; type: "marker"; label: string }
  | { id: string; time: number; type: "chord"; symbol: string; voicing?: number[] }
  | { id: string; time: number; type: "note"; text: string };

export type AnnotationType = Annotation["type"];

const MAX_LABEL = 40;
const MAX_NOTES = 12;
export const MAX_NOTE_TEXT = 500;
export const MAX_ANNOTATIONS = 2000;
export const DEFAULT_MARKER_LABEL = "Marker";

/** Valid voicing: whole MIDI notes on the 88 keys, sorted, no duplicates; null if none are valid. */
function repairVoicing(v: unknown): number[] | null {
  if (!Array.isArray(v)) return null;
  const notes = [...new Set(v.filter((m): m is number => Number.isInteger(m) && m >= 21 && m <= 108))];
  notes.sort((a, b) => a - b);
  return notes.length ? notes.slice(0, MAX_NOTES) : null;
}

export const SPEED_RANGE = [0.25, 1.25] as const;
export const SEMITONE_RANGE = [-12, 12] as const;
export const CENT_RANGE = [-50, 50] as const;

const STORAGE_PREFIX = "byear.ws.";

/** localStorage key for a file. Length is rounded so tiny decoder differences still match. */
export function workspaceKey(name: string, duration: number): string {
  return `${STORAGE_PREFIX}${name}|${duration.toFixed(1)}`;
}

export function defaultWorkspace(name: string, duration: number): Workspace {
  return {
    version: WORKSPACE_VERSION,
    file: { name, duration },
    loop: { a: 0, b: duration, on: false },
    speed: 1,
    semitones: 0,
    cents: 0,
    chords: [],
    tonic: null,
    annotations: [],
  };
}

export type ParseResult = { ok: true; workspace: Workspace } | { ok: false; error: string };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const num = (v: unknown, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);
const clamp = (v: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, v));

/**
 * Validates data read from storage or an imported file. Bad or missing fields
 * fall back to defaults; chord symbols that no longer parse are dropped.
 */
export function parseWorkspace(data: unknown): ParseResult {
  if (!isObj(data)) return { ok: false, error: "Not a ByEar workspace" };
  const version = data.version;
  if (typeof version !== "number") return { ok: false, error: "Not a ByEar workspace" };
  if (version > WORKSPACE_VERSION) return { ok: false, error: "Made by a newer version of ByEar" };

  const file = isObj(data.file) ? data.file : {};
  const name = typeof file.name === "string" ? file.name : "";
  const duration = Math.max(0, num(file.duration, 0));
  const ws = defaultWorkspace(name, duration);

  if (isObj(data.loop)) {
    let a = Math.max(0, num(data.loop.a, 0));
    let b = Math.max(0, num(data.loop.b, duration));
    if (duration > 0) [a, b] = [Math.min(a, duration), Math.min(b, duration)];
    if (a > b) [a, b] = [b, a];
    ws.loop = { a, b, on: data.loop.on === true };
  }
  ws.speed = clamp(num(data.speed, 1), SPEED_RANGE);
  ws.semitones = Math.round(clamp(num(data.semitones, 0), SEMITONE_RANGE));
  ws.cents = Math.round(clamp(num(data.cents, 0), CENT_RANGE));
  if (Array.isArray(data.chords)) {
    ws.chords = [];
    for (const c of data.chords) {
      const chord = isObj(c) ? repairChord(c) : null;
      if (chord) ws.chords.push(chord);
    }
  }
  ws.tonic = typeof data.tonic === "string" && /^[A-G][#b]?$/.test(data.tonic) ? data.tonic : null;
  ws.annotations = repairAnnotations(data.annotations, duration);
  return { ok: true, workspace: ws };
}

/** Rounds a time to whole milliseconds, so saved files stay readable. */
export const roundTime = (t: number) => Math.round(t * 1000) / 1000;

/** A chord as stored on a button or an annotation; null if unusable. */
function repairChord(c: Record<string, unknown>): { symbol: string; voicing?: number[] } | null {
  if (typeof c.symbol !== "string") return null;
  const symbol = c.symbol.trim().slice(0, MAX_LABEL);
  const voicing = repairVoicing(c.voicing);
  if (voicing) return { symbol: symbol || "Chord", voicing };
  return parseChord(symbol) ? { symbol } : null;
}

/**
 * Valid annotations, sorted by time (stable). Times are kept inside the file and
 * rounded to ms; unusable entries are dropped; missing or repeated ids get new ones.
 */
export function repairAnnotations(v: unknown, duration: number): Annotation[] {
  if (!Array.isArray(v)) return [];
  const out: Annotation[] = [];
  for (const a of v) {
    if (out.length >= MAX_ANNOTATIONS) break;
    if (!isObj(a) || typeof a.time !== "number" || !Number.isFinite(a.time)) continue;
    let time = Math.max(0, a.time);
    if (duration > 0) time = Math.min(time, duration);
    time = roundTime(time);
    const id = typeof a.id === "string" ? a.id.slice(0, 20) : "";
    if (a.type === "marker") {
      const label = typeof a.label === "string" ? a.label.trim().slice(0, MAX_LABEL) : "";
      out.push({ id, time, type: "marker", label: label || DEFAULT_MARKER_LABEL });
    } else if (a.type === "chord") {
      const chord = repairChord(a);
      if (chord) out.push({ id, time, type: "chord", ...chord });
    } else if (a.type === "note") {
      const text = typeof a.text === "string" ? a.text.trim().slice(0, MAX_NOTE_TEXT) : "";
      if (text) out.push({ id, time, type: "note", text });
    }
  }
  const seen = new Set<string>();
  let next = nextIdNumber(out);
  for (const a of out) {
    if (!a.id || seen.has(a.id)) a.id = `a${next++}`;
    seen.add(a.id);
  }
  return out.sort((x, y) => x.time - y.time);
}

/** One more than the largest `a<n>` id in use. */
export function nextIdNumber(list: readonly Annotation[]): number {
  let n = 0;
  for (const a of list) {
    const m = /^a(\d+)$/.exec(a.id);
    if (m) n = Math.max(n, Number(m[1]));
  }
  return n + 1;
}

/** Parses JSON text (from storage or a file). */
export function parseWorkspaceJson(text: string): ParseResult {
  try {
    return parseWorkspace(JSON.parse(text));
  } catch {
    return { ok: false, error: "Not valid JSON" };
  }
}

export function serializeWorkspace(ws: Workspace): string {
  return JSON.stringify(ws, null, 2);
}

/** Suggested export file name: "song.mp3" → "song.byear.json". */
export function exportFileName(audioName: string): string {
  const base = audioName.replace(/\.[^.]+$/, "") || "workspace";
  return `${base}.byear.json`;
}
