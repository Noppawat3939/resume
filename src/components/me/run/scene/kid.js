// A boy and his toy knight, now and then: on some visits he is somewhere in Benjakitti, on others nowhere. He runs about on the lawn
// holding it up, sits on a bench by the track and has it fight the air in front of him, lies on the grass holding it up over his face,
// or sits on the plaza by the fountain at the end of the lap. One Rocketbox child (MIT), posed from the crowd's clips and from limb
// directions worked out once; the toy is built here from simple shapes, so it is nothing like any toy you can buy.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { clamp } from "./path.js";

const TALL = 1.3; // metres: about eight years old
const SHOWN = 0.6; // how often he is there at all
const FAR = 90; // further from the eye than this, he is not drawn
const GROUND = 0.35; // the lawns and benches of the Benjakitti track
// benches beside the track, as scene.js puts them: [metres along, side]
const BENCHES = [
  [276, 1],
  [300, 1],
  [316, -1],
  [333, 1],
];
// clear grass, away from trees, shrubs and paths: [x, z, which way the head points]
const LAWNS = [
  [9.6, -306.5, -Math.PI / 2],
  [-10.5, -296, Math.PI / 2],
];
const RUNS = [
  [-12.5, -228],
  [11.5, -240],
]; // middles of the patch of lawn he runs round

// where each limb points in the boy's own frame: x to his left, y up, z ahead. Bone, then the bone it points at.
const NEXT = {
  Spine: "Neck",
  Neck: "Head",
  Thigh: "Calf",
  Calf: "Foot",
  UpperArm: "Forearm",
  Forearm: "Hand",
};
const both = (x, y, z) => ({ L: [x, y, z], R: [-x, y, z] });
const POSES = {
  // on a bench: thighs along the seat, calves hanging; the left hand on the seat, the right swinging the toy (two ends of its swing)
  bench: {
    Spine: [0, 1, 0.06],
    Neck: [0, 1, 0.18],
    Thigh: both(0.12, -0.04, 1),
    Calf: both(0.02, -1, 0.12),
    L_UpperArm: [0.3, -0.9, 0.12],
    L_Forearm: [0.05, -0.55, 0.85],
  },
  benchA: { R_UpperArm: [-0.55, -0.15, 0.82], R_Forearm: [0.15, 0.55, 0.82] },
  benchB: { R_UpperArm: [0.1, 0.05, 1], R_Forearm: [0.6, 0.45, 0.65] },
  swingA: { Calf: { L: [0.02, -0.92, 0.38], R: [-0.02, -0.98, -0.12] } },
  swingB: { Calf: { L: [0.02, -0.98, -0.12], R: [-0.02, -0.92, 0.38] } },
  // on his back on the grass (the body is turned face up, so z is up into the sky): one knee up, both hands up holding the toy
  back: {
    Spine: [0, 1, 0],
    Neck: [0, 1, 0.12],
    L_Thigh: [0.1, -0.62, 0.78],
    L_Calf: [0.02, -0.78, -0.62],
    R_Thigh: [-0.12, -1, 0.02],
    R_Calf: [-0.05, -1, 0],
  },
  backA: {
    L_UpperArm: [0.2, 0.25, 0.95],
    L_Forearm: [-0.45, 0.2, 0.85],
    R_UpperArm: [-0.2, 0.25, 0.95],
    R_Forearm: [0.45, 0.2, 0.85],
  },
  backB: {
    L_UpperArm: [0.42, 0.45, 0.78],
    L_Forearm: [-0.2, 0.55, 0.8],
    R_UpperArm: [-0.05, 0.45, 0.88],
    R_Forearm: [0.6, 0.4, 0.68],
  },
  // cross-legged on the plaza, holding the toy high over his head
  floor: {
    Spine: [0, 1, 0.1],
    Neck: [0, 0.96, 0.28],
    Thigh: both(0.72, 0.12, 0.7),
    Calf: both(-0.92, -0.25, 0.2),
    L_UpperArm: [0.25, -0.85, 0.45],
    L_Forearm: [-0.3, -0.25, 0.9],
  },
  floorA: { R_UpperArm: [-0.45, 0.55, 0.7], R_Forearm: [0.1, 0.9, 0.42] },
  floorB: { R_UpperArm: [-0.05, 0.75, 0.66], R_Forearm: [0.55, 0.75, 0.35] },
  // running: only the right arm, held up and forward with the toy, laid over the run
  runA: { R_UpperArm: [-0.25, 0.55, 0.8], R_Forearm: [-0.05, 0.75, 0.66] },
  runB: { R_UpperArm: [-0.1, 0.62, 0.78], R_Forearm: [0.15, 0.85, 0.5] },
};

