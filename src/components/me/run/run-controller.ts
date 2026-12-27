import { Breath } from "~/components/me/run/breath";
import { Footsteps } from "~/components/me/run/footsteps";
import type { Finish } from "./finish-card";
import type { Look, RunScene } from "./scene/scene";
import {
  PAUSE,
  ROUTE,
  SCROLL,
  STOPS_AT,
  WHOLE,
  bangkokNow,
  clamp,
  grade,
  metresToPixels,
  nearestStop,
  offStop,
  onDeck,
  onSteps,
  pixelsToMetres,
} from "./route";

/** Elements written to on every frame, outside React */
export type RunElements = Record<
  "scroller" | "main" | "veil" | "ahead" | "km" | "clock" | "grade" | "load",
  HTMLElement
> & { canvas: HTMLCanvasElement };

export type RunEvents = {
  onAuto(auto: boolean): void;
  /** reduced motion: the run goes from stop to stop */
  onCalm(calm: boolean): void;
  onNight(night: boolean): void;
  onStatus(text: string): void;
  /** the 3D scene is there, so its view can be changed */
  onReady(): void;
  onEyes(eyes: boolean): void;
  /** whether the breathing is on; it is only heard through the runner's own eyes */
  onBreath(on: boolean): void;
  /** whether the footsteps are heard */
  onFeet(on: boolean): void;
  /** the summary at the finish: shown, fading, or gone (null) */
  onFinish(finish: Finish | null): void;
  /** the lap after the finish has been run to its end, or left again */
  onLapped(lapped: boolean): void;
};

const HOLD = 1400 + 3000; // the line draws, then the card stays 3 s
const FADE = 400;

const END = Math.round(metresToPixels(WHOLE)); // px of scroll from start to end
// My view turned further than this and let go: the run goes that way from then on, until it is turned back past the other
const ABOUT = (120 * Math.PI) / 180;
const AGAIN = (60 * Math.PI) / 180;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

// Least time between two pictures, in ms. The scene is tuned to be ready 60 times a second, so a 120 Hz or
// 144 Hz screen gets every second one at an even pace; screens up to 100 Hz still get them all.
const RUN_GAP = 9.5;
// While nobody moves the view, 30 a second keep the people and the water going for half the work
const REST_GAP = 28;
const CALM_AFTER = 1000;

type Hand = {
  id: number;
  touch: boolean;
  on: boolean;
  x: number;
  y: number;
  x0: number;
  y0: number;
  t: number;
  vx: number;
  vy: number;
};

/** Turns scroll, drag and time into the runner's position, the view, and which words show. */
export class RunController {
  private motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  private abort = new AbortController();
  private scene: RunScene | null = null;
  private cards: HTMLElement[];
  private frameId = 0;
  private timers: Record<string, ReturnType<typeof setTimeout>> = {};

  private auto = false;
  private night = false;
  private eyes = false; // seen through the runner's own eyes
  private breathing = true; // wanted, heard only while `eyes`
  private breath = new Breath(() => {
    this.breathing = false;
    this.events.onBreath(false);
  });
  // wanted from behind, and through the runner's own eyes, where they come with the breathing
  private stepping = { behind: false, eyes: true };
  private feet = new Footsteps(() => {
    this.stepping = { behind: false, eyes: false };
    this.events.onFeet(false);
  });
  private light: boolean | null = null; // what the clock last said

  private before = performance.now();
  private stirred = performance.now(); // when something last moved the view
  private pos = 0; // metres
  private speed = 0; // m/s
  private at = 0; // eased scroll, px
  private push = 0;
  private pace = 0;
  private autoTop = 0;
  private key = "";
  private shownSlope = NaN;

  private hand: Hand | null = null;
  private look: Look = { yaw: 0, pitch: 0 };
  private want: Look = { yaw: 0, pitch: 0 };
  private freed = 0;
  private home = false; // asked to face forward
  private back = false; // turning back because the run went on
  private away = false;
  /**
   * My view facing back along the route. The scroll is read from its other end then, so scrolling down (or a swipe,
   * or a key) always runs the way the view faces, and it stays the browser's own scrolling.
   */
  private about = false;

