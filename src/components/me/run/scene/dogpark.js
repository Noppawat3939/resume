// Lumpini Dog Park, on what was the car park by Wireless Road: opened in February 2026, a little over two rai, a zone for large
// dogs and one for small dogs behind a fence, a double gate between them and the park, play equipment, shade trees, a paw wash and
// bins for what dogs leave behind. Its design is said to be Japanese in spirit: timber, plain lines, nothing loud.
// What it looks like in detail was not published, so the fence, the equipment and their colours here are a fair guess.
// x is metres right of the MRT exit, n metres ahead of it, as in front.js.
import * as T from "three";

export const PARK = { x0: -108, x1: -36, n0: 77, n1: 119, mid: -84 };
const PEN = { x0: -87.5, x1: -80.5, n0: 73 }; // the space between the two gates, outside the south fence
/** Where the dogs of each zone may go, a little inside the fence. */
export const ZONES = {
  large: [PARK.mid + 0.8, PARK.x1 - 0.8, PARK.n0 + 0.8, PARK.n1 - 0.8],
  small: [PARK.x0 + 0.8, PARK.mid - 0.8, PARK.n0 + 0.8, PARK.n1 - 0.8],
};
// play equipment: [what, x, n, turned] with turned 0 for along x
const GEAR = [
  ["aframe", -51, 101, 0],
  ["hurdle", -44, 88, 0],
  ["hurdle", -47.5, 88, 0],
  ["hurdle", -51, 88, 0],
  ["weave", -66, 93, 0],
  ["hoop", -58, 85, 0],
  ["hurdleS", -91, 101, 0],
  ["hurdleS", -95, 101, 0],
  ["walk", -102, 107, 1],
  ["table", -92, 89, 0],
  ["tube", -100, 92.2, 1],
];
const TREES = [
  [-43, 113, 12, "wide"],
  [-71, 116, 11, "rain"],
  [-41, 81, 10.5, "rain"],
  [-72, 99.5, 12, "wide"],
  [-96, 114, 10, "rain"],
  [-105, 97, 9, "wide"],
];
/** People with their dogs: [x, n, zone] */
export const OWNERS = [
  [-74, 86.5, "large"],
  [-100, 84.5, "small"],
];
/** What dogs go round: [x, n, radius] */
export const SOLID = [
  [-51, 101, 1.7],
  [-44, 88, 0.8],
  [-47.5, 88, 0.8],
  [-51, 88, 0.8],
  [-64, 93, 0.9],
  [-66, 93, 0.9],
  [-68, 93, 0.9],
  [-58, 85, 0.8],
  [-91, 101, 0.6],
  [-95, 101, 0.6],
  [-102, 105, 0.6],
  [-102, 107, 0.6],
  [-102, 109, 0.6],
  [-92, 89, 0.8],
  [-100, 92.2, 1],
  [-76.5, 81.5, 1.6], // the shelter
  [-106.6, 84, 1],
  ...TREES.map(([x, n]) => [x, n, 0.7]),
  ...OWNERS.map(([x, n]) => [x, n, 0.6]),
];
export const inPark = (x, n, more = 0) =>
  (x > PARK.x0 - more &&
    x < PARK.x1 + more &&
    n > PARK.n0 - more &&
    n < PARK.n1 + more) ||
  (x > PEN.x0 - 1.5 - more &&
    x < PEN.x1 + 1.5 + more &&
    n > PEN.n0 - 2.2 - more &&
    n < PARK.n0);

