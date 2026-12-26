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
  },
): Promise<RunScene>;
