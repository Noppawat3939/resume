// The end of the run: the lake of Benjakitti Park beside the Queen Sirikit convention centre, set out from photographs of the real place.
// A ramp leaves the skywalk for a round white-ribbed plaza on the water, with bougainvillea along its edge and the towers of Ratchada
// Road on the far shore. Along the ramp, t is metres from where the skywalk ends and u is metres to the right.
import * as T from "three";
import { at as along, dy, hd, px, ss } from "./path.js";

export const TIP = 499; // the skywalk ends here, a few steps past the last stop
export const WHITE = 17; // its rail turns white this many metres before that
const RAMP = 30, // length of the slope down
  DECK = 1.05, // height of the plaza above the water
  RADIUS = 28,
  CENTRE = 62, // metres from the end of the skywalk to the middle of the plaza
  WAY = 3.5, // half the width of the way in
  LAMPS = 8;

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
  led,
  bankX,
  mats: { steel, steelDark, conc },
  random: { R, rr, pick, reseed },
}) {
  const before = reseed(6607);
  const both = [-1, 1],
    top = dy(TIP),
    X = px(TIP);
  const Q = W(X, 0, -TIP, { ry: hd(TIP) });
  const at = (u, y, t, o) => Q.clone().multiply(W(u, y, -t, o));
  const local = (g, mat, o) => plain(g.applyMatrix4(Q), mat, o);
  const turned = () => rr(0, 6.28);
  // a place on the way in; before the ramp starts (t < 0) it follows the bend of the skywalk
  const back = Q.clone().invert();
  const place = (u, v, t) => {
    if (t >= 0) return [u, y(t) + v, -t];
    const s = TIP + t,
      a = hd(s),
      [x, z] = along(s);
    return new T.Vector3(x + u * Math.cos(a), dy(s) + v, z - u * Math.sin(a))
      .applyMatrix4(back)
      .toArray();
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
    (x, s) => s > TIP - 6 && s < 700 && Math.abs(x) < bankX(s) - 5,
  );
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

  // ---- the ramp and the way in
  const height = (t) =>
      top + (DECK - top) * (t < RAMP ? ss(-4, RAMP + 3, t) : 1),
    h0 = height(0) - top,
    y = (t) => height(t) - h0 * (1 - ss(0, 8, t)),
    side = (t) => 2.36 + (WAY - 2.36) * ss(0, 7, t),
    LAST = CENTRE - Math.sqrt(RADIUS ** 2 - WAY ** 2) + 0.6;
  /** a strip along the ramp; its points are [metres from the middle, height above the deck] */
  const strip = (pts, a, b, step = 1) => {
    const pos = [],
      uv = [],
      idx = [],
      N = Math.ceil((b - a) / step);
    for (let i = 0; i <= N; i++) {
      const t = a + ((b - a) * i) / N;
      pts(t).forEach(([u, v]) => {
        pos.push(...place(u, v, t));
        uv.push(u * 0.34, t * 0.34);
      });
      const k = pos.length / 3 / (i + 1);
      if (i)
        for (let j = 0; j < k - 1; j++) {
          const q = i * k + j;
          idx.push(q - k, q - k + 1, q, q, q - k + 1, q + 1);
        }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const f = g.toNonIndexed();
    f.computeVertexNormals();
    return f;
  };
  floor.side = T.DoubleSide;
  local(
    strip(
      (t) => [
        [-side(t), -0.012],
        [side(t), -0.012],
      ],
      -1.5,
      LAST,
    ),
    floor,
    { cast: true },
  );
  const rails = [],
    thin = [];
  for (const q of both) {
    rails.push(
      strip(
        (t) => [
          [q * side(t), 0.02],
          [q * (side(t) + 0.16), 0.02],
          [q * (side(t) + 0.16), -0.5],
          [q * (side(t) - 0.5), -0.5],
        ],
        0,
        LAST,
      ),
    );
    for (const [v, r] of [
      [1.05, 0.045],
      [0.62, 0.025],
      [0.2, 0.025],
    ])
      rails.push(
        strip(
          (t) => {
            const u = q * (side(t) + 0.06);
            return [
              [u - r, v - r],
              [u - r, v + r],
              [u + r, v + r],
              [u + r, v - r],
              [u - r, v - r],
            ];
          },
          -WHITE,
          LAST,
          1.5,
        ),
      );
    for (let t = -WHITE; t < LAST; t += 1.55)
      rails.push(box(0.09, 1.12, 0.09, ...place(q * (side(t) + 0.06), 0.5, t)));
    // the gate, standing open: a short fixed panel and a leaf folded back along the rail
    const G = RAMP + 1.5,
      leaf = (a, b) => {
        const n = 11;
        for (const v of [0.12, 1.05])
          thin.push(bar([a[0], y(G) + v, a[1]], [b[0], y(G) + v, b[1]], 0.05));
        for (let i = 0; i <= n; i++) {
          const k = i / n;
          thin.push(
            box(
              0.026,
              0.95,
              0.026,
              a[0] + (b[0] - a[0]) * k,
              y(G) + 0.58,
              a[1] + (b[1] - a[1]) * k,
            ),
          );
        }
      };
    leaf([q * WAY, -G], [q * (WAY - 1.3), -G]);
    leaf([q * (WAY - 1.3), -G], [q * (WAY - 0.75), -G - 1.7]);
    thin.push(box(0.12, 1.25, 0.12, q * (WAY - 1.3), y(G) + 0.62, -G));
  }
  local(join(rails), white, { cast: true });
  local(join(thin), white, { cast: true, noMirror: true });
  local(
    join(
      both.map((q) =>
        strip(
          (t) => [
            [q * (side(t) - 0.05), 0.05],
            [q * (side(t) - 0.1), 0.07],
          ],
          -WHITE,
          LAST,
        ),
      ),
    ),
    led,
    { recv: false },
  );
  const piles = [];
  for (let t = 3; t < LAST; t += 7)
    both.forEach((q) => {
      const h = y(t) - 0.3;
      piles.push(cyl(0.22, h + 0.5, 12, q * 1.7, h / 2 - 0.25, -t));
    });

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
  // the same hedge along the shore, seen from far away
  const edge = [];
  for (const q of both)
    for (let s = 520; s < 700; s += 1.1)
      edge.push([q * (bankX(s) + 3.4), s, q]);
  for (let x = -142; x < 142; x += 1.1) edge.push([x, 704.5, 0]);
  edge.forEach(([x, s]) => {
    if (Math.sin(x * 0.11 + s * 0.07) < -0.82) return;
    const w = rr(1.6, 2.4);
    bloom(
      W(x + rr(-0.5, 0.5), 0.35, -s + rr(-0.4, 0.4), {
        ry: turned(),
        sx: w,
        sy: w * rr(0.6, 0.8),
        sz: w,
      }),
    );
  });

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
    const frond = [];
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * 6.283,
        up = 0.9 + 0.5 * Math.sin(k * 2.4),
        f = (r) => [
          Math.cos(a) * r * 2.9,
          up * Math.sin(r * 2.3) - 1.5 * r * r,
          Math.sin(a) * r * 2.9,
        ];
      for (let i = 0; i < 4; i++)
        frond.push(bar(f(i / 4), f((i + 1) / 4), 0.6 - i * 0.12, 0.05));
    }
    pool("k_frond", join(frond), std({ color: 0x4c6b2e, roughness: 0.8 }), {
      noMirror: true,
      block: 150,
    });
    pool(
      "k_trunk",
      join([new T.CylinderGeometry(0.17, 0.3, 1, 8).translate(0, 0.5, 0)]),
      std({ color: 0xb3ab9c, roughness: 0.9 }),
      { block: 150 },
    );
    const palm = (x, s) => {
      const h = rr(8, 11.5),
        k = rr(1, 1.3);
      put("k_trunk", W(x, 0.5, -s, { sy: h }));
      put("k_frond", W(x, h + 0.4, -s, { ry: turned(), sx: k, sy: k, sz: k }));
    };
    for (const q of both)
      for (let s = 515; s < 695; s += rr(11, 17)) palm(q * (bankX(s) + 6), s);
    for (let x = -135; x < 140; x += rr(10, 24)) palm(x, 708);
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
      x = spot(-14.5, s);
    plain(
      new T.CylinderGeometry(15, 15, 62, 28, 1, false, 0, Math.PI * 2)
        .scale(0.8, 1, 0.6)
        .translate(x - 3, 37, -s + 6),
      curtain(0x3b8583, 2.4),
    );
    block(-14.5, s + 6, 22, 14, 0, 60, "#e6e7e3", BAND, 7);
    block(-14.5, s + 2, 36, 26, 0, 9, "#e8e7e1", BAND, 1);
    block(-14.5, s + 26, 22, 16, 0, 88, "#87919a", DARK, 7);
    block(-14.5, s + 26, 25, 18, 82, 7, "#a9b2b8", DARK, 7);
  }
  // the blue tower with its corners cut away towards the top
  {
    const s = 776,
      x = spot(-6.8, s),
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
    block(-6.8, s + 8, 15, 14, 0, 34, "#27507c", DARK, 24);
  }
  // the white tower in stripes, on its long low base
  block(2.2, 780, 30, 22, 0, 76, "#f3f3f0", BAND);
  block(2.2, 780, 24, 28, 0, 76, "#f3f3f0", BAND);
  block(2.2, 780, 26, 24, 76, 6, "#f6f6f3", [60, 1, 0]);
  block(2.2, 772, 62, 18, 0, 13, "#ecebe5", BAND, 14);
  // cream flats with red hats, then the four slim towers
  block(9.4, 790, 24, 18, 0, 42, "#e6d9c4", PLAIN);
  block(9.4, 790, 14, 14, 42, 9, "#e6d9c4", PLAIN, -3);
  plain(
    new T.ConeGeometry(11, 5, 4)
      .rotateY(Math.PI / 4)
      .translate(spot(9.4, 790) - 3, 53.4, -790),
    std({ color: 0xa8432f, roughness: 0.8 }),
  );
  {
    const hats = [];
    for (const [deg, s, h] of [
      [13.2, 828, 104],
      [18.6, 818, 116],
      [21.6, 840, 122],
      [24.6, 822, 118],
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
    [-40, 800, 26, 44, "#d8d2c6", PLAIN],
    [-34, 830, 24, 78, "#c3c9cc", PLAIN],
    [-29.5, 800, 30, 36, "#e2ddd2", BAND],
    [-25.5, 850, 20, 92, "#9fb2bd", DARK],
    [-21.5, 815, 22, 54, "#d6cdbd", PLAIN],
    [-1.6, 850, 20, 58, "#b9c4c8", PLAIN],
    [6.6, 850, 22, 50, "#cfd2cf", PLAIN],
    [10.8, 860, 18, 64, "#c9ccc8", PLAIN],
    [16, 796, 26, 32, "#ebe6da", PLAIN],
    [22.4, 794, 40, 24, "#eae6dc", BAND],
    [28.6, 812, 24, 46, "#e0d8c9", PLAIN],
    [32.6, 850, 22, 82, "#b4a08c", PLAIN],
    [37, 810, 30, 40, "#d9d6cd", BAND],
    [41, 840, 24, 66, "#c2cacd", DARK],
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

  reseed(before);

  // where the flowers thin out
  function vary(a) {
    return 0.5 + 0.5 * Math.sin(a * 9.3 + 1) * Math.sin(a * 23.1);
  }
}
