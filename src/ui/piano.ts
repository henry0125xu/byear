import { isRelative, noteLabel, type DisplayOptions } from "../music/degrees";

const LOWEST = 21; // A0
const HIGHEST = 108; // C8
const BLACK = new Set([1, 3, 6, 8, 10]);

/** 88-key on-screen piano. Highlights keys I play (not pitch detection). */
export class Piano {
  private keys = new Map<number, HTMLElement>();

  constructor(private root: HTMLElement, onPlay: (midi: number) => void) {
    root.classList.add("piano");
    for (let m = LOWEST; m <= HIGHEST; m++) {
      const el = document.createElement("button");
      const black = BLACK.has(m % 12);
      el.className = black ? "key black" : "key white";
      el.dataset.midi = String(m);
      el.title = noteLabel(m, { mode: "fixed", tonic: null, showAbsolute: false, fixedDo: false, flats: false });
      if (m % 12 === 0) el.textContent = el.title;
      el.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        onPlay(m);
      });
      root.appendChild(el);
      this.keys.set(m, el);
    }
  }

  /** Labels for the display mode (v0.4): every C in Fixed, every Do (the tonic) in Movable. */
  setLabels(o: DisplayOptions): void {
    const relative = isRelative(o);
    for (const [m, el] of this.keys) {
      const absolute = noteLabel(m, { ...o, mode: "fixed", fixedDo: false });
      const shown = noteLabel(m, o);
      el.title = shown === absolute ? absolute : `${shown} (${absolute})`;
      const labelled = relative ? noteLabel(m, o, false) === "Do" : m % 12 === 0;
      el.textContent = labelled ? shown : "";
    }
  }

  /** Scroll so middle C is in view. */
  centerOn(midi = 60): void {
    const el = this.keys.get(midi);
    if (el) this.root.scrollLeft = el.offsetLeft - this.root.clientWidth / 2;
  }

  /** Lit while held (separate from `flash`). */
  setHeld(midi: number, held: boolean): void {
    this.keys.get(midi)?.classList.toggle("held", held);
  }

  /** Marks the notes picked in the manual chord builder. */
  setPicked(midis: ReadonlySet<number>): void {
    for (const [midi, el] of this.keys) el.classList.toggle("picked", midis.has(midi));
  }

  flash(midis: number[], ms = 400): void {
    for (const m of midis) {
      const el = this.keys.get(m);
      if (!el) continue;
      el.classList.add("active");
      setTimeout(() => el.classList.remove("active"), ms);
    }
  }
}
