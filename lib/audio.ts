// All sounds are synthesised with Web Audio – no files to load, works offline.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;

export function unlockAudio() {
  if (typeof window === "undefined") return;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.55;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
}

function tone(freq: number, dur: number, opts: { type?: OscillatorType; gain?: number; delay?: number; slide?: number } = {}) {
  if (!ctx || !master) return;
  const t = ctx.currentTime + (opts.delay ?? 0);
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = opts.type ?? "sine";
  o.frequency.setValueAtTime(freq, t);
  if (opts.slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * opts.slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(opts.gain ?? 0.2, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

// Major pentatonic, climbing with the combo for a satisfying "run".
const SCALE = [0, 2, 4, 7, 9];
const noteAt = (i: number) => 659.25 * Math.pow(2, (SCALE[i % 5] + 12 * Math.floor(i / 5)) / 12);

export const sfx = {
  tap() {
    tone(880, 0.08, { type: "triangle", gain: 0.08 });
  },
  collect(combo: number) {
    const f = noteAt(Math.min(combo, 14));
    tone(f, 0.35, { type: "sine", gain: 0.22 });
    tone(f * 2, 0.25, { type: "triangle", gain: 0.06, delay: 0.02 });
    tone(f * 3, 0.12, { type: "sine", gain: 0.04, delay: 0.04 });
  },
  star() {
    [0, 4, 7, 12, 16, 19, 24].forEach((s, i) =>
      tone(523.25 * Math.pow(2, s / 12), 0.4, { type: "triangle", gain: 0.12, delay: i * 0.05 }),
    );
  },
  bomb() {
    tone(160, 0.5, { type: "sawtooth", gain: 0.2, slide: 0.3 });
    tone(70, 0.6, { type: "square", gain: 0.12, slide: 0.5 });
    tone(40, 0.7, { type: "sine", gain: 0.25, slide: 0.6 });
  },
  milestone() {
    [0, 4, 7, 12, 16, 19, 24, 28].forEach((s, i) =>
      tone(587.33 * Math.pow(2, s / 12), 0.5, { type: "triangle", gain: 0.13, delay: i * 0.06 }),
    );
  },
  thud() {
    tone(120, 0.18, { type: "sine", gain: 0.15, slide: 0.6 });
  },
  whoosh() {
    tone(500, 0.25, { type: "triangle", gain: 0.05, slide: 2.2 });
  },
  swap() {
    tone(740, 0.08, { type: "sine", gain: 0.08 });
  },
  miss() {
    tone(300, 0.12, { type: "sine", gain: 0.04, slide: 0.7 });
  },
  tick() {
    tone(1200, 0.06, { type: "square", gain: 0.05 });
  },
  count() {
    tone(660, 0.18, { type: "triangle", gain: 0.18 });
  },
  go() {
    tone(990, 0.4, { type: "triangle", gain: 0.2 });
    tone(1320, 0.4, { type: "sine", gain: 0.1, delay: 0.03 });
  },
  end() {
    [0, 4, 7, 11, 14].forEach((s, i) =>
      tone(392 * Math.pow(2, s / 12), 0.9, { type: "sine", gain: 0.12, delay: i * 0.09 }),
    );
  },
};
