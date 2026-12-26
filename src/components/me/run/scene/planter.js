// The planter down the middle of the Benjakitti track, as in a photograph of the real place: a low concrete trough of canna lilies,
// mostly yellow with some orange and red, that splits the track into two lanes and stops at each zebra crossing. Also the second
// crossing near the far end of the track, where a footpath crosses it. The track runs down -z at x = 0 here, so lat is x and s is -z.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** The planter's edges across the track, and its middle: everyone keeps to their own side of it. */
export const PLANT = { l: -0.7, r: 0.3, mid: -0.2 };
/** Where it runs along the track: from the foot of the ramp to each crossing, with a gap at the first one. */
const RUNS = [
  [219, 260.3],
  [265.9, 326.2],
];
/** s of the middle of the second zebra crossing (it is 2.4 m wide, like the first) */
export const CROSS = 328.8;
const OUT = [-84, 110]; // the footpath over it reaches into the trees on both sides

/** True where the planter divides the track: nobody can cross from one lane to the other there. */
export const planted = (s) =>
  (s > RUNS[0][0] && s < RUNS[0][1]) || (s > RUNS[1][0] && s < RUNS[1][1]);

/** z of the middle of the footpath over the second crossing, x metres from the track's middle: it bends away ahead on both sides */
const crossZ = (x) =>
  -CROSS - (Math.abs(x) > 3 ? 3.5 * Math.sin((Math.abs(x) - 3) / 22) : 0);
/** True if (x, z) is on that footpath, give or take more metres. */
export const onCross = (x, z, more = 0) =>
  Math.abs(x) > 2.9 - more &&
  x > OUT[0] - more &&
  x < OUT[1] + more &&
  Math.abs(z - crossZ(x)) < 0.85 + more;
/** For the grass shader (c: the blade's x and z, ax = abs(c.x), m: its height): no grass on that footpath. */
export const CROSS_MASK = `{float zz=-${CROSS.toFixed(1)}-(ax>3.?3.5*sin((ax-3.)/22.):0.);m*=max(step(.98,abs(c.y-zz)),step(${(-OUT[0]).toFixed(1)},-c.x)+step(${OUT[1].toFixed(1)},c.x));}`;

