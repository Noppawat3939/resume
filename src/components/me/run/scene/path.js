// The line the runner follows, in metres. s = 0 is where the Green Bridge straightens out after Wireless Road, and the run starts LEAD
// metres before it. For s >= 0 the line is x = px(s), z = -s. Before that it doubles back over the pond in Lumphini Park, so it is
// walked out once from its heading and read from a table.
export const LEAD = 220;
export const FROM = 44; // front.js builds what stands before this, scene.js the rest

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const ss = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

const wave = (s) =>
  3.2 * Math.sin(s / 64) * (1 - ss(140, 205, s)) +
  ss(342, 400, s) * (9 * Math.sin((s - 345) / 32) + 3 * Math.sin(s / 21));

// heading, + to the right: straight, right, back to the left over the pond, right again, then the lean the Green Bridge starts with
const turn = (s) => {
  const m = s + LEAD;
  return (
    (Math.PI / 2) * ss(108, 123, m) -
    Math.PI * ss(129, 157, m) +
    (Math.PI / 2) * ss(175, 190, m) +
    0.05 * ss(-45, -10, s)
  );
};
const STEP = 0.05;
const TABLE = (() => {
  const line = [[0, 0]];
  let x = 0,
    z = 0;
  for (let i = 0; i < 5800; i++) {
    const h = turn(-(i + 0.5) * STEP);
    x -= Math.sin(h) * STEP;
    z += Math.cos(h) * STEP;
    line.push([x, z]);
  }
  return line;
})();

/** Where the middle of the path is: [x, z]. */
export const at = (s) => {
  if (s >= 0) return [wave(s), -s];
  const k = Math.min(-s / STEP, TABLE.length - 2),
    i = Math.floor(k),
    f = k - i,
    a = TABLE[i],
    b = TABLE[i + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
};
export const px = (s) => at(s)[0];
/** Sideways slope of the line. Only for s >= 0. */
export const dpx = (s) => (wave(s + 0.05) - wave(s - 0.05)) / 0.1;
/** Turn of the path around the upright axis, as three.js counts it. */
export const hd = (s) => (s >= 0 ? -Math.atan(dpx(s)) : -turn(s));

/** How far a spot on the ground is from the first part of the path. */
export const offPath = (x, z) => {
  let m = 1e9;
  for (let s = 60; s > -262; s -= 0.6) {
    const [a, b] = at(s),
      d = (a - x) ** 2 + (b - z) ** 2;
    if (d < m) m = d;
  }
  return Math.sqrt(m);
};

// an even climb from a to b that starts and ends gently
const climb = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1),
    e = 0.12,
    k = 2 * e * (1 - e);
  return t < e
    ? (t * t) / k
    : t > 1 - e
      ? 1 - (1 - t) ** 2 / k
      : (t - e / 2) / (1 - e);
};
/** Height of the deck. Keep in step with `height` in ../route.ts. */
export const dy = (s) => {
  const m = s + LEAD;
  return s < 0
    ? 3 + 2.7 * ss(4, 34, m) - 5.3 * ss(52, 98, m) + 5.2 * climb(106, 196, m)
    : 5.6 +
        1.9 * ss(58, 104, s) -
        7.1 * ss(116, 216, s) +
        3.9 * ss(338, 392, s);
};
/** Half the width of the deck. */
export const half = (s) => {
  const m = s + LEAD;
  return s < FROM
    ? 2.35 +
        0.85 * ss(88, 98, m) -
        0.4 * ss(103, 109, m) +
        0.8 * ss(222, 225, m) -
        0.7 * ss(252, 262, m)
    : 2.9 - 0.5 * ss(340, 356, s);
};
