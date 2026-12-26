// The end of the run: the lake of Benjakitti Park beside the Queen Sirikit convention centre, set out from photographs of the real place.
// Steps lead from the skywalk down to a terrace. The loop path runs along the water past it, with bougainvillea in stone planters on one
// side and a lawn that bulges into the lake on the other. A white bridge goes out to a round plaza with a stage and a fountain, and the
// towers of Ratchada Road stand on the far shore. t is metres from where the skywalk ends and u is metres to the right.
import * as T from "three";
import { SKYWALK_END } from "./lap.js";
import { dy, hd, px, ss } from "./path.js";

export const TIP = SKYWALK_END; // a few steps past the last stop
const DECK = 1.05, // height of the land and of the plaza above the water
  RADIUS = 28,
  CENTRE = 64, // metres from the end of the skywalk to the middle of the plaza
  WAY = 3.5, // half the width of the white bridge
  LAMPS = 6,
  LOOP = 15.5, // metres from the end of the skywalk to the middle of the loop path
  HALF = 3.2, // half its width
  STAIR = 4.5; // half the width of the steps

export function buildLake({
  tex,
  std,
  lampMat,
  pools,
  pool,
  put,
  plain,
  tree,
  W,
  box,
  cyl,
  join,
  bar,
  tuftGeo,
  bankX,
  mats: { steel, steelDark, conc, lawn },
  random: { R, rr, pick, reseed },
}) {
  const before = reseed(6607);
  const both = [-1, 1],
    top = dy(TIP),
    X = px(TIP);
  const Q = W(X, 0, -TIP, { ry: hd(TIP) });
  const at = (u, y, t, o) => Q.clone().multiply(W(u, y, -t, o));
  const local = (g, mat, o) =>
    plain(g.applyMatrix4(Q), mat, { far: 260, ...o }); // nothing of this is drawn on the first half of the run
  const turned = () => rr(0, 6.28);
  const back = Q.clone().invert();
  const inside = (x, z) => new T.Vector3(x, 0, z).applyMatrix4(back);

  // ---- the line of the loop: straight past the terrace, then round both ends of the lake. a is metres along it, + to the right;
  // o is metres from its middle, + towards the water
  const far = (q, s) => {
    const p = inside(q * (bankX(s) + 6.5), -s);
    return [p.x, -p.z];
  };
  const line = (() => {
    const half = (q) => [
        [q * 30, LOOP],
        [q * 62, LOOP + 1],
        [q * 104, LOOP + 14],
        far(q, 562),
        far(q, 600),
        far(q, 660),
        far(q, 706),
      ],
      c = new T.CatmullRomCurve3(
        [...half(-1).reverse(), [0, LOOP], ...half(1)].map(
          ([u, t]) => new T.Vector3(u, 0, t),
        ),
        false,
        "centripetal",
      );
    c.arcLengthDivisions = 600;
    const pts = c.getSpacedPoints(600),
      step = c.getLength() / 600;
    let mid = 0;
    pts.forEach((p, i) => {
      if (Math.abs(p.x) < Math.abs(pts[mid].x)) mid = i;
    });
    const zero = mid - pts[mid].x / step; // the point in front of the steps
    return { pts, step, zero };
  })();
  const A0 = -line.zero * line.step + 1,
    A1 = (600 - line.zero) * line.step - 1;
  /** [u, t, and the way the path goes there] */
  const loop = (a, o = 0) => {
    const k = Math.max(0, Math.min(598.999, a / line.step + line.zero)),
      i = Math.floor(k),
      f = k - i,
      { pts } = line,
      turn = (j) => {
        const p = pts[Math.max(0, j - 1)],
          q = pts[Math.min(600, j + 1)],
          l = Math.hypot(q.x - p.x, q.z - p.z);
        return [(q.x - p.x) / l, (q.z - p.z) / l];
      },
      [c0, d0] = turn(i),
      [c1, d1] = turn(i + 1),
      du = c0 + (c1 - c0) * f,
      dt = d0 + (d1 - d0) * f;
    return [
      pts[i].x + (pts[i + 1].x - pts[i].x) * f - dt * o,
      pts[i].z + (pts[i + 1].z - pts[i].z) * f + du * o,
      Math.atan2(dt, du),
    ];
  };
  // how far the lawn on the left reaches out past the path
  const lawnAt = (a) => 17 * ss(-6, -19, a) * (1 - ss(58, 86, -a)),
    SHORE = 5.1;
  const onLoop = (a, o, y, r = {}) => {
    const [u, t, h] = loop(a, o);
    return at(u, y, t, { ...r, ry: h + (r.ry || 0) });
  };
  /** a strip along the loop; its points are [metres from the middle, height]. uv is in metres: across, along */
  const band = (pts, a, b, step = 1.5) => {
    const pos = [],
      uv = [],
      idx = [],
      n = Math.max(1, Math.ceil((b - a) / step));
    for (let i = 0; i <= n; i++) {
      const w = a + ((b - a) * i) / n,
        row = pts(w);
      row.forEach(([o, v]) => {
        const [u, t] = loop(w, o);
        pos.push(u, v, -t);
        uv.push(o, w);
      });
      const k = row.length;
      if (i)
        for (let j = 0; j < k - 1; j++) {
          const q = i * k + j;
          idx.push(q - k, q, q - k + 1, q, q + 1, q - k + 1);
        }
    }
    // the points go towards the water, so that faces look up
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const f = g.toNonIndexed();
    f.computeVertexNormals();
    return f;
  };

  // ---- open water, and a far shore without the old skyline
  const purge = (names, test) =>
    names.forEach((n) => {
      const p = pools[n];
      if (!p) return;
      const keep = p.m.map(({ elements: e }) => !test(e[12], -e[14]));
      if (p.a.length) p.a = p.a.filter((_, i) => keep[i >> 2]);
      p.c = p.c.filter((_, i) => keep[i]);
      p.m = p.m.filter((_, i) => keep[i]);
    });
  purge(
    ["mound", "grass", "reed", "lotus", "egret", "egretD"],
    (x, s) => -inside(x, -s).z > -9 && s < 700 && Math.abs(x) < bankX(s) + 9,
  );
  // no trees on the loop
  {
    const spots = [];
    for (let a = A0; a < A1; a += 2) {
      const [u, t] = loop(a);
      spots.push(new T.Vector3(u, 0, -t).applyMatrix4(Q));
    }
    purge(
      Object.keys(pools).filter((n) => /^(rain|wide|small)[LWI]/.test(n)),
      (x, s) =>
        s > TIP - 12 &&
        s < 712 &&
        spots.some((p) => Math.hypot(p.x - x, p.z + s) < 5.5),
    );
  }
  purge(
    ["tower", "mast", "beacon", "spire", "crown"],
    (x, s) => s > 690 && Math.abs(x - X) < 0.95 * (s - TIP) + 20,
  );

  // ---- materials
  const white = std(
      { color: 0xe9e8e2, roughness: 0.6, side: T.DoubleSide },
      {
        key: "k_white",
        // rust and algae where the water reaches
        color:
          "diffuseColor.rgb*=.9+.14*vns(vGW.xz*2.+vGW.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.1,.05),smoothstep(.75,.35,vGW.y)*(.35+.5*vns(vGW.xz*3.)));",
      },
    ),
    middle = new T.Vector3(0, 0, -CENTRE).applyMatrix4(Q),
    floor = std(
      { map: tex.pla_d, normalMap: tex.pla_n, roughness: 0.92 },
      {
        key: "k_floor",
        color: `{vec2 p=vGW.xz-vec2(${middle.x.toFixed(2)},${middle.z.toFixed(2)});float l=dot(diffuseColor.rgb,vec3(.33)),w=fwidth(p.x)+fwidth(p.y);vec3 c=vec3(.43,.415,.375)*(.72+.6*l);float st=vns(p*.16)*.55+vns(p*.7)*.3+vns(p*3.1)*.15;c*=.62+.7*st;c=mix(c,c*vec3(.55,.54,.5),smoothstep(.5,.72,vns(p*vec2(.11,.17)+7.)*.7+vns(p*.9)*.3)*.8);vec2 f=abs(fract(p/4.)-.5);c*=1.-.3*smoothstep(.494-w*.12,.5,max(f.x,f.y))*(1.-smoothstep(.2,.9,w));diffuseColor.rgb=c;}`,
        // the lamps stand in a ring, so one of them lights every slice of it
        light: `{vec2 p=vGW.xz-vec2(${middle.x.toFixed(2)},${middle.z.toFixed(2)});float k=6.28318/${LAMPS}.,a=mod(atan(p.y,p.x),k)-k*.5,r=length(p);vec2 q=vec2(cos(a),sin(a))*r-vec2(${(RADIUS - 2.4).toFixed(1)},0.);reflectedLight.indirectDiffuse+=material.diffuseColor*uNight*(vec3(1.,.84,.6)*(1.5/(1.+dot(q,q)*.022))+vec3(.12,.1,.1));}`,
      },
    );

  // ---- the land between the skywalk and the water
  const piles = [],
    stone = std(
      {
        map: tex.pla_d,
        normalMap: tex.pla_n,
        color: 0xb8a98f,
        roughness: 0.92,
        side: T.DoubleSide,
      },
      {
        key: "k_stone",
        color:
          "diffuseColor.rgb*=.72+.45*vns(vGW.xz*1.7+vGW.y*3.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.1,.095,.07),smoothstep(.55,-.1,vGW.y)*.7);",
      },
    ),
    // exposed gravel with bands of small setts across it and along both kerbs, and a dashed white line
    gravel = std(
      { roughness: 0.95, color: 0xffffff },
      {
        key: "k_gravel",
        vhead: "varying vec2 vQ;",
        vbegin: "vQ=uv;",
        fhead: "varying vec2 vQ;",
        color: `{vec2 q=vQ;float w=fwidth(q.x)+fwidth(q.y),near=1.-smoothstep(.02,.12,w);vec3 c=vec3(.235,.185,.135)*(.82+.3*vns(vGW.xz*.6)+.12*vns(vGW.xz*4.));c*=1.+(hsh(floor(vGW.xz*55.))-.5)*.8*near;
        float row=abs(mod(q.y+3.5,7.)-3.5),pave=max(smoothstep(.36+w,.36,row),smoothstep(${(HALF - 0.42).toFixed(2)}-w,${(HALF - 0.42).toFixed(2)},abs(q.x)));vec2 t=q/.36,f=abs(fract(t)-.5);vec3 p=vec3(.36,.31,.285)*(.8+.35*hsh(floor(t)));p*=1.-.5*smoothstep(.43,.49,max(f.x,f.y))*(1.-smoothstep(.05,.25,w));c=mix(c,p,pave);
        float d=smoothstep(.06+w,.06,abs(q.x+.35))*step(fract(q.y/2.2),.45);c=mix(c,vec3(.66,.65,.6),d*(1.-pave)*.9);diffuseColor.rgb=c;}`,
        // a lantern every 14 m on the park side
        light: `{vec2 l=vec2(vQ.x+${(HALF + 0.5).toFixed(1)},mod(vQ.y,14.)-7.);reflectedLight.indirectDiffuse+=material.diffuseColor*uNight*vec3(1.,.78,.5)*4.2/(1.+dot(l,l)*.16);}`,
      },
    ),
    paving = std(
      { map: tex.pla_d, normalMap: tex.pla_n, roughness: 0.9 },
      {
        key: "k_paving",
        color:
          "{vec2 t=vGW.xz/vec2(1.2,.6),f=abs(fract(t)-.5);float w=fwidth(t.x)+fwidth(t.y),l=dot(diffuseColor.rgb,vec3(.33));vec3 c=vec3(.3,.295,.285)*(.7+.6*l)*(.86+.2*hsh(floor(t)))*(.85+.3*vns(vGW.xz*.5));c*=1.-.35*smoothstep(.46,.49,max(f.x,f.y))*(1.-smoothstep(.1,.6,w));diffuseColor.rgb=c;}",
        light:
          "reflectedLight.indirectDiffuse+=material.diffuseColor*uNight*vec3(1.,.8,.55)*.4;",
      },
    ),
    rust = std({ map: tex.rain_w, color: 0xa8643a, roughness: 0.8 }),
    green = std({ color: 0x1d4a40, roughness: 0.55, metalness: 0.3 });
  const side = (a) => 1 - ss(66, 100, Math.abs(a)),
    inner = (a) => -5 - 13.5 * side(a),
    water = (a) => SHORE + lawnAt(a);
  const ground = band(
    (a) => [
      [inner(a) - 2.5, -0.6],
      [inner(a), 0.72],
      [inner(a) + 1.5, DECK - 0.04],
      [-HALF, DECK - 0.03],
      [HALF, DECK - 0.03],
      [HALF + 0.4 * (water(a) - HALF), DECK - 0.03],
      [HALF + 0.7 * (water(a) - HALF), DECK - 0.03],
      [water(a) - 0.05, DECK - 0.4],
    ],
    A0,
    A1,
    2,
  );
  {
    const u = ground.attributes.uv,
      p = ground.attributes.position;
    for (let i = 0; i < u.count; i++)
      u.setXY(i, p.getX(i) * 0.2, p.getZ(i) * 0.2);
  }
  local(ground, lawn);
  local(
    band(
      () => [
        [-HALF, DECK + 0.01],
        [HALF, DECK + 0.01],
      ],
      A0,
      A1,
    ),
    gravel,
  );
  // the concrete rim of the lawn, and the wall that holds the rest of the shore
  const near = 78;
  local(
    join([
      band(
        (a) => {
          const w = Math.min(1.5, lawnAt(a));
          return [
            [water(a) - w, DECK - 0.02],
            [water(a) - w, DECK + 0.05],
            [water(a), DECK + 0.03],
            [water(a), -0.7],
          ];
        },
        A0,
        A1,
      ),
    ]),
    stone,
  );
  // stone planters, open where the bridge goes out and along the lawn
  const BEDS = [
    [-7.5, -WAY - 0.9],
    [WAY + 0.9, near],
    [-near - 14, -84],
  ];
  local(
    join(
      BEDS.flatMap(([a, b]) => [
        band(
          () => [
            [HALF + 0.15, DECK],
            [HALF + 0.15, DECK + 0.46],
            [HALF + 0.5, DECK + 0.46],
            [HALF + 0.5, DECK + 0.3],
            [SHORE - 0.3, DECK + 0.3],
            [SHORE - 0.3, DECK + 0.46],
            [SHORE, DECK + 0.46],
            [SHORE, DECK - 0.3],
          ],
          a,
          b,
        ),
        ...[a, b].map((e) => {
          const [u, t, h] = loop(e, (HALF + SHORE) / 2 + 0.07);
          return new T.BoxGeometry(0.34, 0.46, SHORE - HALF - 0.15)
            .rotateY(h)
            .translate(u, DECK + 0.23, -t);
        }),
      ]),
    ),
    stone,
    { cast: true },
  );

  // ---- the steps down, between low hedges, and the terrace at their foot
  const TOP = top,
    N = 20,
    RUN = 0.36,
    FOOT = 0.2 + N * RUN;
  {
    const steps = [
      box(STAIR * 2, TOP - 0.7, 1.2, 0, 0.7 + (TOP - 0.7) / 2 - 0.02, 0.4),
    ];
    for (let i = 0; i < N; i++) {
      const h = TOP - ((TOP - DECK) * (i + 1)) / (N + 1) - 0.7;
      steps.push(
        box(STAIR * 2, h, RUN, 0, 0.7 + h / 2, -(0.2 + (i + 0.5) * RUN)),
      );
    }
    local(join(steps), paving, { cast: true });
    const drop = (TOP - DECK) / (N * RUN),
      rails = [];
    for (const q of both) {
      const u = q * (STAIR - 0.12);
      for (const v of [1, 0.55])
        rails.push(
          bar([u, TOP + v, -0.2], [u, DECK + v, -FOOT], 0.05),
          // back to the rail of the skywalk
          bar([u, TOP + v, -0.2], [q * 2.45, TOP + v, -0.1], 0.05),
        );
      for (let t = 0.2; t <= FOOT + 0.01; t += (FOOT - 0.2) / 4) {
        const y = TOP - (t - 0.2) * drop;
        rails.push(box(0.05, 1.05, 0.05, u, y + 0.5, -t));
      }
    }
    local(join(rails), steel, { cast: true });
    local(
      box(
        26,
        0.05,
        LOOP - HALF - FOOT + 0.7,
        0,
        DECK - 0.015,
        -(FOOT + LOOP - HALF) / 2 + 0.3,
      ),
      paving,
    );
  }
  // clipped hedges beside the steps
  const leafy = std(
    { color: 0xffffff, roughness: 0.95 },
    {
      key: "k_leafy",
      color:
        "{float n=vns(vGW.xz*5.+vec2(vGW.y*7.,-vGW.y*5.))*.5+vns(vGW.xz*vec2(19.,23.)+vec2(vGW.y*29.,-vGW.y*17.))*.5;diffuseColor.rgb=mix(vec3(.03,.06,.015),vec3(.17,.25,.06),n)*(.6+.8*n);}",
    },
  );
  {
    const hedges = [];
    for (const q of both) {
      for (const [t, h, w] of [
        [10.6, 0.75, 1.3],
        [7.4, 1.05, 1.5],
        [4.0, 1.4, 1.7],
      ])
        hedges.push(box(9, h, w, q * (STAIR + 5.2), DECK + h / 2 - 0.05, -t));
      // along the park side of the path
      hedges.push(
        band(
          () => [
            [-HALF - 2.4, DECK - 0.1],
            [-HALF - 2.4, DECK + 0.62],
            [-HALF - 1.9, DECK + 0.72],
            [-HALF - 1.3, DECK + 0.6],
            [-HALF - 1.3, DECK - 0.1],
          ],
          ...(q > 0 ? [15, near] : [-near, -15]),
          1.5,
        ),
      );
    }
    local(join(hedges), leafy, { cast: true });
  }
  // a rail of rust-brown posts, and green lanterns
  {
    const rail = [];
    for (const [a, b] of [
      [15, near],
      [-near, -15],
    ]) {
      for (const [v, r] of [
        [1.02, 0.07],
        [0.5, 0.035],
      ])
        rail.push(
          band(
            () => [
              [-HALF - 0.62 - r, DECK + v - r],
              [-HALF - 0.62 - r, DECK + v + r],
              [-HALF - 0.62 + r, DECK + v + r],
              [-HALF - 0.62 + r, DECK + v - r],
              [-HALF - 0.62 - r, DECK + v - r],
            ],
            a,
            b,
            2,
          ),
        );
      for (let w = a; w <= b; w += 2.1) {
        const [u, t, h] = loop(w, -HALF - 0.62);
        rail.push(
          new T.BoxGeometry(0.13, 1.08, 0.13)
            .rotateY(h)
            .translate(u, DECK + 0.52, -t),
        );
      }
    }
    rust.side = T.DoubleSide;
    local(join(rail), rust, { cast: true });
    pool(
      "k_lantern",
      join([
        cyl(0.13, 0.5, 10, 0, 0.25, 0),
        cyl(0.05, 3.2, 8, 0, 1.9, 0),
        cyl(0.13, 0.08, 6, 0, 3.52, 0),
        new T.ConeGeometry(0.26, 0.26, 6).translate(0, 4.14, 0),
      ]),
      green,
      { cast: true, block: 150 },
    );
    pool(
      "k_lanternG",
      new T.CylinderGeometry(0.2, 0.12, 0.46, 6).translate(0, 3.79, 0),
      lampMat(0xffd9a0, 0.12, 9),
      { recv: false, block: 150 },
    );
    for (let a = -91; a <= 91; a += 14) {
      if (Math.abs(a) < 10) continue;
      const m = onLoop(a, -HALF - 0.5, DECK);
      put("k_lantern", m);
      put("k_lanternG", m);
    }
  }
  // big trees on the park side, clear of the view from the skywalk
  for (const [u, t, h, k] of [
    [27, 3, 11, "rain"],
    [39, 5, 12, "rain"],
    [53, 2, 11, "wide"],
    [66, 5, 12, "rain"],
    [-28, 2, 11, "rain"],
    [-41, 4.5, 12, "wide"],
    [-54, 2, 12, "rain"],
    [-67, 5, 11, "rain"],
  ])
    tree(
      k,
      at(u, DECK - 0.1, t, { ry: rr(0, 6.28), sx: h, sy: h * 0.9, sz: h }),
    );

  // ---- the white bridge to the plaza
  const EDGE = LOOP + SHORE - 0.3,
    LAST = CENTRE - Math.sqrt(RADIUS ** 2 - WAY ** 2) + 0.6;
  {
    const len = LAST - EDGE,
      mid = -(LAST + EDGE) / 2,
      rails = [];
    local(box(WAY * 2, 0.3, len + 1.9, 0, DECK - 0.145, mid + 0.95), floor, {
      cast: true,
    });
    for (const q of both) {
      const u = q * (WAY + 0.06);
      rails.push(box(0.2, 0.55, len, u, DECK - 0.24, mid));
      for (const [v, r] of [
        [1.05, 0.09],
        [0.62, 0.05],
        [0.2, 0.05],
      ])
        rails.push(box(r, r, len, u, DECK + v, mid));
      for (let i = 0, n = Math.round(len / 1.5); i <= n; i++)
        rails.push(
          box(0.09, 1.12, 0.09, u, DECK + 0.5, -(EDGE + (len * i) / n)),
        );
      piles.push(cyl(0.22, 1.6, 12, q * 2.2, 0.1, mid));
    }
    local(join(rails), white, { cast: true });
  }

  // ---- the stage in the middle of the plaza, and the fountain behind it
  {
    const r = 9.5,
      h = 1.7;
    local(
      join([
        new T.CylinderGeometry(r, r, h, 72, 1, true).translate(
          0,
          DECK + h / 2,
          -CENTRE,
        ),
        new T.CylinderGeometry(r + 0.12, r + 0.12, 0.12, 72, 1, true).translate(
          0,
          DECK + h - 0.06,
          -CENTRE,
        ),
      ]),
      white,
      { cast: true },
    );
    local(
      new T.CircleGeometry(r + 0.12, 72)
        .rotateX(-Math.PI / 2)
        .translate(0, DECK + h, -CENTRE),
      std(
        { color: 0xffffff, roughness: 0.75 },
        {
          key: "k_stage",
          // rings of plain petals
          color: `{vec2 p=vGW.xz-vec2(${middle.x.toFixed(2)},${middle.z.toFixed(2)});float r=length(p),a=atan(p.y,p.x),w=fwidth(r)*1.5,k=floor(r/1.6),n=8.+k*6.;float q=abs(fract(a/6.28318*n+.5*mod(k,2.))-.5)*2.,f=fract(r/1.6);float petal=smoothstep(.1+w,-w,abs(f-.5)-.42*sqrt(max(0.,1.-q*q)));vec3 c=mix(vec3(.8,.8,.77),vec3(.56,.47,.5),petal*step(r,${(r - 1).toFixed(1)})*.75);diffuseColor.rgb=c*(.9+.15*vns(vGW.xz*2.));}`,
          light:
            "reflectedLight.indirectDiffuse+=material.diffuseColor*uNight*vec3(1.,.88,.7)*.5;",
        },
      ),
    );
    // jets: upright cards whose spray streams with the clock, so it stands still when motion is reduced
    const jets = [],
      jet = (u, t, tall, wide) => {
        for (let i = 0; i < 3; i++) {
          const g = new T.PlaneGeometry(wide, tall, 1, 1)
            .translate(0, tall / 2, 0)
            .rotateY((i * Math.PI) / 3 + 0.3)
            .translate(u, 0, -t);
          jets.push(g);
        }
      };
    const FT = CENTRE + RADIUS + 13,
      FU = -9;
    jet(FU, FT, 18, 9);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      jet(FU + Math.cos(a) * 9, FT + Math.sin(a) * 5, i % 2 ? 5.5 : 8, 3.4);
    }
    const spray = std(
      {
        color: 0xf4f8fa,
        roughness: 1,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
      },
      {
        key: "k_spray",
        vhead: "varying vec2 vQ;",
        vbegin: "vQ=uv;",
        fhead: "varying vec2 vQ;",
        color:
          "{float x=abs(vQ.x-.5)*2.,y=vQ.y,t=uTime*1.7,seed=floor(vGW.x*.4)*3.1;float body=smoothstep(.1+.75*sqrt(y)*(1.-.6*y),0.,x);float n=vns(vec2(vQ.x*13.+seed,y*7.-t))*.6+vns(vec2(vQ.x*31.+seed,y*19.-t*2.6))*.4;float fall=smoothstep(.95,.35,x)*smoothstep(.0,.12,y)*smoothstep(.85,.2,y)*.35*vns(vec2(vQ.x*17.,y*8.+t*1.2));diffuseColor.a=clamp((body*smoothstep(.22,.7,n+.32*(1.-y))+fall)*smoothstep(1.,.72,y+.25*n),0.,1.)*.8;}",
        light:
          "reflectedLight.indirectDiffuse+=vec3(.35,.38,.4)*(1.-uNight)+vec3(.3,.27,.22)*uNight;",
      },
    );
    local(join(jets), spray, { recv: false }).renderOrder = 3;
  }

  // ---- the plaza
  const ring = (pts, from = Math.asin((WAY + 0.35) / RADIUS)) =>
    // a profile [metres out from the edge, height above the deck] turned round, open where the way comes in
    new T.LatheGeometry(
      pts.map(([r, v]) => new T.Vector2(RADIUS + r, DECK + v)),
      96,
      from,
      Math.PI * 2 - 2 * from,
    ).translate(0, 0, -CENTRE);
  local(
    new T.CircleGeometry(RADIUS, 96)
      .rotateX(-Math.PI / 2)
      .translate(0, DECK - 0.004, -CENTRE),
    floor,
  );
  const tubeRing = (r, v, w) =>
    ring([
      [r - w, v - w],
      [r + w, v - w],
      [r + w, v + w],
      [r - w, v + w],
      [r - w, v - w],
    ]);
  local(
    join([
      ring(
        [
          [-0.6, -0.5],
          [0.1, -0.5],
          [0.1, 0.02],
          [-0.1, 0.02],
        ],
        0,
      ),
      // the trough the flowers grow in
      ring([
        [-1.15, 0],
        [-1.15, 0.4],
        [-1.03, 0.4],
        [-1.03, 0.3],
        [-0.17, 0.3],
        [-0.17, 0.44],
        [-0.05, 0.44],
        [-0.05, 0],
      ]),
      tubeRing(0.58, 0.12, 0.04),
      tubeRing(0.6, 0.5, 0.03),
      tubeRing(0.02, 1.04, 0.045),
    ]),
    white,
    { cast: true },
  );
  // ribs that reach out over the water and curl back to the rail
  const RIB = [
    [-0.5, -0.62],
    [0.3, -0.42],
    [0.6, 0.05],
    [0.62, 0.45],
    [0.42, 0.82],
    [0.02, 1.04],
  ];
  pool(
    "k_rib",
    join(
      RIB.slice(1).map(([r, v], i) =>
        bar([0, RIB[i][1], RIB[i][0]], [0, v, r], 0.2, 0.15),
      ),
    ),
    white,
    { cast: true, block: 1e5 },
  );
  const GAP = Math.asin((WAY + 0.4) / RADIUS),
    around = (a, r, v, o) =>
      at(Math.sin(a) * r, v, CENTRE - Math.cos(a) * r, o),
    // a is measured from the way in; ry turns +z outwards
    out = (a) => ({ ry: -a });
  for (let i = 0, n = 92; i <= n; i++) {
    const a = GAP + ((Math.PI * 2 - 2 * GAP) * i) / n;
    put("k_rib", around(a, RADIUS, DECK, out(a)));
  }
  for (let i = 0; i < 26; i++) {
    const a = ((i + 0.5) / 26) * Math.PI * 2;
    piles.push(
      cyl(
        0.3,
        1.4,
        10,
        Math.sin(a) * (RADIUS - 1.6),
        0,
        -CENTRE + Math.cos(a) * (RADIUS - 1.6),
      ),
    );
  }
  local(join(piles), conc);

  // ---- bougainvillea: a dark hedge with thousands of papery flowers over it
  const flower = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d");
    for (let i = 0; i < 520; i++) {
      const a = turned(),
        d = Math.sqrt(R()) * 114,
        leaf = R() < 0.2;
      g.fillStyle = leaf
        ? `hsl(${rr(88, 112)} 38% ${rr(18, 32)}%)`
        : `hsl(${rr(304, 326)} ${rr(58, 80)}% ${rr(38, 62)}%)`;
      g.beginPath();
      g.ellipse(
        128 + Math.cos(a) * d,
        128 + Math.sin(a) * d,
        rr(5, 10),
        rr(4, 7),
        R() * 3,
        0,
        7,
      );
      g.fill();
    }
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  })();
  pool(
    "k_flower",
    tuftGeo,
    std(
      { map: flower, alphaTest: 0.35, side: T.DoubleSide, roughness: 0.85 },
      {
        key: "k_flower",
        env: 0.8,
        light:
          "reflectedLight.indirectDiffuse+=material.diffuseColor*uSunC*.07;",
      },
    ),
    { noMirror: true, block: 70 },
  );
  const hedge = std(
    { color: 0xffffff, roughness: 0.95, side: T.DoubleSide },
    {
      key: "k_hedge",
      color:
        "{float n=vns(vGW.xz*3.+vGW.y*4.)*.6+vns(vGW.xz*11.+vGW.y*9.)*.4,m=smoothstep(.36,.62,vns(vGW.xz*1.3)*.5+n*.5);diffuseColor.rgb=mix(vec3(.05,.085,.025),vec3(.36,.05,.24),m)*(.4+1.2*n);}",
    },
  );
  const TINT = ["#ffffff", "#ffd9f2", "#e2c4ff", "#ffb8d8"].map(
    (c) => new T.Color(c),
  );
  const bloom = (m) => put("k_flower", m, pick(TINT));
  local(
    ring([
      [-1.0, 0.3],
      [-0.98, 0.62],
      [-0.6, 0.78],
      [-0.2, 0.66],
      [-0.16, 0.3],
    ]),
    hedge,
    { cast: true },
  );
  for (let a = GAP; a < Math.PI * 2 - GAP; a += 0.0085) {
    if (vary(a) < 0.16) continue;
    const w = rr(0.42, 0.72);
    bloom(
      around(a, RADIUS - rr(0.12, 1.02), DECK + rr(0.36, 0.62), {
        ry: turned(),
        rx: rr(-0.35, 0.35),
        sx: w,
        sy: w * rr(0.62, 0.95),
        sz: w,
      }),
    );
  }
  // and in the planters along the path; on the far shore it is seen from a distance only
  local(
    join(
      BEDS.map(([a, b]) =>
        band(
          () => [
            [HALF + 0.45, DECK + 0.3],
            [HALF + 0.4, DECK + 0.72],
            [HALF + 0.95, DECK + 0.95],
            [SHORE - 0.2, DECK + 0.78],
            [SHORE - 0.2, DECK + 0.3],
          ],
          a + 0.3,
          b - 0.3,
        ),
      ),
    ),
    hedge,
    { cast: true },
  );
  for (const [a, b] of BEDS)
    for (let w = a + 0.4; w < b - 0.4; w += Math.abs(w) < 40 ? 0.055 : 0.16) {
      const k = rr(0.36, 0.6);
      bloom(
        onLoop(w, rr(HALF + 0.3, SHORE - 0.1), DECK + rr(0.46, 0.8), {
          ry: turned(),
          rx: rr(-0.35, 0.35),
          sx: k,
          sy: k * rr(0.62, 0.95),
          sz: k,
        }),
      );
    }
  for (let a = A0; a < A1; a += 1.1) {
    if (Math.abs(a) < 96 || Math.sin(a * 0.09) < -0.82) continue;
    const w = rr(1.6, 2.4);
    bloom(
      onLoop(a, rr(4.2, 5), 0.55, {
        ry: turned(),
        sx: w,
        sy: w * rr(0.6, 0.8),
        sz: w,
      }),
    );
  }
  for (let x = -142; x < 142; x += 1.1) {
    if (Math.sin(x * 0.11) < -0.82) continue;
    const w = rr(1.6, 2.4);
    bloom(
      W(x + rr(-0.5, 0.5), 0.35, -704.5 + rr(-0.4, 0.4), {
        ry: turned(),
        sx: w,
        sy: w * rr(0.6, 0.8),
        sz: w,
      }),
    );
  }

  // ---- tall lamps with a ring of lights
  {
    const H = 13.5,
      post = [],
      glow = [];
    for (let i = 0; i < LAMPS; i++) {
      const a = ((i + 0.5) / LAMPS) * Math.PI * 2,
        u = Math.sin(a) * (RADIUS - 2.4),
        z = -CENTRE + Math.cos(a) * (RADIUS - 2.4);
      post.push(
        new T.CylinderGeometry(0.07, 0.14, H, 10).translate(u, DECK + H / 2, z),
        cyl(0.3, 0.3, 12, u, DECK + 0.15, z),
        new T.TorusGeometry(0.85, 0.045, 6, 20)
          .rotateX(Math.PI / 2)
          .translate(u, DECK + H, z),
        bar([u - 0.85, DECK + H, z], [u + 0.85, DECK + H, z], 0.05),
        bar([u, DECK + H, z - 0.85], [u, DECK + H, z + 0.85], 0.05),
      );
      for (let k = 0; k < 6; k++) {
        const b = (k / 6) * Math.PI * 2;
        glow.push(
          box(
            0.34,
            0.1,
            0.34,
            u + Math.cos(b) * 0.85,
            DECK + H - 0.1,
            z + Math.sin(b) * 0.85,
          ),
        );
      }
    }
    local(join(post), steel, { cast: true });
    local(join(glow), lampMat(0xffe2b4, 0.08, 9), { recv: false });
  }

  // ---- swan boats at their jetty, royal palms and a closed line of trees on the shore
  {
    const swan = new T.CatmullRomCurve3(
        [
          [0, 0.5, -0.9],
          [0, 1.1, -1.15],
          [0, 1.7, -0.95],
          [0, 1.75, -1.3],
        ].map((p) => new T.Vector3(...p)),
      ),
      geo = join([
        new T.SphereGeometry(1, 12, 8)
          .scale(0.75, 0.55, 1.35)
          .translate(0, 0.35, 0),
        new T.TubeGeometry(swan, 10, 0.15, 6),
        box(1.3, 0.07, 1.3, 0, 1.75, 0.35),
        ...[
          [-0.55, -0.2],
          [0.55, -0.2],
          [-0.55, 0.9],
          [0.55, 0.9],
        ].map(([a, b]) => box(0.05, 1.3, 0.05, a, 1.1, b)),
      ]);
    pool("k_swan", geo, std({ color: 0xf2f1ec, roughness: 0.5 }), {
      block: 1e5,
    });
    for (const [x, s] of [
      [46, 640],
      [50, 643],
      [54, 645],
      [58, 646],
      [31, 622],
      [-38, 652],
    ])
      put(
        "k_swan",
        W(X + x, 0, -s, { ry: turned(), sx: 1.25, sy: 1.25, sz: 1.25 }),
      );
    plain(box(16, 0.3, 3, X + 53, 0.5, -650), white);
    // a royal palm: arching fronds with leaflets down both sides, over a green shaft and a smooth grey trunk
    const leaf = [];
    for (let k = 0; k < 15; k++) {
      const a = k * 2.4,
        lift = 1.15 - 0.075 * k,
        c = Math.cos(a),
        d = Math.sin(a),
        spine = (r) => [
          c * r * 3.1 * (1 - 0.12 * r),
          0.5 + lift * Math.sin(r * 2.1) * 1.5 - 1.9 * r * r,
          d * r * 3.1 * (1 - 0.12 * r),
        ];
      for (let i = 1; i <= 21; i++) {
        const r = i / 21,
          p = spine(r),
          q = spine(r - 0.042),
          l = 0.95 * Math.sin(0.35 + r * 2.5);
        for (const e of both)
          leaf.push(
            ...q,
            ...p,
            p[0] - d * e * l + c * 0.35,
            p[1] - l * 0.85,
            p[2] + c * e * l + d * 0.35,
          );
      }
    }
    const frond = new T.BufferGeometry();
    frond.setAttribute("position", new T.Float32BufferAttribute(leaf, 3));
    frond.computeVertexNormals();
    pool(
      "k_frond",
      frond,
      std(
        { color: 0x3f5a26, roughness: 0.7, side: T.DoubleSide },
        { key: "k_frond", color: "diffuseColor.rgb*=.7+.6*vns(vGW.xz*2.);" },
      ),
      { cast: true, noMirror: true, block: 150 },
    );
    pool(
      "k_trunk",
      new T.CylinderGeometry(0.17, 0.27, 1, 10).translate(0, 0.5, 0),
      std({ color: 0xa39c8f, roughness: 0.9 }),
      { cast: true, block: 150 },
    );
    pool(
      "k_shaft",
      new T.CylinderGeometry(0.1, 0.19, 1.5, 8).translate(0, 0.55, 0),
      std({ color: 0x6f8a45, roughness: 0.6 }),
      { block: 150 },
    );
    const palm = (m, ground = 0.5) => {
      const x = m.elements[12],
        z = m.elements[14],
        h = rr(8, 11.5),
        k = rr(1, 1.25);
      put("k_trunk", W(x, ground, z, { sy: h }));
      put("k_shaft", W(x, ground + h, z));
      put(
        "k_frond",
        W(x, ground + h + 0.7, z, { ry: turned(), sx: k, sy: k, sz: k }),
      );
    };
    // a row of them stands in the planters, but not where they would cover the plaza
    for (const a of [15, 22, 29, 36.5, 44, 52, 60, 69, -89])
      palm(onLoop(a, 4.4, 0), DECK + 0.25);
    for (let a = 98; a < A1; a += rr(11, 17)) palm(onLoop(a, 4.6, 0));
    for (let a = -98; a > A0; a -= rr(11, 17)) palm(onLoop(a, 4.6, 0));
    for (let x = -135; x < 140; x += rr(10, 24)) palm(W(x, 0, -708));
  }
  for (let x = -190; x < 190; x += rr(5, 7.5)) {
    const h = rr(12, 17);
    tree(
      R() < 0.5 ? "rain" : "wide",
      W(x, 0.6, -rr(738, 750), { sx: h * 1.35, sy: h, sz: h }),
      null,
      false,
    );
  }

  // ---- the far shore. deg is the angle seen from the last stop, + to the right; s how far along the route it stands
  const spot = (deg, s) => X + Math.tan((deg * Math.PI) / 180) * (s - TIP + 9);
  let made = 0;
  const block = (deg, s, w, l, y0, h, c, look, dx = 0) =>
    put(
      "f_block",
      W(spot(deg, s) + dx, y0, -s, { sx: w, sy: h, sz: l }),
      new T.Color(c),
      [...look, (++made * 5.17) % 50],
    );
  // glass walls that are not plain boxes
  const curtain = (color, bay) =>
    std(
      { color, roughness: 0.1, metalness: 0.42, side: T.DoubleSide },
      {
        key: "k_curtain" + bay,
        env: 1.25,
        color: `{vec2 q=vec2((vGW.x-vGW.z)/${bay.toFixed(1)},vGW.y/3.6),f=fract(q),w=fwidth(q);float k=1.-smoothstep(.3,1.,max(w.x,w.y));float l=max(smoothstep(.06+w.x,.06,min(f.x,1.-f.x)),smoothstep(.09+w.y,.09,min(f.y,1.-f.y)));diffuseColor.rgb*=(.72+.5*hsh(floor(q)))*k+.97*(1.-k);diffuseColor.rgb*=1.-.4*l*k-.1*(1.-k);}`,
        frag: (f) =>
          f.replace(
            "#include <emissivemap_fragment>",
            `{vec2 q=vec2((vGW.x-vGW.z)/${bay.toFixed(1)},vGW.y/3.6),w=fwidth(q);float k=1.-smoothstep(.3,1.,max(w.x,w.y));totalEmissiveRadiance+=vec3(.86,.92,1.)*uNight*.55*mix(.14,step(.8,hsh(floor(q)+3.)),k);}`,
          ),
      },
    );
  const BAND = [60, 0.5, 0],
    PLAIN = [3, 0.36, 0.26],
    DARK = [2.4, 0.16, 0.08];
  // left: a green glass front between white shoulders, a grey tower behind it
  {
    const s = 782,
      x = spot(7.6, s);
    plain(
      new T.CylinderGeometry(15, 15, 62, 28, 1, false, 0, Math.PI * 2)
        .scale(0.8, 1, 0.6)
        .translate(x - 3, 37, -s + 6),
      curtain(0x3b8583, 2.4),
    );
    block(7.6, s + 6, 22, 14, 0, 60, "#e6e7e3", BAND, 7);
    block(7.6, s + 2, 36, 26, 0, 9, "#e8e7e1", BAND, 1);
    block(7.6, s + 26, 22, 16, 0, 88, "#87919a", DARK, 7);
    block(7.6, s + 26, 25, 18, 82, 7, "#a9b2b8", DARK, 7);
  }
  // the blue tower with its corners cut away towards the top
  {
    const s = 776,
      x = spot(13, s),
      sh = new T.Shape();
    [
      [-14, 0],
      [14, 0],
      [14, 73],
      [7, 82],
      [-3, 82],
      [-14, 60],
    ].forEach(([a, b], i) => (i ? sh.lineTo(a, b) : sh.moveTo(a, b)));
    const glass = curtain(0x1e5b9a, 2.1);
    plain(
      join([
        new T.ExtrudeGeometry(sh, { depth: 20, bevelEnabled: false }).translate(
          x,
          0,
          -s - 10,
        ),
        box(9, 68, 25, x + 5, 34, -s),
      ]),
      glass,
    );
    plain(box(1.1, 78, 0.6, x - 1.5, 39, -s + 12.7), steelDark);
    block(13, s + 8, 15, 14, 0, 34, "#27507c", DARK, -24);
  }
  // the white tower in stripes, on its long low base
  block(19.6, 780, 30, 22, 0, 76, "#f3f3f0", BAND);
  block(19.6, 780, 24, 28, 0, 76, "#f3f3f0", BAND);
  block(19.6, 780, 26, 24, 76, 6, "#f6f6f3", [60, 1, 0]);
  block(19.6, 772, 62, 18, 0, 13, "#ecebe5", BAND, 14);
  // cream flats with red hats, then the four slim towers
  block(-3, 790, 24, 18, 0, 50, "#e6d9c4", PLAIN);
  block(-3, 790, 14, 14, 50, 7, "#e6d9c4", PLAIN, -3);
  plain(
    new T.ConeGeometry(11, 5, 4)
      .rotateY(Math.PI / 4)
      .translate(spot(-3, 790) - 3, 59.4, -790),
    std({ color: 0xa8432f, roughness: 0.8 }),
  );
  {
    const hats = [];
    for (const [deg, s, h] of [
      [29.4, 828, 88],
      [33.2, 818, 98],
      [36.4, 840, 104],
      [40, 822, 92],
    ]) {
      const x = spot(deg, s);
      for (const [dx, dz, w, l, k] of [
        [0, 0, 13, 17, 1],
        [-6.5, 3, 7, 12, 0.93],
        [6.5, 3, 7, 12, 0.9],
      ])
        put(
          "tower",
          W(x + dx, 0, -s + dz, { sx: w, sy: h * k, sz: l }),
          new T.Color("#dfeae6"),
          [2, (++made * 3.7) % 9, 0, 0],
        );
      hats.push(
        box(6, 9, 8, x, h + 4, -s),
        box(15, 1.1, 14, x, h + 9, -s),
        box(9, 0.8, 9, x, h + 5.4, -s),
      );
    }
    plain(join(hats), std({ color: 0x59646a, roughness: 0.6 }));
  }
  // what fills the gaps, near and in the haze
  for (const [deg, s, w, h, c, look] of [
    [-42, 800, 26, 34, "#d8d2c6", PLAIN],
    [-37, 830, 22, 60, "#c3c9cc", PLAIN],
    [-33.5, 850, 18, 72, "#aab4ba", DARK],
    [-30, 800, 30, 26, "#e2ddd2", BAND],
    [-26.5, 840, 22, 44, "#d6cdbd", PLAIN],
    [-22.6, 815, 20, 50, "#e4dfd6", PLAIN],
    [-19.8, 850, 18, 62, "#9fb2bd", DARK],
    [-16.4, 800, 34, 28, "#d9d2c4", PLAIN],
    [-12.6, 835, 20, 48, "#cfc9bd", PLAIN],
    [-8.6, 800, 30, 30, "#e6e2d8", BAND],
    [1.2, 850, 20, 34, "#b9c4c8", PLAIN],
    [3.4, 870, 16, 78, "#8d8f8a", DARK],
    [5, 880, 15, 90, "#6f7d86", DARK],
    [24.6, 796, 30, 24, "#ebe6da", PLAIN],
    [26.6, 850, 22, 60, "#cfd2cf", PLAIN],
    [31.4, 794, 40, 20, "#eae6dc", BAND],
    [44, 840, 24, 66, "#c2cacd", DARK],
  ])
    block(deg, s, w, w * 0.8, 0, h, c, look);
  for (let i = 0; i < 46; i++)
    block(
      rr(-46, 46),
      rr(960, 1180),
      rr(20, 40),
      26,
      0,
      rr(34, 90) + (R() < 0.25 ? rr(20, 70) : 0),
      pick(["#c4ccd0", "#d6d2c8", "#aebbc3", "#cbd0cf"]),
      pick([PLAIN, DARK, PLAIN]),
    );

  // where people sit on the lawn, all turned to the water
  const seats = [];
  // and a few spots near the way in, kept for people of the crowd who get up again
  const sits = [
    [-10.6, 7.9],
    [-13.4, 5.8],
    [-12.4, 9.6],
  ];
  for (let i = 0; i < 400 && seats.length < 26; i++) {
    const a = -(9 + 40 * R() ** 1.3),
      deep = lawnAt(a);
    if (deep < 6) continue;
    const o = HALF + 1.6 + R() * (deep - 2.4),
      group = R() < 0.35 ? 1 : R() < 0.7 ? 2 : 3;
    if (seats.some((q) => Math.hypot(q.a - a, q.o - o) < 2.9)) continue;
    // a group spreads towards the way in, so more room is left on that side
    if (a > -17.5 && o < 9.8) continue;
    for (let k = 0; k < group; k++) {
      const w = a + k * rr(0.75, 0.95),
        d = o + rr(-0.25, 0.25),
        turn = rr(-0.45, 0.45);
      const m = onLoop(w, d, DECK - 0.02, { ry: Math.PI + turn });
      seats.push({ a: w, o: d, m });
    }
  }
  reseed(before);
  return {
    seats,
    loop,
    /** [u, t, the way they face: the water], for arrivals.js */
    sits: sits.map(([a, o], i) => {
      const [u, t, h] = loop(a, o);
      return [u, t, h + Math.PI / 2 + [0.2, -0.15, 0.3][i]];
    }),
    /** how high someone stands there: on the skywalk, on the steps, on the terrace, the path or the lawn */
    height(u, t) {
      const down = (t - 0.2) / RUN;
      if (down <= 0) return top;
      if (down < N + 1) return top - ((TOP - DECK) / (N + 1)) * down;
      return DECK + 0.01;
    },
    /** from the lake's own metres to the world */
    place: ([u, t], y, out) => out.set(u, y, -t).applyMatrix4(Q),
  };

  // where the flowers thin out
  function vary(a) {
    return 0.5 + 0.5 * Math.sin(a * 9.3 + 1) * Math.sin(a * 23.1);
  }
}