/**
 * The toy, 30 cm tall before it is scaled, standing up along +y and facing +z: a knight in gloss black armour with silver edges, a
 * helmet with a crest and a glowing red slit to see through, and a sword with a glowing red blade held up in its right hand.
 */
function toy(std) {
  const BLACK = "#16181c",
    COAL = "#2a2d33",
    SILVER = "#b9bec4";
  const parts = { solid: [], eyes: [], blade: [] },
    paint = (to, g, c, x = 0, y = 0, z = 0, r = [0, 0, 0], k = [1, 1, 1]) => {
      g = g.toNonIndexed();
      g.scale(...k)
        .rotateX(r[0])
        .rotateY(r[1])
        .rotateZ(r[2])
        .translate(x, y, z);
      const col = new T.Color(c),
        n = g.attributes.position.count;
      g.setAttribute(
        "color",
        new T.Float32BufferAttribute(
          Array.from({ length: n }, () => [col.r, col.g, col.b]).flat(),
          3,
        ),
      );
      g.deleteAttribute("uv");
      parts[to].push(g);
    };
  const box = (w, h, d) => new T.BoxGeometry(w, h, d),
    cap = (r, l) => new T.CapsuleGeometry(r, l, 3, 8),
    ball = (r) => new T.SphereGeometry(r, 12, 8),
    rod = (r, l) => new T.CylinderGeometry(r, r, l, 10);
  const s = "solid";
  for (const q of [-1, 1]) {
    paint(s, cap(0.02, 0.07), BLACK, q * 0.026, 0.075, 0); // legs
    paint(s, box(0.046, 0.032, 0.062), COAL, q * 0.026, 0.016, 0.008); // boots
    paint(s, ball(0.014), SILVER, q * 0.026, 0.085, 0.017); // knees
    paint(s, ball(0.032), BLACK, q * 0.06, 0.222, 0, [0, 0, 0], [1, 0.75, 1]); // shoulder plates
    paint(s, box(0.03, 0.022, 0.022), SILVER, q * 0.08, 0.136, 0); // cuffs
  }
  // the left arm down at its side, the right raised to hold the sword up
  paint(s, cap(0.016, 0.06), BLACK, 0.068, 0.17, 0, [0, 0, 0.15]);
  paint(s, cap(0.016, 0.06), BLACK, -0.072, 0.215, 0.03, [-1.1, 0, -0.35]);
  paint(s, ball(0.019), COAL, -0.085, 0.24, 0.075); // its gauntlet
  paint(s, box(0.078, 0.042, 0.052), COAL, 0, 0.125, 0); // hips
  paint(s, box(0.084, 0.012, 0.056), SILVER, 0, 0.148, 0); // belt
  paint(s, box(0.1, 0.085, 0.068), BLACK, 0, 0.192, 0); // chest
  paint(s, box(0.05, 0.05, 0.01), COAL, 0, 0.196, 0.036); // breastplate
  paint(s, box(0.054, 0.006, 0.012), SILVER, 0, 0.222, 0.037);
  // the helmet: a rounded box with a slit across it and a crest from front to back
  paint(s, cap(0.033, 0.022), BLACK, 0, 0.268, 0, [0, 0, 0], [1, 1, 1.05]);
  paint(s, box(0.006, 0.026, 0.07), SILVER, 0, 0.307, -0.004);
  paint(s, box(0.07, 0.006, 0.01), SILVER, 0, 0.259, 0.031);
  paint("eyes", box(0.044, 0.007, 0.006), "#fff", 0, 0.272, 0.034);
  // the sword: a silver hilt in the raised hand, the blade going up from it
  paint(s, rod(0.006, 0.04), SILVER, -0.085, 0.255, 0.075);
  paint("blade", rod(0.006, 0.17), "#fff", -0.085, 0.36, 0.075);
  const g = new T.Group(),
    mesh = (list, mat) => {
      const m = new T.Mesh(mergeGeometries(list), mat);
      g.add(m);
      return m;
    };
  mesh(
    parts.solid,
    std({ vertexColors: true, roughness: 0.22, metalness: 0.35 }),
  ).castShadow = true;
  // both glow the same at night and by day, as a toy's lights do
  mesh(
    parts.eyes,
    std({ color: 0x220000, emissive: 0xff2a1a, emissiveIntensity: 2 }),
  );
  mesh(
    parts.blade,
    std({ color: 0xffb3a8, emissive: 0xff2414, emissiveIntensity: 2.4 }),
  );
  return g;
}

