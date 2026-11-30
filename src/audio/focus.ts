// Frequency focus (v0.4, Decision #23): filters the recording only, so a part is
// easier to hear. Player.output → Focus.input … Focus.output → destination.

export type FocusMode = "off" | "bass" | "mid" | "treble" | "band";

export const FOCUS_MODES: readonly FocusMode[] = ["off", "bass", "mid", "treble", "band"];

/** Band centre range (log scale on the slider). */
export const BAND_MIN_HZ = 80;
export const BAND_MAX_HZ = 8000;

interface Stage {
  type: BiquadFilterType;
  hz: number;
  q: number;
}

/**
 * Two filters in series per mode (12 dB/oct each, so 24 dB/oct edges), plus a
 * little make-up gain because filtering takes level away. Tuned by ear.
 */
function stagesFor(mode: Exclude<FocusMode, "off">, bandHz: number): { stages: [Stage, Stage]; gain: number } {
  const bp = (hz: number): Stage => ({ type: "bandpass", hz, q: 1.0 });
  switch (mode) {
    case "bass":
      return { stages: [{ type: "lowpass", hz: 250, q: 0.707 }, { type: "lowpass", hz: 250, q: 0.707 }], gain: 1.2 };
    case "mid":
      return { stages: [{ type: "highpass", hz: 300, q: 0.707 }, { type: "lowpass", hz: 3000, q: 0.707 }], gain: 1.2 };
    case "treble":
      return { stages: [{ type: "highpass", hz: 2500, q: 0.707 }, { type: "highpass", hz: 2500, q: 0.707 }], gain: 1.8 };
    case "band":
      return { stages: [bp(bandHz), bp(bandHz)], gain: 1.8 };
  }
}

const FADE = 0.012; // seconds (time constant)
const SWITCH_MS = 60; // wait for the fade-out before retyping the filters

/** Dry path for Off, filtered path otherwise, crossfaded so switching doesn't click. */
export class Focus {
  readonly input: GainNode;
  readonly output: GainNode;
  private dry: GainNode;
  private wet: GainNode;
  private filters: [BiquadFilterNode, BiquadFilterNode];
  private _mode: FocusMode = "off";
  private _bandHz = 800;
  private pending = 0;

  constructor(private ctx: AudioContext) {
    this.input = ctx.createGain();
    this.output = ctx.createGain();
    this.dry = ctx.createGain();
    this.wet = ctx.createGain();
    this.wet.gain.value = 0;
    this.filters = [ctx.createBiquadFilter(), ctx.createBiquadFilter()];
    this.input.connect(this.dry).connect(this.output);
    this.input.connect(this.filters[0]).connect(this.filters[1]).connect(this.wet).connect(this.output);
  }

  get mode(): FocusMode {
    return this._mode;
  }
  get bandHz(): number {
    return this._bandHz;
  }

  setMode(mode: FocusMode): void {
    if (mode === this._mode) return;
    const was = this._mode;
    this._mode = mode;
    const now = this.ctx.currentTime;
    clearTimeout(this.pending);
    if (mode === "off") {
      this.wet.gain.setTargetAtTime(0, now, FADE);
      this.dry.gain.setTargetAtTime(1, now, FADE);
      return;
    }
    if (was === "off") {
      // The filtered path is silent: retype it now, then fade over.
      this.apply(mode, true);
      this.dry.gain.setTargetAtTime(0, now, FADE);
      this.wet.gain.setTargetAtTime(this.gainFor(mode), now, FADE);
      return;
    }
    // From one filter to another: dip the filtered path, retype, bring it back.
    this.wet.gain.setTargetAtTime(0, now, FADE);
    this.pending = window.setTimeout(() => {
      this.apply(mode, true);
      this.wet.gain.setTargetAtTime(this.gainFor(mode), this.ctx.currentTime, FADE);
    }, SWITCH_MS);
  }

  /** Band centre; glides while the slider moves. */
  setBandHz(hz: number): void {
    this._bandHz = Math.min(BAND_MAX_HZ, Math.max(BAND_MIN_HZ, hz));
    if (this._mode === "band") this.apply("band", false);
  }

  private gainFor(mode: Exclude<FocusMode, "off">): number {
    return stagesFor(mode, this._bandHz).gain;
  }

  private apply(mode: Exclude<FocusMode, "off">, jump: boolean): void {
    const { stages } = stagesFor(mode, this._bandHz);
    const now = this.ctx.currentTime;
    stages.forEach((s, i) => {
      const f = this.filters[i];
      f.type = s.type;
      f.Q.value = s.q;
      if (jump) f.frequency.setValueAtTime(s.hz, now);
      else f.frequency.setTargetAtTime(s.hz, now, 0.03);
    });
  }
}

/** Slider position 0–1 → Hz on a log scale, and back. */
export const bandHzAt = (x: number) => BAND_MIN_HZ * Math.pow(BAND_MAX_HZ / BAND_MIN_HZ, Math.min(1, Math.max(0, x)));
export const bandPosOf = (hz: number) => Math.log(hz / BAND_MIN_HZ) / Math.log(BAND_MAX_HZ / BAND_MIN_HZ);