  // the run so far, for the summary at the finish
  private ran = 0; // metres moved
  private moving = 0; // seconds spent moving
  private armed = false; // started far enough back for the finish to count
  private lapped = false; // at the end of the lap round the plaza
  private jumpTo: number | null = null; // a button is carrying the view there: that is not running
  private finish: Finish | null = null;
  private fadeFrom = 0; // when the card began to fade

  constructor(
    private el: RunElements,
    private events: RunEvents,
  ) {
    this.cards = [...el.scroller.querySelectorAll<HTMLElement>("[data-stop]")];
    events.onCalm(this.motion.matches);
    this.motion.addEventListener(
      "change",
      () => {
        this.setAuto(false);
        this.key = "";
        events.onCalm(this.motion.matches);
      },
      { signal: this.abort.signal },
    );
    this.readClock();
    this.timers.clock = setInterval(() => this.readClock(), 5000);
    const loop = (now: number) => {
      this.frameId = requestAnimationFrame(loop);
      if (this.restless()) this.stirred = now;
      const rest = now - this.stirred > CALM_AFTER;
      if (now - this.before >= (rest ? REST_GAP : RUN_GAP)) this.tick(now);
    };
    this.frameId = requestAnimationFrame(loop);
    this.listen();
    this.build();
    // a tap anywhere puts the summary away early
    el.scroller.addEventListener("pointerdown", () => this.closeFinish(), {
      signal: this.abort.signal,
    });
  }

  destroy() {
    this.abort.abort();
    cancelAnimationFrame(this.frameId);
    Object.values(this.timers).forEach(clearTimeout);
    this.scene?.dispose();
    this.scene = null;
    this.breath.destroy();
    this.feet.destroy();
  }

  // ---- scroll

  /** Where the run is along the route, in pixels of scroll from the start. */
  private get top() {
    const { scrollTop } = this.el.scroller;
    return this.about ? END - scrollTop : scrollTop;
  }

  private set top(px: number) {
    this.el.scroller.scrollTop = this.about ? END - px : px;
  }

  /** Run the other way from here on. The runner stays where they are. */
  private setAbout(about: boolean) {
    if (about === this.about) return;
    const { top } = this;
    this.about = about;
    this.top = this.autoTop = top;
    this.pace = 0;
    this.jumpTo = null;
  }

  // ---- controls

  /** Go to a stop. `stepped` is true when that is how the visitor runs (Next stop, with reduced motion); a jump is not a run. */
  goTo(stop: number, stepped = false) {
    this.setAuto(false);
    if (!stepped && this.about) this.faceForward();
    // the contact shows at the end of the lap too
    if (!stepped && stop === STOPS_AT.length - 1 && this.lapped) return;
    const top = metresToPixels(STOPS_AT[stop]);
    if (!stepped) {
      this.jumpTo = top;
      this.armed = false;
    }
    this.el.scroller.scrollTo({
      top: this.about ? END - top : top,
      behavior: this.motion.matches ? "auto" : "smooth",
    });
  }

  setAuto(auto: boolean) {
    if (auto === this.auto) return;
    this.auto = auto;
    this.events.onAuto(auto);
  }

  /** Past the finish: down the steps and once round the plaza. */
  runLap() {
    if (this.auto) return;
    const el = this.el.scroller;
    this.closeFinish();
    if (this.about) this.faceForward();
    if (this.motion.matches) {
      el.scrollTo({ top: el.scrollHeight, behavior: "auto" });
      return;
    }
    // over the pause at the finish, which moves nothing
    el.scrollTop = this.autoTop = Math.max(
      el.scrollTop,
      metresToPixels(ROUTE) + PAUSE,
    );
    this.pace = 0;
    this.setAuto(true);
    el.focus({ preventScroll: true }); // the button goes away with the words
  }

