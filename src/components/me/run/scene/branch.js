// The paths at the first zebra crossing of the Benjakitti track, as in photographs of the real place: on the right a paved plaza
// beside the track where people leave their bicycles, and a concrete path leading off it; on the left a concrete path that sweeps
// back round a lawn. The run itself stays on the track; now and then a runner overtakes and turns off into the side path, or comes
// out of it and joins the track. Here x and z are world metres; the track runs down -z at x = 0.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { clamp } from "./path.js";

export const JUNCTION = 263.2; // s of the crossing
const EDGE = 2.9, // half the width of the track
  WIDE = 1.2, // half the width of the side path
  CURL = 1.8, // radius of its corners where it meets the track
  BEND = 6, // it heads a little ahead as it goes: this many metres for every 30 out
  OUT = 120, // where it is drawn to
  // the plaza: to 10 m ahead of the crossing, its outer edge slanting from x0 out to x1 where it meets the path
  PLAZA = { far: -273, x0: 5.2, x1: 7.2 },
  LEFT = { back: 6, ease: 7, wide: 0.85, curl: 2, out: 95 }; // the path on the left: it sweeps back this far, so quickly
const f = (v) => v.toFixed(3);

/** z of the middle of the side path, x metres right of the track's middle */
const mid = (x) =>
  -JUNCTION - BEND * (Math.sqrt(1 + ((x - EDGE) / 30) ** 2) - 1);
const lean = (x) => {
  const q = (x - EDGE) / 30;
  return (BEND / 30) * (q / Math.sqrt(1 + q * q));
};
/** half the width of the paving at x, measured along z: wider at the mouth, where the corners curve round */
const mouth = (x) => {
  const d = Math.max(0, x - EDGE);
  return (
    WIDE * Math.hypot(1, lean(x)) +
    (d < CURL
      ? CURL - Math.sqrt(Math.max(0, CURL * CURL - (CURL - d) ** 2))
      : 0)
  );
};
/** z of the plaza's ahead edge at x: straight across to x0, then slanting in to meet the path at x1 */
const plazaZ = (x) => {
  const t = clamp((x - PLAZA.x0) / (PLAZA.x1 - PLAZA.x0), 0, 1);
  return PLAZA.far + (mid(PLAZA.x1) - mouth(PLAZA.x1) - PLAZA.far) * t;
};
/** On the side path or the plaza, with `more` metres to spare. */
export const onBranch = (x, z, more = 0) =>
  x > EDGE - more &&
  x < OUT + more &&
  (Math.abs(z - mid(x)) < mouth(x) + more ||
    (x < PLAZA.x1 + more && z > plazaZ(x) - more && z < -JUNCTION + more));

/** The path on the left: z of its middle, and half its width measured along z, at x (negative) */
const leftD = (x) => Math.max(0, -x - EDGE);
const leftZ = (x) =>
  -JUNCTION + LEFT.back * (1 - Math.exp(-leftD(x) / LEFT.ease));
const leftW = (x) => {
  const d = leftD(x),
    sl = (LEFT.back / LEFT.ease) * Math.exp(-d / LEFT.ease);
  return (
    LEFT.wide * Math.hypot(1, sl) +
    (d < LEFT.curl
      ? LEFT.curl -
        Math.sqrt(Math.max(0, LEFT.curl ** 2 - (LEFT.curl - d) ** 2))
      : 0)
  );
};
/** On the path on the left, with `more` metres to spare. */
export const onLeft = (x, z, more = 0) =>
  x < -EDGE + more &&
  x > -LEFT.out - more &&
  Math.abs(z - leftZ(x)) < leftW(x) + more;
