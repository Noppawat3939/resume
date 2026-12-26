// Water monitors, now and then and by day only: one walks across the track just before the S bridge, another swims in the pond under
// the bridge while a few people watch from the rail and one of them films it. Each lizard is one sphere, instanced and stretched into
// 40 pieces (spine, legs, eyes, tongue), so there is nothing to download.
import * as T from "three";
import { LEAD, at, clamp, dy, half, hd, ss } from "./path.js";

const CROSS = 105.5; // metres from the MRT exit where the lizard crosses the track, at the foot of the S bridge
const SWIM = [108, 182]; // where the swimmer and its watchers can be seen from
const [OX, OZ] = (([x, z]) => [x, z + 100])(at(100 - LEAD)); // front.js counts x and n from here
// the swimmer's loop: a figure of eight between the two decks of the S bridge, clear of the piers and trees by more than a metre
const LOOP = (th) => [13 + 7 * Math.sin(th), 123.8 + 1.9 * Math.sin(2 * th)];
const LOOP_D = (th) => [7 * Math.cos(th), 3.8 * Math.cos(2 * th)];
// people at the rail: metres along the route and which look of the crowd they wear; the last one films
const WATCH = [
  [126.4, 3],
  [127.2, 2],
  [129.3, 4],
];

// points along the spine, snout (0) to tail tip (1), closer together at the head
const N = 24;
const TS = Array.from({ length: N }, (_, i) => {
  const u = i / (N - 1);
  return u * (0.65 + 0.35 * u);
});
const PIECES = N - 1 + 2 + 3 + 12; // spine, eyes, tongue, legs
// half width and half height of the body at a point, as parts of the length: pointed snout, thick body, a tail taller than it is wide
const prof = (t) => {
  if (t < 0.1) {
    const k = Math.sqrt(t / 0.1);
    return [0.011 + 0.026 * k, 0.009 + 0.02 * k];
  }
  if (t < 0.17) return [0.034, 0.028];
  if (t < 0.46) {
    const k = Math.sin(((t - 0.17) / 0.29) * Math.PI);
    return [0.036 + 0.024 * k, 0.03 + 0.016 * k];
  }
  const k = (t - 0.46) / 0.54;
  return [0.036 * (1 - k) ** 1.4 + 0.003, 0.032 * (1 - k) ** 1.1 + 0.004];
};
const LEGS = [
  [0.19, 1, 0],
  [0.19, -1, Math.PI],
  [0.43, 1, Math.PI],
  [0.43, -1, 0],
].map(([t, q, off]) => [
  t,
  q,
  off,
  TS.reduce((b, v, i) => (Math.abs(v - t) < Math.abs(TS[b] - t) ? i : b), 0),
]);
const rr = (a, b) => a + Math.random() * (b - a);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

const _m = new T.Matrix4(),
  _q = new T.Quaternion(),
  _p = new T.Vector3(),
  _s = new T.Vector3(),
  _d = new T.Vector3(),
  _a = new T.Vector3(),
  _b = new T.Vector3(),
  _c = new T.Vector3(),
  _e = new T.Vector3(),
  _f = new T.Vector3(),
  ONE = new T.Quaternion(),
  X = new T.Vector3(1, 0, 0),
  UP = new T.Vector3(0, 1, 0),
  HIDE = new T.Matrix4().makeScale(0, 0, 0);
const pts = Array.from({ length: N }, () => new T.Vector3());
let piece = 0;
// one stretched sphere from a to b, in the lizard's own units (its length is 1)
const blob = (mesh, a, b, w, h, grow) => {
  _d.subVectors(a, b);
  const len = _d.length() || 1e-4;
  _p.addVectors(a, b).multiplyScalar(0.5);
  _q.setFromUnitVectors(X, _d.multiplyScalar(1 / len));
  _s.set(Math.max(len * 0.5 * grow, w * 0.6), h, w);
  mesh.setMatrixAt(piece++, _m.compose(_p, _q, _s));
};

