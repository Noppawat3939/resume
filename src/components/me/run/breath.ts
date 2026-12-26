// The runner's breathing in "My view", put together from single recorded breaths (see src/assets/breath/CREDITS.md).
// How hard the runner works follows pace and climb with a delay, as in a real body: a few seconds to get out of breath,
// around half a minute to settle after stopping. That sets how fast, how deep and how loud the breathing is, and running
// breaths start as a foot lands, the way runners fall into step. Breaths go on the audio clock slightly ahead of time, so
// a slow frame never makes one stutter.

const FILE = new URL("../../../assets/breath/breath.m4a", import.meta.url);

type Way = "in" | "out";
type Kind = "rest" | "easy" | "hard";
/** Where each breath starts in the file and how long it lasts, in seconds */
const BREATHS: Record<Kind, Record<Way, [number, number][]>> = {
  rest: {
    in: [
      [0.06, 0.64],
      [1.63, 0.94],
      [3.54, 0.89],
      [5.17, 0.86],
      [6.77, 0.74],
    ],
    out: [
      [0.76, 0.81],
      [2.63, 0.85],
      [4.49, 0.62],
      [6.09, 0.62],
      [7.57, 0.74],
    ],
  },
  easy: {
    in: [
      [8.37, 0.89],
      [10.38, 0.93],
      [12.44, 0.89],
      [14.3, 0.96],
      [16.37, 0.94],
    ],
    out: [
      [9.32, 1],
      [11.37, 1.01],
      [13.39, 0.85],
      [15.32, 0.99],
      [17.37, 0.8],
    ],
  },
  hard: {
    in: [
      [18.7, 0.49],
      [19.8, 0.47],
      [20.99, 0.59],
      [22.85, 0.39],
      [23.93, 0.39],
      [25.01, 0.34],
      [26.46, 0.36],
      [27.36, 0.38],
    ],
    out: [
      [18.23, 0.41],
      [19.25, 0.49],
      [20.33, 0.6],
      [21.64, 0.62],
      [22.32, 0.47],
      [23.3, 0.57],
      [24.38, 0.57],
      [25.41, 0.52],
      [25.99, 0.41],
      [26.88, 0.42],
    ],
  },
};

const AHEAD = 0.12; // seconds a breath is put on the clock in advance
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** The runner's feet: steps a second, and seconds until the next one lands */
export type Steps = { rate: number; next: number };

/** Breaths a minute: 16 standing still, about 32 at 3 m/s, 42 at 4.5 m/s, 55 flat out */
export const breathsPerMinute = (effort: number) => 16 + 39 * effort;

/** How hard a pace (m/s) on a slope (0.05 is 5% up) is in the long run: 0 at rest, 1 flat out */
export const effortOf = (speed: number, slope: number) => {
  const pace = Math.min(Math.abs(speed), 6);
  if (pace < 0.3) return 0;
  // running backwards down a climb is not a climb
  const climb = slope * Math.sign(speed);
  return clamp((pace / 6) ** 1.3 + (climb > 0 ? 3 : 1.5) * climb, 0.12, 1);
};

export class Breath {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private sound: AudioBuffer | null = null;
  private loading: Promise<void> | null = null;
  private on = false;
  private effort = 0;
  private kind: Kind = "rest";
  private way: Way = "in"; // what comes next
  private free = 0; // when the last breath ends, on the audio clock
  private began = -9; // when the last breath in started
  private cycle = 3.75; // seconds the breath being taken lasts, in and out
  private last: [number, number] | null = null;
  private sleep: ReturnType<typeof setTimeout> | undefined;
  private abort = new AbortController();