/** For the grass shader (c: the spot, ax = abs(c.x), m goes to 0 on the paving): no grass on the path on the left. */
export const LEFT_MASK = `{float d=max(-c.x-${f(EDGE)},0.),e=exp(-d/${f(LEFT.ease)}),sl=${f(LEFT.back / LEFT.ease)}*e,zc=${f(-JUNCTION)}+${f(LEFT.back)}*(1.-e),fw=${f(LEFT.wide)}*sqrt(1.+sl*sl)+(d<${f(LEFT.curl)}?${f(LEFT.curl)}-sqrt(max(0.,${f(LEFT.curl ** 2)}-(${f(LEFT.curl)}-d)*(${f(LEFT.curl)}-d))):0.);m*=max(step(fw+.13,abs(c.y-zc)),step(${f(-EDGE)},c.x)+step(${f(LEFT.out)},-c.x));}`;
/** For the grass shader: c is the spot, m goes to 0 on the paving. */
export const BRANCH_MASK = `{float bd=c.x-${f(EDGE)},bq=bd/30.,bs=sqrt(1.+bq*bq),bz=${f(-JUNCTION)}-${f(BEND)}*(bs-1.),bl=${f(BEND / 30)}*bq/bs,bc=max(bd,0.);
float bw=${f(WIDE)}*sqrt(1.+bl*bl)+(bc<${f(CURL)}?${f(CURL)}-sqrt(max(0.,${f(CURL * CURL)}-(${f(CURL)}-bc)*(${f(CURL)}-bc))):0.);
m*=1.-step(0.,bd)*step(c.x,${f(OUT)})*step(abs(c.y-bz),bw+.15);
float pz=${f(PLAZA.far)}+${f(mid(PLAZA.x1) - mouth(PLAZA.x1) - PLAZA.far)}*clamp((c.x-${f(PLAZA.x0)})/${f(PLAZA.x1 - PLAZA.x0)},0.,1.);m*=1.-step(0.,bd)*step(c.x,${f(PLAZA.x1 + 0.15)})*step(pz-.15,c.y)*step(c.y,${f(-JUNCTION)});}`;

/**
 * The paving on both sides (and `extra` paths in the same concrete, all one draw), a station of shared bicycles, the lamps,
 * a bench, a bollard and a sign at the mouth of the path on the left, and stakes for young trees (put by the scene: "stake").
 */
