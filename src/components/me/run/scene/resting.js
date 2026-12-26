// People who sit and lie on the lawn by the lake. The bodies of the crowd are bent into a few poses once, thinned out and frozen, so all of
// them together cost a handful of draw calls and no animation. Nobody comes closer than about 30 m.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { clone as cloneRig } from "three/addons/utils/SkeletonUtils.js";

// where each limb points: x to the side, y up, z forward. Mirrored for the other side unless given as [left, right]
const POSES = {
  knees: {
    Spine: [0, 0.94, 0.3],
    Thigh: [0.16, 0.82, 0.58],
    Calf: [0, -0.92, 0.3],
    UpperArm: [0.12, -0.5, 0.82],
    Forearm: [-0.4, -0.3, 0.8],
  },
  back: {
    Spine: [0, 0.86, -0.5],
    Thigh: [0.14, 0.04, 1],
    Calf: [0.04, -0.07, 1],
    UpperArm: [0.32, -0.85, -0.45],
    Forearm: [0.08, -0.95, -0.25],
  },
  crossed: {
    Spine: [0, 1, 0.12],
    Thigh: [0.72, 0.12, 0.7],
    Calf: [-0.92, -0.25, 0.2],
    UpperArm: [0.2, -0.85, 0.42],
    Forearm: [-0.3, -0.2, 0.85],
  },
  lying: {
    flat: true,
    Spine: [0, 0.05, -1],
    Thigh: [
      [0.1, 0.72, 0.7],
      [0.1, 0.06, 1],
    ],
    Calf: [
      [0, -0.86, 0.5],
      [0.02, -0.03, 1],
    ],
    UpperArm: [0.8, 0.12, -0.6],
    Forearm: [-0.75, 0.12, -0.55],
  },
};
const CAST = [
  ["m", 1, "knees"],
  ["w", 1, "knees"],
  ["w", 2, "crossed"],
  ["m", 2, "back"],
  ["w", 3, "back"],
  ["m", 3, "lying"],
];
const CELL = 0.04; // vertices closer than this become one

