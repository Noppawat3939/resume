// The route in numbers: stops, slope, and how far one turn of the wheel carries the runner.
export const STOP_COUNT = 8;
export const ROUTE = 495; // metres
export const STEP = ROUTE / (STOP_COUNT - 1); // metres between stops
export const GAP = 1500; // pixels of scroll between stops, on the flat
export const ROUTE_KM = 1.6; // length of the real bridge, shown in the corner

export const clamp = (v: number, a: number, b: number) =>
  Math.min(b, Math.max(a, v));

const ease = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Height of the path in metres. Keep in step with `dy` in scene/scene.js. */
const height = (s: number) =>
  5.6 +
  1.9 * ease(58, 104, s) -
  7.1 * ease(116, 216, s) +
  3.9 * ease(338, 392, s);

export const grade = (s: number) => height(s + 0.5) - height(s - 0.5);

/**
 * Energy a runner spends per metre on a slope, against flat ground (Minetti et al., 2002).
 * The gain downhill is halved, since runners brake.
 */
export const cost = (g: number) => {
  const c =
    (155.4 * g ** 5 -
      30.4 * g ** 4 -
      43.3 * g ** 3 +
      46.3 * g * g +
      19.5 * g +
      3.6) /
    3.6;
  return g < 0 ? 1 + (c - 1) * 0.5 : c;
};

// SPENT[s] = scroll pixels used to reach metre s: the same effort buys less distance uphill
const SPENT = [0];
for (let s = 0; s < ROUTE; s++)
  SPENT.push(SPENT[s] + (cost(grade(s + 0.5)) * GAP) / STEP);

export const metresToPixels = (s: number) => {
  const i = clamp(Math.floor(s), 0, ROUTE - 1);
  return SPENT[i] + (SPENT[i + 1] - SPENT[i]) * (s - i);
};

export const pixelsToMetres = (px: number) => {
  if (px >= SPENT[ROUTE]) return ROUTE;
  let a = 0;
  let b = ROUTE;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (SPENT[m] <= px) a = m;
    else b = m;
  }
  return Math.max(0, a + (px - SPENT[a]) / (SPENT[b] - SPENT[a]));
};

// the elevation chart, drawn in a 495 x 44 box
export const hillY = (s: number) => 38 - ((height(s) - 0.4) / 7.1) * 32;
export const HILL_LINE =
  "M" +
  Array.from(
    { length: 100 },
    (_, i) => `${i * 5} ${hillY(i * 5).toFixed(2)}`,
  ).join("L");
export const HILL_FILL = `${HILL_LINE}L495 44L0 44Z`;

/** Bangkok's clock. Day is 06:00 to 18:00, night 18:01 to 05:59. */
export const bangkokNow = () => {
  const text = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date());
  const [h, m] = text.split(":").map(Number);
  const minutes = h * 60 + m;
  return { text, night: minutes < 360 || minutes > 1080 };
};
