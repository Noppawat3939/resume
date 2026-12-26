// The runner's breathing, made on the spot from noise, so there is nothing to download. It stays off until the visitor turns it on.
// Effort rises with pace and with climbs, and falls slowly once the runner stops: the breathing goes on for a while after the scroll
// does, slowing down as it would. Breaths are put on the audio clock a little ahead, so a slow frame never makes one stutter.

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const AHEAD = 0.15; // seconds of breathing put on the clock in advance

export class Breath {
  private ctx: AudioContext | null = null;
  private noise: AudioBuffer | null = null;
  private out: GainNode | null = null;
  private on = false;
  private effort = 0; // 0 at rest, 1 flat out
  private next = 0; // when the next half breath starts, on the audio clock
  private inhale = true;
  private sleep: ReturnType<typeof setTimeout> | undefined;

  /** Turn it on or off. Call it from a click or a key press: browsers only let sound start from one. */
  async setOn(on: boolean) {
    this.on = on;
    clearTimeout(this.sleep);
    if (on && !this.ctx) this.make();
    const ctx = this.ctx,
      out = this.out;
    if (!ctx || !out) return;
    const t = ctx.currentTime;
    out.gain.cancelScheduledValues(t);
    out.gain.setValueAtTime(out.gain.value, t);
    if (on) {
      await ctx.resume().catch(() => {});
      out.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 0.3);
      this.next = ctx.currentTime + 0.1;
    } else {
      out.gain.linearRampToValueAtTime(0, t + 0.25);
      // let the fade finish, then stop the audio clock so it costs nothing
      this.sleep = setTimeout(() => {
        if (!this.on) ctx.suspend().catch(() => {});
      }, 400);
    }
  }

  /** Every frame: speed in m/s, grade as a fraction (0.05 is 5% uphill), dt in seconds. */
  update(speed: number, grade: number, dt: number) {
    const pace = Math.min(Math.abs(speed), 6),
      climb = pace > 0.5 ? Math.max(0, grade) * 7 : 0,
      want = clamp(pace / 4.6 + climb, 0, 1),
      rate = want > this.effort ? 0.45 : 0.11; // a couple of seconds to get going, most of ten to settle
    this.effort += (want - this.effort) * (1 - Math.exp(-dt * rate));
    const ctx = this.ctx;
    if (!this.on || !ctx || ctx.state !== "running") return;
    const t = ctx.currentTime;
    if (this.next < t) this.next = t + 0.05; // after the tab was hidden: start afresh, never catch up
    while (this.next < t + AHEAD) this.breathe(this.next);
  }

  destroy() {
    clearTimeout(this.sleep);
    this.on = false;
    this.ctx?.close().catch(() => {});
    this.ctx = null;
  }

  private make() {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    // two seconds of noise, read from a different place for every breath
    const len = ctx.sampleRate * 2,
      buf = ctx.createBuffer(1, len, ctx.sampleRate),
      d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = last * 0.6 + (Math.random() * 2 - 1) * 0.4; // a little softer than white noise
      d[i] = last;
    }
    const out = ctx.createGain();
    out.gain.value = 0;
    out.connect(ctx.destination);
    this.ctx = ctx;
    this.noise = buf;
    this.out = out;
  }

  /** One half breath, in or out, starting at `at`. */
  private breathe(at: number) {
    const ctx = this.ctx!,
      e = this.effort,
      // from one breath in four seconds at rest to one in a little over one when running hard: two steps in, two out, then two and one
      cycle = 4 - 2.85 * Math.pow(e, 0.6),
      inhale = this.inhale,
      dur = cycle * (inhale ? 0.4 : 0.48),
      pause = inhale ? 0.02 : cycle * 0.12,
      // at rest a quiet breath through the nose; working, a fuller one through the mouth, the out breath the louder
      loud = (inhale ? 0.28 : 0.46) * (0.12 + 0.88 * e),
      src = ctx.createBufferSource(),
      band = ctx.createBiquadFilter(),
      body = ctx.createBiquadFilter(),
      env = ctx.createGain();
    src.buffer = this.noise;
    src.playbackRate.value = 0.94 + Math.random() * 0.12;
    band.type = "bandpass";
    band.frequency.value =
      (inhale ? 1700 + 900 * e : 900 + 500 * e) * (0.92 + Math.random() * 0.16);
    band.Q.value = inhale ? 0.9 : 0.6;
    body.type = "lowpass";
    body.frequency.value = 2600 + 2400 * e;
    const g = env.gain;
    g.setValueAtTime(0, at);
    g.linearRampToValueAtTime(loud, at + dur * (inhale ? 0.45 : 0.22));
    g.setValueAtTime(loud, at + dur * (inhale ? 0.6 : 0.4));
    g.exponentialRampToValueAtTime(0.0008, at + dur);
    src.connect(band).connect(body).connect(env).connect(this.out!);
    src.start(at, Math.random() * 1.5, dur + 0.05);
    this.next = at + dur + pause;
    this.inhale = !inhale;
  }
}
