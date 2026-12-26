// The dogs of Lumpini Dog Park and two of their people. Each dog is 19 stretched spheres (body, neck, head, muzzle, nose, ears, a
// tail in three pieces, four legs in two), all seven dogs in one instanced mesh, so there is nothing to download and one thing to draw.
// They wander, sniff, stand and look about, sit by their people, and now and then two of them tear round after each other.
import * as T from "three";
import { LEAD, at, clamp } from "./path.js";
import { OWNERS, SOLID, ZONES } from "./dogpark.js";

const [OX, OZ] = (([x, z]) => [x, z + 100])(at(100 - LEAD)); // front.js counts x and n from here
const Y = 0.366; // the ground in the park
const SEEN = [30, 216]; // metres along the run from where the park can be seen

// leg: length; body: half height of the chest; len: shoulder to hip; head: radius; muz: muzzle length; ear: up or down; tail: length and
// how it is carried; fluff makes everything rounder. Colours: body, head, muzzle, ears, tail, upper legs, lower legs, nose.
const BREEDS = {
  golden: {
    leg: 0.36,
    body: 0.15,
    len: 0.58,
    head: 0.105,
    muz: 0.1,
    ear: "down",
    tail: [0.34, -0.5, 0.15],
    c: [
      "#dab47c",
      "#dab47c",
      "#e4c493",
      "#c99c62",
      "#e2bf8a",
      "#dab47c",
      "#e4c493",
      "#2a1d17",
    ],
  },
  lab: {
    leg: 0.35,
    body: 0.155,
    len: 0.56,
    head: 0.108,
    muz: 0.095,
    ear: "down",
    tail: [0.3, -0.35, 0.08],
    c: [
      "#232120",
      "#232120",
      "#2a2826",
      "#1d1b1a",
      "#232120",
      "#232120",
      "#2a2826",
      "#0f0e0e",
    ],
  },
  husky: {
    leg: 0.34,
    body: 0.14,
    len: 0.55,
    head: 0.1,
    muz: 0.092,
    ear: "up",
    tail: [0.3, 0.9, 0.7],
    c: [
      "#7e8187",
      "#7e8187",
      "#ebe9e4",
      "#5e6166",
      "#8a8d93",
      "#a3a5a9",
      "#ebe9e4",
      "#161616",
    ],
  },
  ridgeback: {
    leg: 0.37,
    body: 0.14,
    len: 0.56,
    head: 0.1,
    muz: 0.1,
    ear: "up",
    tail: [0.32, 0.55, 0.12],
    c: [
      "#9c5428",
      "#9c5428",
      "#6e3a1c",
      "#8a4822",
      "#9c5428",
      "#9c5428",
      "#94502a",
      "#161210",
    ],
  },
  poodle: {
    leg: 0.21,
    body: 0.085,
    len: 0.24,
    head: 0.068,
    muz: 0.055,
    ear: "down",
    tail: [0.1, 1.1, 0],
    fluff: 1.28,
    c: [
      "#f1ece3",
      "#f1ece3",
      "#ece6dc",
      "#ece6dc",
      "#f1ece3",
      "#f1ece3",
      "#ece6dc",
      "#1a1a1a",
    ],
  },
  corgi: {
    leg: 0.12,
    body: 0.1,
    len: 0.4,
    head: 0.085,
    muz: 0.06,
    ear: "up",
    tail: [0.06, 0.4, 0],
    c: [
      "#cf8743",
      "#cf8743",
      "#f4ede2",
      "#c27a38",
      "#cf8743",
      "#e9dfd0",
      "#f4ede2",
      "#161616",
    ],
  },
  shiba: {
    leg: 0.22,
    body: 0.1,
    len: 0.32,
    head: 0.075,
    muz: 0.055,
    ear: "up",
    tail: [0.17, 1.3, 1.1],
    c: [
      "#c8733a",
      "#c8733a",
      "#f1e4cf",
      "#b8662f",
      "#d48a4f",
      "#c8733a",
      "#f1e4cf",
      "#161616",
    ],
  },
};
// who is where, and whose they are (an index into OWNERS)
const PACK = [
  ["golden", "large", 0],
  ["lab", "large", 0],
  ["husky", "large", 0],
  ["ridgeback", "large", 0],
  ["poodle", "small", 1],
  ["corgi", "small", 1],
  ["shiba", "small", 1],
];
const PIECES = 19;
// which colour each piece wears
const WEARS = [0, 0, 0, 1, 2, 7, 3, 3, 4, 4, 4, 5, 6, 5, 6, 5, 6, 5, 6];
// legs: front left, front right, back left, back right; where each is in its stride for a walk, a trot and a gallop
const GAIT = {
  walk: [0.25, 0.75, 0, 0.5],
  trot: [0, 0.5, 0.5, 0],
  run: [0, 0.12, 0.55, 0.67],
};
const rr = (a, b) => a + Math.random() * (b - a);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const frac = (v) => v - Math.floor(v);
const toWorld = (x, n) => [OX + x, OZ - n];