export function buildBranchPath({
  tex,
  std,
  pool,
  put,
  plain,
  W,
  join,
  bar,
  steelDark,
  extra = [],
}) {
  const Y = 0.37;
  const pos = [],
    uv = [],
    idx = [];
  // slices across the path, closer together round the corners; the plaza is the ahead side of the first few
  const xs = [PLAZA.x0, PLAZA.x1];
  for (let x = EDGE - 0.3; x < EDGE + CURL; x += 0.25) xs.push(x);
  for (let x = EDGE + CURL; x <= OUT; x += 1.5) xs.push(x);
  xs.sort((a, b) => a - b);
  let run = 0,
    last = xs[0];
  const slice = (x, ahead) => {
    run += Math.hypot(x - last, mid(x) - mid(last));
    last = x;
    const c = mid(x),
      w = mouth(x),
      k = 1 / Math.hypot(1, lean(x)),
      n = pos.length / 3;
    [ahead, c + w].forEach((z) => {
      pos.push(x, Y, z);
      uv.push((z - c) * k * 0.25, run * 0.25);
    });
    if (n) idx.push(n - 2, n - 1, n, n - 1, n + 1, n);
  };
  for (const x of xs)
    slice(
      x,
      x <= PLAZA.x1
        ? Math.min(plazaZ(x), mid(x) - mouth(x))
        : mid(x) - mouth(x),
    );
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute(
    "normal",
    new T.Float32BufferAttribute(
      pos.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  g.setIndex(idx);
  // the path on the left, slices along x in the same order so its faces point up too
  const lp = [],
    lu = [],
    li = [];
  {
    const lx = [];
    for (let x = -LEFT.out; x < -EDGE - LEFT.curl; x += 1.5) lx.push(x);
    for (let x = -EDGE - LEFT.curl; x <= -EDGE + 0.3; x += 0.25) lx.push(x);
    let r = 0,
      px = lx[0];
    lx.forEach((x, i) => {
      r += Math.hypot(x - px, leftZ(x) - leftZ(px));
      px = x;
      const c = leftZ(x),
        w = leftW(x);
      [c - w, c + w].forEach((z) => {
        lp.push(x, Y, z);
        lu.push((z - c) * 0.25, r * 0.25);
      });
      const n = i * 2;
      if (i) li.push(n - 2, n - 1, n, n - 1, n + 1, n);
    });
  }
  const left = new T.BufferGeometry();
  left.setAttribute("position", new T.Float32BufferAttribute(lp, 3));
  left.setAttribute("uv", new T.Float32BufferAttribute(lu, 2));
  left.setAttribute(
    "normal",
    new T.Float32BufferAttribute(
      lp.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  left.setIndex(li);
  plain(
    mergeGeometries([g, left, ...extra]),
    std(
      {
        map: tex.pla_d,
        normalMap: tex.pla_n,
        color: 0xd2cfc6,
        roughness: 0.88,
      },
      {
        key: "branch",
        // light concrete in slabs three metres long, worn darker here and there;
        // the plaza is laid in pale grey-beige pavers, 60 by 30 cm in a running bond
        color: `{vec2 q=vMapUv*4.;float av=fwidth(q.y)+.004,far=1.-smoothstep(.06,.3,av);vec3 c=diffuseColor.rgb;c*=.9+.14*vns(vGW.xz*.5)+.07*vns(vGW.xz*3.7);c=mix(c,c*vec3(.82,.81,.77),smoothstep(.55,.8,vns(vGW.xz*.35+5.))*.55);float d=abs(fract(q.y/3.+.5)-.5)*3.;c*=1.-.38*(1.-smoothstep(.012,.012+av,d))*far;
        if(vGW.x>${f(EDGE - 0.4)}&&vGW.x<${f(PLAZA.x1)}&&vGW.z>${f(PLAZA.far - 1)}&&vGW.z<${f(-JUNCTION + 4)}){vec2 p=vec2(-vGW.z/.6,vGW.x/.3);p.x+=.5*mod(floor(p.y),2.);vec2 id=floor(p),fr=fract(p),pw=fwidth(p)+.002;float fd=1.-smoothstep(.06,.3,max(pw.x,pw.y));float gr=max(1.-smoothstep(.02,.02+pw.x*1.5,min(fr.x,1.-fr.x)),1.-smoothstep(.04,.04+pw.y*1.5,min(fr.y,1.-fr.y)));vec3 t=vec3(.8,.77,.7)*(.88+.18*hsh(id))*(.9+.14*vns(vGW.xz*.6));t=mix(t,t*vec3(.8,.79,.75),smoothstep(.55,.8,vns(vGW.xz*.35+5.))*.5);c=mix(t,t*.66,gr*fd);}
        diffuseColor.rgb=c;}`,
      },
    ),
  );

  // a station of the city's shared electric bicycles on the apron: six lime-green step-through bikes on their stands in a
  // painted box, front wheels angled to the track, and the station's sign on a post (a plain panel: no name, logo or code)
  const lime = std({ roughness: 0.5, metalness: 0.15 }),
    green = std({ color: 0x1f5232, roughness: 0.6 }),
    tyre = new T.TorusGeometry(0.32, 0.03, 6, 24),
    rim = new T.TorusGeometry(0.29, 0.013, 4, 24),
    // a mudguard over the top of a wheel, from just behind straight up round to just ahead
    guard = (x) =>
      new T.TorusGeometry(0.355, 0.03, 4, 12, 2.4)
        .rotateZ(0.37)
        .translate(x, 0.35, 0);
  pool(
    "ebikeK",
    join([
      tyre.clone().translate(-0.52, 0.35, 0),
      tyre.clone().translate(0.52, 0.35, 0),
      ...[-0.52, 0.52].map((x) =>
        new T.CylinderGeometry(0.07, 0.07, 0.08, 10)
          .rotateX(Math.PI / 2)
          .translate(x, 0.35, 0),
      ),
      bar([0.33, 0.58, 0], [0.18, 0.39, 0], 0.09, 0.11), // battery on the down tube
      bar([-0.2, 0.78, 0], [-0.23, 0.9, 0], 0.03), // seat post
      bar([-0.34, 0.93, 0], [-0.08, 0.93, 0], 0.15, 0.07), // saddle
      bar([0.33, 1.02, -0.29], [0.33, 1.02, 0.29], 0.03), // handlebar and grips
      bar([-0.1, 0.3, 0.06], [-0.16, 0, 0.2], 0.022), // the stand
    ]),
    steelDark,
    { cast: true, far: 90 },
  );
  pool(
    "ebikeF",
    join([
      rim.clone().translate(-0.52, 0.35, 0),
      rim.clone().translate(0.52, 0.35, 0),
      bar([0.41, 0.72, 0], [0.16, 0.33, 0], 0.055), // the low curved down tube, in two pieces
      bar([0.17, 0.34, 0], [-0.08, 0.28, 0], 0.055),
      bar([-0.08, 0.28, 0], [-0.2, 0.8, 0], 0.045), // seat tube
      ...[-1, 1].flatMap((q) => [
        bar([-0.08, 0.28, q * 0.04], [-0.52, 0.35, q * 0.05], 0.025), // chain stays
        bar([-0.18, 0.72, q * 0.03], [-0.52, 0.35, q * 0.05], 0.022), // seat stays
        bar([0.42, 0.68, q * 0.04], [0.52, 0.35, q * 0.05], 0.028), // fork
      ]),
      bar([0.43, 0.64, 0], [0.38, 0.88, 0], 0.06), // head tube
      bar([0.38, 0.88, 0], [0.34, 1.02, 0], 0.035), // stem
    ]),
    lime,
    { cast: true, far: 90 },
  );
  pool(
    "ebikeG",
    join([
      new T.BoxGeometry(0.34, 0.24, 0.4).translate(0.6, 0.9, 0), // basket
      bar([0.44, 0.8, 0], [0.5, 0.8, 0], 0.08, 0.04), // its bracket
      guard(-0.52),
      guard(0.52),
      new T.BoxGeometry(0.025, 0.3, 0.22).translate(-0.62, 0.74, 0), // the shield behind the saddle
      bar([-0.1, 0.33, 0.07], [-0.5, 0.36, 0.07], 0.02, 0.12), // chain guard
    ]),
    green,
    { cast: true, far: 90 },
  );
  // the sign's post and panel, and the lime parts of the station (a band on the panel, the box painted on the paving)
  pool(
    "ebikeP",
    join([
      new T.CylinderGeometry(0.04, 0.045, 2.3, 8).translate(1.25, 1.15, 3.55),
      new T.BoxGeometry(0.05, 0.64, 0.46).translate(1.25, 2.02, 3.55),
    ]),
    steelDark,
    { cast: true, far: 110 },
  );
  const line = (x0, z0, x1, z1) =>
    new T.BoxGeometry(
      Math.abs(x1 - x0) + 0.07,
      0.008,
      Math.abs(z1 - z0) + 0.07,
    ).translate((x0 + x1) / 2, 0.004, (z0 + z1) / 2);
  const bx = [-0.75, 0.75],
    bz = [-3.3, 3.3];
  pool(
    "ebikeL",
    join([
      new T.BoxGeometry(0.014, 0.13, 0.46).translate(1.218, 2.2, 3.55),
      line(bx[0], bz[0], bx[1], bz[0]),
      line(bx[0], bz[1], bx[1], bz[1]),
      line(bx[0], bz[0], bx[0], bz[1]),
      line(bx[1], bz[0], bx[1], bz[1]),
    ]),
    lime,
    { far: 110 },
  );
  const LIME = new T.Color("#8cc63f"),
    station = W(4.55, Y, -269.1);
  put("ebikeP", station);
  put("ebikeL", station, LIME);
  [0.03, -0.04, 0.02, 0.05, -0.02, 0.01].forEach((r, i) => {
    const m = W(4.55, Y, -266.35 - i * 1.1, {
      ry: Math.PI + 0.5 + r,
      rx: 0.05,
    });
    put("ebikeK", m);
    put("ebikeF", m, LIME);
    put("ebikeG", m);
  });
  // lamps on the ahead side, their heads over the path; a bench on the near side, looking at it
  for (const x of [13, 37]) {
    const m = W(x, 0.35, mid(x) - mouth(x) - 0.55, { ry: -Math.PI / 2 });
    put("lampPost", m);
    put("lampGlow", m);
  }
  const bench = W(22, 0.35, mid(22) + mouth(22) + 0.9, { ry: Math.PI });
  put("benchW", bench);
  put("benchF", bench);
  // a tall lamp at the corner of the plaza, over the track, as in the photograph
  const corner = W(EDGE + 0.55, 0.35, -JUNCTION + 2.3, { ry: Math.PI });
  put("lampPost", corner);
  put("lampGlow", corner);

  // at the mouth of the path on the left: a black bollard, and a park sign on a post
  pool(
    "bollard",
    join([
      new T.CylinderGeometry(0.07, 0.08, 0.95, 12).translate(0, 0.475, 0),
      new T.CylinderGeometry(0.085, 0.085, 0.06, 12).translate(0, 0.8, 0),
    ]),
    steelDark,
    { cast: true, far: 120 },
  );
  put("bollard", W(-EDGE - 0.45, 0.35, -JUNCTION + 2.7));
  put("bollard", W(-EDGE - 0.45, 0.35, -JUNCTION - 2.7));
  pool(
    "sign",
    join([
      new T.CylinderGeometry(0.035, 0.035, 2.2, 8).translate(0, 1.1, 0),
      new T.BoxGeometry(0.04, 0.5, 0.42).translate(0, 1.95, 0),
    ]),
    steelDark,
    { cast: true, far: 120 },
  );
  put(
    "sign",
    W(-EDGE - 1.6, 0.35, leftZ(-EDGE - 1.6) - leftW(-EDGE - 1.6) - 0.5),
  );

  // wooden stakes, three legs braced in a triangle, for the young trees the scene plants beside the paths
  const wood = std({ map: tex.rain_w, color: 0xb48c5e, roughness: 0.9 }),
    legs = [0, 1, 2].map((i) => {
      const a = (i * Math.PI * 2) / 3;
      return [Math.cos(a), Math.sin(a)];
    });
  pool(
    "stake",
    join([
      ...legs.map(([c, s]) =>
        bar([c * 0.42, 0, s * 0.42], [c * 0.13, 1.6, s * 0.13], 0.04),
      ),
      ...legs.map(([c, s], i) => {
        const [c2, s2] = legs[(i + 1) % 3];
        return bar([c * 0.2, 1.25, s * 0.2], [c2 * 0.2, 1.25, s2 * 0.2], 0.03);
      }),
    ]),
    wood,
    { cast: true, far: 110 },
  );
}

/** Where the scene plants young staked trees, shrubs and trees beside the crossing: [x, z] on the lawns, clear of the paths. */
export const CROSSING = {
  young: [
    [-5.6, -257.4],
    [-9.6, -255.6],
    [-7.2, -266.8],
    [11, mid(11) + mouth(11) + 2.3],
    [18.5, mid(18.5) - mouth(18.5) - 2.1],
  ],
  // a loose line of shrubs each side of the side path, and along the right of the track beyond the plaza
  shrubs: [
    ...[9, 10.8, 12.6, 14.4, 16.2, 25.5, 27.3, 29.1].map((x) => [
      x,
      mid(x) + mouth(x) + 1.4,
    ]),
    ...[9.6, 11.4, 14.8, 16.6, 18.4, 20.2, 22, 23.8, 25.6, 27.4].map((x) => [
      x,
      mid(x) - mouth(x) - 1.5,
    ]),
    ...[275.5, 277.1, 278.7, 280.3, 283.5, 285.1, 286.7, 288.3, 289.9].map(
      (s) => [6.5, -s],
    ),
  ],
  // trees of middle height close to the track on both sides, so the crossing sits in their shade
  trees: [
    [-6.2, -241, 8.5],
    [-6.6, -251.5, 8],
    [-6.4, -272.5, 8.5],
    [8.4, -248.5, 8.5],
    [8.6, -281.5, 9],
  ],
};

// ---- runners who leave the track here or join it
const LEAVE = [196, JUNCTION - 9], // where the run must be for someone to set off behind it and turn in
  JOIN = [176, JUNCTION - 14], // and for someone to set off down the side path
  LANE = 1.35, // runners going the same way keep right
  BACKWARD = -1.8; // those coming the other way, left
const rr = (a, b) => a + Math.random() * (b - a);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** A smooth line through [x, z] points, in steps of half a metre. */
function line(pts) {
  const c = new T.CatmullRomCurve3(
      pts.map(([x, z]) => new T.Vector3(x, 0, z)),
      false,
      "centripetal",
    ),
    n = Math.max(2, Math.ceil(c.getLength() / 0.5));
  const p = c.getSpacedPoints(n);
  return {
    x: p.map((v) => v.x),
    z: p.map((v) => v.z),
    len: c.getLength(),
    step: c.getLength() / n,
  };
}

/** Three runners from the crowd's looks. update() moves them and returns where they are on the track, for others to steer round. */
export function buildBranchRunners({
  scene,
  cloneRig,
  looks,
  dress,
  LOOKS,
  SETS,
  clips,
  P,
  dy,
}) {
  const bits = [],
    out = { bits, skip: [] };
  const crew = [3, 0, 5].map((li) => {
    const L = LOOKS[li],
      S = SETS[L.s],
      body = cloneRig(looks[li]);
    dress(body, L);
    body.scale.setScalar((S.tall / S.h) * 0.97);
    const g = new T.Group();
    g.add(body);
    g.visible = false;
    g.rotation.order = "YXZ";
    scene.add(g);
    out.skip.push(g);
    const mx = new T.AnimationMixer(body),
      a = mx.clipAction(clips[L.go.find((c) => /run/.test(c))]),
      ai = mx.clipAction(clips.idle);
    a.play();
    if (body.userData.tail) body.userData.tail.a = a;
    ai.play();
    ai.setEffectiveWeight(0);
    return {
      g,
      mx,
      a,
      ai,
      on: false,
      box: { s: 0, lat: 0, v: 0, gap: 0.92 },
      casts: g.getObjectsByProperty("castShadow", true),
    };
  });
  let time = 0,
    nextLeave = 3,
    nextJoin = 1;
  const P0 = new T.Vector3(),
    DIR = new T.Vector3();

  const leave = (k, s, pace) =>
    Object.assign(k, {
      on: true,
      role: "leave",
      mode: "track",
      q: s - 7.5, // just behind the camera, where nobody sees them appear
      lat: LANE,
      slip: 0,
      dir: 1,
      base: rr(2.9, 3.3),
      v: clamp(pace + 1.5, 3, 5),
      go: 1,
      yaw: null,
      path: line([
        [LANE, -(JUNCTION - 6)],
        [LANE + 0.15, -(JUNCTION - 2.4)],
        [EDGE + 1.7, mid(EDGE + 1.7) + 0.45],
        ...[8, 16, 28, 44, 62, 82, 102, OUT - 4].map((x) => [x, mid(x) + 0.5]),
      ]),
    });
  // set off from far enough down the side path, or far enough out of the picture, that nobody sees them appear
  const join = (k, s, cam, back) => {
    const look = cam.getWorldDirection(DIR),
      aim = Math.atan2(look.x, look.z),
      half = Math.atan(Math.tan((cam.fov * Math.PI) / 360) * cam.aspect) + 0.2;
    let x0 = OUT - 4;
    for (let x = 50; x < OUT - 4; x += 4) {
      const dx = x - cam.position.x,
        dz = mid(x) - cam.position.z,
        d = Math.hypot(dx, dz),
        off = Math.abs(wrap(Math.atan2(dx, dz) - aim));
      if (d > 95 || off > half) {
        x0 = x;
        break;
      }
    }
    const far = [102, 82, 62, 44, 28, 16, 9]
      .filter((x) => x < x0 - 3)
      .map((x) => [x, mid(x) - 0.5]);
    const end = back
      ? [
          [EDGE + 0.6, mid(EDGE + 0.6) + 0.9],
          // across inside the gap in the planter, then down the far lane
          [0, -(JUNCTION - 0.6)],
          [BACKWARD, -(JUNCTION - 4.2)],
        ]
      : [
          [EDGE + 1.6, mid(EDGE + 1.6) - 0.9],
          [LANE + 0.2, -(JUNCTION + 2.8)],
          [LANE, -(JUNCTION + 6)],
        ];
    const path = line([[x0, mid(x0) - 0.5], ...far, ...end]);
    // the point where they step onto the track
    let enter = path.x.length - 1;
    while (enter > 0 && path.x[enter] < EDGE + 0.4) enter--;
    Object.assign(k, {
      on: true,
      role: "join",
      mode: "path",
      u: 0,
      path,
      enter: enter * path.step,
      lat: back ? BACKWARD : LANE,
      slip: 0,
      dir: back ? -1 : 1,
      base: rr(2.7, 3.2),
      v: 0,
      go: 1,
      yaw: null,
    });
    k.v = k.base;
  };
  const at = (k) => {
    const p = k.path,
      i = clamp(k.u / p.step, 0, p.x.length - 1.001),
      j = Math.floor(i),
      t = i - j;
    return [
      p.x[j] + (p.x[j + 1] - p.x[j]) * t,
      p.z[j] + (p.z[j + 1] - p.z[j]) * t,
      Math.atan2(p.x[j + 1] - p.x[j], p.z[j + 1] - p.z[j]),
    ];
  };

  /**
   * Move them on by dt. seen: everyone the run steers round last frame; self: the run's own runner. Returns their places on the track.
   * steer and glide are the crowd's, so on the track they pick their line the same way.
   */
  /** `wide`: how far behind the run people are drawn while the view is turned, or false */
  out.update = (s, v, dt, still, wide, cam, seen, self, steer, glide) => {
    bits.length = 0;
    time += dt;
    const pace = Math.abs(v),
      free = crew.filter((k) => !k.on);
    // not in the frame after a jump, while the camera is still where it was
    if (!still && free.length && Math.abs(cam.position.z + s) < 12) {
      if (
        time > nextLeave &&
        v > -0.1 &&
        !wide &&
        s > LEAVE[0] &&
        s < LEAVE[1] &&
        !crew.some((k) => k.on && k.role === "leave")
      ) {
        leave(free.pop(), s, pace);
        nextLeave = time + rr(9, 16);
      } else if (
        time > nextJoin &&
        s > JOIN[0] &&
        s < JOIN[1] &&
        crew.filter((k) => k.on && k.role === "join").length < 2
      ) {
        join(free.pop(), s, cam, Math.random() < 0.4);
        nextJoin = time + rr(10, 17);
      }
    }
    const all = [...seen, { s, lat: self.lat, v, gap: 1.08 }];
    for (const k of crew) {
      if (!k.on) continue;
      let want = 1;
      if (k.role === "leave" && k.mode === "track") {
        // catch up from behind the camera, then settle to their own pace
        k.v = k.q < s + 6 ? clamp(pace + 1.5, k.base, 5) : k.base;
      }
      if (
        k.mode === "path" &&
        k.role === "join" &&
        k.u < k.enter &&
        k.u > k.enter - 5
      ) {
        // wait at the edge of the track for a gap: a runner going the same way checks behind, one crossing to the far lane checks both ways
        const lo = k.dir > 0 ? -5 : -9,
          hi = k.dir > 0 ? 3 : 5;
        if (
          all.some(
            (o) =>
              o !== k.box &&
              o.s - JUNCTION > lo &&
              o.s - JUNCTION < hi &&
              (k.dir > 0 ? o.lat > -0.2 : true),
          )
        )
          want = 0;
      }
      if (still) want = k.go;
      k.go += (want - k.go) * (1 - Math.exp(-dt * (want < k.go ? 5 : 2)));
      const hold = clamp(1 - k.go / 0.35, 0, 1);
      k.ai.setEffectiveWeight(hold);
      k.a.setEffectiveWeight(1 - hold);
      k.a.timeScale = (k.v / 2.75) * Math.max(k.go, 0.4);
      const step = still ? 0 : k.v * k.go * dt;
      let x, z, y, yaw;
      if (k.mode === "track") {
        k.q += step * k.dir;
        if (k.role === "leave" && k.q >= JUNCTION - 6) {
          k.mode = "path";
          k.u = 0;
          k.path.x[0] = k.lat;
        } else {
          glide(
            k,
            steer(
              k.box,
              k.q,
              k.v * k.dir,
              k.lat,
              k.dir > 0 ? LANE : BACKWARD,
              0.92,
              all,
            ),
            k.v,
            dt,
            still,
          );
          P0.copy(P(k.q, k.lat, dy(k.q)));
          x = P0.x;
          y = P0.y;
          z = P0.z;
          yaw =
            (k.dir > 0 ? Math.PI : 0) -
            k.dir * Math.atan(k.slip / Math.max(k.v, 0.5)) * 0.8;
        }
      }
      if (k.mode === "path") {
        k.u += step;
        if (k.role === "join" && k.u >= k.path.len) {
          k.mode = "track";
          k.q = -k.path.z[k.path.z.length - 1];
          P0.copy(P(k.q, k.lat, dy(k.q)));
          x = P0.x;
          y = P0.y;
          z = P0.z;
          yaw = k.dir > 0 ? Math.PI : 0;
        } else {
          [x, z, yaw] = at(k);
          const t = clamp((x - EDGE + 0.4) / 0.8, 0, 1);
          y = dy(-z) * (1 - t) + 0.37 * t;
        }
      }
      // done: at the far end of the side path, or off the track ahead or behind
      const qq = k.mode === "track" ? k.q : -z;
      if (
        (k.mode === "path" && k.role === "leave" && k.u >= k.path.len) ||
        qq > s + 110 ||
        qq < s - Math.max(wide, 40) ||
        (k.mode === "track" && k.q < s - 8.5 && !wide) ||
        Math.abs(s - JUNCTION) > 170
      ) {
        k.on = false;
        k.g.visible = false;
        continue;
      }
      k.g.visible = k.mode === "path" || k.q > s - (wide || 6.5);
      k.g.position.set(x, y, z);
      k.yaw =
        k.yaw === null || still
          ? yaw
          : k.yaw + wrap(yaw - k.yaw) * (1 - Math.exp(-dt * 7));
      k.g.rotation.set(0, k.yaw, 0);
      // on the track, or about to step onto it: others steer round them
      if (x < EDGE + 0.6) {
        const b = k.box;
        b.s = -z;
        b.lat = x;
        b.v = k.mode === "track" ? k.v * k.go * k.dir : 0;
        bits.push(b);
      }
      if (!k.g.visible) continue;
      const far = Math.hypot(x - cam.position.x, z - cam.position.z) > 30;
      if (far !== k.far) {
        k.far = far;
        k.casts.forEach((o) => (o.castShadow = !far));
      }
      k.owed = (k.owed || 0) + dt;
      if (!still && (!far || Math.round(time * 60) % 2 === 0)) {
        k.mx.update(k.owed);
        k.owed = 0;
      }
    }
    return bits;
  };
  /** Anyone about? For tests. */
  out.crew = crew;
  /** For tests: send someone now. */
  out.force = (what, s, back) => {
    const k = crew.find((c) => !c.on);
    if (!k) return;
    if (what === "leave") leave(k, s, 0);
    else
      join(
        k,
        s,
        {
          position: { x: 0, z: -s },
          getWorldDirection: (v) => v.set(0, 0, -1),
          fov: 47,
          aspect: 1.6,
        },
        back,
      );
  };
  return out;
}