/** The footpath over the second crossing, in the same concrete as the paths at the first: branch.js merges it into theirs. */
export const crossPath = () => {
  const pos = [],
    uv = [],
    idx = [];
  let i = 0;
  for (const [a, b] of [
    [OUT[0], -2.9],
    [2.9, OUT[1]],
  ]) {
    const first = i;
    for (let x = a; x <= b + 0.01; x += 2.5, i++) {
      const z = crossZ(x);
      // across, then along: the concrete's slab joints run across the path every 3 m
      [z - 0.85, z + 0.85].forEach((zz) => {
        pos.push(x, 0.37, zz);
        uv.push((zz - z) * 0.25, x * 0.25);
      });
      if (i > first)
        idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};

// its own random numbers, so the rest of the scene keeps every place it had
let seed = 7741;
const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + R() * (b - a);

const DECK = 0.4, // the track's surface along here
  WALL = 0.3, // the trough stands this high
  SOIL = 0.22, // and the earth inside it is this high
  RIM = 0.12; // thickness of its walls

/** The trough: walls, rim and the earth inside, one mesh with the earth darker. Normals point out; see the winding below. */
const trough = () => {
  const { l, r } = PLANT,
    // round the section: right wall up, over the rim, down inside, across the earth, up, over the left rim, down the left wall
    sec = [
      [r, 0],
      [r, WALL],
      [r - RIM, WALL],
      [r - RIM, SOIL],
      [l + RIM, SOIL],
      [l + RIM, WALL],
      [l, WALL],
      [l, 0],
    ],
    pos = [],
    nor = [],
    uv = [],
    col = [],
    kerb = new T.Color(0xffffff),
    earth = new T.Color(0x3a2c22);
  for (const [a, b] of RUNS) {
    const z0 = -a,
      z1 = -b;
    for (let j = 0; j < sec.length - 1; j++) {
      const [x0, y0] = sec[j],
        [x1, y1] = sec[j + 1],
        d = Math.hypot(x1 - x0, y1 - y0),
        // with this winding a face faces (dy, -dx) of its edge across the section
        n = [(y1 - y0) / d, -(x1 - x0) / d, 0],
        c = j === 3 ? earth : kerb,
        A = [x0, DECK + y0, z0],
        B = [x0, DECK + y0, z1],
        C = [x1, DECK + y1, z0],
        D = [x1, DECK + y1, z1],
        u0 = j * 0.1,
        u1 = u0 + d * 0.34;
      [A, B, C, B, D, C].forEach((p, k) => {
        pos.push(...p);
        nor.push(...n);
        uv.push([u0, u0, u1, u0, u1, u1][k], p[2] * 0.34);
        col.push(c.r, c.g, c.b);
      });
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  // a wall across each end
  const ends = RUNS.flatMap(([a, b]) => [a + RIM / 2, b - RIM / 2]).map((s) => {
    const e = new T.BoxGeometry(PLANT.r - PLANT.l, WALL, RIM)
      .translate(PLANT.mid, DECK + WALL / 2, -s)
      .toNonIndexed();
    e.setAttribute(
      "color",
      new T.Float32BufferAttribute(
        new Array(e.attributes.position.count * 3).fill(1),
        3,
      ),
    );
    return e;
  });
  return mergeGeometries([g, ...ends]);
};

/** Where a clump's flower stalks end, in its own space before it is scaled: the flowers are put there. */
const STALKS = [
  [0.035, 0.96, 0.02],
  [-0.045, 0.88, -0.03],
];

/**
 * One canna clump: seven broad leaves, folded along the midrib, rising round the stem and bowing out a little at the tips,
 * and two thin flower stalks. About 1 m tall. Smooth normals, so the leaves read as leaves rather than folded paper.
 */
const clump = () => {
  const pos = [],
    col = [],
    idx = [],
    dark = new T.Color(0x1c3a15),
    light = new T.Color(0x4a7f2c),
    c = new T.Color(),
    SEG = 4;
  const vert = (v, t) => {
    pos.push(v.x, v.y, v.z);
    c.copy(dark).lerp(light, 0.2 + t * 0.8);
    col.push(c.r, c.g, c.b);
    return pos.length / 3 - 1;
  };
  for (let i = 0; i < 7; i++) {
    const ang = i * 2.4 + rr(-0.3, 0.3),
      lean = 0.12 + i * 0.045 + rr(0, 0.1), // the low ones spread a little wider
      long = rr(0.42, 0.56),
      wide = rr(0.12, 0.16),
      y0 = 0.04 + i * 0.07,
      out = new T.Vector3(Math.cos(ang), 0, Math.sin(ang)),
      side = new T.Vector3(-Math.sin(ang), 0, Math.cos(ang)),
      spine = new T.Vector3(0.03 * out.x, y0, 0.03 * out.z),
      rows = [];
    for (let k = 0; k <= SEG; k++) {
      const t = k / SEG,
        a = lean + t * t * 0.4, // bows over towards the tip
        dir = out
          .clone()
          .multiplyScalar(Math.sin(a))
          .add(new T.Vector3(0, Math.cos(a), 0)),
        w = wide * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.9)),
        // the two halves rise from the midrib, so it reads as a leaf from the side too
        lift = new T.Vector3()
          .crossVectors(side, dir)
          .normalize()
          .multiplyScalar(w * 0.4);
      if (k) spine.addScaledVector(dir, long / SEG);
      rows.push([
        vert(spine.clone().addScaledVector(side, w).add(lift), t),
        vert(spine, t),
        vert(spine.clone().addScaledVector(side, -w).add(lift), t),
      ]);
    }
    for (let k = 0; k < SEG; k++) {
      const [l0, m0, r0] = rows[k],
        [l1, m1, r1] = rows[k + 1];
      idx.push(l0, m0, l1, m0, m1, l1, m0, r0, m1, r0, r1, m1);
    }
  }
  // the stalks: two thin crossed strips each
  for (const [x, top, z] of STALKS)
    for (const [dx, dz] of [
      [0.008, 0],
      [0, 0.008],
    ]) {
      const a = vert(new T.Vector3(x - dx, 0, z - dz), 0.3),
        b = vert(new T.Vector3(x + dx, 0, z + dz), 0.3),
        d = vert(new T.Vector3(x - dx, top, z - dz), 0.6),
        e = vert(new T.Vector3(x + dx, top, z + dz), 0.6);
      idx.push(a, b, d, b, e, d);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};

/** A canna flower head: three tiers of three soft petals splayed out and up, about 12 cm across. Coloured per flower. */
const bloom = () => {
  const parts = [];
  for (let i = 0; i < 9; i++) {
    const tier = Math.floor(i / 3),
      a = (i % 3) * 2.094 + tier * 0.9;
    parts.push(
      new T.PlaneGeometry(0.042, 0.07, 1, 2)
        .translate(0, 0.035, 0)
        .rotateX(-0.35 - tier * 0.3)
        .rotateY(a)
        .translate(0, -tier * 0.03, 0),
    );
  }
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
};

/** The planter and its lilies; pool, put and plain are the scene's. Takes no random numbers from the scene. */
export function buildPlanter({ std, pool, put, plain, tex }) {
  plain(
    trough(),
    std({
      map: tex.pla_d,
      color: 0xd6d1c6,
      roughness: 0.9,
      vertexColors: true,
    }),
    { cast: true, noMirror: true },
  );
  pool(
    "canna",
    clump(),
    std({ vertexColors: true, roughness: 0.78, side: T.DoubleSide }),
    { cast: true, noMirror: true, far: 120 },
  );
  pool("cannaF", bloom(), std({ roughness: 0.7, side: T.DoubleSide }), {
    noMirror: true,
    far: 100,
  });
  const FLOWER = [
      [0.7, 0xe9b818], // yellow
      [0.88, 0xe2671b], // orange
      [1, 0xc72d24], // red
    ],
    up = new T.Vector3(0, 1, 0),
    y = DECK + SOIL;
  for (const [a, b] of RUNS)
    for (let s = a + 0.28; s < b - 0.25; s += rr(0.3, 0.38)) {
      const x = PLANT.mid + rr(-0.12, 0.12),
        h = rr(0.85, 1.2),
        k = rr(0.9, 1.1),
        m = new T.Matrix4().compose(
          new T.Vector3(x, y, -s),
          new T.Quaternion().setFromAxisAngle(up, rr(0, 6.28)),
          new T.Vector3(k, h, k),
        );
      put(
        "canna",
        m,
        new T.Color().setRGB(rr(0.82, 1.05), rr(0.9, 1.08), rr(0.78, 1)),
      );
      // a flower at the top of each stalk
      for (const [sx, sy, sz] of STALKS) {
        const r = R(),
          c = FLOWER.find(([p]) => r <= p)[1],
          z = rr(0.8, 1.05),
          at = new T.Vector3(sx, sy, sz).applyMatrix4(m);
        put(
          "cannaF",
          new T.Matrix4().compose(
            at,
            new T.Quaternion().setFromAxisAngle(up, rr(0, 6.28)),
            new T.Vector3(z, z, z),
          ),
          new T.Color(c),
        );
      }
    }
}
