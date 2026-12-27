// The first part of the run: up the footbridge outside MRT Lumphini, over Rama IV Road, through Lumphini Park, up the S-shaped bridge
// over the pond, across Wireless Road and onto the red start of the Green Bridge. Set out from photographs of the real place.
// Along the path, places are in metres from the MRT exit (m). Off it, x and n are metres right of and ahead of that exit.
import * as T from "three";
import { FROM, LEAD, at, dy, half, offPath, ss } from "./path.js";
import { buildDogPark } from "./dogpark.js";
import { buildWireless, wirelessRoad } from "./wireless.js";
import { buildLumphini, flyTop, underFly } from "./lumphini.js";

const [OX, OZ] = (([x, z]) => [x, z + 100])(at(100 - LEAD));
const END = FROM + LEAD;
const CROSS = 209, // where the path crosses Wireless Road
  RED = 224, // the red deck starts
  RAMA = 46; // Rama IV Road
const [CROSS_X, CROSS_Z] = at(CROSS - LEAD);
const WIRE = OZ - CROSS_Z; // Wireless Road, metres ahead of the exit
const POND = [12, 128, 40, 17.5]; // middle and half size of the pond

/** Roads in the scene's own s, with their lanes on each side of the median. oldLot: the cars of the car park that is now the dog park. */
export const FRONT_ROADS = [
  {
    s: RAMA - OZ,
    lanes: [3.15, 6.65, 9.6],
    // the inside lanes run up over the Thai-Belgian flyover: how high, at world x
    rise: (x) => flyTop(x - OX),
  },
  {
    ...wirelessRoad(CROSS_X, WIRE - OZ),
    oldLot: [
      [112, 1],
      [117.5, -1],
    ].flatMap(([n, dir], row) =>
      Array.from({ length: 11 }, (_, i) => [
        OX - 96 + i * 5.4,
        n - OZ,
        dir,
      ]).filter((_, i) => (i * 7 + row * 3) % 6),
    ),
  },
];
/** The water: x from, x to, s from, s to. */
export const FRONT_POND = [OX - 34, OX + 64, 104 - OZ, 152 - OZ];

