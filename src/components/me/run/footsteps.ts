// The runner's footsteps, put together from single recorded steps (see src/assets/steps/CREDITS.md).
// Each one is timed by the runner's feet in the picture, so the beat follows the pace by itself. A faster run lands harder:
// louder, brighter, and with a second, sharper step laid over the first.
import { Clip } from "~/components/me/run/clip";
import type { Steps } from "~/components/me/run/breath";
import { clamp } from "~/components/me/run/route";

const FILE = new URL("../../../assets/steps/steps.m4a", import.meta.url);
const SLOT = 0.32; // seconds from one step in the file to the next
const STRIKE = 0.05; // where in its slot the foot strikes
const LENGTH = 0.25;
const SOFT = { from: 0, count: 10 }; // which steps in the file
const SHARP = { from: 10, count: 6 };

const AHEAD = 0.12; // seconds a step is put on the clock in advance, so a slow frame never delays one

export class Footsteps extends Clip {
  private landed = -9; // when the last step was put down, on the audio clock
  private left = false;
  private last = -1;
  private level = 1;

  constructor(onFail: () => void) {
    super(FILE, onFail);
  }

  /** Step back while music plays. */
  hush(quiet: boolean) {
    this.level = quiet ? 0.5 : 1;
  }

  /** Every frame: speed in m/s, whether the path is a bridge or stairs, and the feet when they are running. */
  update(speed: number, hollow: boolean, steps: Steps | null) {
    const ctx = this.clock,
      pace = Math.abs(speed);
    if (!ctx || !steps || pace < 0.4 || steps.rate <= 0) return;
    const now = ctx.currentTime,
      at = now + steps.next;
    // the same landing is seen by several frames, each with a slightly different guess of when it comes
    if (steps.next > AHEAD || at < this.landed + 0.5 / steps.rate) return;
    this.landed = at;
    this.left = !this.left;
    const hard = clamp((pace - 1) / 5, 0, 1),
      loud = this.level * (0.3 + 0.5 * hard) * (0.85 + Math.random() * 0.3);
    this.play(ctx, at, SOFT, loud, hard, hollow);
    const sharp = clamp((pace - 2.5) / 3, 0, 1);
    if (sharp > 0) this.play(ctx, at, SHARP, loud * sharp, hard, hollow);
  }

  /** One recorded step, its strike at `at`. */
  private play(
    ctx: AudioContext,
    at: number,
    { from, count }: typeof SOFT,
    loud: number,
    hard: number,
    hollow: boolean,
  ) {
    let pick = from + Math.floor(Math.random() * count);
    if (pick === this.last) pick = from + ((pick - from + 1) % count);
    if (from === SOFT.from) this.last = pick;
    const src = ctx.createBufferSource(),
      tone = ctx.createBiquadFilter(),
      gain = ctx.createGain(),
      rate = 0.95 + Math.random() * 0.1,
      // a landing closer than the run-up to the strike starts part of the way in
      start = Math.max(ctx.currentTime, at - STRIKE / rate),
      skip = clamp(STRIKE - (at - start) * rate, 0, STRIKE);
    src.buffer = this.sound;
    src.playbackRate.value = rate;
    tone.type = "lowpass";
    tone.frequency.value = 2200 + 6000 * hard;
    gain.gain.value = loud;
    let end: AudioNode = src.connect(tone).connect(gain);
    if (hollow) {
      // a deck in the air rings where solid ground does not
      const ring = ctx.createBiquadFilter();
      ring.type = "peaking";
      ring.frequency.value = 210;
      ring.Q.value = 1.4;
      ring.gain.value = 9;
      end = end.connect(ring);
    }
    if (ctx.createStereoPanner) {
      const side = ctx.createStereoPanner();
      side.pan.value = this.left ? -0.15 : 0.15;
      end = end.connect(side);
    }
    end.connect(this.out!);
    src.start(start, pick * SLOT + skip, LENGTH - skip);
  }
}