  toggleAuto() {
    const el = this.el.scroller;
    // back at the start there is only one way to go
    if (!this.auto && this.about && this.top <= 4) this.faceForward();
    const { about } = this;
    const done =
      !about && el.scrollTop >= el.scrollHeight - el.clientHeight - 4;
    if (
      !this.auto &&
      !about &&
      !done &&
      el.scrollTop >= metresToPixels(ROUTE) - 4
    )
      return this.runLap();
    // with reduced motion there is no running by itself: step to the next stop
    if (!this.auto && this.motion.matches) {
      const at = pixelsToMetres(this.top);
      if (about)
        return this.goTo(
          Math.max(
            0,
            STOPS_AT.findLastIndex((stop) => stop < at - 1),
          ),
          true,
        );
      const next = STOPS_AT.findIndex((stop) => stop > at + 1);
      return this.goTo(next < 0 ? STOPS_AT.length - 1 : next, true);
    }
    if (!this.auto && done) el.scrollTop = 0;
    this.autoTop = this.top;
    this.setAuto(!this.auto);
  }

  faceForward() {
    this.setAbout(false);
    this.home = true;
    this.el.scroller.focus({ preventScroll: true });
  }

  toggleNight() {
    this.setNight(!this.night);
  }

  /** From behind the runner, or through the runner's own eyes. A straight cut: nothing moves in between. */
  toggleEyes() {
    if (!this.scene) return;
    this.eyes = !this.eyes;
    if (this.about) {
      this.setAbout(false);
      this.look = { yaw: 0, pitch: 0 };
      this.want = { yaw: 0, pitch: 0 };
    }
    this.scene.setEyes(this.eyes);
    this.key = "";
    this.breath.setOn(this.eyes && this.breathing);
    this.events.onEyes(this.eyes);
    this.hearFeet();
  }

  /** Mute the breathing without leaving the runner's eyes. */
  toggleBreath() {
    this.breathing = !this.breathing;
    this.events.onBreath(this.breathing);
    this.breath.setOn(this.eyes && this.breathing);
  }

  /** Footsteps on or off for the view that is shown. Call it from a click. */
  toggleFeet() {
    const view = this.eyes ? "eyes" : "behind";
    this.stepping[view] = !this.stepping[view];
    this.hearFeet();
  }

  /** Softer footsteps while music plays. */
  hushFeet(quiet: boolean) {
    this.feet.hush(quiet);
  }

  private hearFeet() {
    const on = this.stepping[this.eyes ? "eyes" : "behind"];
    this.events.onFeet(on);
    this.feet.setOn(on); // last: it reports back if it cannot play
  }

  // ---- light

  /** Follow Bangkok's light. Choosing by hand wins until the next change of light. */
  private readClock() {
    const now = bangkokNow();
    this.el.clock.textContent = now.text;
    if (now.night === this.light) return;
    const first = this.light === null;
    this.light = now.night;
    if (first) {
      this.night = now.night;
      this.events.onNight(now.night);
    } else this.setNight(now.night);
  }

  private setNight(night: boolean) {
    if (night === this.night) return;
    this.night = night;
    this.events.onNight(night);
    if (!this.scene) return;
    if (this.motion.matches) {
      this.key = "";
      return this.scene.setNight(night);
    }
    const { veil } = this.el;
    veil.style.transition = "opacity 180ms";
    veil.style.opacity = "1";
    clearTimeout(this.timers.veil);
    this.timers.veil = setTimeout(() => {
      this.scene?.setNight(this.night);
      veil.style.transition = "opacity 500ms";
      veil.style.opacity = "0";
    }, 200);
  }

  // ---- loading

