import { describe, expect, it } from "vitest";
import {
  defaultWorkspace,
  exportFileName,
  parseWorkspace,
  parseWorkspaceJson,
  serializeWorkspace,
  workspaceKey,
  WORKSPACE_VERSION,
  type Workspace,
} from "./workspace";

const sample = (): Workspace => ({
  version: WORKSPACE_VERSION,
  file: { name: "Song.mp3", duration: 215.4 },
  loop: { a: 12.35, b: 20.1, on: true },
  speed: 0.6,
  semitones: -2,
  cents: 15,
  chords: [{ symbol: "Am7" }, { symbol: "G/B" }, { symbol: "C6/9" }, { symbol: "Cm7(9)/Eb", voicing: [51, 55, 58, 60, 74] }],
  tonic: "A",
  annotations: [
    { id: "a1", time: 0, type: "marker", label: "Intro" },
    { id: "a2", time: 12.35, type: "chord", symbol: "Am7" },
    { id: "a3", time: 14.8, type: "chord", symbol: "Cmaj7(9)", voicing: [48, 55, 59, 62, 64] },
    { id: "a4", time: 30.1, type: "note", text: "bass walks down here" },
  ],
});

function parsed(data: unknown): Workspace {
  const r = parseWorkspace(data);
  if (!r.ok) throw new Error(r.error);
  return r.workspace;
}

describe("round trip", () => {
  it("serialize → parse gives the same workspace", () => {
    const ws = sample();
    const r = parseWorkspaceJson(serializeWorkspace(ws));
    expect(r).toEqual({ ok: true, workspace: ws });
  });

  it("defaults round-trip too", () => {
    const ws = defaultWorkspace("x.wav", 10);
    expect(parsed(JSON.parse(serializeWorkspace(ws)))).toEqual(ws);
  });
});

