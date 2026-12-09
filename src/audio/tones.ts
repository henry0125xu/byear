import { CacheStorage, ElectricPiano, Soundfont } from "smplr";

/** Families, in the order the Sound select lists them (Decision #28). */
export const INSTRUMENT_GROUPS = [
  "Piano",
  "Electric piano",
  "Guitar",
  "Bass",
  "Woodwinds",
  "Brass",
  "Strings & harp",
  "Organ & reeds",
] as const;
export type InstrumentGroup = (typeof INSTRUMENT_GROUPS)[number];

/** How a chord symbol is voiced on this sound (Decisions #3, #29). */
export type VoicingStyle = "piano" | "guitar" | "bass";

interface InstrumentDef {
  label: string;
  group: InstrumentGroup;
  sample: string;
  /** A GM soundfont kit, or "epiano" for smplr's ElectricPiano (multi-sampled recordings). */
  kit: "MusyngKite" | "FluidR3_GM" | "epiano";
  voicing: VoicingStyle;
  /** Strum is on by default for this sound (Decision #30). */
  strum: boolean;
  /**
   * Sustained sound: load the soundfont's loop points so a held note doesn't run out
   * (the samples last about 3 s). Only where a loop file exists; never on decaying sounds.
   */
  loop: boolean;
}

const gm = (
  label: string,
  group: InstrumentGroup,
  sample: string,
  more: Partial<InstrumentDef> = {},
): InstrumentDef => ({ label, group, sample, kit: "MusyngKite", voicing: "piano", strum: false, loop: false, ...more });
const guitar = { voicing: "guitar", strum: true } as const;
const bass = { voicing: "bass" } as const;
const loop = { loop: true } as const;

/** Test-tone sounds. Ids are stored in localStorage, so existing ones must not change. */
export const INSTRUMENTS = {
  piano: gm("Piano", "Piano", "acoustic_grand_piano"),
  "ep-rhodes": gm("E.Piano · Rhodes-like", "Electric piano", "electric_piano_1"),
  "ep-wurli": gm("E.Piano · Wurlitzer", "Electric piano", "WurlitzerEP200", { kit: "epiano" }),
  "ep-cp80": gm("E.Piano · CP80", "Electric piano", "CP80", { kit: "epiano" }),
  "ep-fm": gm("E.Piano · FM (TX81Z)", "Electric piano", "TX81Z", { kit: "epiano" }),
  "guitar-steel": gm("Guitar · steel", "Guitar", "acoustic_guitar_steel", guitar),
  "guitar-steel-fluid": gm("Guitar · steel (FluidR3)", "Guitar", "acoustic_guitar_steel", { ...guitar, kit: "FluidR3_GM" }),
  "guitar-nylon": gm("Guitar · nylon", "Guitar", "acoustic_guitar_nylon", guitar),
  "guitar-clean": gm("Electric · clean", "Guitar", "electric_guitar_clean", guitar),
  "guitar-jazz": gm("Electric · jazz", "Guitar", "electric_guitar_jazz", guitar),
  "guitar-overdrive": gm("Electric · overdrive", "Guitar", "overdriven_guitar", guitar),
  "guitar-distortion": gm("Electric · distortion", "Guitar", "distortion_guitar", guitar),
  "bass-finger": gm("Bass · finger", "Bass", "electric_bass_finger", bass),
  "bass-pick": gm("Bass · pick", "Bass", "electric_bass_pick", bass),
  "bass-fretless": gm("Bass · fretless", "Bass", "fretless_bass", bass),
  "bass-slap": gm("Bass · slap", "Bass", "slap_bass_1", bass),
  "bass-upright": gm("Bass · upright", "Bass", "acoustic_bass", bass),
  "bass-synth": gm("Bass · synth", "Bass", "synth_bass_1", bass),
  // MusyngKite has no loop file for clarinet, alto sax, muted trumpet, trombone, horn, tuba,
  // the string ensemble and the tango accordion: held notes on those fade after about 3 s.
  flute: gm("Flute", "Woodwinds", "flute", loop),
  piccolo: gm("Piccolo", "Woodwinds", "piccolo", loop),
  recorder: gm("Recorder", "Woodwinds", "recorder", loop),
  clarinet: gm("Clarinet", "Woodwinds", "clarinet"),
  oboe: gm("Oboe", "Woodwinds", "oboe", loop),
  "english-horn": gm("English horn", "Woodwinds", "english_horn", loop),
  bassoon: gm("Bassoon", "Woodwinds", "bassoon", loop),
  "sax-soprano": gm("Sax · soprano", "Woodwinds", "soprano_sax", loop),
  "sax-alto": gm("Sax · alto", "Woodwinds", "alto_sax"),
  "sax-tenor": gm("Sax · tenor", "Woodwinds", "tenor_sax", loop),
  "sax-baritone": gm("Sax · baritone", "Woodwinds", "baritone_sax", loop),
  trumpet: gm("Trumpet", "Brass", "trumpet", loop),
  "trumpet-muted": gm("Trumpet · muted", "Brass", "muted_trumpet"),
  trombone: gm("Trombone", "Brass", "trombone"),
  horn: gm("French horn", "Brass", "french_horn"),
  tuba: gm("Tuba", "Brass", "tuba"),
  "brass-section": gm("Brass section", "Brass", "brass_section", loop),
  violin: gm("Violin", "Strings & harp", "violin", loop),
  viola: gm("Viola", "Strings & harp", "viola", loop),
  cello: gm("Cello", "Strings & harp", "cello", loop),
  contrabass: gm("Contrabass", "Strings & harp", "contrabass", { ...loop, ...bass }),
  "strings-ensemble": gm("Strings · ensemble", "Strings & harp", "string_ensemble_1"),
  "strings-tremolo": gm("Strings · tremolo", "Strings & harp", "tremolo_strings", loop),
  "strings-pizzicato": gm("Strings · pizzicato", "Strings & harp", "pizzicato_strings"),
  harp: gm("Harp", "Strings & harp", "orchestral_harp", { strum: true }),
  "organ-pipe": gm("Pipe organ", "Organ & reeds", "church_organ", loop),
  "organ-drawbar": gm("Organ · drawbar", "Organ & reeds", "drawbar_organ", loop),
  "organ-rock": gm("Organ · rock", "Organ & reeds", "rock_organ", loop),
  "organ-reed": gm("Organ · reed", "Organ & reeds", "reed_organ", loop),
  accordion: gm("Accordion", "Organ & reeds", "accordion", loop),
  "accordion-tango": gm("Accordion · tango", "Organ & reeds", "tango_accordion"),
  harmonica: gm("Harmonica", "Organ & reeds", "harmonica", loop),
} satisfies Record<string, InstrumentDef>;