export function buildResting({ SETS, tex, std, scene, seats, tops }) {
  // colours are read from the pictures here, so one material does for all of them
  const pixels = {};
  const reader = (name) => {
    if (pixels[name]) return pixels[name];
    const { image } = tex[name],
      c = document.createElement("canvas"),
      n = 256;
    c.width = c.height = n;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(image, 0, 0, n, n);
    const { data } = g.getImageData(0, 0, n, n),
      wrap = (x) => Math.floor((x - Math.floor(x)) * n) % n;
    return (pixels[name] = (u, v) => {
      const i = (wrap(v) * n + wrap(u)) * 4;
      return [data[i], data[i + 1], data[i + 2], data[i + 3]];
    });
  };
  const bend = (set, head, pose) => {
    const rig = new T.Group(),
      body = cloneRig(SETS[set].g);
    body.scale.setScalar(SETS[set].tall / SETS[set].h);
    rig.add(body);
    const bone = (n) => body.getObjectByName("Bip01_" + n),
      a = new T.Vector3(),
      b = new T.Vector3(),
      q = new T.Quaternion(),
      parent = new T.Quaternion();
    const point = (from, to, dir) => {
      rig.updateMatrixWorld(true);
      from.getWorldPosition(a);
      to.getWorldPosition(b).sub(a).normalize();
      q.setFromUnitVectors(b, new T.Vector3(...dir).normalize());
      from.parent.getWorldQuaternion(parent);
      const own = from.getWorldQuaternion(new T.Quaternion());
      from.quaternion.copy(parent.invert().multiply(q).multiply(own));
    };
    const P = POSES[pose];
    if (P.flat) body.rotation.x -= Math.PI / 2;
    point(bone("Spine"), bone("Neck"), P.Spine);
    ["L", "R"].forEach((s, i) => {
      const go = (n, next) => {
        const d = P[n],
          [x, y, z] = Array.isArray(d[0]) ? d[i] : d;
        point(bone(`${s}_${n}`), bone(`${s}_${next}`), [i ? -x : x, y, z]);
      };
      go("Thigh", "Calf");
      go("Calf", "Foot");
      go("UpperArm", "Forearm");
      go("Forearm", "Hand");
    });
    rig.updateMatrixWorld(true);

    const parts = [];
    body.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      const n = o.name;
      if (/\d$/.test(n) && +n.slice(-1) !== head) return;
      o.skeleton.update();
      const kind = /body/.test(n)
          ? "_body"
          : /neck/.test(n)
            ? "_neck"
            : /head/.test(n)
              ? "_h" + head
              : "_o" + head,
        look = reader(set + kind),
        hair = kind[1] === "o",
        g = o.geometry,
        pos = g.attributes.position,
        kit = g.attributes._kit || pos,
        uv = g.attributes.uv,
        cells = new Map(),
        of = [],
        clear = [];
      for (let i = 0; i < pos.count; i++) {
        a.fromBufferAttribute(pos, i);
        o.applyBoneTransform(i, a);
        a.applyMatrix4(o.matrixWorld);
        const [r, gr, bl, al] = look(uv.getX(i), uv.getY(i));
        clear.push(hair && al < 110);
        // what they wear, by the height of the vertex on the standing body, in centimetres
        const x = Math.abs(kit.getX(i)),
          y = kit.getZ(i),
          worn = kind === "_body" || kind === "_neck",
          arm =
            x > 26 ||
            (x > 17.2 && y > 100 && y < 138 && x - 17.2 > (138 - y) * 0.4),
          low = worn && !arm && y < 99 && y > 70 ? 1 : 0,
          high = worn && y >= 99 && y < 146 && x < 27 && !low ? 1 : 0,
          key = [a.x, a.y, a.z].map((w) => Math.round(w / CELL)).join();
        let c = cells.get(key);
        if (!c) cells.set(key, (c = { n: 0, v: Array(8).fill(0) }));
        c.n++;
        const col = new T.Color().setRGB(
          r / 255,
          gr / 255,
          bl / 255,
          T.SRGBColorSpace,
        );
        [a.x, a.y, a.z, col.r, col.g, col.b, high, low].forEach(
          (w, j) => (c.v[j] += w),
        );
        of.push(c);
      }
      let id = 0;
      cells.forEach((c) => {
        c.id = id++;
        c.v = c.v.map((w) => w / c.n);
      });
      const all = [...cells.values()],
        idx = [],
        seen = new Set();
      for (let i = 0; i < g.index.count; i += 3) {
        const t = [0, 1, 2].map((k) => g.index.getX(i + k));
        if (t.every((k) => clear[k])) continue;
        const [p, r, e] = t.map((k) => of[k].id);
        if (p === r || r === e || p === e) continue;
        const name = [p, r, e].sort((m, k) => m - k).join();
        if (seen.has(name)) continue;
        seen.add(name);
        idx.push(p, r, e);
      }
      const out = new T.BufferGeometry(),
        take = (i, n) =>
          new T.Float32BufferAttribute(
            all.flatMap((c) => c.v.slice(i, i + n)),
            n,
          );
      out.setAttribute("position", take(0, 3));
      out.setAttribute("color", take(3, 3));
      out.setAttribute("aK", take(6, 2));
      out.setIndex(idx);
      out.computeVertexNormals();
      parts.push(out);
    });
    const g = mergeGeometries(parts);
    // the seat rests on the grass; feet that would sink a little stay hidden in it
    const p = g.attributes.position,
      k = g.attributes.aK;
    let seat = 1e9;
    for (let i = 0; i < p.count; i++)
      if (k.getY(i) > 0.5) seat = Math.min(seat, p.getY(i));
    return g.translate(0, -seat - 0.03, 0);
  };

  const cloth = std(
    { vertexColors: true, roughness: 0.85, side: T.DoubleSide },
    {
      key: "resting",
      vhead:
        "attribute vec2 aK;attribute vec4 aT;varying vec2 vK;varying vec4 vT;",
      vbegin: "vK=aK;vT=aT;",
      fhead: "varying vec2 vK;varying vec4 vT;",
      color:
        "diffuseColor.rgb=mix(diffuseColor.rgb,vT.rgb,smoothstep(.35,.65,vK.x));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(vT.a)*vec3(.9,.95,1.1),smoothstep(.35,.65,vK.y));",
    },
  );
  const wear = [...tops, 0x17181a, 0x24262c, 0x1f2430, 0xe9e6df];
  CAST.forEach(([set, head, pose], n) => {
    const mine = seats.filter((_, i) => i % CAST.length === n);
    if (!mine.length) return;
    const g = bend(set, head, pose),
      m = new T.InstancedMesh(g, cloth, mine.length),
      c = new T.Color(),
      worn = [];
    mine.forEach((seat, i) => {
      m.setMatrixAt(i, seat.m);
      c.set(wear[(i * 5 + n * 3) % wear.length]);
      worn.push(c.r, c.g, c.b, [0.02, 0.05, 0.03, 0.12][(i + n) % 4]);
    });
    g.setAttribute(
      "aT",
      new T.InstancedBufferAttribute(new Float32Array(worn), 4),
    );
    m.computeBoundingSphere();
    m.castShadow = m.receiveShadow = true;
    m.name = "resting";
    m.userData.noMirror = true;
    m.userData.far = 150;
    scene.add(m);
  });
}
