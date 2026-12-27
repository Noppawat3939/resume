// What stands round the Rama IV / Wireless Road junction outside MRT Lumphini, set out from photographs of the real place:
// the Thai-Belgian flyover along Rama IV, the towers of One Bangkok on the far corner, and the round glass building with the
// yellow crown across the road. No names or signs on any of them. Here x and n are metres right of and ahead of the MRT exit.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** The flyover along the middle of Rama IV: where its ramps start and end (x), how long each ramp is, how high its deck. */
export const FLY = { x0: 45, x1: 430, up: 90, top: 6.8, half: 4.3 };
const ss = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Height of the flyover's deck above the road, x metres right of the exit. */
export const flyTop = (x) =>
  FLY.top * (ss(FLY.x0, FLY.x0 + FLY.up, x) - ss(FLY.x1 - FLY.up, FLY.x1, x));
const merge = (list) =>
  mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)));
/** Under the flyover, or close enough that a lamp on the median would stand in it. */
export const underFly = (x) => x > FLY.x0 - 4 && x < FLY.x1 + 4;

// the towers, all of the scene's "tower" box: [x, n, width, depth, height, style, colour]; style 0 glass, 1 punched, 2 fins
const ONE_BANGKOK = [
  // the tallest, at the corner of the junction: dark blue glass, one side cut back so its top looks folded
  [143, 92, 24, 38, 206, 0, "#2e4257"],
  [163, 90, 16, 30, 164, 0, "#3a5068"],
  // bronze, with upright fins, along the side away from Rama IV
  [140, 122, 30, 26, 196, 2, "#8b6b4e"],
  // lighter glass, lower, behind the corner
  [180, 116, 32, 24, 122, 0, "#86a7bd"],
  // pale silver-blue with a saw-tooth top, along Rama IV
  [222, 78, 30, 28, 172, 0, "#b4c4cf"],
  // a darker one further back
  [262, 116, 34, 28, 140, 0, "#405263"],
  // the low podium they stand on
  [196, 100, 150, 64, 16, 1, "#cdbfa8"],
];
const ROUND = { x: 160, n: 12, r: 20, floors: 10 }; // across Rama IV from One Bangkok
const BEHIND = [186, -14, 30, 30, 118, 0, "#4c7fae"]; // the tall blue glass tower behind it
/** Ground these take up, [x0, x1, n0, n1]: the scene's random blocks are cleared from it. */
const ROOM = [
  [116, 340, 56, 138],
  [130, 210, -34, 36],
];