/**
 * load: gives the child (a glTF scene), only fetched out of the file when he is there; clips: the crowd's; lakeside: from lake.js.
 * Returns update(), called every frame, and the parts for the mirror to leave out.
 */
export async function buildKid({ load, tex, std, clips, scene, lakeside }) {
  // ?kid=1 to 4 puts him in one place, ?kid=0 nowhere: for trying each out
  const asked = new URLSearchParams(globalThis.location?.search ?? "").get(
      "kid",
    ),
    where = /^[0-4]$/.test(asked ?? "")
      ? Number(asked)
      : Math.random() < SHOWN
        ? 1 + Math.floor(Math.random() * 4)
        : 0;
  if (!where) return { where, skip: [], update() {} };

  const kid = await load();
  const rand = (list) => list[Math.floor(Math.random() * list.length)];
  kid.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    o.castShadow = o.receiveShadow = true;
    o.material = /head/.test(o.material.name)
      ? std({ map: tex.kid_head, roughness: 0.6 })
      : std({ map: tex.kid_body, normalMap: tex.kid_bodyn, roughness: 0.75 });
  });
  const rig = new T.Group(),
    lie = new T.Group(); // turns him face up when he lies down
  kid.scale.setScalar(
    TALL / new T.Box3().setFromObject(kid).getSize(new T.Vector3()).y,
  );
  lie.add(kid);
  rig.add(lie);
  const bone = (n) => kid.getObjectByName("Bip01_" + n),
    root = kid.getObjectByName("Bip01"),
    hips = bone("Pelvis"),
    hand = bone("R_Hand"),
    a = new T.Vector3(),
    b = new T.Vector3(),
    q = new T.Quaternion(),
    up = new T.Quaternion();
  // hips stand this high in the clips: his are lower, by this much
  const hipsY = root.position.y,
    rest = [];
  kid.traverse((o) => o.isBone && rest.push([o, o.quaternion.clone()]));

  // ---- the poses, worked out once with him standing as he was made: each limb is turned to point where it is told, parents first
  const point = (n, dir) => {
    const from = bone(n),
      to = bone(n.replace(/[A-Za-z]+$/, (k) => NEXT[k]));
    rig.updateMatrixWorld(true);
    from.getWorldPosition(a);
    to.getWorldPosition(b).sub(a).normalize();
    q.setFromUnitVectors(b, new T.Vector3(...dir).normalize());
    from.parent.getWorldQuaternion(up);
    const own = from.getWorldQuaternion(new T.Quaternion());
    from.quaternion.copy(up.invert().multiply(q).multiply(own));
  };
  const ORDER = ["Spine", "Neck", "Thigh", "Calf", "UpperArm", "Forearm"];
  const pose = (...names) => {
    rest.forEach(([o, r]) => o.quaternion.copy(r));
    const all = Object.assign({}, ...names.map((n) => POSES[n]));
    const done = [];
    for (const part of ORDER)
      for (const side of ["", "L_", "R_"]) {
        const key = side + part,
          d = side
            ? (all[key] ?? all[part]?.[side[0]])
            : Array.isArray(all[part]) && all[part];
        if (!d) continue;
        point(key, d);
        done.push(bone(key));
      }
    const out = done.map((o) => [o, o.quaternion.clone()]);
    rig.updateMatrixWorld(true);
    const at = rig.worldToLocal(hips.getWorldPosition(new T.Vector3()));
    rest.forEach(([o, r]) => o.quaternion.copy(r));
    return { list: out, hips: at };
  };
  const mix = (A, B, w) =>
    A.list.forEach(([o, qa], i) =>
      o.quaternion.slerpQuaternions(qa, B.list[i][1], w),
    );
  const set = (P) => P.list.forEach(([o, qq]) => o.quaternion.copy(qq));

  let t = Math.random() * 10,
    run = null,
    held = 1; // how far up the toy is held, while running
  const flier = toy(std);
  flier.scale.setScalar(0.85); // 25 cm, sword and all
  scene.add(rig, flier);

  // ---- where he is, and what moves
  let body, arm, legs, still;
  const spot = new T.Vector3(),
    turn = (h) => rig.rotation.set(0, h, 0);
  /** Put him so that his hips land on `p`, facing `h`. */
  const seat = (P, p, h) => {
    turn(h);
    a.copy(P.hips).applyAxisAngle(new T.Vector3(0, 1, 0), h);
    rig.position.copy(p).sub(a);
  };
  if (where === 1) {
    // running round a patch of lawn, the toy held up
    const [cx, cz] = rand(RUNS);
    const c = clips.m_run2.clone();
    const k =
      hipsY / c.tracks.find((w) => w.name === "Bip01.position").values[1];
    // only the turns of his joints and the height of his hips: the clips were made on grown-ups
    c.tracks = c.tracks.filter(
      (w) =>
        (/quaternion/.test(w.name) && !/Footsteps/.test(w.name)) ||
        w.name === "Bip01.position",
    );
    c.tracks.forEach((w) => {
      if (w.name === "Bip01.position")
        w.values = w.values.map((v, i) => (i % 3 === 1 ? v * k : 0));
    });
    const m = new T.AnimationMixer(kid);
    m.clipAction(c).play();
    arm = [pose("runA"), pose("runB")];
    run = {
      m,
      cx,
      cz,
      th: Math.random() * 6.28,
      dir: Math.random() < 0.5 ? 1 : -1,
    };
  } else if (where === 2) {
    // on a bench by the track, facing it, swinging his legs
    const [s, side] = rand(BENCHES),
      h = (-side * Math.PI) / 2,
      x = side * 4.35,
      along = (Math.random() < 0.5 ? -1 : 1) * 0.42; // which end of the bench
    body = pose("bench");
    // each end of a movement is worked out on top of the pose it moves in
    arm = [pose("bench", "benchA"), pose("bench", "benchB")];
    legs = [pose("bench", "swingA"), pose("bench", "swingB")];
    // the seat is 45 cm up, its middle 1 cm in front of the bench's own
    spot.set(x - side * 0.03, GROUND + 0.53, -s - side * along);
    seat(body, spot, h);
  } else if (where === 3) {
    // on his back on the grass
    const [x, z, h] = rand(LAWNS);
    body = pose("back");
    arm = [pose("back", "backA"), pose("back", "backB")];
    // worked out standing, then laid down
    lie.rotation.x = -Math.PI / 2;
    turn(h);
    rig.position.set(x, GROUND + 0.1, z);
  } else {
    // cross-legged on the plaza, between two lamps, outside the ring the lap runs round
    const ang = rand([1, 2, 4, 5]) * (Math.PI / 3),
      u = Math.sin(ang) * 23.4,
      tt = 64 + Math.cos(ang) * 23.4;
    body = pose("floor");
    arm = [pose("floor", "floorA"), pose("floor", "floorB")];
    lakeside.place([u, tt], lakeside.height(u, tt) + 0.1, spot);
    // facing the fountain
    const c = lakeside.place([0, 64], 0, new T.Vector3());
    seat(body, spot, Math.atan2(c.x - spot.x, c.z - spot.z));
  }
  if (body) set(body);

  // ---- the toy follows his right hand, standing up and turned the way it moves, leaning into it
  const was = new T.Vector3(),
    way = new T.Vector3(0, 0, 1),
    look = new T.Matrix4(),
    upright = new T.Vector3(),
    ahead = new T.Vector3(),
    side = new T.Vector3(),
    fwd = new T.Vector3();
  const fly = (dt) => {
    rig.updateMatrixWorld(true);
    hand.getWorldPosition(a);
    // held a hand's breadth beyond the wrist, along the forearm
    hand.parent.getWorldPosition(b);
    a.add(b.subVectors(a, b).normalize().multiplyScalar(0.07));
    fwd.set(0, 0, 1).applyQuaternion(rig.quaternion);
    if (dt > 0) {
      b.subVectors(a, was).divideScalar(dt);
      // standing still in the hand it faces ahead of him; on the move, the way it goes
      const v = b.length();
      b.multiplyScalar(1 / Math.max(v, 1e-4))
        .lerp(fwd, clamp(1 - v / 0.6, 0, 1))
        .normalize();
      way.lerp(b, 1 - Math.exp(-dt * 6)).normalize();
    }
    was.copy(a);
    // facing the way it goes across the ground, and leaning a little that way
    ahead.set(way.x, 0, way.z);
    if (ahead.lengthSq() < 1e-4) ahead.set(fwd.x, 0, fwd.z);
    ahead.normalize();
    upright.set(0, 1, 0).addScaledVector(way, 0.35).normalize();
    side.crossVectors(upright, ahead).normalize();
    ahead.crossVectors(side, upright);
    flier.quaternion.setFromRotationMatrix(
      look.makeBasis(side, upright, ahead),
    );
    flier.position.copy(a);
  };

  return {
    where,
    rig,
    skip: [],
    /** Every frame: the eye, seconds since the last frame, and whether things keep still. */
    update(camera, dt, quiet) {
      still = quiet;
      const near =
        Math.hypot(
          camera.position.x - rig.position.x,
          camera.position.z - rig.position.z,
        ) < FAR;
      rig.visible = flier.visible = near;
      if (!near) return;
      const go = still ? 0 : dt;
      t += go;
      if (run) {
        // round an ellipse 7 m by 5 m at an easy run
        const r = run;
        r.th += (go * r.dir * 2.1) / 3;
        const x = r.cx + 3.5 * Math.cos(r.th),
          z = r.cz + 2.5 * Math.sin(r.th);
        turn(
          Math.atan2(
            -3.5 * Math.sin(r.th) * r.dir,
            2.5 * Math.cos(r.th) * r.dir,
          ),
        );
        rig.position.set(x, GROUND, z);
        r.m.timeScale = 2.1 / 2.3;
        r.m.update(go);
        held = 0.5 + 0.5 * Math.sin(t * 1.7);
        mix(arm[0], arm[1], held);
      } else {
        // the toy swings between the two ends of its move, never in step with anything else
        const w = 0.5 + 0.5 * Math.sin(t * 1.25) * Math.cos(t * 0.37);
        mix(arm[0], arm[1], w);
        if (legs) mix(legs[0], legs[1], 0.5 + 0.5 * Math.sin(t * 3.4));
      }
      fly(go);
    },
  };
}
