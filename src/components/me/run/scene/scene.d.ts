export type Look = { yaw: number; pitch: number };

export type RunScene = {
  /** draw one frame: metres from the MRT exit, speed in m/s, seconds since the last frame */
  frame(
    s: number,
    speed: number,
    dt: number,
    still: boolean,
    look?: Look,
  ): void;
  setNight(night: boolean): void;
  /** see the run through the runner's own eyes, glasses included, instead of from behind */
  setEyes(on: boolean): void;
  /** the runner's feet: steps a second, and seconds until the next one lands */
  steps(): { rate: number; next: number };
  /** true while a lizard crosses the track just ahead, so Auto-run waits */
  blocked(): boolean;
  dispose(): void;
};

export function createGreenMile(
  canvas: HTMLCanvasElement,
  assets: Record<string, Uint8Array>,
  options?: {
    night?: boolean;
    /** Saturday or Sunday in Bangkok: about half the traffic */
    weekend?: boolean;
    onProgress?: (part: number) => void;
    /** The first picture has just been drawn on the canvas, while the rest of the scene is still getting ready. Copy it now: it is gone once anything else is drawn */
    onShow?: () => void;
  },
): Promise<RunScene>;