  /** The page works over a still photo until the 3D scene is ready, and stays on it if 3D fails. */
  private async build() {
    const { signal } = this.abort;
    const { canvas } = this.el;
    // the first picture, held still over the canvas while the rest of the scene gets ready behind it
    const still = document.createElement("canvas");
    still.setAttribute("aria-hidden", "true");
    still.className = "pointer-events-none absolute inset-0 h-full w-full";
    still.style.opacity = "0";
    canvas.after(still);
    try {
      this.events.onStatus("Loading the run");
      // files are the first part of the wait, building the scene is the rest
      let shown = 0;
      const progress = (part: number) => {
        const now = Math.max(shown, Math.floor(clamp(part, 0, 1) * 100));
        if (now === shown || signal.aborted) return;
        shown = now;
        this.el.load.textContent = `, ${now}%`;
      };
      const [{ createGreenMile }, assets] = await Promise.all([
        import("./scene/scene"),
        import("./scene/assets").then((m) =>
          m.loadAssets(signal, (part) => progress(part * 0.4)),
        ),
      ]);
      if (signal.aborted) return;
      const scene = await createGreenMile(canvas, assets, {
        night: this.night,
        weekend: bangkokNow().weekend, // fewer cars on a Saturday or Sunday, read once when the scene is built
        onProgress: (part) => progress(0.4 + part * 0.6),
        onShow: () => {
          if (signal.aborted) return;
          still.width = canvas.width;
          still.height = canvas.height;
          still.getContext("2d")?.drawImage(canvas, 0, 0);
          still.style.transition = this.motion.matches
            ? "none"
            : "opacity 700ms";
          still.style.opacity = "1";
        },
      });
      if (signal.aborted) {
        still.remove();
        return scene.dispose();
      }
      scene.setNight(this.night);
      this.scene = scene;
      this.key = "";
      canvas.style.cursor = "grab";
      // already in view as the still picture: the live one takes its place at once
      const held = still.style.opacity === "1";
      canvas.style.transition =
        this.motion.matches || held ? "none" : "opacity 700ms";
      canvas.style.opacity = "1";
      still.remove();
      this.el.load.textContent = "";
      this.events.onStatus("");
      this.events.onReady();
    } catch {
      still.remove();
      if (signal.aborted) return;
      this.el.load.textContent = "";
      this.events.onStatus("Showing a still photo");
    }
  }

  // ---- looking around

  /**
   * Press and drag the scene to look around. On a touch screen a swipe up or down still runs:
   * swipe sideways, or hold for a moment, to look.
   */
  private listen() {
    const { canvas, scroller } = this.el;
    const { signal } = this.abort;

    const drop = (id: number) => {
      const h = this.hand;
      if (!h || h.id !== id) return;
      clearTimeout(this.timers.hold);
      this.hand = null;
      this.freed = performance.now();
      if (!h.on) return;
      canvas.style.cursor = "grab";
      this.el.main.style.opacity = "1";
      if (!this.motion.matches && this.freed - h.t < 60) {
        this.want.yaw += h.vx * 0.16;
        this.tilt(h.vy * 0.12);
      }
    };

    canvas.addEventListener(
      "pointerdown",
      (e) => {
        if (this.hand && this.hand.id !== e.pointerId)
          return drop(this.hand.id);
        if (!this.scene || e.button) return;
        const touch = e.pointerType === "touch";
        const { clientX: x, clientY: y } = e;
        this.hand = {
          id: e.pointerId,
          touch,
          on: false,
          x,
          y,
          x0: x,
          y0: y,
          t: 0,
          vx: 0,
          vy: 0,
        };
        if (touch) this.timers.hold = setTimeout(() => this.grab(), 220);
        else canvas.setPointerCapture(e.pointerId);
      },
      { signal },
    );

    canvas.addEventListener(
      "pointermove",
      (e) => {
        const h = this.hand;
        if (!h || h.id !== e.pointerId) return;
        if (!h.on) {
          const dx = Math.abs(e.clientX - h.x0);
          const dy = Math.abs(e.clientY - h.y0);
          if (h.touch ? dx > 8 && dx > dy : dx + dy > 4) this.grab();
          else {
            if (h.touch && dy > 6) {
              clearTimeout(this.timers.hold);
              this.hand = null;
            }
            return;
          }
        }
        const k = h.touch ? 0.0045 : 0.0024;
        const now = performance.now();
        const dt = Math.max(0.008, (now - (h.t || now - 16)) / 1000);
        const x = (e.clientX - h.x) * k;
        const y = (e.clientY - h.y) * k * 0.8;
        this.want.yaw += x;
        this.tilt(y);
        h.vx += (x / dt - h.vx) * 0.4;
        h.vy += (y / dt - h.vy) * 0.4;
        h.x = e.clientX;
        h.y = e.clientY;
        h.t = now;
      },
      { signal },
    );

    canvas.addEventListener("pointerup", (e) => drop(e.pointerId), { signal });
    canvas.addEventListener("pointercancel", (e) => drop(e.pointerId), {
      signal,
    });
    canvas.addEventListener(
      "touchmove",
      (e) => {
        if (this.hand?.on && e.cancelable) e.preventDefault();
      },
      { passive: false, signal },
    );
    canvas.addEventListener(
      "contextmenu",
      (e) => {
        if (this.hand?.touch) e.preventDefault();
      },
      { signal },
    );

    scroller.addEventListener("wheel", () => this.setAuto(false), {
      passive: true,
      signal,
    });
    // the browser cancels the pointer when a touch turns into a scroll
    scroller.addEventListener("pointercancel", () => this.setAuto(false), {
      signal,
    });
    scroller.addEventListener(
      "keydown",
      (e) => {
        if (e.target !== scroller || !this.scene) return;
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        const turn = { ArrowLeft: 0.3, ArrowRight: -0.3 }[e.key];
        if (turn) {
          e.preventDefault();
          this.home = this.back = false;
          this.freed = performance.now();
          this.want.yaw += turn;
        }
        if (e.key === "Escape") this.home = true;
      },
      { signal },
    );
    // Escape leaves the runner's eyes wherever the focus is: after a click it is on the button
    document.addEventListener(
      "keydown",
      (e) => {
        if (e.key === "Escape" && this.eyes) this.toggleEyes();
      },
      { signal },
    );
  }

