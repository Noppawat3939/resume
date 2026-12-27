// A sound file whose pieces are played on the audio clock: the breathing and the footsteps build on this.

export abstract class Clip {
  protected ctx: AudioContext | null = null;
  protected out: GainNode | null = null;
  protected sound: AudioBuffer | null = null;
  private loading: Promise<void> | null = null;
  private on = false;
  private sleep: ReturnType<typeof setTimeout> | undefined;
  private abort = new AbortController();

  /** onFail: the sound did not load or this browser cannot play it */
  constructor(
    private file: URL,
    private onFail: () => void,
  ) {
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

  destroy() {
    this.abort.abort();
    clearTimeout(this.sleep);
    this.on = false;
    this.ctx?.close().catch(() => {});
    this.ctx = null;
  }

  /** The audio clock, when there is something to play and it can be heard. */
  protected get clock() {
    const { ctx } = this;
    return this.on && this.sound && ctx?.state === "running" ? ctx : null;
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
      const res = await fetch(this.file, { signal: this.abort.signal });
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
}
