import { describe, expect, it } from "vitest";
import { chordLabel, DEFAULT_DISPLAY, degreeOf, looksRoman, noteLabel, parseRoman, resolveChordInput, ROMAN, romanNumeral, solfege, type DisplayOptions } from "./degrees";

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

describe("parseRoman: typed numerals (Decisions #24–25)", () => {
  const parse = (tonic: string, inputs: string[]) => inputs.map((r) => parseRoman(r, tonic));

  it("the Tonal Modes examples backwards", () => {
    expect(parse("C", ["I", "vi", "IV", "V"])).toEqual(["C", "Am", "F", "G"]);
    expect(parse("A", ["i", "bVI", "bIII", "bVII"])).toEqual(["Am", "F", "C", "G"]);
    expect(parse("D", ["I", "bVII", "IV", "I"])).toEqual(["D", "C", "G", "D"]);
    expect(parseRoman("V/Ti", "C")).toBe("G/B");
    expect(parseRoman("vi7", "C")).toBe("Am7");
  });

  it.each([
    ["Imaj7", "Cmaj7"],
    ["V7", "G7"],
    ["Isus4", "Csus4"],
    ["I5", "C5"],
    ["I6/9", "C6/9"],
    ["i6/9", "Cm6/9"],
    ["Iadd9", "Cadd9"],
    ["viiø7", "Bm7b5"],
    ["viiø", "Bm7b5"],
    ["vii°", "Bdim"],
    ["viio", "Bdim"],
    ["vii°7", "Bdim7"],
    ["viio7", "Bdim7"],
    ["I+", "Caug"],
    ["I7#5", "C7#5"],
    ["iMaj7", "CmMaj7"],
    ["i9", "Cm9"],
    ["#IVmaj7", "F#maj7"],
    ["bII", "Db"],
    ["bVII7", "Bb7"],
    ["III/Le", "E/Ab"],
    ["II/Fi", "D/F#"],
    ["V7/ti", "G7/B"],
    ["V/B", "G/B"],
    ["ii7/Sol", "Dm7/G"],
  ])("%s in C → %s", (input, expected) => {
    expect(parseRoman(input, "C")).toBe(expected);
  });

  it("spells by interval from the tonic", () => {
    expect(parseRoman("bIII", "E")).toBe("G");
    expect(parseRoman("#IV", "F")).toBe("B");
    expect(parseRoman("V/Fi", "Eb")).toBe("Bb/A");
    expect(parse("Bb", ["I", "vi7", "IV", "V7", "bVII"])).toEqual(["Bb", "Gm7", "Eb", "F7", "Ab"]);
  });

  it("simplifies double sharps and flats", () => {
    expect(parseRoman("bIII", "Gb")).toBe("A");
    expect(parseRoman("#IV", "C#")).toBe("G"); // F##
    expect(parseRoman("#IV", "F#")).toBe("B#"); // single sharps stay
    expect(parseRoman("VII", "G#")).toBe("G");
  });

  it("round trip with romanNumeral for every root and quality", () => {
    const suffixes = ["", "7", "maj7", "sus4", "add9", "6/9", "9"];
    const lower = ["", "7", "ø7", "°", "°7", "9", "Maj7"];
    for (const tonic of ["C", "A", "Eb", "F#"]) {
      for (const root of ROMAN) {
        const upper = root;
        const minor = root.toLowerCase();
        for (const r of [...suffixes.map((s) => upper + s), ...lower.map((s) => minor + s), upper + "+"]) {
          const symbol = parseRoman(r, tonic);
          expect(symbol, `${r} in ${tonic}`).not.toBeNull();
          expect(romanNumeral(symbol!, tonic), `${r} in ${tonic} → ${symbol}`).toBe(r);
        }
      }
    }
  });

  it("rejects what isn't a numeral", () => {
    expect(parseRoman("Am", "C")).toBeNull();
    expect(parseRoman("Vi", "C")).toBeNull();
    expect(parseRoman("V/Xa", "C")).toBeNull();
    expect(parseRoman("Vxyz", "C")).toBeNull();
    expect(parseRoman("", "C")).toBeNull();
    expect(parseRoman("V", "H")).toBeNull();
  });

  it("tells numerals from symbols by the first letter", () => {
    expect(["V7", "bVII", "#iv", "vi", "Imaj7"].every(looksRoman)).toBe(true);
    expect(["Am", "Bb7", "G/B", "F#", "Cm7(9)", ""].some(looksRoman)).toBe(false);
  });
});

describe("resolveChordInput (Decision #24)", () => {
  it("keeps symbols as typed, with or without a tonic", () => {
    expect(resolveChordInput(" Bb7 ", null)).toEqual({ symbol: "Bb7" });
    expect(resolveChordInput("G/B", "A")).toEqual({ symbol: "G/B" });
  });
  it("converts numerals with the tonic", () => {
    expect(resolveChordInput("bVII", "A")).toEqual({ symbol: "G" });
  });
  it("explains what went wrong", () => {
    expect(resolveChordInput("", "C")).toEqual({ error: "" });
    expect(resolveChordInput("V7", null)).toEqual({ error: "Set the tonic to type Roman numerals" });
    expect(resolveChordInput("Vxyz", "C")).toEqual({ error: "Unknown numeral: Vxyz" });
    expect(resolveChordInput("Hm", "C")).toEqual({ error: "Unknown chord: Hm" });
  });
});
