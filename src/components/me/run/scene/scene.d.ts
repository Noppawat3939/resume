export type Look = { yaw: number; pitch: number };

export type RunScene = {
  /** draw one frame: metres along the route, speed in m/s, seconds since the last frame */
  frame(
    s: number,
    speed: number,
    dt: number,
    still: boolean,
    look?: Look,
  ): void;
  setNight(night: boolean): void;
  dispose(): void;
};

export function createGreenMile(
  canvas: HTMLCanvasElement,
  assets: Record<string, Uint8Array>,
  options?: { night?: boolean; onProgress?: (part: number) => void },
): Promise<RunScene>;
