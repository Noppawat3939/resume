// Where the people on the last stretch of the skywalk come from, and where they go. Nobody starts or ends on the deck itself: they run up
// from the loop by the lake, get up from the lawn, or finish stretching on the terrace and walk up the steps; those who run ahead go down
// and join the loop. Everyone here is one of the crowd, lent for a while. (u, t) are the lake's own metres: right, and past the skywalk.
import * as T from "three";
import { TIP } from "./lake.js";
import { clamp, hd, ss } from "./path.js";

const ZONE = 384, // from here on the end of the skywalk is within sight of the run
  EARLY = 412, // up to here the lake is too far off to notice someone taking their place
  WAKE = 440, // nobody gets up before there is someone to see it
  REACH = 74, // how far along the loop, both ways, people come and go
  UP = -1.8, // the side of the steps people climb on
  SPOTS = [
    [2.1, 9.5],
    [-4, 9.4],
  ]; // where people stretch on the terrace
const rand = (a, b) => a + Math.random() * (b - a);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// sitting with the knees up, as in resting.js: x to the side, y up, z forward
const SEAT = {
  Thigh: [0.16, 0.82, 0.58],
  Calf: [0, -0.92, 0.3],
  UpperArm: [0.12, -0.5, 0.82],
  Forearm: [-0.4, -0.3, 0.8],
};
const NEXT = {
  Thigh: "Calf",
  Calf: "Foot",
  UpperArm: "Forearm",
  Forearm: "Hand",
};