const _m = new T.Matrix4(),
  _l = new T.Matrix4(),
  _q = new T.Quaternion(),
  _p = new T.Vector3(),
  _s = new T.Vector3(),
  _a = new T.Vector3(),
  _b = new T.Vector3(),
  _d = new T.Vector3(),
  Z = new T.Vector3(0, 0, 1),
  X = new T.Vector3(1, 0, 0),
  UP = new T.Vector3(0, 1, 0);

export function buildDogs({
  scene,
  std,
  cloneRig,
  looks,
  dress,
  LOOKS,
  SETS,
  clips,
}) {
  const mesh = new T.InstancedMesh(
    new T.SphereGeometry(1, 8, 6),
    std(
      { roughness: 0.88 },
      {
        key: "dog",
        color: "diffuseColor.rgb*=.86+.24*vns(vGW.xz*38.+vGW.y*27.);",
      },
    ),
    PACK.length * PIECES,
  );
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.visible = false;
  mesh.userData.noMirror = true;
  scene.add(mesh);
  const col = new T.Color();

  const zone = (name) => {
    const [x0, x1, n0, n1] = ZONES[name],
      [a, b] = toWorld(x0, n1),
      [c, d] = toWorld(x1, n0);
    return { x0: a, z0: b, x1: c, z1: d };
  };
  const solid = SOLID.map(([x, n, r]) => {
    const [wx, wz] = toWorld(x, n);
    return { x: wx, z: wz, r };
  });
  const owners = OWNERS.map(([x, n], i) => {
    const li = [6, 2][i],
      L = LOOKS[li],
      S = SETS[L.s],
      body = cloneRig(looks[li]);
    dress(body, L);
    body.scale.setScalar((S.tall / S.h) * 0.97);
    body.traverse((o) => (o.castShadow = false)); // always far from the camera: a shadow there is not worth drawing
    const g = new T.Group();
    g.add(body);
    g.visible = false;
    const [wx, wz] = toWorld(x, n);
    g.position.set(wx, Y, wz);
    scene.add(g);
    const mx = new T.AnimationMixer(body),
      a = mx.clipAction(clips.idle);
    a.play();
    a.time = Math.random() * a.getClip().duration;
    return { g, mx, x: wx, z: wz, yaw: Math.random() * 6 };
  });
  // a free spot in the zone, clear of the equipment
  const spot = (Zn, near) => {
    for (let i = 0; i < 30; i++) {
      const x = near ? near.x + rr(-6, 6) : rr(Zn.x0, Zn.x1),
        z = near ? near.z + rr(-6, 6) : rr(Zn.z0, Zn.z1);
      if (x < Zn.x0 || x > Zn.x1 || z < Zn.z0 || z > Zn.z1) continue;
      if (solid.every((o) => Math.hypot(x - o.x, z - o.z) > o.r + 0.6))
        return [x, z];
    }
    return [(Zn.x0 + Zn.x1) / 2, (Zn.z0 + Zn.z1) / 2];
  };
  const dogs = PACK.map(([breed, where, own], i) => {
    const B = BREEDS[breed],
      Zn = zone(where),
      [x, z] = spot(Zn);
    for (let k = 0; k < PIECES; k++)
      mesh.setColorAt(i * PIECES + k, col.set(B.c[WEARS[k]]));
    return {
      B,
      Zn,
      where,
      own: owners[own],
      x,
      z,
      a: rr(0, 6.28),
      v: 0,
      want: 0,
      ph: rr(0, 1),
      f: 1.5,
      offs: [...GAIT.walk],
      state: "stand",
      timer: rr(0.5, 3),
      tx: x,
      tz: z,
      sniff: 0,
      sit: 0,
      wag: 0.3,
      look: 0,
      size: B.leg / 0.36,
      lead: null,
      stops: [],
    };
  });
  mesh.instanceColor.needsUpdate = true;
  const out = { skip: owners.map((o) => o.g) };
  let time = 0,
    shown = false,
    posed = false;
  const zoomAt = { large: rr(6, 14), small: rr(10, 20) };

  const go = (d, x, z, pace) =>
    Object.assign(d, { state: "go", tx: x, tz: z, want: pace, timer: 25 });
  const next = (d) => {
    const r = Math.random(),
      s = d.size;
    d.lead = null;
    if (r < 0.28)
      Object.assign(d, { state: "sniff", timer: rr(2, 5), want: 0 });
    else if (r < 0.42)
      Object.assign(d, { state: "stand", timer: rr(1.5, 4), want: 0 });
    else if (r < 0.54) {
      // to their person, to sit for a bit
      const k = rr(0, 6.28);
      go(
        d,
        d.own.x + Math.cos(k) * 1.1,
        d.own.z + Math.sin(k) * 1.1,
        1.4 * Math.sqrt(s),
      );
      d.then = "sit";
    } else {
      const [x, z] = spot(d.Zn, Math.random() < 0.5 ? d : null);
      go(
        d,
        x,
        z,
        Math.random() < 0.4 ? 0.75 * Math.sqrt(s) : rr(1.5, 2.2) * Math.sqrt(s),
      );
    }
  };
  // two dogs of a zone tear round: one leads through a few far spots, the other chases
  const zoomies = (where) => {
    const pack = dogs.filter(
      (d) => d.where === where && d.state !== "zoom" && d.state !== "chase",
    );
    if (pack.length < 2) return;
    const [lead, tail] = pack.sort(() => Math.random() - 0.5);
    const fast = where === "large" ? rr(4.8, 6) : rr(3, 3.6);
    lead.stops = Array.from({ length: 4 }, () => spot(lead.Zn));
    Object.assign(lead, { state: "zoom", want: fast, timer: 12, then: null });
    [lead.tx, lead.tz] = lead.stops.shift();
    Object.assign(tail, {
      state: "chase",
      lead,
      want: fast * 1.05,
      timer: 12,
      then: null,
    });
  };

  const think = (d, dt) => {
    d.timer -= dt;
    const dist = Math.hypot(d.tx - d.x, d.tz - d.z);
    if (d.state === "chase") {
      const L = d.lead;
      d.tx = L.x + Math.sin(L.a) * L.v * 0.5;
      d.tz = L.z + Math.cos(L.a) * L.v * 0.5;
      if (L.state !== "zoom") {
        Object.assign(d, {
          state: "stand",
          timer: rr(2, 4),
          want: 0,
          wag: 0.6,
        });
        d.lead = null;
      }
      return;
    }
    if (d.state === "zoom" && (dist < 1.5 || d.timer < 0)) {
      if (d.stops.length && d.timer > 0) [d.tx, d.tz] = d.stops.shift();
      else
        Object.assign(d, {
          state: "stand",
          timer: rr(2, 4),
          want: 0,
          wag: 0.6,
        });
      return;
    }
    if (d.state === "go" && dist < 0.45) {
      if (d.then === "sit") {
        d.then = null;
        Object.assign(d, { state: "sit", timer: rr(3, 7), want: 0, wag: 0.55 });
      } else next(d);
      return;
    }
    if (d.timer < 0) next(d);
  };

  const steer = (d, dt) => {
    const moving =
      d.state === "go" || d.state === "zoom" || d.state === "chase";
    let want = moving ? d.want : 0;
    let ax = 0,
      az = 0;
    if (moving) {
      const dx = d.tx - d.x,
        dz = d.tz - d.z,
        l = Math.hypot(dx, dz) || 1;
      ax = dx / l;
      az = dz / l;
      if (d.state === "go") want *= clamp(l / 0.8, 0.35, 1);
    }
    // round the equipment, the people and each other, and off the fence
    const room = 0.5 + d.B.len * 0.6;
    for (const o of solid) {
      const dx = d.x - o.x,
        dz = d.z - o.z,
        l = Math.hypot(dx, dz),
        r = o.r + room;
      if (l < r && l > 1e-3) {
        const k = ((r - l) / r) * 2.4;
        ax += (dx / l) * k;
        az += (dz / l) * k;
      }
    }
    for (const o of dogs)
      if (o !== d && o.where === d.where && o !== d.lead) {
        const dx = d.x - o.x,
          dz = d.z - o.z,
          l = Math.hypot(dx, dz),
          r = (d.B.len + o.B.len) * 0.9 + 0.3;
        if (l < r && l > 1e-3) {
          ax += (dx / l) * ((r - l) / r) * 1.6;
          az += (dz / l) * ((r - l) / r) * 1.6;
        }
      }
    const Zn = d.Zn,
      edge = 1.2;
    ax += Math.max(0, Zn.x0 + edge - d.x) - Math.max(0, d.x - (Zn.x1 - edge));
    az += Math.max(0, Zn.z0 + edge - d.z) - Math.max(0, d.z - (Zn.z1 - edge));
    if (moving || Math.hypot(ax, az) > 0.4) {
      const aim = Math.atan2(ax, az),
        turn = wrap(aim - d.a),
        rate = d.v > 3 ? 3.2 : 2.6 + 1 / Math.max(d.size, 0.5);
      d.a += clamp(turn, -rate * dt, rate * dt);
      want *= clamp(Math.cos(turn) * 1.2, 0.25, 1);
      if (!moving) want = Math.max(want, 0.4);
    }
    d.v += clamp(want - d.v, -6 * dt, (d.v > 2 ? 3 : 2.2) * dt);
    d.x += Math.sin(d.a) * d.v * dt;
    d.z += Math.cos(d.a) * d.v * dt;
    d.x = clamp(d.x, Zn.x0, Zn.x1);
    d.z = clamp(d.z, Zn.z0, Zn.z1);
  };

  // ---- the body, from the ground up, in the dog's own frame: z ahead, y up, x to its left
  let piece = 0;
  const ell = (c, q, rx, ry, rz) => {
    _l.compose(c, q, _s.set(rx, ry, rz));
    mesh.setMatrixAt(piece++, _m.copy(base).multiply(_l));
  };
  const seg = (a, b, r) => {
    _d.subVectors(b, a);
    const len = _d.length() || 1e-4;
    _q.setFromUnitVectors(Z, _d.multiplyScalar(1 / len));
    _p.addVectors(a, b).multiplyScalar(0.5);
    ell(_p, _q, r, r, Math.max(len * 0.6, r));
  };
  const base = new T.Matrix4(),
    tilt = new T.Quaternion(),
    hipQ = new T.Quaternion(),
    pv = new T.Vector3(),
    chest = new T.Vector3(),
    hips = new T.Vector3(),
    neck = new T.Vector3(),
    head = new T.Vector3(),
    dir = new T.Vector3(),
    side = new T.Vector3();
  const joint = new T.Vector3(),
    foot = new T.Vector3(),
    knee = new T.Vector3();
  function pose(d, i) {
    piece = i * PIECES;
    const B = d.B,
      f = B.fluff || 1,
      L = B.len,
      leg = B.leg,
      bw = B.body * 0.82 * f,
      bh = B.body * f,
      sit = d.sit,
      pace = d.v / Math.sqrt(d.size);
    const gallop = clamp((pace - 2.4) / 1.2, 0, 1),
      bob = gallop
        ? 0.03 * d.size * Math.sin(2 * Math.PI * d.ph)
        : 0.008 *
          d.size *
          Math.abs(Math.sin(2 * Math.PI * d.ph)) *
          clamp(pace, 0, 1);
    // sitting lowers the hips and tips the body up until the front legs are straight
    const pyD = leg + bh * 0.2,
      pyS = bh * 1.05,
      py = pyD + (pyS - pyD) * sit,
      reach = L * 0.84,
      pitch =
        sit * Math.asin(clamp((leg + bh * 0.1 - pyS) / reach, 0, 0.95)) +
        gallop * 0.07 * Math.sin(2 * Math.PI * d.ph + 0.6);
    base.compose(
      _p.set(d.x, Y + bob, d.z),
      _q.setFromAxisAngle(UP, d.a),
      _s.set(1, 1, 1),
    );
    tilt.setFromAxisAngle(X, -pitch);
    pv.set(0, py, -L * 0.42);
    const T0 = (v) => v.sub(pv).applyQuaternion(tilt).add(pv); // about the hips
    chest.set(0, py + bh * 0.12, L * 0.17);
    T0(chest);
    hips.set(0, py + bh * 0.05, -L * 0.2);
    T0(hips);
    ell(chest, tilt, bw, bh, L * 0.5);
    hipQ.copy(tilt);
    ell(hips, hipQ, bw * 0.93, bh * 0.9, L * 0.46);
    // neck and head: up and forward, or down to the grass to sniff, turned to look about
    const sn = d.sniff * (1 - sit),
      hr = B.head * (f > 1 ? 1.12 : 1);
    neck.set(0, py + bh * 0.45, L * 0.5);
    T0(neck);
    const hy = py + bh * 0.95 + hr * 0.9 + 0.01 * Math.sin(time * 1.3 + i),
      hz = L * 0.5 + bh * 0.5 + hr * 0.9 + gallop * hr * 0.6;
    head.set(
      Math.sin(d.look) * hr * 1.2,
      hy + (hr * 1.3 - hy) * sn - gallop * hr * 0.6,
      hz + hr * 1.2 * sn,
    );
    if (sit) head.y += sit * (L * 0.35 * Math.sin(pitch));
    seg(neck, head, bh * 0.66);
    ell(head, _q.setFromAxisAngle(UP, d.look), hr, hr * 0.92, hr * 1.08);
    dir.set(Math.sin(d.look), -0.25 - sn * 0.9, Math.cos(d.look)).normalize();
    side.set(Math.cos(d.look), 0, -Math.sin(d.look));
    _q.setFromUnitVectors(Z, dir);
    _a.copy(head)
      .addScaledVector(dir, hr * 0.85 + B.muz * 0.45)
      .addScaledVector(UP, -hr * 0.2);
    ell(_a, _q, hr * 0.52, hr * 0.46, B.muz * 0.62);
    _b.copy(head)
      .addScaledVector(dir, hr * 0.85 + B.muz * 0.98)
      .addScaledVector(UP, -hr * 0.12);
    ell(_b, _q, hr * 0.2, hr * 0.17, hr * 0.17);
    for (const q of [-1, 1]) {
      if (B.ear === "up") {
        _a.copy(head)
          .addScaledVector(side, q * hr * 0.55)
          .addScaledVector(UP, hr * 0.95);
        ell(
          _a,
          _q.setFromAxisAngle(UP, d.look),
          hr * 0.26,
          hr * 0.55,
          hr * 0.13,
        );
      } else {
        _a.copy(head)
          .addScaledVector(side, q * hr * 0.92)
          .addScaledVector(UP, -hr * 0.15);
        ell(
          _a,
          _q.setFromAxisAngle(UP, d.look),
          hr * 0.17,
          hr * 0.62,
          hr * 0.38,
        );
      }
    }
    // the tail: up from the rump, curling over for some, swinging side to side
    const [tl, lift, curl] = B.tail,
      wag = Math.sin(time * (9 + d.wag * 6) + i) * (0.15 + d.wag * 0.6);
    _a.set(0, py + bh * 0.5, -L * 0.5 - bh * 0.5);
    T0(_a);
    let ang = sit ? -1.2 : lift - gallop * 0.4;
    for (let k = 0; k < 3; k++) {
      const l = (tl / 3) * (k ? 1 : 1.1);
      _b.set(
        Math.sin(wag * (k + 1) * 0.6) * l,
        Math.sin(ang) * l,
        -Math.cos(ang) * l,
      ).add(_a);
      seg(_a, _b, B.body * f * (0.32 - k * 0.07));
      _a.copy(_b);
      ang += curl;
    }
    // legs: each foot steps back on the ground and swings forward through the air
    const stride = clamp((0.62 * d.v) / d.f, 0, L * 1.2),
      lift2 = leg * 0.25 * clamp(pace, 0, 1.4);
    for (let k = 0; k < 4; k++) {
      const front = k < 2,
        q = k % 2 ? -1 : 1;
      joint.set(q * bw * 0.62, py, front ? L * 0.38 : -L * 0.4);
      if (front) T0(joint);
      const c = frac(d.ph + d.offs[k]),
        step = c < 0.62,
        u = step ? 1 - (2 * c) / 0.62 : -1 + (2 * (c - 0.62)) / 0.38,
        up2 = step ? 0 : Math.sin((Math.PI * (c - 0.62)) / 0.38) * lift2;
      if (!front && sit) foot.set(q * bw * 0.7, 0.03, -L * 0.15);
      else
        foot.set(
          q * bw * 0.6,
          up2 + 0.03,
          (front ? L * 0.4 + sit * L * 0.08 : -L * 0.4) + (u * stride) / 2,
        );
      // the knee bends back on the front legs and forward on the hind ones
      const segL = (front ? leg : leg + sit * 0.1) * 0.53,
        dd = Math.min(joint.distanceTo(foot), segL * 1.98),
        out2 = Math.sqrt(Math.max(0, segL * segL - (dd / 2) ** 2));
      knee.addVectors(joint, foot).multiplyScalar(0.5);
      knee.z += (front ? -1 : 1) * out2;
      const r = (front ? 0.36 : 0.42) * B.body * f;
      seg(joint, knee, r);
      seg(knee, foot, r * 0.72);
    }
  }

  /** Move them on. Returns nothing; hides them when the park is out of sight. */
  out.update = (s, dt, still, cam) => {
    const m = s + LEAD,
      near =
        m > SEEN[0] &&
        m < SEEN[1] &&
        Math.hypot(cam.position.x - (OX - 72), cam.position.z - (OZ - 98)) <
          190;
    if (near !== shown) {
      shown = near;
      mesh.visible = near;
      owners.forEach((o) => (o.g.visible = near));
    }
    if (!near || (still && posed)) return;
    posed = true;
    const t = still ? 0 : Math.min(dt, 0.05);
    time += t;
    for (const where of ["large", "small"]) {
      zoomAt[where] -= t;
      if (zoomAt[where] < 0) {
        zoomies(where);
        zoomAt[where] = where === "large" ? rr(16, 30) : rr(22, 40);
      }
    }
    dogs.forEach((d, i) => {
      if (t) {
        think(d, t);
        steer(d, t);
        const pace = d.v / Math.sqrt(d.size),
          g = pace < 0.9 ? GAIT.walk : pace < 2.4 ? GAIT.trot : GAIT.run;
        d.f +=
          ((pace < 0.9 ? 1.5 : pace < 2.4 ? 2.3 : 2.9) / Math.sqrt(d.size) -
            d.f) *
          Math.min(1, t * 3);
        for (let k = 0; k < 4; k++)
          d.offs[k] +=
            (wrap((g[k] - d.offs[k]) * 2 * Math.PI) / (2 * Math.PI)) *
            Math.min(1, t * 4);
        d.ph += t * (d.v > 0.05 ? d.f : 0);
        const k = 1 - Math.exp(-t * 3);
        d.sniff += ((d.state === "sniff" ? 1 : 0) - d.sniff) * k;
        d.sit += ((d.state === "sit" ? 1 : 0) - d.sit) * k;
        d.wag +=
          ((d.state === "zoom" || d.state === "chase"
            ? 0.1
            : d.state === "sit"
              ? 0.55
              : 0.3) -
            d.wag) *
          t *
          0.3;
        d.look +=
          ((d.state === "stand" ? Math.sin(time * 0.7 + i * 2) * 0.7 : 0) -
            d.look) *
          k;
      }
      pose(d, i);
    });
    mesh.instanceMatrix.needsUpdate = true;
    // people turn slowly to keep an eye on their dogs
    owners.forEach((o, j) => {
      const mine = dogs.filter((d) => d.own === o),
        cx = mine.reduce((a, d) => a + d.x, 0) / mine.length,
        cz = mine.reduce((a, d) => a + d.z, 0) / mine.length,
        to = Math.atan2(cx - o.x, cz - o.z);
      o.yaw += wrap(to - o.yaw) * Math.min(1, t * 0.8);
      o.g.rotation.set(0, o.yaw, 0);
      // 80 bones each: past ~45 m nobody can see them breathe, so hold the pose
      // and stop recomputing the bones (it cost 2-4 ms a frame on a slow CPU)
      const far =
        o.once &&
        Math.hypot(
          cam.position.x - o.g.position.x,
          cam.position.z - o.g.position.z,
        ) > 45;
      if (far !== o.held) {
        o.held = far;
        o.g.traverse((b) => {
          if (!b.isBone) return;
          b.updateMatrix();
          b.matrixAutoUpdate = !far;
        });
      }
      if (!far && (!o.once || (t && Math.round(time * 60) % 2 === j % 2))) {
        o.once = 1;
        o.mx.update(t * 2);
      }
    });
  };
  /** For tests: the dogs, and a race now. */
  out.dogs = dogs;
  out.zoom = (where = "large") => zoomies(where);
  return out;
}