describe("rejects", () => {
  it.each([null, 42, "x", [], {}, { version: "1" }])("%j", (data) => {
    expect(parseWorkspace(data).ok).toBe(false);
  });

  it("bad JSON", () => {
    expect(parseWorkspaceJson("{nope")).toEqual({ ok: false, error: "Not valid JSON" });
  });

  it("a newer version", () => {
    const r = parseWorkspace({ ...sample(), version: WORKSPACE_VERSION + 1 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/newer/);
  });
});

describe("repairs", () => {
  it("fills missing fields with defaults", () => {
    const ws = parsed({ version: 1, file: { name: "a.mp3", duration: 30 } });
    expect(ws).toEqual(defaultWorkspace("a.mp3", 30));
  });

  it("clamps speed, transpose and cents to the slider ranges", () => {
    const ws = parsed({ ...sample(), speed: 9, semitones: -40, cents: 77.6 });
    expect(ws.speed).toBe(1.25);
    expect(ws.semitones).toBe(-12);
    expect(ws.cents).toBe(50);
  });

  it("rounds transpose and cents to whole steps", () => {
    const ws = parsed({ ...sample(), semitones: 2.4, cents: -10.6 });
    expect(ws.semitones).toBe(2);
    expect(ws.cents).toBe(-11);
  });

  it("orders loop edges and keeps them inside the file", () => {
    const ws = parsed({ ...sample(), loop: { a: 300, b: 50, on: true } });
    expect(ws.loop).toEqual({ a: 50, b: 215.4, on: true });
  });

  it("ignores non-number values", () => {
    const ws = parsed({ ...sample(), speed: "fast", loop: { a: NaN, b: "x", on: "yes" } });
    expect(ws.speed).toBe(1);
    expect(ws.loop).toEqual({ a: 0, b: 215.4, on: false });
  });

  it("drops chords that don't parse, keeps order", () => {
    const ws = parsed({ ...sample(), chords: [{ symbol: "Am7" }, { symbol: "Hm" }, 3, { symbol: " Dsus4 " }] });
    expect(ws.chords).toEqual([{ symbol: "Am7" }, { symbol: "Dsus4" }]);
  });

  it("keeps builder chords: any label with a valid voicing", () => {
    const ws = parsed({ ...sample(), chords: [{ symbol: "C4 C#4 D4", voicing: [60, 61, 62] }] });
    expect(ws.chords).toEqual([{ symbol: "C4 C#4 D4", voicing: [60, 61, 62] }]);
  });

  it("repairs voicings: sorted, unique, on the 88 keys, whole numbers", () => {
    const ws = parsed({ ...sample(), chords: [{ symbol: "x", voicing: [67, 60, 60, 64.5, 200, 5, "64", 64] }] });
    expect(ws.chords).toEqual([{ symbol: "x", voicing: [60, 64, 67] }]);
  });

  it("drops an unusable voicing, keeping the chord only if its symbol parses", () => {
    const ws = parsed({
      ...sample(),
      chords: [
        { symbol: "Am7", voicing: [] },
        { symbol: "weird", voicing: "C E G" },
      ],
    });
    expect(ws.chords).toEqual([{ symbol: "Am7" }]);
  });

  it("gives a builder chord with no label a placeholder name", () => {
    expect(parsed({ ...sample(), chords: [{ symbol: " ", voicing: [60] }] }).chords).toEqual([
      { symbol: "Chord", voicing: [60] },
    ]);
  });

  it("accepts only a pitch class as tonic", () => {
    expect(parsed({ ...sample(), tonic: "Bb" }).tonic).toBe("Bb");
    expect(parsed({ ...sample(), tonic: "F#" }).tonic).toBe("F#");
    expect(parsed({ ...sample(), tonic: "Am" }).tonic).toBeNull();
    expect(parsed({ ...sample(), tonic: 3 }).tonic).toBeNull();
  });
});

describe("annotations", () => {
  const anns = (annotations: unknown) => parsed({ ...sample(), annotations }).annotations;

  it("default to none, and a non-array is none", () => {
    expect(defaultWorkspace("a", 1).annotations).toEqual([]);
    expect(anns("x")).toEqual([]);
  });

  it("sorts by time, keeping the order of equal times", () => {
    const list = anns([
      { id: "a1", time: 5, type: "marker", label: "B" },
      { id: "a2", time: 1, type: "marker", label: "A" },
      { id: "a3", time: 5, type: "note", text: "after B" },
    ]);
    expect(list.map((a) => a.id)).toEqual(["a2", "a1", "a3"]);
  });

  it("keeps times inside the file and rounds them to ms", () => {
    const list = anns([
      { id: "a1", time: -3, type: "marker", label: "x" },
      { id: "a2", time: 999, type: "marker", label: "y" },
      { id: "a3", time: 1.23456, type: "marker", label: "z" },
    ]);
    expect(list.map((a) => a.time)).toEqual([0, 1.235, 215.4]);
  });

  it("drops entries without a usable time or type", () => {
    const list = anns([
      null,
      { id: "a1", time: "3", type: "marker", label: "x" },
      { id: "a2", time: NaN, type: "marker", label: "x" },
      { id: "a3", time: 3, type: "comment", text: "x" },
      { id: "a4", time: 3, type: "marker", label: "ok" },
    ]);
    expect(list.map((a) => a.id)).toEqual(["a4"]);
  });

  it("gives a marker without a label the default one", () => {
    expect(anns([{ id: "a1", time: 0, type: "marker", label: "  " }])).toEqual([
      { id: "a1", time: 0, type: "marker", label: "Marker" },
    ]);
  });

  it("chords follow the chord button rules", () => {
    const list = anns([
      { id: "a1", time: 1, type: "chord", symbol: "Hm" },
      { id: "a2", time: 2, type: "chord", symbol: " G/B " },
      { id: "a3", time: 3, type: "chord", symbol: "C4 E4", voicing: [64, 60] },
    ]);
    expect(list).toEqual([
      { id: "a2", time: 2, type: "chord", symbol: "G/B" },
      { id: "a3", time: 3, type: "chord", symbol: "C4 E4", voicing: [60, 64] },
    ]);
  });

  it("drops empty notes and trims long ones", () => {
    const list = anns([
      { id: "a1", time: 1, type: "note", text: " " },
      { id: "a2", time: 2, type: "note", text: "x".repeat(600) },
    ]);
    expect(list.map((a) => a.id)).toEqual(["a2"]);
    expect(list[0].type === "note" && list[0].text.length).toBe(500);
  });

  it("gives missing or repeated ids new ones", () => {
    const list = anns([
      { id: "a7", time: 1, type: "marker", label: "x" },
      { time: 2, type: "marker", label: "y" },
      { id: "a7", time: 3, type: "marker", label: "z" },
    ]);
    expect(list.map((a) => a.id)).toEqual(["a7", "a8", "a9"]);
  });
});

describe("file matching", () => {
  it("keys by name and length rounded to 0.1 s", () => {
    expect(workspaceKey("Song.mp3", 215.4321)).toBe(workspaceKey("Song.mp3", 215.4001));
    expect(workspaceKey("Song.mp3", 215.4)).not.toBe(workspaceKey("Song.mp3", 215.6));
    expect(workspaceKey("Song.mp3", 215.4)).not.toBe(workspaceKey("song.mp3", 215.4));
  });

  it("export name", () => {
    expect(exportFileName("My Song.mp3")).toBe("My Song.byear.json");
    expect(exportFileName("a.b.flac")).toBe("a.b.byear.json");
    expect(exportFileName("")).toBe("workspace.byear.json");
  });
});
