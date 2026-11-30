import { describe, expect, it } from "vitest";
import { adjacent, chartSections, clampTime, currentOf, insertAnnotation, moveAnnotation, newId, pinTime, placeChord, removeAnnotation, spans, updateAnnotation } from "./annotations";
import type { Annotation } from "./workspace";

const m = (id: string, time: number, label = id): Annotation => ({ id, time, type: "marker", label });
const ids = (list: Annotation[]) => list.map((a) => a.id);

describe("pinTime (Decision #17)", () => {
  it("uses A while the loop is on", () => {
    expect(pinTime({ a: 12.5, on: true }, 14, 100)).toBe(12.5);
  });
  it("uses the playhead when the loop is off", () => {
    expect(pinTime({ a: 12.5, on: false }, 14.12345, 100)).toBe(14.123);
  });
  it("stays inside the file", () => {
    expect(pinTime({ a: 0, on: false }, 101, 100)).toBe(100);
    expect(clampTime(-1, 100)).toBe(0);
  });
});

describe("editing", () => {
  const list = [m("a1", 0), m("a2", 10), m("a5", 20)];

  it("new ids follow the largest one", () => {
    expect(newId(list)).toBe("a6");
    expect(newId([])).toBe("a1");
  });

  it("inserts in time order, after equal times", () => {
    expect(ids(insertAnnotation(list, m("x", 10)))).toEqual(["a1", "a2", "x", "a5"]);
    expect(ids(insertAnnotation(list, m("x", 30)))).toEqual(["a1", "a2", "a5", "x"]);
    expect(ids(insertAnnotation([], m("x", 3)))).toEqual(["x"]);
  });

  it("moves and re-sorts, clamped to the file", () => {
    const moved = moveAnnotation(list, "a1", 15, 25);
    expect(ids(moved)).toEqual(["a2", "a1", "a5"]);
    expect(moved[1].time).toBe(15);
    expect(moveAnnotation(list, "a5", 99, 25).at(-1)!.time).toBe(25);
    expect(list[0].time).toBe(0); // the original is untouched
  });

  it("removes and updates by id", () => {
    expect(ids(removeAnnotation(list, "a2"))).toEqual(["a1", "a5"]);
    const up = updateAnnotation(list, "a2", { label: "Verse" });
    expect(up[1]).toEqual({ id: "a2", time: 10, type: "marker", label: "Verse" });
  });
});

describe("spans (Decision #10)", () => {
  it("each lasts until the next of the same type, the last until the end", () => {
    const list: Annotation[] = [m("a1", 0), { id: "c", time: 5, type: "chord", symbol: "C" }, m("a2", 10)];
    expect(spans(list, "marker", 30).map(({ a, end }) => [a.id, end])).toEqual([
      ["a1", 10],
      ["a2", 30],
    ]);
    expect(spans(list, "chord", 30).map(({ end }) => end)).toEqual([30]);
  });
});

describe("placeChord (Decision #17)", () => {
  const base: Annotation[] = [m("a1", 0), { id: "a2", time: 4, type: "chord", symbol: "Am7" }];

  it("adds a copy of the chord in time order", () => {
    const voicing = [48, 52, 55];
    const r = placeChord(base, { symbol: "C(add9)", voicing }, 2);
    expect(r.id).toBe("a3");
    expect(r.list[1]).toEqual({ id: "a3", time: 2, type: "chord", symbol: "C(add9)", voicing: [48, 52, 55] });
    voicing.push(60);
    expect((r.list[1] as { voicing: number[] }).voicing).toHaveLength(3); // not shared with the button
  });

  it("replaces a chord pinned at the same time, keeping its id", () => {
    const r = placeChord(base, { symbol: "C" }, 4);
    expect(r.id).toBe("a2");
    expect(r.list).toEqual([base[0], { id: "a2", time: 4, type: "chord", symbol: "C" }]);
  });

  it("does not replace a marker at that time", () => {
    expect(placeChord(base, { symbol: "C" }, 0).list.map((a) => a.type)).toEqual(["marker", "chord", "chord"]);
  });
});

describe("chart helpers", () => {
  const c = (id: string, time: number, symbol = "C"): Annotation => ({ id, time, type: "chord", symbol });
  const n = (id: string, time: number): Annotation => ({ id, time, type: "note", text: id });
  const list: Annotation[] = [c("c0", 1), m("m1", 2, "Verse"), c("c1", 2), n("n1", 3), c("c2", 5), m("m2", 8, "Chorus")];

  it("currentOf finds the span holding a time", () => {
    expect(currentOf(list, "chord", 0.5)).toBeNull();
    expect(currentOf(list, "chord", 1)).toBe("c0");
    expect(currentOf(list, "chord", 4.99)).toBe("c1");
    expect(currentOf(list, "chord", 9)).toBe("c2");
    expect(currentOf(list, "chord", 10)).toBe("c2"); // the very end
    expect(currentOf(list, "marker", 7)).toBe("m1");
  });

  it("adjacent jumps to the next and previous annotation of any type", () => {
    expect(adjacent(list, 0, 1)?.id).toBe("c0");
    expect(adjacent(list, 2, 1)?.id).toBe("n1"); // not the ones at the current time
    expect(adjacent(list, 8, 1)).toBeNull();
    expect(adjacent(list, 4, -1)?.id).toBe("n1");
    expect(adjacent(list, 3.3, -1)?.id).toBe("c1"); // just after n1: skip back past it
    expect(adjacent(list, 1.2, -1)).toBeNull();
  });

  it("chartSections groups by marker, with a leading section only if needed", () => {
    const s = chartSections(list);
    expect(s.map((x) => [x.marker?.label ?? null, ids(x.items)])).toEqual([
      [null, ["c0"]],
      ["Verse", ["c1", "n1", "c2"]],
      ["Chorus", []],
    ]);
    expect(chartSections([m("m1", 0)]).length).toBe(1);
    expect(chartSections([])).toEqual([]);
  });
});