export function buildLumphini({ OX, OZ, RAMA, pools, put, plain, std, W }) {
  const G = (x, y, n, o) => W(OX + x, y, OZ - n, o);

  // ---- clear the random blocks from the ground the landmarks stand on
  const inside = (x, n) =>
    ROOM.some(
      ([x0, x1, n0, n1]) =>
        x > x0 - 10 && x < x1 + 10 && n > n0 - 10 && n < n1 + 10,
    );
  ["tower", "mast", "beacon", "spire", "crown"].forEach((name) => {
    const p = pools[name];
    if (!p) return;
    const keep = p.m.map(({ elements: e }) => !inside(e[12] - OX, OZ - e[14]));
    if (p.a.length) p.a = p.a.filter((_, i) => keep[i >> 2]);
    p.c = p.c.filter((_, i) => keep[i]);
    p.m = p.m.filter((_, i) => keep[i]);
  });

  // ---- One Bangkok
  const box = ([x, n, w, d, h, st, c], y = 0, k = 7) =>
    put("tower", G(x, y, n, { sx: w, sy: h, sz: d }), new T.Color(c), [
      st,
      k,
      0,
      0,
    ]);
  ONE_BANGKOK.forEach((b, i) => box(b, 0, i * 7 + 3));
  // a plant room on the bronze and lighter towers, and red lights on the tall ones
  box([140, 122, 22, 18, 7, 2, "#7a5e45"], 196, 11);
  box([180, 116, 24, 16, 6, 1, "#9fb3c0"], 122, 13);
  [
    [143, 92, 206],
    [140, 122, 203],
    [222, 78, 186],
  ].forEach(([x, n, h]) =>
    put("beacon", G(x, h + 2, n, { sx: 0.8, sy: 0.8, sz: 0.8 })),
  );
  // the saw-tooth top: a row of points
  for (let i = -1; i <= 1; i++)
    put("spire", G(222 + i * 10, 172, 78, { sx: 9, sy: 14, sz: 9 }));

  // ---- the round building with the yellow crown, and the tower behind it
  box(BEHIND, 0, 29);
  {
    const glass = new T.Color("#6b9ccb"),
      band = new T.Color("#d9dcdc"),
      gold = new T.Color("#e2bf52"),
      parts = [];
    const ring = (y, h, r, c) => {
      const g = new T.CylinderGeometry(r, r, h, 40, 1, false).translate(
        0,
        y + h / 2,
        0,
      );
      g.deleteAttribute("uv");
      const n = g.attributes.position.count,
        col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
      g.setAttribute("color", new T.BufferAttribute(col, 3));
      parts.push(g.index ? g.toNonIndexed() : g);
    };
    for (let f = 0; f < ROUND.floors; f++) {
      ring(f * 4, 3.4, ROUND.r, glass);
      ring(f * 4 + 3.4, 0.6, ROUND.r + 0.12, band);
    }
    ring(ROUND.floors * 4, 5, ROUND.r + 0.4, gold);
    const g = merge(parts);
    g.applyMatrix4(G(ROUND.x, 0.36, ROUND.n));
    plain(g, std({ vertexColors: true, roughness: 0.3, metalness: 0.3 }), {
      cast: true,
    });
  }

  // ---- the Thai-Belgian flyover: a deck with solid side panels on square piers, its ramps walled in where they are low
  {
    const z0 = OZ - RAMA,
      H = FLY.half,
      E = H + 0.3,
      body = { pos: [], uv: [] }, // side panels, parapets and underside
      road = { pos: [], uv: [] }; // the deck the cars run on
    // the outline across it (lat, height from the deck), round the outside; the underside drops to the ground on the ramps
    const outline = (t) => {
      const b = t < 3.4 ? -t : -1.5;
      return [
        [-E, b],
        [-E, 1.2],
        [-H, 1.2],
        [-H, 0],
        [H, 0],
        [H, 1.2],
        [E, 1.2],
        [E, b],
      ];
    };
    const V = (x, t, [l, y]) => [OX + x, 0.36 + t + y, z0 - l];
    const quad = (to, a, b, c, d, ua, ub) => {
      [a, b, c, a, c, d].forEach((p) => to.pos.push(...p));
      [ua, ub, ub, ua, ub, ua].forEach((u, i) =>
        to.uv.push(u[0], u[1] + (i === 2 || i === 4 || i === 5 ? 0.5 : 0)),
      );
    };
    const geo = ({ pos, uv }) => {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      g.computeVertexNormals();
      return g;
    };
    let px = FLY.x0,
      pt = flyTop(px),
      po = outline(pt);
    for (let x = FLY.x0 + 3; x <= FLY.x1 + 0.01; x += 3) {
      const t = flyTop(x),
        o = outline(t);
      for (let k = 0; k < o.length; k++) {
        const j = (k + 1) % o.length;
        quad(
          k === 3 ? road : body,
          V(px, pt, po[k]),
          V(x, t, o[k]),
          V(x, t, o[j]),
          V(px, pt, po[j]),
          [px * 0.3, k],
          [x * 0.3, k],
        );
      }
      px = x;
      pt = t;
      po = o;
    }
    // the parapets' ends where the ramps meet the road
    [FLY.x0, FLY.x1].forEach((x) => {
      const o = outline(0);
      [
        [0, 1, 2, 3],
        [4, 5, 6, 7],
      ].forEach(([a, b, c, d]) =>
        quad(
          body,
          V(x, 0, o[a]),
          V(x, 0, o[b]),
          V(x, 0, o[c]),
          V(x, 0, o[d]),
          [0, 0],
          [0.4, 0],
        ),
      );
    });
    // piers and the beams across their heads, where the deck is high enough to stand on them
    const legs = [];
    for (let x = FLY.x0 + 40; x < FLY.x1 - 30; x += 25) {
      const t = flyTop(x);
      if (t < 3.6) continue;
      const soffit = t - 1.5;
      legs.push(
        new T.BoxGeometry(1.2, soffit, 1.8).translate(
          OX + x,
          0.36 + soffit / 2,
          z0,
        ),
        new T.BoxGeometry(1.5, 0.9, 2 * H + 0.4).translate(
          OX + x,
          0.36 + soffit - 0.45,
          z0,
        ),
      );
    }
    plain(
      merge([geo(body), ...legs]),
      std({ color: 0xe2dfd8, roughness: 0.85 }),
      {
        cast: true,
      },
    );
    plain(geo(road), std({ color: 0x3d3e40, roughness: 0.92 }));
  }
}