  /** The words step back while you look. */
  private grab() {
    if (!this.hand) return;
    clearTimeout(this.timers.hold);
    this.hand.on = true;
    this.home = this.back = false;
    this.el.canvas.style.cursor = "grabbing";
    this.el.main.style.transition = this.motion.matches
      ? "none"
      : "opacity 180ms";
    this.el.main.style.opacity = "0.12";
  }

  private tilt(by: number) {
    this.want.pitch = clamp(this.want.pitch + by, -0.6, 0.75);
  }

  /** The view stays where you left it while you stand still, and turns back to the path once you run. */
  private turn(now: number, dt: number, still: boolean) {
    const { look, want } = this;
    const moving = Math.abs(this.speed) > 0.6;
    if (this.eyes && !this.hand && !this.home) {
      const off = Math.abs(wrap(want.yaw));
      if (this.about ? off < AGAIN : off > ABOUT) this.setAbout(!this.about);
    }
    const ahead = this.about ? Math.PI : 0;
    if (
      !this.hand &&
      moving &&
      now - this.freed > 1100 &&
      (want.yaw !== ahead || want.pitch)
    )
      this.back = true;
    if (!this.hand && (this.home || this.back)) {
      const k = still ? 0 : Math.exp(-dt * (this.home ? 5 : 2.2));
      const lag = wrap(look.yaw - want.yaw);
      const off = wrap(want.yaw - ahead);
      look.yaw = ahead + off + lag;
      want.yaw = ahead + off * k;
      want.pitch *= k;
      if (Math.abs(off * k) + Math.abs(want.pitch) < 0.002) {
        want.yaw = ahead;
        want.pitch = 0;
        this.home = this.back = false;
      }
    }
    const e = still ? 1 : 1 - Math.exp(-dt * (this.hand ? 22 : 9));
    look.yaw += (want.yaw - look.yaw) * e;
    look.pitch += (want.pitch - look.pitch) * e;
    const turned =
      Math.abs(Math.sin(want.yaw / 2)) * 2 + Math.abs(want.pitch) > 0.2;
    // while the run goes back, the button to turn round stays
    const away =
      !this.hand && !this.home && (this.about || (!this.back && turned));
    if (away !== this.away) {
      this.away = away;
      this.el.ahead.style.visibility = away ? "visible" : "hidden";
    }
  }

