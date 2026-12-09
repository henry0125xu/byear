import { getElectricPianoNames, getSoundfontNames } from "smplr";
import { describe, expect, it } from "vitest";
import { fitRange, INSTRUMENT_GROUPS, INSTRUMENTS, tanhCurve } from "./tones";

describe("tanhCurve (tone saturator)", () => {
  const curve = tanhCurve();
  const n = curve.length;
  const mid = (n - 1) / 2;
  /** Output for an input signal level, as the WaveShaper sees it after the 1/4 pre-gain. */
  const at = (input: number) => curve[Math.round(mid + (input / 4) * mid)];

  it("passes quiet signals at unity gain", () => {
    expect(at(0)).toBe(0);
    expect(at(0.1)).toBeCloseTo(0.1, 2);
    expect(at(-0.1)).toBeCloseTo(-0.1, 2);
  });

  it("is symmetric and keeps rising (so the volume slider always does something)", () => {
    for (let i = 1; i < n; i++) expect(curve[i]).toBeGreaterThan(curve[i - 1]);
    for (let i = 0; i < n; i++) expect(curve[i]).toBeCloseTo(-curve[n - 1 - i], 6);
    expect(at(2)).toBeGreaterThan(at(1));
    expect(at(3)).toBeGreaterThan(at(2));
  });

  it("never exceeds ±1, so it can't clip", () => {
    expect(Math.max(...curve)).toBeLessThanOrEqual(1);
    expect(Math.min(...curve)).toBeGreaterThanOrEqual(-1);
  });
});

describe("INSTRUMENTS", () => {
  const defs = Object.values(INSTRUMENTS);

  it("names samples that exist", () => {
    const gm = new Set(getSoundfontNames());
    const ep = new Set(getElectricPianoNames());
    for (const def of defs) {
      if (def.kit === "vcsl") continue; // the VCSL list is only online
      expect(def.kit === "epiano" ? ep.has(def.sample) : gm.has(def.sample), def.label).toBe(true);
    }
  });

  it("fills every group, in the listed order", () => {
    const used = [...new Set(defs.map((d) => d.group))];
    expect(used).toEqual([...INSTRUMENT_GROUPS]);
  });

  it("gives every VCSL sound a range of at least an octave", () => {
    for (const def of defs) {
      if (def.kit !== "vcsl") continue;
      expect(def.range, def.label).toBeDefined();
      expect(def.range![1] - def.range![0], def.label).toBeGreaterThanOrEqual(12);
    }
  });

  it("has unique labels", () => {
    expect(new Set(defs.map((d) => d.label)).size).toBe(defs.length);
  });
});

describe("fitRange (Decision #32)", () => {
  const glock = [67, 97] as const; // G4..C#7

  it("leaves notes alone without a range, or inside it", () => {
    expect(fitRange([48, 52, 55], undefined)).toEqual([48, 52, 55]);
    expect(fitRange([72, 76, 79], glock)).toEqual([72, 76, 79]);
  });

  it("moves a chord up by whole octaves, keeping its shape", () => {
    expect(fitRange([48, 52, 55], glock)).toEqual([72, 76, 79]); // C3 E3 G3 -> C5 E5 G5
    expect(fitRange([57, 60, 64, 67], glock)).toEqual([69, 72, 76, 79]); // Am7 -> A4 C5 E5 G5
  });

  it("moves notes above the top down", () => {
    expect(fitRange([100], glock)).toEqual([88]); // E7 -> E6
    expect(fitRange([108], [60, 77])).toEqual([72]); // C8 -> C5
  });

  it("folds notes that still stick out after the chord moves", () => {
    // Wine glasses, D5..D#6: G/B piano voicing B2 G3 B3 D4 -> B4.. too low, then folded
    const out = fitRange([47, 55, 59, 62], [74, 87]);
    expect(out.map((m) => m % 12)).toEqual([47, 55, 59, 62].map((m) => m % 12));
    for (const m of out) expect(m >= 74 && m <= 87).toBe(true);
  });

  it("keeps the pitch class of every note", () => {
    for (let m = 21; m <= 108; m++) {
      const [n] = fitRange([m], glock);
      expect(n % 12).toBe(m % 12);
      expect(n >= 67 && n <= 97).toBe(true);
    }
  });
});
