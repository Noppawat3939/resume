// The route in numbers: stops, slope, and how far one turn of the wheel carries the runner.
// Metres count from the MRT Lumphini exit to the lake in Benjakitti.
import { STOPS } from "~/components/me/run/content";
import { LAP, SKYWALK_END, STEPS } from "~/components/me/run/scene/lap.js";
import { LEAD } from "~/components/me/run/scene/path.js";

export const ROUTE = 715;
// After the last stop the run can go on, if the reader wants to: down the steps and once round the plaza (scene/lap.js)
const TIP = LEAD + SKYWALK_END;
export const WHOLE = TIP + LAP;
// Scroll that goes by at the last stop before the lap starts, so nobody runs past the contact by accident
export const PAUSE = 700;
export const SCROLL = 21.2; // pixels of scroll per metre, on the flat

export const clamp = (v: number, a: number, b: number) =>
  Math.min(b, Math.max(a, v));

const ease = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** An even climb from a to b that starts and ends gently. */
const climb = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  const e = 0.12;
  const k = 2 * e * (1 - e);
  if (t < e) return (t * t) / k;
  if (t > 1 - e) return 1 - (1 - t) ** 2 / k;
  return (t - e / 2) / (1 - e);
};

/** Height of the path in metres. Keep in step with `dy` in scene/path.js. */
const height = (m: number) =>
  3 +
  2.7 * ease(4, 34, m) -
  5.3 * ease(52, 98, m) +
  5.2 * climb(106, 196, m) +
  1.9 * ease(278, 324, m) -
  7.1 * ease(336, 436, m) +
  3.9 * ease(558, 612, m);

/** Is metre m on the steps down to the lake? */
export const onSteps = (m: number) => m > TIP + STEPS[0] && m < TIP + STEPS[1];

/** Is metre m on a deck in the air: the footbridge, the S bridge, the Green Bridge, or the skywalk and the steps off it? */
export const onDeck = (m: number) =>
  (m > 4 && m < 98) ||
  (m > 106 && m < 200) ||
  (m > 224 && m < 436) ||
  (m > 558 && m < TIP + STEPS[1]);

export const grade = (s: number) =>
  onSteps(s) ? -0.1 : height(s + 0.5) - height(s - 0.5);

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
const care = (m: number) => {
  if (m < ROUTE) return cost(grade(m));
  if (onSteps(m)) return 1.9; // one step at a time
  return m > WHOLE - 14 ? 1.5 : 1.15; // a tight bend at the end, and time for the view on the lap
};
for (let s = 0; s < WHOLE; s++) SPENT.push(SPENT[s] + care(s + 0.5) * SCROLL);

export const metresToPixels = (s: number) => {
  const i = clamp(Math.floor(s), 0, SPENT.length - 2);
  return (
    SPENT[i] + (SPENT[i + 1] - SPENT[i]) * (s - i) + (s > ROUTE ? PAUSE : 0)
  );
};

export const pixelsToMetres = (scrolled: number) => {
  const end = SPENT[ROUTE];
  const px = scrolled > end ? Math.max(end, scrolled - PAUSE) : scrolled;
  let a = 0;
  let b = SPENT.length - 1;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (SPENT[m] <= px) a = m;
    else b = m;
  }
  return clamp(a + (px - SPENT[a]) / (SPENT[b] - SPENT[a]), 0, WHOLE);
};

// The opening, the subtitles, two halves of the skills and the contact.
// Spaced evenly by scroll, not by metres (a climb takes more scroll per metre), so the words come at a steady beat
const LEGS = STOPS.length + 3;
export const STOPS_AT = Array.from({ length: LEGS + 1 }, (_, i) =>
  pixelsToMetres((metresToPixels(ROUTE) * i) / LEGS),
);

/** The stop closest to metre m. */
export const nearestStop = (m: number) =>
  STOPS_AT.reduce(
    (best, at, i) =>
      Math.abs(at - m) < Math.abs(STOPS_AT[best] - m) ? i : best,
    0,
  );

/** How far metre m is from stop i, as a part of the scroll to the next stop on that side. */
export const offStop = (i: number, m: number) => {
  const at = STOPS_AT[i];
  const next = m < at ? STOPS_AT[i - 1] : STOPS_AT[i + 1];
  const here = metresToPixels(at);
  return (
    (metresToPixels(m) - here) /
    Math.abs(metresToPixels(next ?? at + 60) - here)
  );
};

/** Bangkok's clock. Day is 06:00 to 18:00, night 18:01 to 05:59. Weekend is Saturday and Sunday. */
export const bangkokNow = () => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";
  const text = `${part("hour")}:${part("minute")}`;
  const minutes = Number(part("hour")) * 60 + Number(part("minute"));
  return {
    text,
    night: minutes < 360 || minutes > 1080,
    weekend: ["Sat", "Sun"].includes(part("weekday")),
  };
};
