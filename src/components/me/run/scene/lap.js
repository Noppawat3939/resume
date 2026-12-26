// The lap after the finish: down the steps, over the white bridge, once round the plaza against the clock, and to a stop facing the stage
// and the fountain. l is metres from the end of the skywalk; u is metres to the right and t metres past it, as in lake.js.
export const SKYWALK_END = 496.5; // scene metres, as in path.js
const CENTRE = 64, // the middle of the plaza
  R = 20, // the ring the run follows: outside the stage, inside the lamps
  IN = 8, // the bend onto the ring
  OUT = 4, // and the one off it
  EASE = 2.5, // bends start and end gently over this many metres either side
  STEP = 0.25;
const T0 = CENTRE - Math.sqrt((R + IN) ** 2 - IN ** 2), // where the first bend starts
  A0 = Math.asin(IN / (R + IN)), // around the plaza, from the way in
  A1 = Math.PI * 2 - Math.asin(OUT / (R - OUT)),
  END = Math.asin(OUT / (R - OUT)) + Math.PI / 2;
// [length, turn over it], + to the right
const LEGS = [
  [T0, 0],
  [IN * (Math.PI / 2 - A0), Math.PI / 2 - A0],
  [R * (A1 - A0), A0 - A1],
  [OUT * END, -END],
];
export const LAP = LEGS.reduce((n, [len]) => n + len, 2); // two more to stand straight
/** Where the steps start and end. */
export const STEPS = [0.2, 7.4];

const LINE = (() => {
  // walked out leg by leg, with a straight before and after for looking ahead and behind
  const pts = [];
  let u = 0,
    t = -10,
    h = 0; // heading, 0 straight on
  const go = (len, turn) => {
    const n = Math.round(len / 0.01);
    for (let i = 0; i < n; i++) {
      const a = h + (turn * (i + 0.5)) / n;
      pts.push([u, t]);
      u += (Math.sin(a) * len) / n;
      t += (Math.cos(a) * len) / n;
    }
    h += turn;
  };
  go(10, 0);
  LEGS.forEach(([len, turn]) => go(len, turn));
  go(40, 0);
  // the mean over a few metres rounds off the corners between the legs
  const su = [0],
    st = [0];
  pts.forEach(([a, b], i) => {
    su.push(su[i] + a);
    st.push(st[i] + b);
  });
  const w = Math.round(EASE / 0.01),
    out = [];
  for (let l = -5; l <= LAP + 30; l += STEP) {
    const i = Math.round((l + 10) / 0.01),
      a = i - w,
      b = i + w + 1;
    out.push([(su[b] - su[a]) / (b - a), (st[b] - st[a]) / (b - a)]);
  }
  return out;
})();

/** [u, t, heading: 0 straight on, + to the right] */
export const lapAt = (l) => {
  const k = Math.max(1, Math.min(LINE.length - 3, (l + 5) / STEP)),
    i = Math.floor(k),
    f = k - i,
    slope = (j) => [
      LINE[j + 1][0] - LINE[j - 1][0],
      LINE[j + 1][1] - LINE[j - 1][1],
    ],
    [a, b] = slope(i),
    [c, d] = slope(i + 1);
  return [
    LINE[i][0] + (LINE[i + 1][0] - LINE[i][0]) * f,
    LINE[i][1] + (LINE[i + 1][1] - LINE[i][1]) * f,
    Math.atan2(a + (c - a) * f, b + (d - b) * f),
  ];
};
