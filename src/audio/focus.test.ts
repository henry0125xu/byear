import { describe, expect, it } from "vitest";
import { BAND_MAX_HZ, BAND_MIN_HZ, bandHzAt, bandPosOf } from "./focus";

describe("Band slider scale", () => {
  it("is logarithmic from 80 Hz to 8 kHz, 800 Hz in the middle", () => {
    expect(bandHzAt(0)).toBeCloseTo(BAND_MIN_HZ);
    expect(bandHzAt(1)).toBeCloseTo(BAND_MAX_HZ);
    expect(bandHzAt(0.5)).toBeCloseTo(800);
  });
  it("round-trips and clamps", () => {
    expect(bandPosOf(bandHzAt(0.3))).toBeCloseTo(0.3);
    expect(bandHzAt(2)).toBeCloseTo(BAND_MAX_HZ);
  });
});