/** Pose a lizard: ph is where it is in its stride, base(t, v) where the spine would lie without the sway. */
function pose(mesh, ph, swim, tongue, base) {
  piece = 0;
  const A = swim ? 0.03 : 0.026,
    B = swim ? 0.1 : 0.05;
  for (let i = 0; i < N; i++) {
    const t = TS[i],
      h = prof(t)[1],
      p = pts[i];
    base(t, p);
    p.z +=
      A * Math.sin(ph - 5.6 * t) * ss(0.08, 0.3, t) +
      (t > 0.4 ? B * Math.sin(ph - 8.2 * t) * ((t - 0.4) / 0.6) ** 1.6 : 0);
    // walking it holds its belly and head up and lets the tail drag; swimming only the head and the ridge of the back show
    p.y = swim
      ? t < 0.11
        ? 0.3 * h
        : -0.25 * h - Math.max(0, t - 0.5) * 0.12
      : h + (t < 0.12 ? 0.03 : 0.022 * (1 - ss(0.5, 0.78, t)));
  }
  for (let i = 0; i < N - 1; i++) {
    const [w, h] = prof((TS[i] + TS[i + 1]) / 2);
    blob(mesh, pts[i], pts[i + 1], w, h, i < 3 ? 1.6 : 2.2);
  }
  const [ew, eh] = prof(TS[2]);
  for (const q of [-1, 1]) {
    _p.set(pts[2].x, pts[2].y + eh * 0.45, pts[2].z + q * ew * 0.82);
    mesh.setMatrixAt(piece++, _m.compose(_p, ONE, _s.setScalar(0.0065)));
  }
  // the forked tongue, out and back in a blink
  if (tongue > 0.05) {
    const l1 = 0.045 * tongue,
      l2 = 0.03 * tongue;
    _a.copy(pts[0]).add(_c.set(0.003, -0.005, 0));
    _b.copy(_a).add(_c.set(l1, 0, 0));
    blob(mesh, _b, _a, 0.0035, 0.0025, 1);
    for (const q of [-1, 1]) {
      _c.set(l2 * 0.94, 0, q * l2 * 0.34).add(_b);
      blob(mesh, _c, _b, 0.0022, 0.0018, 1);
    }
  } else for (let i = 0; i < 3; i++) mesh.setMatrixAt(piece++, HIDE);
  // legs in diagonal pairs; swimming they lie back along the body
  for (const [t, q, off, i] of LEGS) {
    const [w, h] = prof(t),
      sh = pts[i];
    _a.set(sh.x, sh.y - h * 0.25, sh.z + q * w * 0.8);
    if (swim) {
      _c.set(sh.x - 0.085, _a.y - 0.01, _a.z + q * 0.02);
      _b.addVectors(_a, _c)
        .multiplyScalar(0.5)
        .add(_d.set(0, 0.005, q * 0.02));
    } else {
      const c = ((((ph + off) / (2 * Math.PI)) % 1) + 1) % 1,
        step = c < 0.65,
        fx = step
          ? 0.08 - (0.16 * c) / 0.65
          : -0.08 + (0.16 * (c - 0.65)) / 0.35,
        lift = step ? 0 : Math.sin((Math.PI * (c - 0.65)) / 0.35) * 0.03;
      _c.set(
        sh.x + fx + (t < 0.3 ? 0.01 : -0.01),
        0.006 + lift,
        sh.z + q * (w + 0.07),
      );
      _b.addVectors(_a, _c)
        .multiplyScalar(0.5)
        .add(_d.set(0, 0.035, q * 0.03));
    }
    blob(mesh, _a, _b, 0.017, 0.017, 1.3);
    blob(mesh, _b, _c, 0.013, 0.013, 1.25);
    _e.set(0.022, 0, q * 0.006).add(_c);
    _f.set(-0.008, 0, 0).add(_c);
    blob(mesh, _e, _f, 0.016, 0.006, 1.2);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

// a point beside the route, in world space
const spot = (s, lat, y, v = new T.Vector3()) => {
  const [x, z] = at(s),
    a = hd(s);
  return v.set(x + lat * Math.cos(a), y, z - lat * Math.sin(a));
};

/** Turn a bone so that the direction from it to its child, `from`, points along `to` (both in world space). */
const _wq = new T.Quaternion(),
  _pq = new T.Quaternion(),
  _dq = new T.Quaternion();
const aim = (bone, from, to) => {
  _dq.setFromUnitVectors(from.normalize(), to.normalize());
  bone.getWorldQuaternion(_wq);
  bone.parent.getWorldQuaternion(_pq);
  bone.quaternion.copy(_pq.invert().multiply(_dq).multiply(_wq));
  bone.updateMatrixWorld(true);
};
const _A = new T.Vector3(),
  _B = new T.Vector3(),
  _C = new T.Vector3(),
  _E = new T.Vector3(),
  _D = new T.Vector3(),
  _P = new T.Vector3();
/** Two-bone reach: the hand goes to `target`, the elbow bends toward `pole`. */
function reach(up, fore, hand, target, pole) {
  up.getWorldPosition(_A);
  fore.getWorldPosition(_B);
  hand.getWorldPosition(_C);
  const l1 = _A.distanceTo(_B),
    l2 = _B.distanceTo(_C),
    d = clamp(
      _A.distanceTo(target),
      Math.abs(l1 - l2) + 1e-3,
      (l1 + l2) * 0.999,
    );
  _D.subVectors(target, _A).normalize();
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d),
    h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  _P.copy(pole).addScaledVector(_D, -pole.dot(_D)).normalize();
  _E.copy(_A).addScaledVector(_D, x).addScaledVector(_P, h);
  aim(up, _B.sub(_A), _P.copy(_E).sub(_A));
  fore.getWorldPosition(_B);
  hand.getWorldPosition(_C);
  _E.copy(_A).addScaledVector(_D, d);
  aim(fore, _C.sub(_B), _E.sub(_B));
}

export function buildMonitors({
  scene,
  std,
  cloneRig,
  looks,
  dress,
  LOOKS,
  SETS,
  clips,
}) {
  // dark olive skin with rows of yellow spots, bands on the tail and a pale belly; eyes and tongue keep their own colour
  const skin = std(
    { color: 0xffffff, roughness: 0.58 },
    {
      key: "monitor",
      vhead: "attribute float aK;varying float vK,vUp;varying vec3 vLoc;",
      vbody:
        "vK=aK;vLoc=(instanceMatrix*vec4(position,1.)).xyz;vUp=normalize(mat3(instanceMatrix)*normal).y;",
      fhead: "varying float vK,vUp;varying vec3 vLoc;",
      color:
        "if(vK>.5){vec3 c=diffuseColor.rgb;float band=.5+.5*sin(vLoc.x*58.);float n=vns(vec2(vLoc.x*110.,vLoc.z*170.+vLoc.y*120.));float sp=smoothstep(.62,.74,n*.75+band*.32);float tl=step(vLoc.x,-.55)*smoothstep(.3,.7,fract(vLoc.x*13.));c=mix(c,vec3(.76,.66,.3),max(sp*.8,tl*.5));c=mix(c,vec3(.5,.46,.3),smoothstep(0.,-.5,vUp)*.8);diffuseColor.rgb=c;}",
    },
  );
  const geo = new T.SphereGeometry(1, 10, 7);
  const kind = new Float32Array(PIECES).fill(1);
  kind.fill(0, N - 1, N + 4);
  geo.setAttribute("aK", new T.InstancedBufferAttribute(kind, 1));
  const lizard = () => {
    const mesh = new T.InstancedMesh(geo, skin, PIECES);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.receiveShadow = true;
    mesh.userData.noMirror = true;
    const c = new T.Color();
    for (let i = 0; i < PIECES; i++)
      mesh.setColorAt(
        i,
        c.set(
          i < N - 1
            ? 0x4a4b3e
            : i < N + 1
              ? 0x0b0b09
              : i < N + 4
                ? 0xb5738f
                : 0x303128,
        ),
      );
    scene.add(mesh);
    return mesh;
  };
  const walker = lizard(),
    swimmer = lizard();
  walker.castShadow = true;

  // the V of ripples the swimmer pushes ahead of itself, fading behind the tail
  const wake = new T.Mesh(
    new T.PlaneGeometry(3, 1.6).rotateX(-Math.PI / 2).translate(-1.4, 0, 0),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader:
        "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 vUv;uniform float uTime;void main(){float d=(1.-vUv.x)*3.,l=abs(vUv.y-.5)*1.6;float arm=exp(-pow((l-.34*max(d-.12,0.))/(.035+.035*d),2.));float mid=exp(-pow(l/(.03+.05*d),2.))*.45;float f=smoothstep(.02,.14,d)*(1.-smoothstep(.8,2.4,d));float a=(arm*(.8+.2*sin(d*26.-uTime*6.))+mid*(.75+.25*sin(d*19.-uTime*5.)))*f*.2;gl_FragColor=vec4(.86,.9,.88,a);}",
    }),
  );
  wake.frustumCulled = false;
  wake.visible = false;
  wake.renderOrder = 3;
  wake.userData.noMirror = true;
  scene.add(wake);

  // the watchers: runners from the crowd, standing at the rail on the pond side
  const pond = new T.Vector3(OX + 13, 0, OZ - 123.8);
  const watchers = WATCH.map(([m, li], i) => {
    const L = LOOKS[li],
      S = SETS[L.s],
      body = cloneRig(looks[li]);
    dress(body, L);
    body.scale.setScalar((S.tall / S.h) * (i === 1 ? 0.95 : 0.98));
    const g = new T.Group();
    g.add(body);
    g.visible = false;
    scene.add(g);
    const mx = new T.AnimationMixer(body),
      a = mx.clipAction(clips.idle);
    a.play();
    a.time = Math.random() * a.getClip().duration;
    const s = m - LEAD,
      norm = spot(s, 1, 0).sub(spot(s, 0, 0)),
      side =
        Math.sign(
          pond
            .clone()
            .sub(spot(s, 0, 0))
            .dot(norm),
        ) || -1,
      lat = side * (half(s) - 0.42),
      bone = (n) => body.getObjectByName(n);
    return {
      g,
      mx,
      s,
      lat,
      pos: spot(s, lat, dy(s)),
      out: Math.atan2(norm.x * side, norm.z * side),
      yaw: null,
      arm:
        i === WATCH.length - 1
          ? [
              "Bip01_R_UpperArm",
              "Bip01_R_Forearm",
              "Bip01_R_Hand",
              "Bip01_Head",
            ].map(bone)
          : null,
    };
  });
  const phone = new T.Group();
  {
    const shell = new T.Mesh(
      new T.BoxGeometry(0.074, 0.152, 0.009),
      std(
        { color: 0x1c1d21, roughness: 0.35, metalness: 0.4 },
        { key: "phone" },
      ),
    );
    // the screen looks back at whoever holds it: the phone's +z points at the lizard
    const screen = new T.Mesh(
      new T.PlaneGeometry(0.066, 0.142)
        .rotateY(Math.PI)
        .translate(0, 0, -0.0047),
      new T.MeshBasicMaterial({ color: 0x6f9aa0 }),
    );
    for (const o of [shell, screen]) {
      o.frustumCulled = false;
      phone.add(o);
    }
    phone.visible = false;
    phone.userData.noMirror = true;
    scene.add(phone);
  }
  const filmer = watchers.find((w) => w.arm && w.arm.every(Boolean));

  const SX = CROSS - LEAD,
    EDGE = half(SX),
    Y = dy(SX) - 0.02;
  const cross = { on: false, armed: true },
    swim = { on: false, armed: true, th: 0, ph: 0, L: 1.8, flick: 0, next: 1 },
    bits = [],
    spare = Array.from({ length: 12 }, () => ({ s: 0, lat: 0, v: 0, gap: 0 })),
    head = new T.Vector3(),
    tmp = new T.Vector3(),
    out = { bits, blocked: false, warm: false };
  let time = 0;

  // sizes from 0.8 to 2 m, more of them big
  const start = (
    L = 0.8 + 1.2 * Math.sqrt(Math.random()),
    side = Math.random() < 0.7 ? -1 : 1,
    at0,
  ) =>
    Object.assign(cross, {
      on: true,
      L,
      big: L > 1.4,
      side,
      dir: -side,
      u: 0.55 + 0.25 * L,
      head: at0 ?? side * (EDGE + 0.6),
      dist: 0,
      flick: 0,
      next: rr(0.4, 1.2),
      jolted: false,
      waited: 0,
    });
  // the lizard has yet to clear `lat`, and its head is within `room` of it
  const ahead = (lat, room) =>
    cross.on &&
    cross.dir * (cross.head - cross.dir * cross.L - lat) < 0.7 &&
    cross.dir * (cross.head - lat) > -room;
  const tongue = (o, dt) => {
    o.flick += dt;
    if (o.flick < 0.38) return Math.sin((Math.PI * o.flick) / 0.38) ** 0.6;
    if (o.flick > o.next) {
      o.flick = 0;
      o.next = rr(1.1, 2.6);
    }
    return 0;
  };
  const walkBase = (t, v) => v.set(-t, 0, 0);
  const swimBase = (t, v) => {
    const [dx, dn] = LOOP_D(swim.th),
      [x, n] = LOOP(swim.th - (t * swim.L) / Math.hypot(dx, dn));
    return swimmer.worldToLocal(v.set(OX + x, 0, OZ - n)).setY(0);
  };

  /** Move both eggs on by dt. Returns the extra things runners steer round. */
  out.update = (s, v, dt, still, night, messi, self, tall) => {
    bits.length = 0;
    out.blocked = false;
    time += dt;
    const m = s + LEAD,
      off = still || night;
    if (self.jolt) self.jolt *= Math.exp(-dt * 2.4);
    if (out.warm) {
      // drawn once, anywhere, while the route is rehearsed so their shaders are ready
      walker.position.set(0, -50, 0);
      pose(walker, 0, false, 1, walkBase);
      swimmer.position.set(0, -50, 0);
      pose(swimmer, 0, true, 1, walkBase);
      walker.visible = swimmer.visible = wake.visible = phone.visible = true;
      watchers.forEach((w) => (w.g.visible = true));
      return bits;
    }

    // ---- across the track
    if (!cross.on) {
      if (m < CROSS - 45 || m > CROSS + 40) cross.armed = true;
      if (
        cross.armed &&
        !off &&
        !messi &&
        v > 0.3 &&
        m > CROSS - 32 &&
        m < CROSS - 20
      ) {
        cross.armed = false;
        if (Math.random() < 0.5) start();
      }
    }
    if (cross.on && (off || m > CROSS + 40 || m < CROSS - 70)) cross.on = false;
    if (cross.on) {
      const c = cross;
      c.head += c.dir * c.u * dt;
      c.dist += c.u * dt;
      if (c.dir * (c.head - c.dir * c.L) > EDGE + 1.4) c.on = false;
    }
    walker.visible = cross.on && m > CROSS - 75 && m < CROSS + 8;
    if (walker.visible) {
      const c = cross,
        a = hd(SX);
      spot(SX, c.head, Y, walker.position);
      walker.rotation.set(
        0,
        Math.atan2(c.dir * Math.sin(a), c.dir * Math.cos(a)),
        0,
      );
      walker.scale.setScalar(c.L);
      pose(
        walker,
        (2 * Math.PI * c.dist) / (c.L * 0.246),
        false,
        tongue(c, dt),
        walkBase,
      );
      // where it is on the track, for everyone who has to go round it
      const n = Math.max(2, Math.ceil((c.L * 0.85) / 0.4) + 1);
      for (let i = 0; i < n && i < spare.length; i++) {
        const lat = c.head - c.dir * c.L * 0.85 * (i / (n - 1));
        if (Math.abs(lat) > EDGE + 0.5) continue;
        bits.push(
          Object.assign(spare[i], { s: SX, lat, v: 0, gap: 0.55 + 0.1 * c.L }),
        );
      }
      // the runner flinches once on seeing it, and Auto-run waits until it has gone by. It stops far enough back for the lizard to
      // show above the words at the bottom of the screen, which on a phone means further back
      const d = SX - s,
        far = tall ? 18.5 : 12.5;
      if (
        !c.jolted &&
        v > 0.2 &&
        d > 0.8 &&
        d < far + 0.5 &&
        Math.abs(c.head) < EDGE + 0.4 &&
        ahead(self.lat, 3.2)
      ) {
        c.jolted = true;
        self.jolt = 1;
      }
      if (d > 1.2 && d < far && ahead(self.lat, 99) && c.waited < 12) {
        out.blocked = true;
        c.waited += dt;
      }
    }

    // ---- in the pond
    if (!swim.on) {
      if (m < SWIM[0] - 15 || m > SWIM[1] + 20) swim.armed = true;
      if (
        swim.armed &&
        !off &&
        !messi &&
        v > 0.3 &&
        m > SWIM[0] - 15 &&
        m < SWIM[0]
      ) {
        swim.armed = false;
        if (Math.random() < 0.5)
          Object.assign(swim, {
            on: true,
            th: rr(0, 2 * Math.PI),
            L: rr(1.4, 2),
            flick: 0,
          });
      }
    }
    if (swim.on && (off || m < SWIM[0] - 20 || m > SWIM[1] + 25))
      swim.on = false;
    const seen = swim.on && m > SWIM[0] - 8 && m < SWIM[1];
    swimmer.visible = wake.visible = seen;
    watchers.forEach((w) => (w.g.visible = seen && Math.abs(w.s - s) < 70));
    phone.visible = !!filmer && filmer.g.visible;
    if (swim.on) {
      const [dx, dn] = LOOP_D(swim.th);
      swim.th += (dt * 0.32) / Math.hypot(dx, dn);
      swim.ph += dt * 2 * Math.PI * 0.9;
    }
    if (seen) {
      const [x, n] = LOOP(swim.th),
        [dx, dn] = LOOP_D(swim.th),
        yaw = Math.atan2(dn, dx);
      swimmer.position.set(OX + x, 0, OZ - n);
      swimmer.rotation.set(0, yaw, 0);
      swimmer.scale.setScalar(swim.L);
      swimmer.updateMatrixWorld();
      pose(swimmer, swim.ph, true, tongue(swim, dt), swimBase);
      wake.position.set(OX + x, 0.012, OZ - n);
      wake.rotation.set(0, yaw, 0);
      wake.scale.setScalar(swim.L);
      wake.material.uniforms.uTime.value = time;
      head.set(0.05, 0.02, 0).applyMatrix4(swimmer.matrixWorld);
      for (const w of watchers) {
        if (!w.g.visible) continue;
        w.g.position.copy(w.pos);
        tmp.subVectors(head, w.pos);
        const to =
          w.out + clamp(wrap(Math.atan2(tmp.x, tmp.z) - w.out), -1.1, 1.1);
        w.yaw =
          w.yaw === null
            ? to
            : w.yaw + wrap(to - w.yaw) * (1 - Math.exp(-dt * 2));
        w.g.rotation.set(0, w.yaw, 0);
        w.mx.update(dt);
        bits.push({ s: w.s, lat: w.lat, v: 0, gap: 0.7 });
      }
      if (phone.visible) film(filmer, head);
    }
    return bits;
  };

  // the right arm holds the phone up in front of the face, pointed at the lizard
  const H = new T.Vector3(),
    G = new T.Vector3(),
    F = new T.Vector3(),
    R = new T.Vector3(),
    goal = new T.Vector3(),
    pole = new T.Vector3();
  function film(w, target) {
    const [up, fore, hand, top] = w.arm;
    w.g.updateMatrixWorld(true);
    top.getWorldPosition(H);
    G.subVectors(target, H).normalize();
    F.set(G.x, 0, G.z).normalize();
    R.crossVectors(F, UP);
    goal.copy(H).addScaledVector(G, 0.34).addScaledVector(R, 0.06);
    goal.y -= 0.07;
    pole.copy(R).multiplyScalar(0.8);
    pole.y -= 1;
    reach(up, fore, hand, goal, pole);
    hand.getWorldPosition(_a);
    fore.getWorldPosition(_b);
    phone.position
      .copy(_a)
      .addScaledVector(_c.subVectors(_a, _b).normalize(), 0.075);
    phone.lookAt(target);
  }

  /** Runners in the crowd: a big lizard makes them stop and step back, a small one makes them slow and go round. */
  out.pace = (k, dt) => {
    let want = 1;
    if (cross.on && k.v) {
      const d = (SX - k.q) * k.dir;
      if (d > 0.6 && d < 8 && ahead(k.lat, 2.2)) {
        if (cross.big) {
          // slow to a stop a step away, then take half a step back and wait
          if ((k.go ?? 1) < 0.08) k.held = true;
          want = k.held ? 0 : clamp((d - 1.2) / 3, 0, 1);
          if (k.held && d < 1.6) k.q -= k.dir * Math.min(0.45 * dt, 1.6 - d);
        } else want = 0.55 + 0.45 * clamp((d - 2.5) / 4, 0, 1);
      } else k.held = false;
    } else k.held = false;
    const go = k.go ?? 1;
    k.go = go + (want - go) * (1 - Math.exp(-dt * (want < go ? 5 : 2)));
    const hold = clamp(1 - k.go / 0.35, 0, 1);
    if (hold > 0 && !k.ai) {
      k.ai = k.m.clipAction(clips.idle);
      k.ts = k.a.timeScale;
    }
    if (k.ai) {
      if (hold > 0 && !k.ai.isRunning()) k.ai.play();
      k.ai.setEffectiveWeight(hold);
      k.a.setEffectiveWeight(1 - hold);
      k.a.timeScale = k.ts * Math.max(k.go, 0.4);
      if (!hold && k.go > 0.99) {
        k.ai.stop();
        k.a.setEffectiveWeight(1);
        k.a.timeScale = k.ts;
      }
    }
    return k.go;
  };
  /** Messi stays away while either lizard is about. */
  out.busy = () => cross.on || swim.on;
  // the lizards, wake and phone are marked noMirror; the watchers are hidden from the water like the crowd
  out.skip = watchers.map((w) => w.g);
  /** For tests: start an egg now. */
  out.force = (what, L, side, at0) => {
    if (what === "swim")
      Object.assign(swim, {
        on: true,
        armed: false,
        th: at0 ?? 0,
        L: L || 1.8,
      });
    else start(L, side, at0);
  };
  out.cross = cross;
  out.swim = swim;
  return out;
}