export function buildDogPark({
  OX,
  OZ,
  CX,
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
}) {
  const Y = 0.362;
  const w = (x, y, n) => [OX + x, Y + y, OZ - n];
  // everything instanced here is drawn as one block per kind: the park is seen whole or not at all
  const one = (name, m, c) => {
    m.block = "FDOG";
    put(name, m, c);
  };
  // the trees that stood here go; a few chosen ones stay for shade
  purge("tree", (dx, dn) => inPark(dx + CX, dn + WIRE, 1.2));
  for (const [x, n, h, kind] of TREES) big(kind, x, n, h, null, 1.05);

  // ---- ground: worn grass inside, bare along the fence where dogs run and at the gates; concrete in the pen and before it
  const ux = PARK.x0,
    un = PARK.n0;
  plain(
    land(PARK.x0, PARK.x1, PARK.n0, PARK.n1, Y, 0.2),
    std(
      { map: tex.gra_d, normalMap: tex.gra_n, roughness: 0.95 },
      {
        key: "dogfloor",
        env: 0.7,
        color: `{float w=vns(vGW.xz*.09)*.55+vns(vGW.xz*.5)*.3+vns(vGW.xz*3.)*.15;vec3 t=diffuseColor.rgb;float l=dot(t,vec3(.3,.6,.1));t=mix(t,l*vec3(.7,1.2,.26),.75);t*=mix(vec3(.3,.4,.26),vec3(.72,.7,.5),w);
        float x=vGW.x-(${(OX + ux).toFixed(2)}),n=(${(OZ - un).toFixed(2)})-vGW.z;float d=min(min(x,${(PARK.x1 - ux).toFixed(1)}-x),min(n,${(PARK.n1 - un).toFixed(1)}-n));d=min(d,abs(x-${(PARK.mid - ux).toFixed(1)}));
        float g=exp(-(pow(x-${(-82 - ux).toFixed(1)},2.)+n*n*2.)/7.)+exp(-(pow(x-${(-86 - ux).toFixed(1)},2.)+n*n*2.)/7.);
        float bare=clamp(smoothstep(1.5,.4,d)*(.55+.45*vns(vGW.xz*.8))+g+smoothstep(.62,.8,vns(vGW.xz*.21+3.)*.7+vns(vGW.xz*1.6)*.3),0.,1.);
        t=mix(t,vec3(.27,.21,.14)*(.75+.5*vns(vGW.xz*6.)),bare*.85);diffuseColor.rgb=t;}`,
      },
    ),
    { noMirror: true },
  );
  // the pen, the step before it and the paw wash are one piece of concrete
  const stone = [
    land(PEN.x0, PEN.x1, PEN.n0, PARK.n0, Y + 0.004, 0.25),
    land(-85.2, -82.8, PEN.n0 - 2, PEN.n0, Y + 0.004, 0.25),
  ];

  // ---- the fence: steel bars between timber posts, a timber rail on top; gates in a steel frame
  const wood = std({ map: tex.rain_w, color: 0xc49a6c, roughness: 0.78 }),
    iron = std({ color: 0x27302b, roughness: 0.55, metalness: 0.4 });
  // bars every 20 cm: from the run (74 m away at the closest) a denser fence is
  // under a pixel apart anyway, and each bar is 12 triangles
  pool("dg_bar", box(0.022, 1.1, 0.022, 0, 0.66, 0), iron, {
    noMirror: true,
    far: 110,
  });
  pool("dg_post", box(0.11, 1.42, 0.11, 0, 0.71, 0), wood, {
    far: 200,
    noMirror: true,
  });
  const rails = { wood: [], iron: [] };
  const run = (x0, n0, x1, n1, gate) => {
    const len = Math.hypot(x1 - x0, n1 - n0),
      at = (t) => [x0 + (x1 - x0) * t, n0 + (n1 - n0) * t];
    const posts = Math.max(1, Math.ceil(len / 2.4));
    for (let i = 0; i <= posts; i++)
      one("dg_post", G(...insert(at(i / posts))));
    for (let d = 0.2; d < len - 0.08; d += 0.2) {
      const k = d % (len / posts);
      if (k < 0.09 || len / posts - k < 0.09) continue;
      one("dg_bar", G(...insert(at(d / len))));
    }
    const a = at(0),
      b = at(1);
    rails.wood.push(bar(w(a[0], 1.27, a[1]), w(b[0], 1.27, b[1]), 0.13, 0.05));
    rails.iron.push(bar(w(a[0], 0.1, a[1]), w(b[0], 0.1, b[1]), 0.03, 0.03));
    if (gate) {
      // a frame, a brace and a latch: it reads as a gate from across the lawn
      rails.iron.push(
        bar(w(a[0], 1.2, a[1]), w(b[0], 1.2, b[1]), 0.04, 0.04),
        bar(w(a[0], 0.12, a[1]), w(b[0], 1.15, b[1]), 0.03, 0.03),
        box(0.06, 0.12, 0.06).translate(...w(b[0], 0.75, b[1])),
      );
    }
  };
  const insert = ([x, n]) => [x, Y, n];
  const S = PARK;
  [
    [S.x0, S.n0, -86.6, S.n0],
    [-86.6, S.n0, -85.4, S.n0, 1],
    [-85.4, S.n0, -82.6, S.n0],
    [-82.6, S.n0, -81.4, S.n0, 1],
    [-81.4, S.n0, S.x1, S.n0],
    [S.x0, S.n1, S.x1, S.n1],
    [S.x0, S.n0, S.x0, S.n1],
    [S.x1, S.n0, S.x1, S.n1],
    [S.mid, S.n0, S.mid, S.n1],
    [PEN.x0, PEN.n0, PEN.x0, S.n0],
    [PEN.x1, PEN.n0, PEN.x1, S.n0],
    [PEN.x0, PEN.n0, -84.6, PEN.n0],
    [-84.6, PEN.n0, -83.4, PEN.n0, 1],
    [-83.4, PEN.n0, PEN.x1, PEN.n0],
  ].forEach((r) => run(...r));

  // ---- play equipment, painted in a few quiet colours
  const paint = [];
  const add = (c, g) => {
    const k = new T.Color(c),
      n = g.attributes.position.count,
      a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3);
    g.setAttribute("color", new T.BufferAttribute(a, 3));
    paint.push(g);
  };
  // a piece laid out along x at (x, n); r turns it to run along n
  const place = (g, x, n, r) =>
    g.applyMatrix4(
      new T.Matrix4().compose(
        new T.Vector3(...w(x, 0, n)),
        new T.Quaternion().setFromAxisAngle(
          new T.Vector3(0, 1, 0),
          r ? Math.PI / 2 : 0,
        ),
        new T.Vector3(1, 1, 1),
      ),
    );
  const B = (a, b, t, d = t) => bar(a, b, t, d);
  for (const [what, x, n, r] of GEAR) {
    const put = (c, g) => add(c, place(g, x, n, r));
    if (what === "aframe") {
      for (const q of [-1, 1]) {
        put("#b08a5e", B([q * 1.3, 0.02, 0], [0, 1.5, 0], 0.9, 0.05));
        put("#d9b23a", B([q * 1.3, 0.05, 0], [q * 0.85, 0.57, 0], 0.88, 0.02));
        put("#3d5f7a", B([q * 1.25, 0, 0.42], [q * 1.25, 0.25, 0.42], 0.06));
        put("#3d5f7a", B([q * 1.25, 0, -0.42], [q * 1.25, 0.25, -0.42], 0.06));
      }
    } else if (what === "hurdle" || what === "hurdleS") {
      const h = what === "hurdle" ? 0.62 : 0.3,
        s = what === "hurdle" ? 0.6 : 0.4;
      for (const q of [-1, 1]) {
        put("#e8e4da", B([0, 0, q * s], [0, h + 0.15, q * s], 0.04));
        put("#3d5f7a", B([-0.25, 0.02, q * s], [0.25, 0.02, q * s], 0.04));
      }
      put("#c4553a", B([0, h, -s], [0, h, s], 0.035));
    } else if (what === "weave") {
      put("#3d5f7a", B([-2.2, 0.02, 0], [2.2, 0.02, 0], 0.05, 0.03));
      for (let i = 0; i < 8; i++) {
        const px = -2.1 + i * 0.6;
        put(i % 2 ? "#e8e4da" : "#c4553a", cyl(0.018, 1, 6, px, 0.5, 0));
      }
    } else if (what === "hoop") {
      for (const q of [-1, 1])
        put("#3d5f7a", B([0, 0, q * 0.55], [0, 1.25, q * 0.55], 0.05));
      put("#3d5f7a", B([0, 1.25, -0.6], [0, 1.25, 0.6], 0.05));
      put(
        "#d9b23a",
        new T.TorusGeometry(0.3, 0.055, 6, 20)
          .rotateY(Math.PI / 2)
          .translate(0, 0.72, 0),
      );
    } else if (what === "walk") {
      put("#b08a5e", B([-1.5, 0.42, 0], [1.5, 0.42, 0], 0.3, 0.04));
      for (const q of [-1, 1]) {
        put("#b08a5e", B([q * 1.5, 0.42, 0], [q * 2.7, 0.02, 0], 0.3, 0.04));
        put("#3d5f7a", B([q * 1.2, 0, 0], [q * 1.2, 0.4, 0], 0.06));
      }
    } else if (what === "table") {
      put("#b08a5e", box(0.9, 0.06, 0.9, 0, 0.36, 0));
      for (const [a, b] of [
        [-1, -1],
        [-1, 1],
        [1, -1],
        [1, 1],
      ])
        put("#3d5f7a", box(0.05, 0.34, 0.05, a * 0.38, 0.17, b * 0.38));
    } else if (what === "tube") {
      add(
        "#4f7896",
        place(
          new T.CylinderGeometry(0.27, 0.27, 2.4, 14, 1, true)
            .rotateZ(Math.PI / 2)
            .translate(0, 0.27, 0),
          x,
          n,
          r,
        ),
      );
    }
  }
  // the long tunnel bends round
  {
    const c = new T.CatmullRomCurve3(
      [
        [-60, 109.5],
        [-63.5, 111.4],
        [-67, 109.5],
      ].map(([x, n]) => new T.Vector3(...w(x, 0.33, n))),
    );
    add("#4f7896", new T.TubeGeometry(c, 24, 0.33, 14, false));
    for (let i = 0; i <= 6; i++) {
      const p = c.getPointAt(i / 6),
        t = c.getTangentAt(i / 6);
      add(
        "#2f4757",
        new T.TorusGeometry(0.335, 0.02, 4, 18)
          .lookAt(t)
          .translate(p.x, p.y, p.z),
      );
    }
  }
  plain(
    join(paint),
    std({ vertexColors: true, roughness: 0.64, side: T.DoubleSide }),
    { cast: true, noMirror: true },
  );

  // ---- a timber shelter with benches, the paw wash in the pen, bins, lamps
  {
    const g = [],
      [cx, cn] = [-76.5, 81.5];
    for (const [a, b] of [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ])
      g.push(
        B(
          w(cx + a * 2.3, 0, cn + b * 1.4),
          w(cx + a * 2.3, 2.5, cn + b * 1.4),
          0.15,
        ),
      );
    for (const b of [-1, 1])
      g.push(
        B(
          w(cx - 2.6, 2.5, cn + b * 1.4),
          w(cx + 2.6, 2.5, cn + b * 1.4),
          0.12,
          0.2,
        ),
      );
    for (let i = 0; i < 13; i++) {
      const x = cx - 2.4 + i * 0.4;
      g.push(B(w(x, 2.66, cn - 1.7), w(x, 2.66, cn + 1.7), 0.07, 0.12));
    }
    rails.wood.push(...g);
  }
  for (const [x, n, ry] of [
    [-78, 80.7, Math.PI],
    [-75, 80.7, Math.PI],
    [-106.6, 84, Math.PI / 2],
  ]) {
    const m = G(x, Y, n, { ry });
    one("benchW", m);
    one("benchF", m);
  }
  const wash = new T.Matrix4().makeTranslation(...w(-81.9, 0, 73.9));
  stone.push(
    box(1.1, 0.32, 0.6, 0, 0.16, 0).applyMatrix4(wash),
    box(0.14, 0.85, 0.14, -0.45, 0.42, -0.36).applyMatrix4(wash),
  );
  rails.iron.push(
    B([-0.45, 0.82, -0.36], [-0.45, 0.82, -0.12], 0.03).applyMatrix4(wash),
    box(0.9, 0.02, 0.4, 0, 0.33, 0).applyMatrix4(wash),
  );
  plain(join(stone), conc, { noMirror: true });
  for (const [x, n] of [
    [-82.5, 117.6],
    [-37.6, 78.6],
    [-106.4, 117.6],
    [-79.1, 73.7],
  ])
    one("bin", G(x, Y, n), new T.Color("#2f6b3c"));
  for (const [x, n, ry] of [
    [-60, 77.6, Math.PI / 2],
    [-60, 118.4, -Math.PI / 2],
    [-96, 118.4, -Math.PI / 2],
  ]) {
    const m = G(x, Y, n, { ry });
    one("lampPost", m);
    one("lampGlow", m);
  }

  // ---- the sign at the gate and a plate over each inner gate, all painted on one canvas
  const CW = 800,
    CH = 920,
    cv = document.createElement("canvas");
  cv.width = CW;
  cv.height = CH;
  const pen = cv.getContext("2d");
  const board = (y0, wd, ht, bg, fg, lines) => {
    pen.fillStyle = bg;
    pen.fillRect(0, y0, wd, ht);
    pen.fillStyle = fg;
    for (const [text, size, y, weight] of lines) {
      pen.font = `${weight} ${size}px Anuphan, 'Sukhumvit Set', Thonburi, system-ui, sans-serif`;
      pen.fillText(text, wd * 0.07, y0 + y);
    }
  };
  // a plane shows its own part of the canvas
  const part = (g, y0, wd, ht) => {
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(
        i,
        (uv.getX(i) * wd) / CW,
        1 - (y0 + ht) / CH + (uv.getY(i) * ht) / CH,
      );
    return g;
  };
  board(0, 800, 360, "#e3d3b4", "#3a2a1e", [
    ["สวนสุนัขลุมพินี", 96, 140, 600],
    ["Lumpini Dog Park", 54, 220, 500],
    ["เปิด 04:30 – 22:00 · Open 4:30 am – 10 pm", 34, 300, 400],
  ]);
  board(360, 560, 280, "#3a2a1e", "#efe6d2", [
    ["สุนัขพันธุ์ใหญ่", 70, 100, 600],
    ["Large dogs", 46, 165, 500],
  ]);
  board(640, 560, 280, "#3a2a1e", "#efe6d2", [
    ["สุนัขพันธุ์เล็ก", 70, 100, 600],
    ["Small dogs", 46, 165, 500],
  ]);
  const words = new T.CanvasTexture(cv);
  words.colorSpace = T.SRGBColorSpace;
  words.anisotropy = 8;
  const signAt = G(-78.4, Y, 74.4, { ry: Math.PI / 4 }),
    plate = (x) => G(x, Y, PARK.n0 - 0.08, { ry: 0 });
  plain(
    join([
      part(
        new T.PlaneGeometry(2, 0.9).translate(0, 1.4, 0.04),
        0,
        800,
        360,
      ).applyMatrix4(signAt),
      part(
        new T.PlaneGeometry(0.7, 0.35).translate(0, 1.62, 0.03),
        360,
        560,
        280,
      ).applyMatrix4(plate(-82)),
      part(
        new T.PlaneGeometry(0.7, 0.35).translate(0, 1.62, 0.03),
        640,
        560,
        280,
      ).applyMatrix4(plate(-86)),
    ]),
    std({ map: words, roughness: 0.7 }),
    { noMirror: true },
  );
  rails.wood.push(
    ...[
      box(2.12, 1.02, 0.07, 0, 1.4, 0),
      box(0.12, 1.9, 0.1, -0.85, 0.95, -0.02),
      box(0.12, 1.9, 0.1, 0.85, 0.95, -0.02),
    ].map((g) => g.applyMatrix4(signAt)),
  );
  // the timber and the steel of the whole park, one mesh each
  plain(join(rails.wood), wood, { cast: true, noMirror: true });
  plain(join(rails.iron), iron, { noMirror: true });
}