export type InstrumentId = keyof typeof INSTRUMENTS;

export function isInstrumentId(v: string | null): v is InstrumentId {
  return v !== null && v in INSTRUMENTS;
}
export function instrument(id: InstrumentId): InstrumentDef {
  return INSTRUMENTS[id];
}

const STRUM_GAP = 0.025; // seconds between strings
/** Shortest sound for a quick click, counted from the last strummed string. */
const MIN_HOLD = 0.12;
/** With sustain, released notes ring on naturally but are cut after this long. */
const SUSTAIN_MAX = 6;

/** Notes started by `start`; `release` is the key/mouse coming up (now, or at context time `at`). */
export interface HeldNotes {
  release(at?: number): void;
}

type Instrument = ReturnType<typeof Soundfont> | ReturnType<typeof ElectricPiano>;

/** Input range the saturator covers (the curve spans ±1, so the signal is scaled down by this first). */
const SATURATION_RANGE = 4;

/** WaveShaper curve: y = tanh(x) for x in ±SATURATION_RANGE. */
export function tanhCurve(points = 4097): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(points);
  for (let i = 0; i < points; i++) {
    const x = ((i / (points - 1)) * 2 - 1) * SATURATION_RANGE;
    curve[i] = Math.tanh(x);
  }
  return curve;
}

/** Sampled test tones. Detune follows the recording's transpose + fine-tune. */
export class Tones {
  /** Volume control (0–2). Feeds a soft saturator so loud chords never clip. */
  readonly volume: GainNode;
  readonly output: AudioNode;
  private storage = new CacheStorage("byear-samples");
  private instruments = new Map<InstrumentId, Promise<Instrument>>();
  current: InstrumentId = "piano";
  detuneCents = 0;
  /** Like a sustain pedal: released notes ring on instead of stopping. */
  sustain = false;

  constructor(private ctx: AudioContext) {
    // A limiter capped the level at about 120% (the user heard no change above it). tanh keeps
    // getting fuller up to 200% and can't exceed ±1; pushed hard it adds mild, warm saturation.
    this.volume = ctx.createGain();
    const pre = ctx.createGain();
    pre.gain.value = 1 / SATURATION_RANGE;
    const shaper = ctx.createWaveShaper();
    shaper.curve = tanhCurve();
    shaper.oversample = "4x";
    this.volume.connect(pre).connect(shaper);
    this.output = shaper;
  }

  /** Starts loading an instrument; resolves when it can play. */
  load(id: InstrumentId): Promise<Instrument> {
    let p = this.instruments.get(id);
    if (!p) {
      const { sample, kit, loop } = instrument(id);
      const common = { destination: this.volume, storage: this.storage };
      const inst: Instrument =
        kit === "epiano"
          ? ElectricPiano(this.ctx, { ...common, instrument: sample })
          : Soundfont(this.ctx, { ...common, instrument: sample, kit, loadLoopData: loop });
      p = inst.ready.then(() => inst);
      p.catch(() => this.instruments.delete(id)); // allow a retry
      this.instruments.set(id, p);
    }
    return p;
  }

  /**
   * Starts notes that sound until `release()` (press-and-hold), or for a fixed
   * `duration` if given. Samples may still be loading; release still works.
   */
  start(midi: number[], opts: { strum?: boolean; duration?: number; at?: number } = {}): HeldNotes {
    const sorted = [...midi].sort((a, b) => a - b);
    const stops: ((time?: number) => void)[] = [];
    let startedAt = -1;
    let releaseAt = -1;

    const stopAll = () => {
      const t = this.ctx.currentTime;
      const span = opts.strum ? (sorted.length - 1) * STRUM_GAP : 0;
      const at = Math.max(t, releaseAt, startedAt + span + MIN_HOLD);
      const when = this.sustain ? at + SUSTAIN_MAX : at;
      for (const stop of stops) stop(when);
    };

    void this.load(this.current).then((inst) => {
      startedAt = Math.max(this.ctx.currentTime, opts.at ?? 0);
      sorted.forEach((note, i) => {
        stops.push(
          inst.start({
            note,
            time: startedAt + (opts.strum ? i * STRUM_GAP : 0),
            duration: opts.duration ?? null,
            detune: this.detuneCents,
            velocity: 110,
          }),
        );
      });
      if (releaseAt >= 0) stopAll(); // released while loading
    });

    return {
      release: (at?: number) => {
        if (opts.duration !== undefined || releaseAt >= 0) return;
        releaseAt = Math.max(this.ctx.currentTime, at ?? 0);
        if (startedAt >= 0) stopAll();
      },
    };
  }

  stopAll(): void {
    for (const p of this.instruments.values()) p.then((i) => i.stop());
  }
}
