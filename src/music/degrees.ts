import { Note } from "tonal";
import { parseChord } from "./chords";

// Tonal modes (v0.4, Decisions #20–22): labels derived from absolute pitches and
// the song's tonic. Nothing here is stored; it is only display.

/** Semitones from the tonic → syllable and Roman root (one fixed table, see the proposal). */
export const SOLFEGE = ["Do", "Ra", "Re", "Me", "Mi", "Fa", "Fi", "Sol", "Le", "La", "Te", "Ti"] as const;
export const ROMAN = ["I", "bII", "II", "bIII", "III", "IV", "#IV", "V", "bVI", "VI", "bVII", "VII"] as const;

/** Fixed do (C = Do), chromatic syllables spelled with sharps or flats. */
const FIXED_DO_SHARP = ["Do", "Di", "Re", "Ri", "Mi", "Fa", "Fi", "Sol", "Si", "La", "Li", "Ti"];
const FIXED_DO_FLAT = ["Do", "Ra", "Re", "Me", "Mi", "Fa", "Se", "Sol", "Le", "La", "Te", "Ti"];
const LETTER_SHARP = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const LETTER_FLAT = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];

export type DisplayMode = "fixed" | "movable";

export interface DisplayOptions {
  mode: DisplayMode;
  /** The song's tonic (pitch class), or null if not set: Movable then falls back to absolute names. */
  tonic: string | null;
  /** Movable: add the absolute name, `vi7 (Am7)`. */
  showAbsolute: boolean;
  /** Fixed: single notes as fixed-do syllables (C = Do) instead of letters. */
  fixedDo: boolean;
  /** Fixed: spell single notes with flats instead of sharps. */
  flats: boolean;
}

export const DEFAULT_DISPLAY: DisplayOptions = { mode: "fixed", tonic: null, showAbsolute: false, fixedDo: false, flats: false };

/** True when labels are relative to a tonic (Movable with a tonic set). */
export const isRelative = (o: DisplayOptions): o is DisplayOptions & { tonic: string } => o.mode === "movable" && !!o.tonic;

const chroma = (pc: string): number | null => {
  const c = Note.chroma(pc);
  return typeof c === "number" && Number.isFinite(c) ? c : null;
};

/** Semitones (0–11) from `tonic` up to `pc`; null if either isn't a note. */
export function degreeOf(pc: string, tonic: string): number | null {
  const a = chroma(pc);
  const t = chroma(tonic);
  return a === null || t === null ? null : (a - t + 12) % 12;
}

export function solfege(pc: string, tonic: string): string | null {
  const d = degreeOf(pc, tonic);
  return d === null ? null : SOLFEGE[d];
}

type Quality = "major" | "minor" | "dim" | "aug";

/** Root, suffix and slash bass of a symbol; also works on builder names that don't parse (`Cm7(9)/Eb`). */
const SYMBOL = /^([A-G](?:#|b)?)(.*?)(?:\/([A-G](?:#|b)?))?$/;

/** A suffix made only of chord-symbol parts, for names that don't parse (builder names such as `m7(9)`). */
const SUFFIX = /^(?:maj|Maj|M|min|m|dim|aug|sus|add|alt|ø|°|o|\+|-|#|b|\d+|\(|\)|,|\/)*$/;

/** The quality marker at the start of a suffix, as it is written in a Roman numeral, and what follows it. */
function splitQuality(suffix: string): { quality: Quality | null; rest: string } {
  const rules: [RegExp, Quality, string][] = [
    [/^(?:m7b5|m7-5|min7b5|ø7?)/, "dim", "ø7"],
    [/^(?:dim7|°7|o7)/, "dim", "°7"],
    [/^(?:dim|°|o(?![a-z]))/, "dim", "°"],
    [/^(?:aug|\+)/, "aug", "+"],
    [/^(?:min|m(?!aj)|-)/, "minor", ""],
  ];
  for (const [re, quality, mark] of rules) {
    const m = re.exec(suffix);
    if (m) return { quality, rest: mark + suffix.slice(m[0].length) };
  }
  return { quality: null, rest: suffix };
}

/** Quality from intervals (Decision #22): minor 3rd + dim 5th, minor 3rd, major 3rd + aug 5th, else major. */
function qualityOf(intervals: string[]): Quality {
  const has = (iv: string) => intervals.includes(iv);
  if (has("3m") && has("5d")) return "dim";
  if (has("3m")) return "minor";
  if (has("3M") && has("5A")) return "aug";
  return "major";
}

/**
 * Roman numeral for a chord symbol relative to `tonic` (Decision #22), e.g.
 * `Am7` in C → `vi7`, `G/B` in C → `V/Ti`. Null for names that aren't a chord
 * symbol (a builder note list such as `C4 E4 G4`).
 */
export function romanNumeral(symbol: string, tonic: string): string | null {
  const text = symbol.trim();
  if (/\s/.test(text)) return null;
  const m = SYMBOL.exec(text);
  if (!m) return null;
  const [, root, suffix, bass] = m;
  const degree = degreeOf(root, tonic);
  if (degree === null) return null;
  const parsed = parseChord(text);
  if (!parsed && !SUFFIX.test(suffix)) return null;
  const split = splitQuality(suffix);
  const quality = parsed ? qualityOf(parsed.intervals) : (split.quality ?? "major");
  const numeral = quality === "minor" || quality === "dim" ? ROMAN[degree].toLowerCase() : ROMAN[degree];
  const bassName = bass ? solfege(bass, tonic) : null;
  return numeral + split.rest + (bassName ? `/${bassName}` : "");
}

/** A chord button's or annotation's label: as typed in Fixed, Roman numeral in Movable (Decisions #20–21). */
export function chordLabel(symbol: string, o: DisplayOptions): string {
  if (!isRelative(o)) return symbol;
  const roman = romanNumeral(symbol, o.tonic);
  if (!roman) return symbol;
  return o.showAbsolute ? `${roman} (${symbol})` : roman;
}

/** A single note's label (note grid, piano): letters or fixed do in Fixed, solfege in Movable. */
export function noteLabel(midi: number, o: DisplayOptions, withOctave = true): string {
  const pc = ((midi % 12) + 12) % 12;
  const octave = withOctave ? String(Math.floor(midi / 12) - 1) : "";
  if (isRelative(o)) {
    const t = chroma(o.tonic) ?? 0;
    return SOLFEGE[(pc - t + 12) % 12] + octave;
  }
  const names = o.fixedDo ? (o.flats ? FIXED_DO_FLAT : FIXED_DO_SHARP) : o.flats ? LETTER_FLAT : LETTER_SHARP;
  return names[pc] + octave;
}