  // ---- every frame

  /** Is the reader moving the view, or is it still on its way? */
  private restless() {
    const { look, want } = this;
    return (
      this.auto ||
      !!this.hand ||
      !!this.finish?.closing ||
      this.top !== this.at ||
      Math.abs(this.speed) > 0.05 ||
      Math.abs(want.yaw - look.yaw) + Math.abs(want.pitch - look.pitch) > 0.001
    );
  }

  private tick(now: number) {
    const { canvas } = this.el;
    const W = canvas.clientWidth;
    if (!W) return;
    const still = this.motion.matches;
    const dt = Math.min(0.05, Math.max(0, now - this.before) / 1000);
    this.before = now;
    if (this.auto) this.runAlone(dt);
    else this.pace = 0;

    // The runner chases the scroll like someone with weight, never past the mark.
    // A climb already takes more scroll per metre (see route.ts), so the answer is equally quick everywhere
    const goal = this.top;
    const was = this.pos;
    if (still) {
      this.at = goal;
      this.push = 0;
    } else {
      const w = 7;
      const x = this.at - goal;
      const k = (this.push + w * x) * dt;
      const e = Math.exp(-w * dt);
      this.at = goal + (x + k) * e;
      this.push = (this.push - w * k) * e;
      if (Math.abs(this.at - goal) < 0.1 && Math.abs(this.push) < 1) {
        this.at = goal;
        this.push = 0;
      }
    }
    this.pos = pixelsToMetres(this.at);
    if (still && this.pos !== was && !this.hand)
      this.want = { yaw: this.about ? Math.PI : 0, pitch: 0 };
    this.speed +=
      ((this.pos - was) / Math.max(dt, 0.001) - this.speed) *
      (1 - Math.exp(-dt * 8));
    this.turn(now, dt, still);
    this.track(dt, now, was, still);
    // a jump to a stop is not running, and with reduced motion the runner steps rather than runs
    const runs = !still && this.jumpTo === null;
    const steps = runs ? (this.scene?.steps() ?? null) : null;
    this.breath.update(runs ? this.speed : 0, grade(this.pos), dt, steps);
    this.feet.update(this.speed, onDeck(this.pos), steps);

    const key = [
      this.cover(now),
      this.pos,
      W,
      canvas.clientHeight,
      !!this.scene,
      this.look.yaw,
      this.look.pitch,
      this.about,
    ].join();
    if (still && key === this.key) return;
    this.key = key;
    this.scene?.frame(this.pos, still ? 0 : this.speed, dt, still, this.look);
    this.placePanels(this.pos, now);
    this.showProgress(this.pos);
  }

  /** Distance and moving time of this run, and the summary when it reaches the finish. */
  private track(dt: number, now: number, was: number, still: boolean) {
    const { top } = this;
    if (this.jumpTo !== null && Math.abs(top - this.jumpTo) < 2)
      this.jumpTo = null;
    if (this.pos < 1) this.ran = this.moving = 0; // back at the start: a new run
    if (this.jumpTo === null) {
      this.ran += Math.abs(this.pos - was);
      // with reduced motion the runner steps from stop to stop, so the clock simply runs
      if (still || Math.abs(this.speed) > 0.3) this.moving += dt;
      if (this.pos < ROUTE - 115) this.armed = true;
    }
    if (this.armed && this.jumpTo === null && this.pos >= ROUTE - 0.5) {
      this.armed = false;
      this.finish = { metres: this.ran, seconds: this.moving, closing: false };
      this.events.onFinish(this.finish);
      clearTimeout(this.timers.finish);
      this.timers.finish = setTimeout(() => this.closeFinish(), HOLD);
    }
    if (Math.abs(this.pos - ROUTE) > 3) this.closeFinish();
    const lapped = this.pos > WHOLE - 1;
    if (lapped !== this.lapped) {
      this.lapped = lapped;
      this.events.onLapped(lapped);
    }
    if (this.finish?.closing && now - this.fadeFrom > FADE) {
      this.finish = null;
      this.events.onFinish(null);
    }
  }