export function buildArrivals({ crowd, clips, LOOKS, lakeside, camera }) {
  const { loop, height, place, sits } = lakeside;
  const bend = hd(TIP),
    MIDDLE = loop(0, 0)[1];

  // ---- a sitting pose for each body, worked out while it still stands as it was made
  const a = new T.Vector3(),
    b = new T.Vector3(),
    q = new T.Quaternion(),
    p = new T.Quaternion();
  const seated = (k) => {
    const body = k.g.children[0],
      bone = (n) => body.getObjectByName("Bip01_" + n),
      feet = [bone("L_Foot"), bone("R_Foot")],
      list = [];
    const dirOf = (from, to) => {
      k.g.updateMatrixWorld(true);
      from.getWorldPosition(a);
      return to.getWorldPosition(b).sub(a).normalize();
    };
    const point = (from, to, dir) => {
      q.setFromUnitVectors(dirOf(from, to), dir.normalize());
      from.parent.getWorldQuaternion(p);
      const own = from.getWorldQuaternion(new T.Quaternion());
      return from.quaternion.copy(p.invert().multiply(q).multiply(own));
    };
    const was = [];
    body.traverse((o) => o.isBone && was.push([o, o.quaternion.clone()]));
    const toes = feet.map((f, i) =>
      dirOf(f, bone(i ? "R_Toe0" : "L_Toe0")).clone(),
    );
    const sole = feet[0].getWorldPosition(a).y,
      spine = bone("Spine"),
      lean = point(spine, bone("Neck"), new T.Vector3(0, 0.72, 0.7)).clone();
    const keep = (o) => list.push({ o, to: o.quaternion.clone() });
    point(spine, bone("Neck"), new T.Vector3(0, 0.94, 0.3));
    keep(bone("Pelvis"));
    keep(spine);
    ["L", "R"].forEach((s, i) => {
      for (const n in SEAT) {
        const [x, y, z] = SEAT[n],
          o = bone(`${s}_${n}`);
        point(o, bone(`${s}_${NEXT[n]}`), new T.Vector3(i ? -x : x, y, z));
        keep(o);
      }
      point(feet[i], bone(s + "_Toe0"), toes[i]);
      keep(feet[i]);
    });
    list.forEach((l) => (l.raw = l.o.quaternion.clone()));
    was.forEach(([o, r]) => o.quaternion.copy(r));
    return { list, spine, lean, feet, sole, on: false };
  };
  // walking and stretching were recorded on one body each: the other borrows the turns of the joints and keeps its own bones
  const lend = (clip, from, to) => {
    const c = clip.clone(),
      mean = (n) => {
        const t = clips[n].tracks.find((w) => w.name === "Bip01.position");
        let y = 0;
        for (let i = 1; i < t.values.length; i += 3) y += t.values[i];
        return (y * 3) / t.values.length;
      },
      k = mean(to) / mean(from);
    c.tracks = c.tracks.filter(
      (t) => /quaternion/.test(t.name) || t.name === "Bip01.position",
    );
    c.tracks.forEach((t) => {
      if (t.name === "Bip01.position") t.values = t.values.map((v) => v * k);
    });
    return c;
  };
  const CLIPS = {
    w: {
      run: clips.w_run1,
      walk: lend(clips.m_walk1, "m_run1", "w_run1"),
      idle: clips.idle,
      stretch: clips.w_stretch,
    },
    m: {
      run: clips.m_run1,
      walk: clips.m_walk1,
      idle: clips.idle,
      stretch: lend(clips.w_stretch, "w_run1", "m_run1"),
    },
  };
  crowd.forEach((k, i) => {
    k.base = { kind: k.kind, v: k.v, a: k.a, rate: k.a.timeScale };
    k.trip = null;
    k.no = i;
    if (k.x) return;
    k.sit = seated(k);
    k.acts = null;
  });
  const acts = (k) => {
    if (k.acts) return k.acts;
    const set = CLIPS[k.x ? "m" : LOOKS[k.look].s],
      own = k.base.kind === "idle" ? "stretch" : k.base.kind;
    k.acts = {};
    for (const n in set) {
      const act = n === own ? k.base.a : k.m.clipAction(set[n]);
      if (n !== own) {
        act.time = Math.random() * set[n].duration;
        act.setEffectiveWeight(0);
      }
      k.acts[n] = { act, w: n === own ? 1 : 0 };
    }
    return k.acts;
  };
  // blend towards one way of moving; `sp` is the speed over the ground
  const move = (k, sp, stretch, dt, still) => {
    const A = acts(k),
      slow = 1 - ss(0.1, 0.6, sp),
      run = k.kind === "run" ? ss(1.15, 1.75, sp) : 0,
      want = stretch
        ? { stretch: 1 }
        : { run, idle: slow, walk: Math.max(0, 1 - run - slow) };
    let busy = false;
    for (const n in A) {
      const o = A[n],
        to = want[n] || 0;
      o.w = still ? to : o.w + (to - o.w) * (1 - Math.exp(-dt * 6));
      if (Math.abs(o.w - to) < 0.01) o.w = to;
      else busy = true;
      if (o.w && !o.act.isRunning()) o.act.play();
      o.act.setEffectiveWeight(o.w);
      if (!o.w && o.act.isRunning()) o.act.stop();
    }
    A.run.act.timeScale = Math.min(Math.max(sp, 1.8) / 2.75, 2.2);
    A.walk.act.timeScale = Math.max(sp, 0.6) / 1.3;
    return busy;
  };
  // the pose is laid over whatever the clips say; what they said is put back before they go on
  const raise = (k) => {
    const S = k.sit;
    if (!S?.on) return;
    S.list.forEach((l) => l.o.quaternion.copy(l.raw));
    S.on = false;
  };
  const lower = (k, w) => {
    const S = k.sit,
      body = k.g.children[0];
    if (!w) {
      body.position.set(0, 0, 0);
      return;
    }
    S.on = true;
    S.list.forEach((l) => {
      l.raw.copy(l.o.quaternion);
      l.o.quaternion.slerp(l.to, w);
    });
    // getting up, the weight goes forward over the feet first
    S.spine.quaternion.slerp(S.lean, 3.2 * w * (1 - w));
    // the feet stay where they are and the body moves over them
    body.position.set(0, 0, 0);
    k.g.updateMatrixWorld(true);
    S.feet[0].getWorldPosition(a);
    S.feet[1].getWorldPosition(b);
    const y = Math.min(a.y, b.y);
    a.add(b).multiplyScalar(0.5);
    a.y = y;
    k.g.worldToLocal(a);
    const f = Math.min(1, w * 4);
    body.position.set(-a.x * f, S.sole - a.y, -a.z * f);
  };

  // ---- the ways between the places
  const line = (pts) => {
    const c = new T.CatmullRomCurve3(
        pts.map(([u, t]) => new T.Vector3(u, 0, t)),
        false,
        "centripetal",
      ),
      len = c.getLength(),
      n = Math.max(4, Math.round(len / 0.3));
    return { p: c.getSpacedPoints(n), len, n };
  };
  const along = (l, d) => {
    const i = clamp((d / l.len) * l.n, 0, l.n - 0.001),
      j = Math.floor(i),
      f = i - j,
      m = l.p[j],
      n = l.p[j + 1];
    return [
      m.x + (n.x - m.x) * f,
      m.z + (n.z - m.z) * f,
      Math.atan2(n.z - m.z, n.x - m.x),
    ];
  };
  const steps = () => [
    [UP - 0.05, 8.2],
    [UP, 6.6],
    [UP, 3.4],
    [UP, 0],
  ];
  const wayUp = (o) => {
    if (o.mode === "stretch")
      return o.spot
        ? [[o.u, o.t], [-2.9, 9], ...steps()]
        : [[o.u, o.t], [-0.7, 9.2], ...steps()];
    if (o.mode === "sit")
      return [
        [o.u, o.t],
        loop(-9.7, 3.4),
        loop(-7.6, 0.8),
        loop(-5, -2),
        [-2.6, 11],
        ...steps(),
      ];
    const on = [loop(o.a, o.o * o.dir), loop(o.a + o.dir * 1.6, o.o * o.dir)];
    return o.dir > 0
      ? [...on, [-4.4, 13], [-2.5, 10.9], ...steps()]
      : [...on, [2.6, 12.9], [-0.6, 11.7], [-1.8, 10.2], ...steps()];
  };
  const go = (k, pts, then, more) => {
    const o = k.trip;
    Object.assign(o, { mode: "path", way: line(pts), d: 0, then }, more);
  };
  const eta = (k, way, d) =>
    (way.len - d) / (k.kind === "run" ? k.v * 0.85 : k.v);
  /** Is there room on the steps for someone who gets there in `sec`? Nobody may have to overtake on them. */
  const clear = (sec) =>
    !crowd.some(
      ({ trip: o, ...k }) =>
        o?.then === "join" && sec < eta(k, o.way, o.d) + (o.rest || 0) + 3.2,
    );
  const taken = (what, n) =>
    crowd.some((k) => k.trip?.[what] === n && k.trip.then !== "join");
  const pickFree = (what, many) => {
    const free = [];
    for (let i = 0; i < many; i++) if (!taken(what, i)) free.push(i);
    return free.length ? free[Math.floor(Math.random() * free.length)] : -1;
  };

  // ---- coming and going
  const view = new T.Frustum(),
    ball = new T.Sphere(),
    m4 = new T.Matrix4();
  const inView = (pos, r) => {
    ball.center.copy(pos);
    ball.radius = r + pos.distanceTo(camera.position) * 0.08;
    return view.intersectsSphere(ball);
  };
  const suit = (k, kind) => {
    k.kind = kind;
    k.v =
      kind === k.base.kind
        ? k.base.v
        : kind === "walk"
          ? 1.2 + k.no * 0.015
          : 2.6;
  };
  const start = (k) => {
    if (k.ai) {
      k.ai.stop();
      k.ai = null;
      k.a.setEffectiveWeight(1);
      k.a.timeScale = k.ts;
    }
    k.go = 1;
    k.held = false;
    k.on = false;
    suit(k, k.base.kind === "idle" ? "walk" : k.base.kind);
    return (k.trip = {
      mode: "away",
      u: 0,
      t: 0,
      h: 0,
      a: 0,
      o: k.kind === "walk" ? 2.65 : 0.75 + (k.no % 4) * 0.5,
      dir: 1,
      sp: 0,
      w: 0,
      wait: 0,
      plan: "pass",
    });
  };
  const plan = (k) => {
    const r = Math.random();
    k.trip.plan =
      r < 0.38
        ? "up"
        : r < 0.58
          ? "stretch"
          : r < 0.72
            ? "sit"
            : r < 0.9
              ? "lap"
              : "pass";
  };
  /** Off the loop, over the bridge, once round the plaza outside the run's own line, and back to the loop. */
  const round = (o) => {
    const pts = [
      loop(o.a, o.o * o.dir),
      loop(o.a + o.dir * 1.6, o.o * o.dir),
      ...(o.dir > 0
        ? [
            [-4, 16.6],
            [-0.2, 17.9],
          ]
        : [[3.8, 16.4]]),
      [1.8, 20.8],
      [1.9, 26],
      [1.9, 34],
    ];
    for (let w = 0.3; w < Math.PI * 2 - 0.2; w += 0.28)
      pts.push([Math.sin(w) * 22.4, 64 - Math.cos(w) * 22.4]);
    pts.push([-1.9, 34], [-1.9, 26], [-1.5, 21], [0.8, 18], [4.5, 16.4]);
    pts.push(loop(9, o.o), loop(11, o.o));
    return pts;
  };
  const rest = (k, mode, n) => {
    const o = k.trip,
      [u, t, h] = mode === "sit" ? sits[n] : [...SPOTS[n], n ? 0.5 : 1.9];
    Object.assign(o, { mode, u, t, h, sp: 0, then: null });
    o[mode === "sit" ? "seat" : "spot"] = n;
  };
  let homes = 0;
  /** Take a place by the lake while it is out of sight or too far off to see. */
  const settle = (k) => {
    const o = start(k),
      many = (mode) => crowd.filter((c) => c.trip?.mode === mode).length,
      s = many("sit"),
      t = many("stretch"),
      l = many("loop"),
      seat = pickFree("seat", sits.length),
      spot = pickFree("spot", SPOTS.length);
    if (spot >= 0 && (k.base.kind === "idle" || (t < 1 && s > 0 && l > 0))) {
      rest(k, "stretch", spot);
      o.wait = rand(3, 9) + t * 9;
    } else if (seat >= 0 && k.kind === "run" && (s < 1 || (s < 2 && l > 2))) {
      rest(k, "sit", seat);
      o.w = 1;
      o.wait = rand(2, 8) + s * 10;
    } else {
      o.mode = "loop";
      o.dir = homes % 2 ? -1 : 1;
      o.a = [-46, 40, -22, 62, -64, 22, 52, -34, 12, -56, 30][homes++ % 11];
      o.sp = k.v;
      plan(k);
      if (homes % 4 === 1) {
        // already on the way round the plaza
        o.a = -9 * o.dir;
        go(k, round(o), "loop", { end: 11, lap: true });
        o.d = o.way.len * rand(0.25, 0.75);
      }
    }
  };
  /** Off the loop and unseen: come back on it from one end or the other when nobody is looking there. */
  const enter = (k) => {
    const o = k.trip,
      dir = Math.random() < 0.5 ? 1 : -1,
      at = -REACH * dir;
    place(loop(at, 0), 1, a);
    if (inView(a, 2) && a.distanceTo(camera.position) < 95) return;
    if (
      crowd.some(
        (c) =>
          c.trip?.mode === "loop" &&
          c.trip.dir === dir &&
          Math.abs(c.trip.a - at) < 6,
      )
    )
      return;
    Object.assign(o, { mode: "loop", dir, a: at, sp: k.v });
    plan(k);
  };
  const finish = (k) => {
    raise(k);
    if (k.sit) lower(k, 0);
    k.trip = null;
    k.yaw = null;
  };
  /** Back to how they were made. */
  const restore = (k) => {
    k.kind = k.base.kind;
    k.v = k.base.v;
    k.a = k.base.a;
    k.blend = false;
    if (!k.acts) return;
    for (const n in k.acts) {
      const o = k.acts[n];
      o.w = o.act === k.a ? 1 : 0;
      if (o.w) o.act.play();
      else o.act.stop();
      o.act.setEffectiveWeight(o.w);
    }
    k.a.timeScale = k.base.rate;
  };
  const gone = (k) => {
    finish(k);
    restore(k);
    k.g.visible = false;
    if (k.x) {
      k.live = false;
      k.wait = rand(40, 90);
    }
  };

  // ---- each frame
  const boxes = [];
  let run = null; // the runner, once near the steps or past them
  let last = 0, // where and how long ago someone was last sent back to the path
    pause = 0;
  /** Would they walk into someone if they went on, though not if they waited? */
  const blocked = (k) => {
    const o = k.trip;
    let on = 9,
      off = 9;
    for (const c of crowd) {
      const z = c.trip;
      // the ways already lead round those who sit or stretch
      if (c === k || (z?.mode !== "loop" && z?.mode !== "path")) continue;
      // between two on their way, the one with less to go has right of way
      if (z.mode === "path" && z.way.len - z.d > o.way.len - o.d) continue;
      for (let i = 0; i < 5; i++) {
        const w = i * 0.4,
          [x, y] =
            z.mode === "loop"
              ? loop(z.a + z.dir * z.sp * w, z.o * z.dir)
              : along(z.way, z.d + z.sp * w),
          [u, t] = along(o.way, o.d + Math.max(o.sp, 1) * w);
        on = Math.min(on, Math.hypot(x - u, y - t));
        off = Math.min(off, Math.hypot(x - o.u, y - o.t));
      }
    }
    if (run)
      for (let i = 0; i < 5; i++) {
        const w = i * 0.3,
          x = run.u + run.vu * w,
          y = run.t + run.vt * w,
          [u, t] = along(o.way, o.d + Math.max(o.sp, 1) * w);
        on = Math.min(on, Math.hypot(x - u, y - t));
        off = Math.min(off, Math.hypot(x - o.u, y - o.t));
      }
    return on < 0.85 && off > on + 0.05;
  };
  const step = (k, s, dt) => {
    const o = k.trip;
    if (o.mode === "loop") {
      let to = k.v;
      // behind someone on the same line: keep their pace
      for (const c of crowd) {
        const z = c.trip;
        if (c === k || z?.mode !== "loop" || z.dir !== o.dir) continue;
        const gap = (z.a - o.a) * o.dir;
        if (gap > 0 && gap < 2.4 && Math.abs(z.o - o.o) < 0.7)
          to = Math.min(to, z.sp * (gap < 1.4 ? 0.85 : 1));
      }
      o.sp += clamp(to - o.sp, -4 * dt, 1.6 * dt);
      const from = o.a;
      o.a += o.sp * o.dir * dt;
      // the runner crosses the loop, or stands on it: pass on whichever side there is room
      let aside = 0;
      if (run && Math.abs(run.u - o.a) < 8) {
        const own = o.o * o.dir,
          w = Math.min(1.5, Math.abs(run.u - o.a) / Math.max(o.sp, 1)),
          y = run.t + run.vt * w - MIDDLE;
        if (Math.abs(y) < 4 && Math.abs(y - own) < 1.25) {
          const [lo, hi] = [y - 1.25, y + 1.25];
          aside = (hi > 2.8 || (lo > -2.8 && own < y) ? lo : hi) - own;
        }
      }
      o.off = (o.off || 0) + clamp(aside - (o.off || 0), -1.6 * dt, 1.6 * dt);
      const past = (x) => (from - x) * o.dir < 0 && (o.a - x) * o.dir >= 0;
      if (o.plan === "up" && past(-9 * o.dir)) {
        const pts = wayUp(o),
          w = line(pts);
        if (clear(eta(k, w, 0))) go(k, pts, "join");
      } else if (o.plan === "stretch" && past(-10 * o.dir)) {
        const n = pickFree("spot", SPOTS.length);
        if (n >= 0)
          go(
            k,
            [
              loop(o.a, o.o * o.dir),
              loop(o.a + o.dir * 1.6, o.o * o.dir),
              [-3.4 * o.dir, 12.6],
              SPOTS[n],
            ],
            "stretch",
            { spot: n },
          );
      } else if (
        o.plan === "lap" &&
        past(-9 * o.dir) &&
        crowd.filter((c) => c.trip?.lap).length < 3
      ) {
        go(k, round(o), "loop", { end: 11, lap: true });
      } else if (o.plan === "sit" && o.dir < 0 && past(-4)) {
        const n = pickFree("seat", sits.length);
        if (n >= 0)
          go(
            k,
            [
              loop(o.a, -o.o),
              loop(o.a - 1.6, -o.o + 0.2),
              loop(-9.7, 3.4),
              sits[n],
            ],
            "sit",
            { seat: n },
          );
      }
      if (Math.abs(o.a) > REACH && o.a * o.dir > 0) {
        place(loop(o.a, 0), 1, a);
        if (!inView(a, 2) || a.distanceTo(camera.position) > 95) {
          if (k.x) return gone(k);
          restore(k);
          start(k);
        }
      }
    } else if (o.mode === "path") {
      const left = o.way.len - o.d,
        stairs = o.t < 7.6;
      let to = k.v * (stairs ? (o.then === "join" ? 0.74 : 0.8) : 1);
      if (o.then === "sit" || o.then === "stretch")
        to = Math.min(to, 0.35 + Math.sqrt(2 * 0.9 * left));
      if (o.rest > 0) {
        // on the feet again: a moment before setting off
        o.rest -= dt;
        o.w = clamp(o.rest / 1.7 - 0.25, 0, 1);
        to = 0;
      } else {
        // let others pass, but never wait for each other for long
        const shut = blocked(k);
        o.held = clamp((o.held || 0) + (shut ? dt : -dt), 0, 3);
        o.push = o.held === 3 || (o.push && o.held > 0);
        if (shut && !o.push) to = 0;
      }
      o.sp += clamp(to - o.sp, -5 * dt, 1.5 * dt);
      o.sp = Math.max(0, o.sp);
      o.d += o.sp * dt;
      if (o.d >= o.way.len - 0.02) {
        if (o.then === "loop") {
          o.mode = "loop";
          o.a = o.end;
          o.dir = 1;
          o.then = null;
          o.lap = false;
          o.plan = "pass";
        } else if (o.then === "join") {
          // on the skywalk now, one of the crowd again
          const sp = o.sp,
            yaw = k.yaw;
          finish(k);
          k.q = TIP;
          k.lat = o.u;
          k.lane = UP;
          k.slip = 0;
          k.dir = -1;
          k.yaw = yaw;
          k.a = acts(k)[k.kind].act;
          k.pick = sp / k.v; // picks up speed again after the climb
          k.blend = true;
          return;
        } else {
          rest(k, o.then, o.then === "sit" ? o.seat : o.spot);
          o.wait = rand(9, 22);
        }
      }
    } else if (o.mode === "sit" || o.mode === "stretch") {
      if (o.mode === "sit") o.w = Math.min(1, o.w + dt / 1.9);
      if (s > WAKE || o.w < 1) o.wait -= dt;
      if (o.wait <= 0) {
        const sit = o.mode === "sit",
          kind = sit ? k.kind : "walk",
          pts = wayUp(o),
          was = k.kind;
        suit(k, kind);
        if (clear(eta(k, line(pts), 0) + (sit ? 2.6 : 0)))
          go(k, pts, "join", { rest: sit ? 2.13 : 0 });
        else {
          suit(k, was);
          o.wait = 0.8;
        }
      }
    }
  };
  const show = (k, dt, still, jump) => {
    const o = k.trip;
    if (o.mode === "loop")
      [o.u, o.t, o.h] = loop(o.a, o.o * o.dir + (o.off || 0));
    else if (o.mode === "path") {
      const [u, t, h] = along(o.way, o.d);
      o.u = u;
      o.t = t;
      if (!(o.rest > 0.3)) o.h = h;
    }
    const to =
      Math.PI / 2 + o.h + bend + (o.mode === "loop" && o.dir < 0 ? Math.PI : 0);
    k.yaw =
      k.yaw === null || still
        ? to
        : k.yaw +
          clamp(wrap(to - k.yaw) * (1 - Math.exp(-dt * 6)), -4 * dt, 4 * dt);
    // nobody runs through the runner: close by, the way bends round them
    let { u, t } = o;
    if (run && (o.mode === "loop" || o.mode === "path")) {
      const du = u - run.u,
        dt2 = t - run.t,
        d = Math.hypot(du, dt2) || 0.01;
      if (d < 2) {
        const by = (0.8 + d * 0.6) / d;
        u = run.u + du * by;
        t = run.t + dt2 * by;
      }
    }
    place([u, t], height(u, t), k.g.position);
    k.g.rotation.set(0, k.yaw, 0);
    k.g.visible = jump || inView(k.g.position, 3);
    const off = k.g.position.distanceTo(camera.position),
      far = off > 45;
    if (far !== k.far) {
      k.far = far;
      k.casts ||= k.g.getObjectsByProperty("castShadow", true);
      k.casts.forEach((c) => (c.castShadow = !far));
    }
    const calm = still && o.posed;
    if (calm) return;
    o.posed = still;
    raise(k);
    move(k, o.sp, o.mode === "stretch", dt, still);
    if (k.g.visible) {
      k.m.update(still ? 1.6 : dt);
      if (k.sit && (o.w || k.g.children[0].position.y)) lower(k, ss(0, 1, o.w));
    }
  };

  return {
    boxes,
    /** Before the rest of the crowd moves. `ahead`: how far in front of the run people are drawn. */
    update(s, dt, still, jump, wide, ahead, behind, runner) {
      run = runner;
      boxes.length = 0;
      if (s < ZONE - 8) {
        homes = 0;
        pause += dt;
        for (const k of crowd) {
          if (!k.trip) continue;
          if (k.x) gone(k);
          else if (jump) {
            // all at once: spread out as they were made
            gone(k);
            k.q = s - behind + ((k.no + 0.5) / crowd.length) * (ahead + behind);
            k.lane = k.lat = k.dir > 0 ? 1.3 : UP;
          } else {
            // back onto the path one by one, out of sight ahead or behind, so they do not come in a bunch
            if (k.trip.mode !== "away") {
              gone(k);
              start(k);
            }
            if (Math.abs(s - last) < 9 && pause < 3) continue;
            last = s;
            pause = 0;
            gone(k);
            k.dir = k.no % 2 ? -1 : 1;
            k.q = k.dir < 0 ? s + ahead - 1 : s - behind + 1;
            k.lane = k.lat = k.dir > 0 ? 1.3 : UP;
          }
        }
        return;
      }
      if (s < ZONE) return;
      m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      view.setFromProjectionMatrix(m4);
      crowd.forEach((k) => {
        if (k.x || k.trip) return;
        // where the crowd would stand after a jump
        const span = ahead + behind,
          at = s - behind + ((((k.q - s + behind) % span) + span) % span);
        if (
          jump
            ? at > TIP - 1 || (s > 470 && k.base.kind === "idle")
            : s < EARLY && !wide && k.q < s - 7
        )
          settle(k);
      });
      crowd.forEach((k) => {
        if (!k.trip) return;
        if (!still) {
          if (k.trip.mode === "away") enter(k);
          else step(k, s, dt);
        }
        const o = k.trip;
        if (!o) return;
        if (o.mode === "away") {
          k.g.visible = false;
          return;
        }
        show(k, dt, still, jump);
        // those near the top of the steps: people on the skywalk make room for them
        if (o.t < 5 && o.mode === "path")
          boxes.push({
            s: TIP + o.t,
            lat: o.u,
            v: o.then === "join" ? -o.sp : o.sp,
            k,
          });
      });
    },
    /** Someone on the skywalk who left the stretch that is drawn, or reached its end. True if they are the lake's from here on. */
    take(k, s, behind) {
      if (s < ZONE) return false;
      if (k.dir > 0 && k.v && k.q >= TIP - 0.05) {
        const lat = k.lat,
          sp = k.v * (k.pick ?? 1),
          { kind, v } = k,
          yaw = k.yaw;
        if (k.x) k.trip = { o: 1.4, dir: 1, w: 0, h: 0 };
        else start(k);
        k.kind = kind;
        k.v = v;
        k.on = false;
        const { o } = k.trip,
          end = loop(12.5, o);
        Object.assign(k.trip, { sp, u: lat, t: 0 });
        go(
          k,
          [
            [lat, 0],
            [lat + 0.5, 2.4],
            [2 + lat * 0.8, 7],
            [3 + lat * 0.8, 9.6],
            [4 + lat * 0.8, 11.9],
            [8, 14.2 + o * 0.6],
            loop(11, o),
            end,
          ],
          "loop",
          { end: 12.5 },
        );
        k.yaw = yaw;
        return true;
      }
      if (k.q >= s - behind && k.q <= TIP + 0.05) return false;
      if (k.x) return false;
      if (k.q < s - behind && k.base.kind === "run" && Math.random() < 0.35) {
        // turns round behind the camera and comes past
        restore(k);
        k.q = s - behind + 1;
        k.dir = 1;
        k.lane = k.lat = rand(0.95, 1.6);
        k.yaw = null;
        return false;
      }
      restore(k);
      start(k);
      k.yaw = null;
      k.g.visible = false;
      return true;
    },
    /** Just off the steps: goes over from climbing to their usual pace. Returns how much of it they have. */
    ease(k, dt, still) {
      if (!k.blend) return 1;
      k.pick = Math.min(1, (k.pick ?? 1) + dt * 0.5);
      const busy = move(k, k.v * k.pick, false, dt, still);
      if (!busy && k.pick === 1) k.blend = false;
      return k.pick;
    },
    restore,
    /** Everyone back where they were made, for the start of the run. */
    reset() {
      homes = 0;
      // every way of moving is set up on the loading screen: doing it when someone first needs one cost a few ms in one frame
      crowd.forEach((k) => {
        for (const { act } of Object.values(acts(k)))
          if (act !== k.base.a) act.play().stop();
      });
      crowd.forEach((k) => (k.trip ? gone(k) : !k.x && restore(k)));
    },
  };
}