export function buildFront({
  tex,
  std,
  lampMat,
  pools,
  pool,
  put,
  plain,
  sweep,
  flat,
  tree,
  tower,
  free,
  M,
  D,
  W,
  P,
  box,
  cyl,
  join,
  bar,
  tuftGeo,
  led,
  mats: { steel, steelDark, conc, lawn, corr },
  random: { R, rr, pick, reseed },
}) {
  const before = reseed(8111);
  // what this file adds can be cleared again where Wireless Road needs the room; the Green Bridge's own things stay
  const mine = Object.fromEntries(
    Object.entries(pools).map(([n, p]) => [n, p.m.length]),
  );
  const KIND = {
    tree: /^((rain|wide|small)(L|W\d|I\d)|f_bole)$/,
    petal: /^f_petal$/,
    skyline: /^(tower|mast|beacon|spire|crown)$/,
    lamp: /^road(Pole|Lamp)$/,
  };
  const purge = (kind, test) =>
    Object.entries(pools).forEach(([n, p]) => {
      if (!KIND[kind].test(n)) return;
      const keep = p.m.map(
        ({ elements: e }, i) =>
          i < (mine[n] || 0) || !test(e[12] - CROSS_X, OZ - e[14] - WIRE),
      );
      if (p.a.length) p.a = p.a.filter((_, i) => keep[i >> 2]);
      p.c = p.c.filter((_, i) => keep[i]);
      p.m = p.m.filter((_, i) => keep[i]);
    });
  const G0 = 0.35;
  const both = [-1, 1];
  const hsl = (h0, h1, s, l0, l1) =>
    new T.Color().setHSL(rr(h0, h1), s, rr(l0, l1));
  // the path here turns back on itself, so blocks are squares on the ground
  const block = (m) =>
    `F${Math.floor(m.elements[14] / 45)}_${Math.floor(m.elements[12] / 45)}`;
  const set = (name, m, c) => {
    m.block = block(m);
    put(name, m, c);
  };
  const on = (m, lat, y, o) => D(m - LEAD, lat, y, o); // y from the deck
  const up = (m, lat, y, o) => M(m - LEAD, lat, y, o); // y from the water
  const spot = (m, lat, y) => P(m - LEAD, lat, dy(m - LEAD) + y);
  const G = (x, y, n, o) => W(OX + x, y, OZ - n, o);
  const near = (x, n) => offPath(OX + x, OZ - n);
  const wide = (m) => half(m - LEAD);
  const plant = (kind, m, c) => {
    // full trees where the run passes close, in small blocks that swap to cards; the rest are cards from the start, in large blocks
    const e = m.elements,
      full = offPath(e[12], e[14]) < (kind === "small" ? 6 : 30);
    m.block = full
      ? block(m) + ",0"
      : `F${Math.floor(e[14] / 130)}_${Math.floor(e[12] / 130)},1`;
    tree(kind, m, c, full);
  };
  const DEEP = new T.Color("#cfe6b0");
  const turned = () => rr(0, 6.28);

  // ---- decks. uv carries metres across and along, so the paint follows the bends
  const K = 0.34;
  const deck = (a, b, mat, step = 0.6) => {
    const pos = [],
      uv = [],
      nor = [],
      idx = [],
      n = Math.ceil((b - a) / step);
    for (let i = 0; i <= n; i++) {
      const m = a + ((b - a) * i) / n,
        w = wide(m);
      [-w, w].forEach((lat) => {
        const p = spot(m, lat, 0);
        pos.push(p.x, p.y, p.z);
        uv.push(lat * K, m * K);
        nor.push(0, 1, 0);
      });
      if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return plain(g, mat, { cast: true });
  };
  const surface = (key, base, paint) =>
    std(
      {
        map: tex.tra_d,
        normalMap: tex.tra_n,
        roughness: 0.86,
        normalScale: new T.Vector2(0.18, 0.18),
        side: T.DoubleSide,
      },
      {
        key,
        color: `{float lat=vMapUv.x/${K},m=vMapUv.y/${K},al=fwidth(lat)+.005,am=fwidth(m)+.005;vec2 gp=vGW.xz;float g1=mix(vns(gp*70.),.5,smoothstep(.004,.02,al)),g2=vns(gp*.8)*.6+vns(gp*5.)*.4;vec3 c=vec3(${base});c*=.84+.22*g2+.12*g1;${paint}diffuseColor.rgb=c;}`,
      },
    );
  const tiles = surface(
    "f_tiles",
    ".33,.325,.31",
    "vec2 q=vec2(lat,m)*2.5;vec2 f=abs(fract(q)-.5);float far=1.-smoothstep(.02,.12,max(al,am));c*=1.+(.22*hsh(floor(q))-.12)*far;c*=1.-.35*smoothstep(.46,.49,max(f.x,f.y))*far;c=mix(c,vec3(.62,.4,.05)*(.8+.3*g2),smoothstep(.16+al,.16-al,abs(lat))*.85);",
  );
  const track = surface(
    "f_track",
    ".075,.08,.084",
    "c*=1.+.5*(g1-.5);float w=smoothstep(.04+al,.04-al,abs(abs(lat)-2.9));float d=smoothstep(.04+al,.04-al,abs(lat-.2))*step(fract(m/4.),.5);c=mix(c,vec3(.6),max(w,d)*.85);",
  );
  const cream = surface(
    "f_cream",
    ".66,.5,.325",
    "c*=.95+.07*g1;c=mix(c,c*vec3(.86,.84,.8),smoothstep(.5,.75,vns(gp*.35))*.5);c*=1.-.45*smoothstep(.014+am,.008,abs(fract((m-111.)/5.5)-.5)*5.5);",
  );
  const red = surface(
    "f_red",
    ".5,.105,.125",
    `float r=m-${RED}.,zone=max(step(0.,r)*step(r,9.),step(27.,r)*step(r,34.)),side=step(0.,lat+.35);float k=(r+lat*.16*(side*2.-1.)+side*.5)/.5;float id=mod(floor(k),4.);vec3 st=id<1.?vec3(.78,.74,.72):id<2.?vec3(.62,.2,.24):id<3.?vec3(.72,.42,.44):c;c=mix(c,st*(.86+.2*g2),zone);
    float wide=1.-smoothstep(252.,262.,m);vec3 pv=vec3(.42,.42,.4)*(.82+.3*hsh(floor(vec2(lat*2.2,r*1.1))));c=mix(c,pv,smoothstep(-al,al,lat-2.02));c=mix(c,vec3(.05),smoothstep(al,-al,lat+2.62)*wide);c=mix(c,vec3(.72,.4,.03)*(.8+.3*g2),smoothstep(al,0.,abs(lat+mix(2.12,2.42,wide))-.1));`,
  );
  const PARK = 98,
    BRIDGE = 107;
  deck(-40, PARK, tiles, 1);
  deck(PARK, BRIDGE, track);
  deck(BRIDGE, RED, cream, 0.5);
  deck(RED, END, red);

  // a strip along one side of the path (q: -1 left, 1 right); its points are [metres out from the edge of the deck, height]
  const strip = (q, pts, a, b, mat, o = {}) =>
    plain(
      sweep(pts, a - LEAD, b - LEAD, {
        step: o.step || 0.75,
        edge: (s, l) => q * (half(s) + l),
      }),
      mat,
      { cast: true, ...o },
    );
  const rail = (off, y, r, a, b, mat) =>
    both.forEach((q) => {
      const [i, u] = [off - r, off + r];
      strip(
        q,
        [
          [i, y - r],
          [i, y + r],
          [u, y + r],
          [u, y - r],
          [i, y - r],
        ],
        a,
        b,
        mat,
      );
    });
  const fascia = (a, b, mat) =>
    both.forEach((q) =>
      strip(
        q,
        [
          [-0.02, 0.06],
          [0.12, 0.06],
          [0.12, -0.55],
          [-0.4, -0.55],
        ],
        a,
        b,
        mat,
      ),
    );

  // ---- the footbridge: cream steel rail, upright bars, round piers
  const paint = std({
    color: 0xd9dccf,
    roughness: 0.55,
    metalness: 0.1,
    side: T.DoubleSide,
  });
  pool(
    "f_bar",
    new T.CylinderGeometry(0.013, 0.013, 1.02, 5, 1, true).translate(
      0,
      0.62,
      0,
    ),
    paint,
    { cast: true, noMirror: true, far: 90 },
  );
  pool("f_post", box(0.07, 1.16, 0.07, 0, 0.58, 0), paint, {
    cast: true,
    far: 160,
  });
  pool("f_pier", cyl(0.42, 1, 18, 0, 0.5, 0), conc, { cast: true });
  pool("f_cap", box(3.9, 0.5, 0.9), conc, { cast: true });
  for (let m = -40; m < 96; m += 0.14)
    both.forEach((q) => set("f_bar", on(m, q * (wide(m) - 0.06), 0)));
  for (let m = -40; m < 96; m += 2)
    both.forEach((q) => set("f_post", on(m, q * (wide(m) - 0.06), 0)));
  rail(-0.06, 1.18, 0.035, -40, 96, paint);
  rail(-0.06, 0.12, 0.022, -40, 96, paint);
  fascia(-40, 94, conc);
  for (const m of [-10, 8, 29, 63, 76]) {
    set("f_pier", up(m, 0, 0.3, { sy: dy(m - LEAD) - 0.9 }));
    set("f_cap", on(m, 0, -0.75));
  }

  // ---- the S bridge: a smooth waving top tube, leaning posts, thin curved uprights, ribs that wrap under the deck
  {
    const mint = std({
      color: 0xa3d8c8,
      roughness: 0.45,
      metalness: 0.08,
      side: T.DoubleSide,
    });
    const wire = std({ color: 0xc4d6d0, roughness: 0.4, metalness: 0.6 });
    const A = BRIDGE + 0.5;
    const tube = (pts, r, n, k) =>
      new T.TubeGeometry(new T.CatmullRomCurve3(pts), n, r, k);
    const high = (m, q) =>
        1.24 +
        0.15 * Math.sin(m * 0.5 + q * 1.4) +
        0.07 * Math.sin(m * 1.17 + q),
      out = (m, q) => 0.12 + 0.09 * Math.sin(m * 0.37 + q * 2);
    // built in lengths, so only the ones in view are drawn
    const LONG = 19.5;
    for (let a = A; a < RED; a += LONG) {
      const b = Math.min(RED, a + LONG),
        rails = [],
        thin = [],
        wires = [];
      const along = (f, step, r, k, to) =>
        both.forEach((q) => {
          const n = Math.ceil((b - a) / step),
            p = Array.from({ length: n + 1 }, (_, i) =>
              f(a + ((b - a) * i) / n, q),
            );
          to.push(tube(p, r, n * 2, k));
        });
      along(
        (m, q) => spot(m, q * (wide(m) + out(m, q)), high(m, q)),
        0.8,
        0.052,
        7,
        rails,
      );
      along((m, q) => spot(m, q * (wide(m) + 0.1), 0.1), 1.2, 0.04, 6, rails);
      along(
        (m, q) =>
          spot(
            m,
            q * (wide(m) + 0.05 + out(m, q) * 0.6),
            high(m, q) * 0.62 + 0.04,
          ),
        0.8,
        0.022,
        5,
        thin,
      );
      for (const q of both)
        for (
          let i = Math.ceil((a - A) / 0.82);
          A + i * 0.82 < Math.min(b, RED - 0.4);
          i++
        ) {
          const m = A + i * 0.82,
            w = wide(m),
            big = i % 3 === 0,
            lean = big ? 0.22 * Math.sin(i * 1.7) : 0.12 * Math.sin(i * 2.3),
            end = Math.min(m + lean, RED);
          (big ? rails : thin).push(
            tube(
              [
                spot(m, q * (w + 0.1), 0.05),
                spot(
                  m + lean * 0.3,
                  q * (w + (big ? 0.18 : 0.24)),
                  high(m, q) * 0.45,
                ),
                spot(end, q * (w + out(end, q)), high(end, q)),
              ],
              big ? 0.046 : 0.022,
              5,
              big ? 6 : 4,
            ),
          );
          if (big)
            rails.push(
              tube(
                [
                  spot(m, q * (w + 0.12), 0.2),
                  spot(m, q * (w + 0.27), -0.25),
                  spot(m, q * (w + 0.05), -0.72),
                  spot(m, q * (w - 0.8), -0.92),
                  spot(m, 0, -0.96),
                ],
                0.036,
                8,
                5,
              ),
            );
        }
      for (let k = 0; k < 6; k++)
        along(
          (m, q) => spot(m, q * (wide(m) + 0.1), 0.24 + k * 0.155),
          1.3,
          0.006,
          3,
          wires,
        );
      plain(join(rails), mint, { cast: true });
      plain(join(thin), mint, { cast: true, noMirror: true, far: 70 });
      plain(join(wires), wire, { noMirror: true, far: 26 });
    }
    both.forEach((q) =>
      strip(
        q,
        [
          [-0.02, 0.05],
          [0.08, 0.05],
          [0.08, -0.58],
          [-0.2, -0.58],
          [-0.2, 0],
        ],
        BRIDGE,
        RED,
        mint,
      ),
    );
    plain(
      sweep(
        [
          [-1, -0.16],
          [1, -0.16],
        ],
        BRIDGE - LEAD,
        RED - LEAD,
        { step: 0.75, edge: (s, l) => l * half(s) },
      ),
      mint,
      { cast: true },
    );
    pool("f_mint", cyl(0.27, 1, 16, 0, 0.5, 0), mint, { cast: true });
    pool(
      "f_flare",
      new T.CylinderGeometry(0.28, 0.5, 0.55, 10, 1).translate(0, 0.27, 0),
      mint,
      { cast: true },
    );
    pool("f_foot", box(1.15, 0.95, 1.15), conc, { cast: true });
    for (const m of [
      125, 132, 139, 146, 153, 160, 167, 174, 181, 188, 195, 209, 222,
    ]) {
      const y = m > 192 ? 0.3 : 0.38,
        h = dy(m - LEAD);
      if (h < 1.5) continue;
      set("f_foot", up(m, 0, y - 0.42));
      set("f_flare", up(m, 0, y));
      set("f_mint", up(m, 0, y, { sy: h - y - 0.6 }));
    }
  }

  // ---- the red deck: verge, pickets, a curved planter, old houses close by
  fascia(RED, END, steelDark);
  for (let m = RED; m < END; m += 0.155)
    both.forEach((q) => set("picket", on(m, q * (wide(m) + 0.04), 0)));
  const PLANT = RED + 7,
    planter = std({
      map: tex.pla_d,
      color: 0x7d7f80,
      roughness: 0.7,
      side: T.DoubleSide,
    });
  // it runs into the granite trough of the bridge that follows
  const inner = (m) => 2.06 + 0.22 * ss(252, 262, m),
    outer = (m) => wide(m) - 0.1 + 0.15 * ss(252, 262, m);
  plain(
    sweep(
      [
        [1, 0],
        [1.01, 0.46],
        [1.02, 0.46],
        [1.03, 0.34],
        [2, 0.34],
        [2, 0],
      ],
      PLANT - LEAD,
      FROM,
      {
        step: 0.8,
        edge: (s, l) => {
          const a = inner(s + LEAD),
            b = outer(s + LEAD);
          return l > 1.9 ? b : a + (l > 1.015 ? 0.13 : 0);
        },
      },
    ),
    planter,
    { cast: true },
  );
  for (let m = PLANT + 0.4; m < END; m += 0.4)
    for (let k = 0; k < 2; k++) {
      const h = rr(0.35, 1.05) * (1 - 0.35 * ss(250, 262, m));
      plant(
        "small",
        on(m, rr(inner(m) + 0.3, outer(m) - 0.2), 0.3, {
          ry: turned(),
          sx: h,
          sy: h,
          sz: h,
        }),
        new T.Color(
          R() < 0.16 ? "#c96a6a" : pick(["#ffffff", "#e9f7c4", "#d2f0a4"]),
        ),
      );
    }
  for (let m = RED + 1; m < 256; m += 0.09)
    set(
      "grass",
      on(m, rr(-3.5, -2.8), 0, {
        ry: turned(),
        sx: rr(0.3, 0.5),
        sy: rr(0.2, 0.55),
        sz: rr(0.3, 0.5),
      }),
      hsl(0.24, 0.3, 0.55, 0.45, 0.6),
    );
  {
    const wall = std(
        { normalMap: tex.pla_n, color: 0xcfc8bb, roughness: 0.95 },
        {
          key: "f_wall",
          color:
            "{float w=vns(vGW.zy*vec2(.6,.25))*.6+vns(vGW.zy*3.)*.4;diffuseColor.rgb*=.62+.5*w;}",
        },
      ),
      glass = std({ color: 0x23262a, roughness: 0.4 });
    const walls = [],
      roofs = [],
      panes = [];
    const house = (m, lat, w, d, h) => {
      const to = up(m, lat, G0),
        q = lat < 0 ? 1 : -1;
      walls.push(box(w, h, d, 0, h / 2, 0).applyMatrix4(to));
      roofs.push(box(w + 1.6, 0.22, d + 1.6, 0, h + 0.1, 0).applyMatrix4(to));
      for (let k = 0; k < 3; k++)
        panes.push(
          box(
            0.1,
            1.2,
            1.5,
            (q * w) / 2,
            h - 1.7,
            d / 2 - ((k + 0.6) * d) / 3.2,
          ).applyMatrix4(to),
        );
    };
    house(RED + 13, -9.7, 9, 14, 9.4);
    house(RED + 9, 13.3, 9, 11, 7.6);
    house(RED + 32, -11.4, 9, 12, 7.2);
    house(RED + 34, 13.8, 10, 14, 8);
    plain(join(walls), wall, { cast: true });
    plain(join(roofs), corr, { cast: true });
    plain(join(panes), glass);
    // the blue sign for bicycles
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = "#fff";
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = "#1f86c9";
    g.beginPath();
    g.arc(128, 128, 112, 0, 7);
    g.fill();
    g.strokeStyle = "#fff";
    g.lineWidth = 8;
    g.lineJoin = "round";
    for (const x of [80, 176]) {
      g.beginPath();
      g.arc(x, 152, 30, 0, 7);
      g.stroke();
    }
    g.beginPath();
    for (const line of [
      [80, 152, 108, 106, 160, 106, 126, 152, 80, 152],
      [108, 106, 126, 152],
      [176, 152, 156, 90, 172, 86],
      [98, 92, 118, 92],
    ])
      for (let i = 0; i < line.length; i += 2)
        g[i ? "lineTo" : "moveTo"](line[i], line[i + 1]);
    g.stroke();
    const face = new T.CanvasTexture(c);
    face.colorSpace = T.SRGBColorSpace;
    face.anisotropy = 8;
    const at0 = on(RED + 5, -2.95, 0);
    plain(
      new T.PlaneGeometry(0.62, 0.62)
        .translate(0, 2.55, 0.03)
        .applyMatrix4(at0),
      std({ map: face, roughness: 0.4 }),
      { far: 90 },
    );
    plain(
      join([
        box(0.64, 0.64, 0.03, 0, 2.55, 0),
        cyl(0.032, 2.4, 8, 0, 1.2, -0.02),
      ]).applyMatrix4(at0),
      steel,
      { cast: true, far: 90 },
    );
    pool("f_bollard", cyl(0.07, 3.4, 10, 0, 1.7, 0), steelDark, { cast: true });
    pool(
      "f_glow",
      cyl(0.075, 0.16, 10, 0, 3.46, 0),
      lampMat(0xffd2a0, 0.1, 9),
      {
        recv: false,
      },
    );
    for (let m = RED + 12; m < END - 6; m += 14) {
      set("f_bollard", on(m, 3.4, 0.2));
      set("f_glow", on(m, 3.4, 0.2));
    }
    // overhead wires
    const lines = [];
    for (const dx of [-3, -2, -1.2, 1, 1.8, 2.8])
      for (let k = 0; k < 6; k++) {
        const f = (u) =>
          spot(
            RED + u * 46,
            dx + 1,
            11 + Math.abs(dx) * 0.6 - 2.2 * Math.sin(Math.PI * u),
          ).toArray();
        lines.push(bar(f(k / 6), f((k + 1) / 6), 0.025));
      }
    plain(join(lines), steelDark, { recv: false });
  }

  // ---- trees
  const pondIn = (x, n, more = 0) => {
    const a = (x - POND[0]) / (POND[2] + more),
      b = (n - POND[1]) / (POND[3] + more),
      k = Math.atan2(b, a);
    return (
      a * a + b * b <
      (1 + 0.07 * Math.sin(k * 3 + 1) + 0.05 * Math.sin(k * 5)) ** 2
    );
  };
  const clearOf = (x, n, r) => near(x, n) > r + 3.4;
  const big = (kind, x, n, h, c, wideBy = 1) =>
    plant(
      kind,
      G(x, G0, n, { ry: turned(), sx: h * wideBy, sy: h, sz: h * wideBy }),
      c,
    );
  // flame tree flowers: clusters of orange petals over an umbrella crown
  const petals = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d");
    for (let i = 0; i < 420; i++) {
      const a = turned(),
        d = Math.sqrt(R()) * 112;
      g.fillStyle = `hsl(${rr(10, 30)} ${rr(78, 95)}% ${rr(42, 62)}%)`;
      g.beginPath();
      g.ellipse(
        128 + Math.cos(a) * d,
        128 + Math.sin(a) * d * 0.8,
        rr(2.5, 6),
        rr(1.6, 4),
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
    "f_petal",
    tuftGeo,
    std(
      { map: petals, alphaTest: 0.35, side: T.DoubleSide, roughness: 0.8 },
      {
        key: "f_petal",
        env: 0.8,
        light:
          "reflectedLight.indirectDiffuse+=material.diffuseColor*uSunC*.09;",
      },
    ),
  );
  const flame = (x, n, h, dens) => {
    big("wide", x, n, h, DEEP, 1.25);
    for (let i = 0; i < 520 * dens; i++) {
      const a = turned(),
        d = Math.sqrt(R());
      if (Math.sin(a * 3 + n) + Math.sin(a * 7 + d * 6) < -0.75) continue;
      const r = d * h * 0.76 * (0.75 + 0.25 * Math.sin(a * 5 + x)),
        y = h * (0.97 - 0.42 * d * d) + rr(-0.35, 0.2),
        z = rr(0.45, 0.95);
      set(
        "f_petal",
        G(x + Math.cos(a) * r, G0 + y, n + Math.sin(a) * r, {
          ry: turned(),
          rx: rr(-0.5, 0.5),
          sx: z,
          sy: z * 0.7,
          sz: z,
        }),
      );
    }
  };
  // tall ones at the park edge along Rama IV, framing the footbridge
  for (const q of both)
    for (let x = 10; x < 130; x += rr(7, 11)) {
      const h = Math.min(rr(10, 15), (x - 3.6) * 1.2); // crowns stay clear of the path
      big(R() < 0.6 ? "rain" : "wide", q * x, rr(66, 74), h);
    }
  [
    [-10, 92, 12],
    [11, 90, 11],
    [-11, 104, 12],
    [-19, 98, 14],
    [-26, 106, 13],
    [15, 84, 12],
    [-16, 82, 13],
    [24, 92, 12],
    [36, 96, 13],
    [48, 100, 12],
    [-34, 98, 12],
  ].forEach(([x, n, h], i) =>
    big(i % 2 ? "rain" : "wide", x, n, h, i % 2 ? null : DEEP),
  );
  [
    [14, 152, 9.5],
    [24, 153, 10.5],
    [35, 151, 9],
    [46, 149, 11],
    [58, 138, 10],
    [60, 122, 10],
    [-34, 148, 9],
    [1.5, 153, 8.5],
  ].forEach(([x, n, h], i) => {
    if (clearOf(x, n, 2.5)) flame(x, n, h, 0.7 + 0.5 * (i % 2));
  });
  // slim trees that rise through the loops of the bridge
  pool(
    "f_bole",
    new T.CylinderGeometry(0.1, 0.24, 1, 10, 1, true).translate(0, 0.5, 0),
    std({
      map: tex.rain_w,
      roughness: 0.95,
      color: new T.Color(2.6, 2.4, 2.1),
    }),
    { cast: true },
  );
  [
    [3.5, 126, 7.4, 7],
    [8.5, 127, 8, 7.5],
    [-14, 122, 7, 7],
    [27.5, 126, 5.6, 7],
  ].forEach(([x, n, y, h]) => {
    if (near(x, n) < 3.6) return;
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + x;
      set(
        "f_bole",
        G(x + Math.cos(a) * 0.45, -0.3, n - Math.sin(a) * 0.45, {
          sy: y + h * 0.32,
          rx: Math.sin(a) * 0.07,
          rz: -Math.cos(a) * 0.07,
        }),
      );
    }
    plant(
      "rain",
      G(x, y - 1.4, n, { ry: turned(), sx: h * 1.05, sy: h, sz: h * 1.05 }),
    );
  });
  for (let i = 0; i < 100; i++) {
    const x = rr(-140, 140),
      n = rr(74, WIRE - 16),
      h = rr(9, 14);
    if (Math.abs(x) < 26 && n < 108) continue;
    if (x < -32 && n > 106 && n < 145) continue; // the dog park and the building beside it
    if (pondIn(x, n, 4) || !clearOf(x, n, h * 0.62)) continue;
    big(R() < 0.5 ? "wide" : "rain", x, n, h, null, 1.1);
  }
  // street trees
  for (const n of [WIRE - 14.5, WIRE + 14.5, RAMA - 16])
    for (let x = 12; x < 160; x += rr(9, 13))
      for (const q of both) {
        if (n === RAMA - 16 && x < 26) continue;
        const h = rr(6, 8.5);
        if (clearOf(q * x, n, h * 0.5 + (n > 100 ? 9 : 0)))
          big("rain", q * x, n, h, null, 0.9);
      }
  // beside the red deck: one great rain tree on the right, others behind the houses
  plant("wide", up(RED + 21, 10.4, 0.8, { ry: 1.2, sx: 17, sy: 12.5, sz: 17 }));
  plant("wide", up(RED + 38, -11.5, 0.5, { ry: 3, sx: 13, sy: 11.5, sz: 13 }));
  for (let i = 0; i < 34; i++) {
    const lat = (i % 2 ? 1 : -1) * rr(21, 105),
      h = rr(8, 13);
    plant(
      R() < 0.6 ? "rain" : "wide",
      up(rr(RED + 8, END + 2), lat, G0, { ry: turned(), sx: h, sy: h, sz: h }),
    );
  }

  // ---- ground
  const land = (x0, x1, n0, n1, y, k) =>
    flat(OX + x0, OX + x1, n0 - OZ, n1 - OZ, y, k);
  {
    // the lawn has a hole where the pond is
    const [X, N] = POND,
      far = 420;
    const shape = new T.Shape(
        [
          [-far, 63],
          [far, 63],
          [far, WIRE - 13],
          [-far, WIRE - 13],
        ].map((p) => new T.Vector2(...p)),
      ),
      edge = Array.from({ length: 160 }, (_, i) => {
        const k = (i / 160) * Math.PI * 2;
        let r = 2;
        while (r < 70 && pondIn(X + Math.cos(k) * r, N + Math.sin(k) * r))
          r += 0.25;
        return [X + Math.cos(k) * r, N + Math.sin(k) * r];
      });
    shape.holes.push(new T.Path(edge.map((p) => new T.Vector2(...p))));
    const g = new T.ShapeGeometry(shape),
      p = g.attributes.position,
      u = g.attributes.uv,
      no = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        n = p.getY(i);
      p.setXYZ(i, OX + x, G0, OZ - n);
      u.setXY(i, x * 0.2, n * 0.2);
      no.setXYZ(i, 0, 1, 0);
    }
    plain(g, lawn);
    const pos = [],
      uv = [],
      idx = [];
    [...edge, edge[0]].forEach(([x, n], i) => {
      const d = Math.hypot(X - x, N - n),
        dx = ((X - x) / d) * 1.1,
        dn = ((N - n) / d) * 1.1;
      pos.push(OX + x, G0, OZ - n, OX + x + dx, -0.15, OZ - n - dn);
      uv.push(x * 0.3, n * 0.3, x * 0.3 + 0.3, n * 0.3);
      if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
    });
    const b = new T.BufferGeometry();
    b.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    b.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    b.setIndex(idx);
    b.computeVertexNormals();
    plain(b, lawn);
    edge.forEach(([x, n]) => {
      if (near(x, n) < 3) return;
      for (let k = 0; k < 5; k++) {
        const h = rr(0.25, 0.6);
        set(
          R() < 0.25 ? "reed" : "grass",
          G(x + rr(-0.6, 0.6), 0.1, n + rr(-0.6, 0.6), {
            ry: turned(),
            sx: h * 1.4,
            sy: h,
            sz: h * 1.4,
          }),
          hsl(0.24, 0.3, 0.5, 0.4, 0.55),
        );
      }
    });
  }
  for (let m = 97; m < 108; m += 0.1)
    both.forEach((q) => {
      const lat = q * rr(3.15, R() < 0.5 ? 3.6 : 12);
      if (pondIn(lat, m, 0.4)) return;
      set(
        "grass",
        up(m, lat, 0.3, {
          ry: turned(),
          sx: rr(0.3, 0.6),
          sy: rr(0.12, 0.28),
          sz: rr(0.3, 0.6),
        }),
        hsl(0.25, 0.31, 0.55, 0.42, 0.6),
      );
    });
  const plaza = std(
      { map: tex.pla_d, normalMap: tex.pla_n, roughness: 0.9, color: 0x9ea6ab },
      {
        key: "f_plaza",
        color:
          "{vec2 q=vGW.xz*1.1;vec2 f=abs(fract(q)-.5);float far=1.-smoothstep(.05,.3,fwidth(q.x)+fwidth(q.y));diffuseColor.rgb*=1.+(.24*hsh(floor(q))-.14)*far;diffuseColor.rgb*=1.-.35*smoothstep(.47,.49,max(f.x,f.y))*far;}",
      },
    ),
    pave = std({
      map: tex.pav_d,
      normalMap: tex.pav_n,
      color: 0xbdb8ac,
      roughness: 0.88,
    });
  plain(land(-420, 420, -160, RAMA - 12.4, 0.34, 0.25), plaza);
  plain(land(-420, 420, RAMA + 12.4, 63, 0.36, 0.25), plaza);
  // ---- Rama IV: lane lines, yellow lines beside a planted median, and pools of light under the street lamps at night
  const kerb = std({ color: 0xc9c2a4, roughness: 0.9 });
  [
    [RAMA, 12.4],
    [WIRE, 10.6],
  ].forEach(([n, w], i) => {
    // the surface of Wireless Road and what divides it are in wireless.js
    const middle = (OZ - n).toFixed(3);
    if (!i)
      plain(
        land(-900, 900, n - w, n + w, 0.36, 0.22),
        std(
          { map: tex.asp_d, normalMap: tex.asp_n, roughness: 0.9 },
          {
            key: "f_road" + i,
            color: `{float r=vGW.z-(${middle}),a=abs(r),x=vGW.x,aw=fwidth(r)+.01,ax=fwidth(x)+.01;float gl=dot(diffuseColor.rgb,vec3(.33));vec3 c=vec3(.075,.077,.08)*(.6+gl*2.4);c*=.84+.3*vns(vec2(x*.05,r*.9));float da=0.;for(int i=0;i<2;i++)da=max(da,smoothstep(.07+aw,.07,abs(a-(4.9+float(i)*3.5))));da*=mix(.35,smoothstep(-ax,ax,1.5-abs(mod(x,6.)-3.)),1.-smoothstep(2.,6.,ax));float ye=smoothstep(.08+aw,.08,abs(a-1.05));c=mix(c,vec3(.6),da*.85);c=mix(c,vec3(.6,.36,.04),ye*.9);diffuseColor.rgb=c;}`,
            light: `{float r=abs(vGW.z-(${middle})),dx=(.5-abs(fract((vGW.x-${(OX + 14).toFixed(2)})/30.+.5)-.5))*30.;dx=15.-dx;reflectedLight.indirectDiffuse+=material.diffuseColor*vec3(1.,.72,.42)*uNight*(.12+1.7/(1.+dx*dx*.013+(r-4.)*(r-4.)*.016));}`,
          },
        ),
      );
    if (!i) {
      both.forEach((q) =>
        plain(box(1800, 0.2, 0.3, 0, 0.42, OZ - n - q * w), kerb),
      );
      plain(box(1800, 0.55, 0.7, 0, 0.5, OZ - n), conc, { cast: true });
    }
    for (let x = 5; x < 170; x += rr(0.9, 1.7))
      both.forEach((q) => {
        const h = rr(0.8, 1.3);
        plant("small", G(q * x, 0.6, n, { ry: turned(), sx: h, sy: h, sz: h }));
      });
    for (let x = 14; x < 400; x += 30)
      both.forEach((q) => {
        if (i && near(q * x, n) < 9) return;
        if (!i && underFly(q * x)) return;
        put("roadPole", G(q * x, 0.6, n));
        put("roadLamp", G(q * x, 0.6, n));
      });
  });
  // the park fence along Rama IV
  {
    const green = std({ color: 0x2c5a43, roughness: 0.5, metalness: 0.3 });
    pool(
      "f_fence",
      new T.CylinderGeometry(0.016, 0.016, 1.7, 4, 1, true).translate(
        0,
        0.95,
        0,
      ),
      green,
      { noMirror: true, far: 75 },
    );
    pool("f_fpost", box(0.45, 2.1, 0.45, 0, 1.05, 0), paint, { cast: true });
    for (let x = 4; x < 90; x += 0.17)
      both.forEach((q) => set("f_fence", G(q * x, 0.3, 63)));
    for (let x = 4; x < 90; x += 4.3)
      both.forEach((q) => set("f_fpost", G(q * x, 0.3, 63)));
    plain(
      join(
        [0.5, 1.7].flatMap((y) =>
          both.map((q) => box(86, 0.05, 0.04, OX + q * 47, y + 0.3, OZ - 63)),
        ),
      ),
      green,
      { cast: true },
    );
  }
  for (const m of [86, 103]) {
    set("lampPost", up(m, -3.9, 0.35));
    set("lampGlow", up(m, -3.9, 0.35));
  }

  // ---- the way out of the MRT: glass box on a granite plinth, blue band, stairs going down
  {
    const X = OX + 9.4,
      Z = OZ - 17;
    const glass = std({
        color: 0x9fc3cc,
        roughness: 0.08,
        metalness: 0.35,
        transparent: true,
        opacity: 0.42,
        side: T.DoubleSide,
        depthWrite: false,
      }),
      blue = std({ color: 0x1d3f86, roughness: 0.4 }),
      granite = std({ map: tex.pla_d, color: 0x8d8b86, roughness: 0.5 });
    const steps = [];
    for (let i = 0; i < 9; i++)
      steps.push(box(4.4, 0.1, 0.3, X, 0.42 - i * 0.02, Z + 4.1 - i * 0.55));
    plain(
      join([
        box(5, 0.9, 0.3, X, 0.8, Z - 4.5),
        box(0.3, 0.9, 9, X - 2.5, 0.8, Z),
        box(0.3, 0.9, 9, X + 2.5, 0.8, Z),
        ...steps,
      ]),
      granite,
      { cast: true },
    );
    plain(
      join([
        box(0.05, 1.9, 9, X - 2.5, 2.2, Z),
        box(0.05, 1.9, 9, X + 2.5, 2.2, Z),
        box(5, 1.9, 0.05, X, 2.2, Z - 4.5),
      ]),
      glass,
      { recv: false },
    ).renderOrder = 3;
    const frame = [box(5.9, 0.18, 10.6, X, 3.55, Z)];
    for (const x of [-2.5, 2.5])
      for (let z = -4.5; z <= 4.6; z += 2.25)
        frame.push(box(0.12, 3.2, 0.12, X + x, 1.9, Z + z));
    plain(
      join(frame),
      std({ color: 0xc9cdce, roughness: 0.35, metalness: 0.6 }),
      { cast: true },
    );
    plain(
      join([
        box(5.9, 0.62, 0.16, X, 3.55, Z + 5.36),
        box(0.16, 0.62, 10.6, X - 2.98, 3.55, Z),
      ]),
      blue,
      { cast: true },
    );
    plain(
      box(4.6, 0.04, 8.6, X, 0.4, Z),
      std({ color: 0x0d0e10, roughness: 0.9 }),
    );
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 112;
    const g = c.getContext("2d");
    g.fillStyle = "#1d3f86";
    g.fillRect(0, 0, 1024, 112);
    g.fillStyle = "#fff";
    g.font =
      "600 66px 'Sukhumvit Set', Thonburi, 'Leelawadee UI', 'Noto Sans Thai', sans-serif";
    g.textBaseline = "middle";
    g.fillText("ลุมพินี   Lumphini", 40, 60);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    const name = new T.PlaneGeometry(5.6, 0.61);
    plain(
      join([
        name.clone().translate(X, 3.55, Z + 5.45),
        name
          .clone()
          .rotateY(-Math.PI / 2)
          .translate(X - 3.07, 3.55, Z + 1),
      ]),
      std(
        { map: t, roughness: 0.4, emissive: 0xffffff, emissiveMap: t },
        {
          key: "f_sign",
          frag: (f) =>
            f.replace(
              "#include <emissivemap_fragment>",
              "#include <emissivemap_fragment>\ntotalEmissiveRadiance*=uNight*.9;",
            ),
        },
      ),
    );
  }

  // ---- the city around it: blocks across Rama IV and behind, towers past Wireless Road, and a ring in the haze
  for (let i = 0; i < 40; i++) {
    const x = (R() < 0.5 ? -1 : 1) * rr(24, 150),
      n = rr(-90, 22);
    if (free(OX + x, OZ - n, 13))
      tower(OX + x, OZ - n, rr(12, 22), rr(12, 18), rr(12, 42), 1, null, 0);
  }
  [
    [-104, 34, 30, 124, 0],
    [-138, 6, 36, 92, 1],
    [-168, 34, 40, 172, 0],
    [-214, 10, 42, 128, 2],
    [-262, 34, 40, 96, 0],
    [66, 32, 26, 128, 0],
    [104, 8, 32, 92, 1],
    [138, 32, 38, 184, 0],
    [184, 8, 36, 136, 2],
    [226, 32, 42, 160, 0],
    [280, 10, 40, 112, 1],
  ].forEach(([x, n, w, h, kind]) => {
    if (free(x, -n, w * 0.7)) tower(x, -n, w, w * 0.8, h, kind, null, 0.1);
  });
  for (let i = 0, k = 0; i < 1500 && k < 80; i++) {
    const a = turned(),
      d = rr(240, 900),
      x = OX + Math.sin(a) * d,
      z = OZ - 90 - Math.cos(a) * d;
    if (z < 60 && (Math.abs(x) < 210 || z < -140)) continue; // the rest of the run is there
    const w = rr(18, 42);
    if (!free(x, z, w * 0.8)) continue;
    k++;
    const h = rr(26, 75) + Math.max(0, R() - 0.4) * 190;
    tower(
      x,
      z,
      w,
      rr(18, 40),
      h,
      pick([0, 0, 1, 1, 1, 2]),
      null,
      rr(-0.5, 0.5),
    );
  }

  // ---- night: a strip of light at the foot of the rails, and the lamps every surface nearby is lit by
  both.forEach((q) => {
    const foot = [
      [-0.2, 0.05],
      [-0.16, 0.07],
    ];
    strip(q, foot, -40, 96, led, { recv: false, cast: false });
    strip(q, foot, BRIDGE, RED, led, { recv: false, cast: false });
  });
  reseed(5209);
  buildWireless({
    OX,
    OZ,
    WIRE,
    CX: CROSS_X - OX,
    tex,
    std,
    lampMat,
    pool,
    put,
    plain,
    land,
    purge,
    plant,
    flame,
    G,
    set,
    box,
    cyl,
    join,
    bar,
    mats: { steel, steelDark, lawn, pave },
    random: { rr, R, pick },
  });

  // the landmarks round the junction outside the MRT; they draw nothing from the random sequence
  buildLumphini({ OX, OZ, RAMA, pools, put, plain, std, W });

  // the dog park, last: what it draws from the random sequence changes nothing else
  buildDogPark({
    OX,
    OZ,
    CX: CROSS_X - OX,
    WIRE,
    tex,
    std,
    pool,
    plain,
    put,
    G,
    land,
    purge,
    big,
    join,
    bar,
    box,
    cyl,
    mats: { conc },
  });

  const lamps = [];
  for (let m = -34, i = 0; m < RED - 2; m += 9, i++) {
    if (m > 82 && m < 106) continue;
    lamps.push([m, spot(m, (i % 2 ? 1 : -1) * (wide(m) - 0.2), 1), 5]);
  }
  for (const m of [86, 103]) lamps.push([m, spot(m, -3, 4.2), 80]);
  for (let m = RED + 12; m < END - 6; m += 14)
    lamps.push([m, spot(m, 3.3, 3.5), 60]);
  lamps.sort((a, b) => a[0] - b[0]);

  reseed(before);
  return {
    /** How many frames the pond's mirror may be kept: 0 when nobody can see the water. */
    pondKeep(s, yaw) {
      const m = s + LEAD;
      if (m < 48 || m > 300) return 0;
      if (m > 206) return Math.cos(yaw) < 0.3 ? 4 : 0;
      return m < 88 ? 4 : 2;
    },
    /** Put the lamps nearest the runner into the eight places every shader reads. */
    light(slots, s, yaw) {
      if (s > 70) return;
      const back = Math.cos(yaw) < 0,
        m = s + LEAD;
      let k = 0;
      for (const [q, p, power] of lamps) {
        const d = back ? m - q : q - m;
        if (d < -16 || d > 54 || k > 7) continue;
        slots[k++].set(
          p.x,
          p.y,
          p.z,
          power * ss(-16, -10, d) * (1 - ss(42, 54, d)),
        );
      }
      for (; k < 8; k++) slots[k].w = 0;
    },
  };
}