  private closeFinish() {
    if (!this.finish || this.finish.closing) return;
    clearTimeout(this.timers.finish);
    this.fadeFrom = performance.now() - (this.motion.matches ? FADE : 0);
    this.finish = { ...this.finish, closing: true };
    this.events.onFinish(this.finish);
  }

  /** How much the summary still covers the last words: 1 while it shows, down to 0 as it fades. */
  private cover(now: number) {
    if (!this.finish) return 0;
    if (!this.finish.closing) return 1;
    return clamp(1 - (now - this.fadeFrom) / FADE, 0, 1);
  }

  private runAlone(dt: number) {
    const el = this.el.scroller;
    const at = pixelsToMetres(this.top);
    const nearStop = Math.abs(offStop(nearestStop(at), at)) < 0.26; // as long as the words show in full
    if (Math.abs(this.autoTop - this.top) > 3) this.autoTop = this.top;
    // m/s on the flat, slower beside a panel so there is time to read; it stops for a lizard crossing the track
    const wait = (!this.about && this.scene?.blocked()) ?? false;
    const want = wait ? 0 : at > ROUTE ? 4.6 : nearStop ? 3.6 : 6;
    this.pace += (want - this.pace) * (1 - Math.exp(-dt * (wait ? 5 : 1.6)));
    const end = metresToPixels(ROUTE);
    if (this.about) {
      this.autoTop -= dt * this.pace * SCROLL;
      // straight over the pause at the finish, which moves nothing
      if (this.autoTop > end && this.autoTop < end + PAUSE) this.autoTop = end;
      this.top = this.autoTop;
      if (this.autoTop <= 0) this.setAuto(false);
      return;
    }
    this.autoTop += dt * this.pace * SCROLL;
    el.scrollTop = this.autoTop;
    // the run ends at the finish; the lap is only for those who ask for it
    if (el.scrollTop >= el.scrollHeight - el.clientHeight - 2)
      this.setAuto(false);
    else if (this.autoTop >= end && this.autoTop < end + PAUSE - 1) {
      el.scrollTop = this.autoTop = end;
      this.setAuto(false);
    }
  }

  /** Words fade in and out in place, like film subtitles, and never two at once. */
  private placePanels(m: number, now: number) {
    this.cards.forEach((card, i) => {
      const off = offStop(i, m);
      // each card holds for about two thirds of the way to its neighbours, leaving a short stretch with no words in between
      const come = i === 0 ? 1 : clamp((off + 0.34) / 0.08, 0, 1);
      // the last words step aside for the lap and come back at the end of it
      const lap =
        clamp((m - ROUTE - 0.5) / 2, 0, 1) - clamp((m - WHOLE + 4) / 3, 0, 1);
      const go =
        i === STOPS_AT.length - 1 ? lap : clamp((off - 0.26) / 0.08, 0, 1);
      // the last words wait for the summary to go
      const show =
        come * (1 - go) * (i === STOPS_AT.length - 1 ? 1 - this.cover(now) : 1);
      card.style.visibility = show > 0.02 ? "visible" : "hidden";
      card.style.opacity = show.toFixed(3);
    });
  }

  private showProgress(s: number) {
    const { km, grade: slope } = this.el;
    km.textContent = (clamp(s, 0, WHOLE) / 1000).toFixed(2);
    const way = this.about ? -1 : 1; // running back, a way down is a climb
    const g = way * (onSteps(s) ? -100 : Math.round(grade(s) * 100));
    if (g !== this.shownSlope) {
      this.shownSlope = g;
      slope.textContent =
        Math.abs(g) === 100
          ? `${g > 0 ? "Up" : "Down"} the steps`
          : Math.abs(g) < 2
            ? "Flat"
            : `${g > 0 ? "Uphill" : "Downhill"} ${Math.abs(g)}%`;
    }
  }
}
