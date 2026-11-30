import { describe, expect, it } from "vitest";
import { chordLabel, DEFAULT_DISPLAY, degreeOf, noteLabel, romanNumeral, solfege, type DisplayOptions } from "./degrees";

const roman = (tonic: string, symbols: string[]) => symbols.map((s) => romanNumeral(s, tonic));

describe("the proposal's examples (Tonal Modes)", () => {
  it("tonic C: C Am F G → I vi IV V", () => {
    expect(roman("C", ["C", "Am", "F", "G"])).toEqual(["I", "vi", "IV", "V"]);
  });
  it("tonic A: Am F C G → i bVI bIII bVII", () => {
    expect(roman("A", ["Am", "F", "C", "G"])).toEqual(["i", "bVI", "bIII", "bVII"]);
  });
  it("tonic D (Mixolydian): D C G D → I bVII IV I", () => {
    expect(roman("D", ["D", "C", "G", "D"])).toEqual(["I", "bVII", "IV", "I"]);
  });
  it("tonic C, la-based reading: Am F C G → vi IV I V", () => {
    expect(roman("C", ["Am", "F", "C", "G"])).toEqual(["vi", "IV", "I", "V"]);
  });
  it("slash bass as solfege: G/B in C → V/Ti", () => {
    expect(romanNumeral("G/B", "C")).toBe("V/Ti");
  });
  it("Am7 in C → vi7, with the absolute name alongside → vi7 (Am7)", () => {
    expect(romanNumeral("Am7", "C")).toBe("vi7");
    expect(chordLabel("Am7", { ...DEFAULT_DISPLAY, mode: "movable", tonic: "C", showAbsolute: true })).toBe("vi7 (Am7)");
  });
});

describe("romanNumeral: quality and suffix (Decision #22)", () => {
  it.each([
    ["Cmaj7", "Imaj7"],
    ["C7", "I7"],
    ["Csus4", "Isus4"],
    ["C5", "I5"],
    ["C6/9", "I6/9"],
    ["Cadd9", "Iadd9"],
    ["Bm7b5", "viiø7"],
    ["Bdim", "vii°"],
    ["Bdim7", "vii°7"],
    ["Caug", "I+"],
    ["C+", "I+"],
    ["C7#5", "I7#5"],
    ["CmMaj7", "iMaj7"],
    ["Cm9", "i9"],
    ["F#maj7", "#IVmaj7"],
    ["Gb", "#IV"],
    ["Db", "bII"],
    ["Bb7", "bVII7"],
    ["E/G#", "III/Le"],
    ["D/F#", "II/Fi"],
    ["G7/B", "V7/Ti"],
  ])("%s in C → %s", (symbol, expected) => {
    expect(romanNumeral(symbol, "C")).toBe(expected);
  });

  it("works with a flat tonic", () => {
    expect(roman("Bb", ["Bb", "Gm7", "Eb", "F7", "Ab"])).toEqual(["I", "vi7", "IV", "V7", "bVII"]);
  });

  it("builder names that don't parse follow the same rules on their text", () => {
    expect(romanNumeral("Cm7(9)", "Bb")).toBe("ii7(9)");
    expect(romanNumeral("C(add9)/E", "C")).toBe("I(add9)/Mi");
  });

  it("note lists and junk are not chord symbols", () => {
    expect(romanNumeral("C4 E4 G4", "C")).toBeNull();
    expect(romanNumeral("Chord", "C")).toBeNull();
    expect(romanNumeral("", "C")).toBeNull();
  });
});

describe("degrees and solfege", () => {
  it("counts semitones up from the tonic", () => {
    expect(degreeOf("C", "C")).toBe(0);
    expect(degreeOf("G", "A")).toBe(10);
    expect(degreeOf("X", "C")).toBeNull();
  });
  it("uses the fixed chromatic table", () => {
    expect(["A", "Bb", "B", "C", "C#", "D", "Eb", "E", "F", "F#", "G", "G#"].map((pc) => solfege(pc, "A"))).toEqual([
      "Do", "Ra", "Re", "Me", "Mi", "Fa", "Fi", "Sol", "Le", "La", "Te", "Ti",
    ]);
  });
});

describe("labels by display mode (Decisions #20–21)", () => {
  const fixed: DisplayOptions = DEFAULT_DISPLAY;
  const movable = (tonic: string | null): DisplayOptions => ({ ...DEFAULT_DISPLAY, mode: "movable", tonic });

  it("Fixed keeps the chord as typed", () => {
    expect(chordLabel("Gb/Bb", fixed)).toBe("Gb/Bb");
  });

  it("Movable without a tonic falls back to absolute names", () => {
    expect(chordLabel("Am7", movable(null))).toBe("Am7");
    expect(noteLabel(61, movable(null))).toBe("C#4");
  });

  it("Movable leaves note-list names alone", () => {
    expect(chordLabel("C4 E4", { ...movable("C"), showAbsolute: true })).toBe("C4 E4");
  });

  it("single notes: letters with ♯ or ♭, or fixed do", () => {
    expect(noteLabel(61, fixed)).toBe("C#4");
    expect(noteLabel(61, { ...fixed, flats: true })).toBe("Db4");
    expect(noteLabel(61, { ...fixed, fixedDo: true })).toBe("Di4");
    expect(noteLabel(61, { ...fixed, fixedDo: true, flats: true })).toBe("Ra4");
    expect(noteLabel(21, fixed)).toBe("A0");
    expect(noteLabel(60, fixed, false)).toBe("C");
  });

  it("single notes in Movable: solfege from the tonic", () => {
    expect(noteLabel(69, movable("A"))).toBe("Do4");
    expect(noteLabel(67, movable("A"))).toBe("Te4");
    expect(noteLabel(60, movable("Eb"), false)).toBe("La");
  });
});