  /** onFail: the sound did not load or this browser cannot play it */
  constructor(private onFail: () => void) {
    // a hidden tab goes quiet, and picks up again when it comes back
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden) this.ctx?.suspend().catch(() => {});
        else if (this.on) this.ctx?.resume().catch(() => {});
      },
      { signal: this.abort.signal },
    );
  }

  /** Turn it on or off. Call it from a click or a key press: browsers only let sound start from one. */
  setOn(on: boolean) {
    if (on === this.on) return;
    this.on = on;
    clearTimeout(this.sleep);
    if (on) {
      if (!this.start()) return this.fail();
      this.fade(1, 0.3);
      return;
    }
    this.fade(0, 0.25);
    // let the fade finish, then stop the audio clock so it costs nothing
    this.sleep = setTimeout(() => this.ctx?.suspend().catch(() => {}), 400);
  }

  /** Every frame: speed in m/s, slope as a fraction, dt in seconds, and the feet when they are running. */
  update(speed: number, slope: number, dt: number, steps: Steps | null) {
    const want = effortOf(speed, slope);
    this.effort +=
      (want - this.effort) *
      (1 - Math.exp(-dt / (want > this.effort ? 5 : 12)));
    const { ctx } = this;
    if (!this.on || !this.sound || ctx?.state !== "running") return;
    const now = ctx.currentTime;
    // after a pause of any kind, start afresh and never catch up
    if (this.free < now - 5) this.free = now;
    // breathing out follows at once; the next breath in waits for its turn, sooner the moment the work gets harder
    let at = Math.max(
      this.way === "in"
        ? this.began + Math.min(this.cycle, this.pace())
        : this.free + 0.02,
      this.free,
      now + 0.01,
    );
    if (at > now + AHEAD) return;
    if (steps && steps.rate > 1.2 && this.way === "in") {
      // to the nearest landing, but never into the breath before
      const step = 1 / steps.rate,
        first = now + steps.next;
      at = first + Math.round((at - first) / step) * step;
      while (at < Math.max(this.free, now)) at += step;
    }
    this.breathe(at, steps);
  }

  destroy() {
    this.abort.abort();
    clearTimeout(this.sleep);
    this.on = false;
    this.ctx?.close().catch(() => {});
    this.ctx = null;
  }

  private pace() {
    return 60 / breathsPerMinute(this.effort);
  }

  private start() {
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) return false;
      this.ctx = new Ctx();
      this.out = this.ctx.createGain();
      this.out.gain.value = 0;
      this.out.connect(this.ctx.destination);
    }
    this.ctx.resume().catch(() => {});
    this.loading ??= this.load(this.ctx);
    return true;
  }

  private async load(ctx: AudioContext) {
    try {
      const res = await fetch(FILE, { signal: this.abort.signal });
      if (!res.ok) throw new Error(`${res.status}`);
      this.sound = await ctx.decodeAudioData(await res.arrayBuffer());
    } catch {
      this.loading = null; // the next press tries again
      if (!this.abort.signal.aborted) this.fail();
    }
  }

  private fail() {
    this.on = false;
    this.onFail();
  }

  private fade(to: number, seconds: number) {
    const { ctx, out } = this;
    if (!ctx || !out) return;
    const t = ctx.currentTime;
    out.gain.cancelScheduledValues(t);
    out.gain.setValueAtTime(out.gain.value, t);
    out.gain.linearRampToValueAtTime(to, t + seconds);
  }

  /** One half breath, in or out, starting at `at`. */
  private breathe(at: number, steps: Steps | null) {
    const ctx = this.ctx!,
      e = this.effort,
      { way } = this;
    if (way === "in") {
      this.began = at;
      this.cycle = this.pace();
      // a whole number of steps to a breath while running
      if (steps && steps.rate > 1.2)
        this.cycle =
          Math.max(2, Math.round(this.cycle * steps.rate)) / steps.rate;
      // the recordings change over between breaths, with some slack so they do not flip back and forth
      const { kind } = this;
      if (e > (kind === "hard" ? 0.56 : 0.64)) this.kind = "hard";
      else if (e > (kind === "rest" ? 0.18 : 0.12)) this.kind = "easy";
      else this.kind = "rest";
    }
    const all = BREATHS[this.kind][way],
      others = all.filter((b) => b !== this.last),
      breath = others[Math.floor(Math.random() * others.length)],
      [from, length] = breath,
      // how long there is for it: breathing in takes a little less time than breathing out
      room = this.cycle * (way === "in" ? 0.45 : 0.49),
      rate = clamp(length / room, 0.94, 1.14) * (0.98 + Math.random() * 0.04),
      lasts = Math.min(length / rate, room),
      loud = (0.16 + 0.64 * e ** 0.8) * (0.88 + Math.random() * 0.24);
    this.last = breath;
    const src = ctx.createBufferSource(),
      env = ctx.createGain(),
      g = env.gain;
    src.buffer = this.sound;
    src.playbackRate.value = rate;
    // recorded breaths longer than the time there is are let go early, not cut
    g.setValueAtTime(0, at);
    g.linearRampToValueAtTime(loud, at + 0.012);
    g.setValueAtTime(loud, at + lasts * 0.62);
    g.linearRampToValueAtTime(0, at + lasts);
    src.connect(env).connect(this.out!);
    src.start(at, from, lasts * rate + 0.05);
    this.free = at + lasts;
    this.way = way === "in" ? "out" : "in";
  }
}
