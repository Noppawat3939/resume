// Wireless Road, as you see it from the bridge that crosses it, set out from photographs taken there. To the left (north): the white
// building with upright fins, a row of clipped bamboo, a red barrier down the middle of a jammed road, and the towers further up. To the
// right (south): Lumphini Park, a wide planted median, the sign for Sarasin Road and the blue towers at the Rama IV end.
// d is metres along the road from the bridge, off is metres east of the middle of the road (minus is the park's side).
import * as T from "three";
import { ss } from "./path.js";

const KERB = 11.2; // half the width of the road
/** The median is wider south of the bridge: how far the lanes move out there, `d` metres south. */
const spread = (d) => 1.7 * ss(-4, 20, d);

/** The road for the traffic. `x` is where the bridge crosses, `s` where the road is, both in the scene's own metres. */
export const wirelessRoad = (x, s) => ({
  s,
  span: 620,
  show: 230,
  fine: 48, // metres within which cars get their detailed shape
  shift: (at) => spread(at - x),
  // [metres from the middle, metres a second, shortest and longest gap]; the way out of town (north) is jammed
  south: [
    [1.9, 6, 4, 17],
    [5, 5.2, 3, 14],
    [8.1, 4.4, 3, 18],
  ],
  north: [
    [1.9, 1, 1.1, 2.8],
    [5, 1.3, 1.1, 3],
    [8.1, 0.8, 1.2, 3.4],
  ],
  bikes: [
    [3.45, -1, 2.6, 5, 24],
    [6.55, -1, 3.1, 4, 20],
    [10.2, -1, 3.6, 5, 22],
    [10.2, 1, 6.5, 9, 40],
    [3.45, 1, 7.5, 24, 70],
  ],
});

export function buildWireless({
  OX,
  OZ,
  WIRE,
  CX,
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
}) {
  const both = [-1, 1];
  const col = (c) => new T.Color(c);
  const at = (d, y, off, o) => G(CX + d, y, WIRE + off, o);
  const V = (d, y, off) => [OX + CX + d, y, OZ - WIRE - off];
  const B = (w, h, l, d, y, off) => box(w, h, l, ...V(d, y, off));
  // everything of one material on one side of the bridge is one draw
  const heap = new Map();
  const add = (mat, side, geo, o) => {
    const key = mat.uuid + side;
    if (!heap.has(key)) heap.set(key, { mat, geo: [], o });
    heap.get(key).geo.push(...[geo].flat());
  };

  // ---- clear what the photographs do not show
  purge("tree", (d, off) => {
    if (d < -4)
      return (
        d > -330 &&
        off < 40 &&
        !(off > 18 && d > -14) &&
        off > (d > -78 && d < -22 ? -46 : -24)
      );
    return d > 4 && d < 190 && off > -15.3 && off < 17;
  });
  // petals belong to a tree: these stay with the one flame tree that is left by the pond
  purge(
    "petal",
    (d, off) => off > -21 && Math.hypot(d - 69.2, off + 20.8) > 8.5,
  );
  purge("skyline", (d, off) =>
    d < 0
      ? d > -900 && off > -20 + 0.42 * d && off < 30 - 0.95 * d
      : d < 900 && off > -30 - 0.35 * d && off < 30 + 0.8 * d,
  );
  purge("lamp", (d, off) => d < 10 && d > -110 && Math.abs(off) < 2);

  // ---- the road
  const mid = (OZ - WIRE).toFixed(3),
    x0 = (OX + CX).toFixed(3);
  plain(
    land(-900, 900, WIRE - KERB, WIRE + KERB, 0.36, 0.22),
    std(
      { map: tex.asp_d, normalMap: tex.asp_n, roughness: 0.82 },
      {
        key: "f_wire",
        color: `{float r=vGW.z-(${mid}),x=vGW.x-(${x0}),a=abs(r)-1.7*smoothstep(-4.,20.,x),aw=fwidth(r)+.01,ax=fwidth(x)+.01;float gl=dot(diffuseColor.rgb,vec3(.33));vec3 c=vec3(.07,.072,.076)*(.6+gl*2.4);c*=.8+.34*vns(vec2(x*.05,r*.9));c*=1.-.2*exp(-pow((mod(a-.35,3.1)-1.55)*1.9,2.));
        {vec2 q=vec2(x*.09,r*.32);float h=hsh(floor(q));vec2 f=abs(fract(q)-.5);c*=1.-.22*step(.72,h)*smoothstep(.5,.47,max(f.x,f.y));}
        float da=0.;for(int i=0;i<2;i++)da=max(da,smoothstep(.07+aw,.07,abs(a-(3.45+float(i)*3.1))));da*=mix(.35,smoothstep(-ax,ax,1.5-abs(mod(x,6.)-3.)),1.-smoothstep(2.,6.,ax));da=max(da,smoothstep(.07+aw,.07,abs(a-9.75)));
        float cr=smoothstep(-ax,ax,1.9-abs(x+66.))*smoothstep(-aw,aw,.28-abs(mod(r,1.1)-.55)),st=smoothstep(-ax,ax,.22-abs(x+61.5))*step(0.,r);da=max(da*(1.-step(-69.,x)*step(x,-61.)),max(cr,st));
        float ye=smoothstep(.07+aw,.07,abs(a-.56));c=mix(c,vec3(.56),da*(.6+.3*vns(vGW.xz*vec2(1.3,3.))));c=mix(c,vec3(.6,.36,.04),ye*.85);diffuseColor.rgb=c;}`,
        // at night the queue paints its side red and the headlights paint the other one white
        light: `{float r=vGW.z-(${mid}),x=vGW.x-(${x0}),q=abs(r),dx=15.-abs(mod(x+15.,30.)-15.);float w=smoothstep(.4,1.6,q)*smoothstep(11.2,9.,q)*(.15+1.1*pow(vns(vec2(x*.35,r*1.6)),2.));vec3 g=r*x<0.?vec3(1.,.09,.05):vec3(1.,.86,.62)*1.15;reflectedLight.indirectDiffuse+=material.diffuseColor*uNight*(vec3(1.,.72,.42)*(.14+1.1/(1.+dx*dx*.02))+g*w);}`,
      },
    ),
  );
  const kerb = std({ color: 0xb9b6a8, roughness: 0.9 }),
    striped = std(
      { color: 0xffffff, roughness: 0.9 },
      {
        key: "f_striped",
        color:
          "{float w=fwidth(vGW.x);diffuseColor.rgb=mix(vec3(.05),vec3(.62),mix(smoothstep(-w,w,abs(mod(vGW.x,2.)-1.)-.5),.5,smoothstep(.4,1.4,w)));}",
      },
    );
  both.forEach((q) => plain(B(1800, 0.2, 0.3, 0, 0.42, q * KERB), kerb));
  // pavements: narrow by the pond, wide everywhere else
  plain(land(CX - 420, -30, WIRE - 15, WIRE - KERB, 0.37, 0.25), pave);
  plain(land(-30, 420, WIRE - 13.2, WIRE - KERB, 0.37, 0.25), pave);
  plain(land(-420, 420, WIRE + KERB, WIRE + 15.4, 0.37, 0.25), pave);

  // ---- north, down the middle: the red barrier, then a planted strip past the crossing
  {
    const sh = new T.Shape();
    [
      [-0.27, 0],
      [0.27, 0],
      [0.25, 0.22],
      [0.12, 0.5],
      [0.09, 0.86],
      [-0.09, 0.86],
      [-0.12, 0.5],
      [-0.25, 0.22],
    ].forEach(([a, b], i) => (i ? sh.lineTo(a, b) : sh.moveTo(a, b)));
    pool(
      "f_barrier",
      new T.ExtrudeGeometry(sh, { depth: 1.86, bevelEnabled: false })
        .translate(0, 0, -0.93)
        .rotateY(Math.PI / 2),
      std(
        { color: 0xc2382b, roughness: 0.6 },
        {
          key: "f_barrier",
          color:
            "diffuseColor.rgb*=.72+.4*vns(vGW.xy*vec2(1.7,4.))-.35*smoothstep(.75,.4,vGW.y);",
        },
      ),
      { cast: true, noMirror: true },
    );
    pool(
      "f_amber",
      box(0.1, 0.1, 0.1, 0, 0.92, 0),
      lampMat(0xffa11a, 0.25, 7),
      { noMirror: true, recv: false, far: 90 },
    );
    for (let d = 13; d > -60; d -= 1.94) {
      if (Math.abs(d) < 1.8) continue;
      set("f_barrier", at(d, 0.36, 0, { ry: rr(-0.02, 0.02) }));
      if (d < 0) set("f_amber", at(d, 0.36, 0));
    }
    plain(B(250, 0.3, 1, -197, 0.45, 0), kerb);
    for (let d = -74; d > -230; d -= rr(7, 11)) {
      const h = rr(5.5, 8);
      plant("rain", at(d, 0.4, 0, { ry: R() * 6, sx: h, sy: h, sz: h }));
    }
  }

  // ---- north, left of the road: the white building with fins over a glass ground floor
  const shop = std(
      { color: 0x58666c, roughness: 0.12, metalness: 0.45 },
      {
        key: "f_shop",
        env: 1.3,
        color:
          "{float u=vGW.x+vGW.z,w=fwidth(u);float m=smoothstep(.05+w,.05,abs(mod(u,1.7)-.85));m=max(m,smoothstep(.05,.03,abs(vGW.y-4.3)));diffuseColor.rgb=mix(diffuseColor.rgb*(.7+.7*vns(vec2(u*.4,vGW.y))),vec3(.03),m);}",
        frag: (f) =>
          f.replace(
            "#include <emissivemap_fragment>",
            "{float u=vGW.x+vGW.z;float m=step(.08,abs(mod(u,1.7)-.85));totalEmissiveRadiance+=vec3(1.,.74,.36)*uNight*m*(.12+.95*pow(vns(vec2(u*.7,vGW.y*.9)),2.)+.5*smoothstep(4.6,6.6,vGW.y)*step(.4,vns(vec2(u*1.9,3.))));}",
          ),
      },
    ),
    white = std(
      { color: 0xeceff0, roughness: 0.55 },
      {
        key: "f_white",
        color: "diffuseColor.rgb*=.9+.12*vns(vGW.xy*.2);",
        light:
          "reflectedLight.indirectDiffuse+=material.diffuseColor*uSunC*.075*(1.-uNight);",
      },
    ),
    dark = std({ color: 0x1b2023, roughness: 0.5, metalness: 0.2 });
  // glass and cladding for every block below: bay width, share of each floor that is solid, share of each bay that is solid, its own number
  pool(
    "f_block",
    new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
    std(
      { roughness: 0.5 },
      {
        key: "f_block",
        env: 1.15,
        vhead:
          "attribute vec4 aT;varying vec4 vT;varying vec3 vL;varying vec3 vNn;",
        vbody:
          "vT=aT;vNn=normal;vL=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));",
        fhead:
          "varying vec4 vT;varying vec3 vL;varying vec3 vNn;float gGlass,gLit;vec3 gWarm;",
        color: `{float u=abs(vNn.x)>.5?vL.z:vL.x;vec2 q=vec2(u/vT.x+.5,vL.y/3.6),f=fract(q),id=floor(q);float ax=fwidth(u/vT.x),ay=fwidth(q.y),kx=1.-smoothstep(.3,1.,ax),ky=1.-smoothstep(.3,1.,ay);
        float band=vT.y<.01?0.:mix(vT.y,smoothstep(vT.y+ay,vT.y-ay,f.y),ky),pier=vT.z<.01?0.:mix(vT.z,smoothstep(.5-vT.z*.5-ax,.5-vT.z*.5+ax,abs(f.x-.5)),kx),so=max(max(band,pier),step(.5,abs(vNn.y)));
        vec3 base=diffuseColor.rgb,gl=mix(vec3(.05,.075,.1),base,.22)*(.75+.5*hsh(id+vT.w));gl=mix(gl,vec3(.3,.29,.27),step(.86,hsh(id*1.7+vT.w))*.5*min(kx,ky));gl*=1.-.35*smoothstep(.65,1.,f.y)*ky;
        diffuseColor.rgb=mix(gl,base,so)*(.9+.18*vns(vL.xy*.06+vT.w));gGlass=1.-so;float row=hsh(vec2(id.y,vT.w));gLit=gGlass*mix(.2,step(.86-.45*row,hsh(id+vT.w*3.)),min(kx,ky))*(.4+.8*hsh(id*2.3+vT.w));gWarm=mix(vec3(1.,.72,.42),vec3(.78,.9,1.),step(.6,row));}`,
        frag: (f) =>
          f
            .replace(
              "#include <roughnessmap_fragment>",
              "float roughnessFactor=mix(.75,.08,gGlass);",
            )
            .replace(
              "#include <metalnessmap_fragment>",
              "float metalnessFactor=.38*gGlass;",
            )
            .replace(
              "#include <emissivemap_fragment>",
              "totalEmissiveRadiance+=gWarm*gLit*uNight*.7;",
            ),
      },
    ),
    { whole: true, recv: false, cast: false },
  );
  let made = 0;
  const block = (d, off, w, l, y, h, c, look, ry = 0) =>
    put("f_block", at(d, y, off, { ry, sx: w, sy: h, sz: l }), col(c), [
      ...look,
      (++made * 7.31) % 50,
    ]);
  const FINS = [4, 0.08, 0.05];
  {
    const [a, b, near, far, y0, y1] = [-68, -29, -19.8, -37, 9.4, 46],
      cd = (a + b) / 2,
      co = (near + far) / 2;
    block(cd, co, b - a - 1, near - far - 1, y0, y1 - y0, "#c3cbd0", FINS);
    pool("f_fin", box(1, 1, 1, 0, 0.5, 0), white, {
      cast: true,
      noMirror: true,
      block: 1e5,
    });
    const fin = (d, off, w, l) =>
      set("f_fin", at(d, y0, off, { sx: w, sy: y1 - y0, sz: l }));
    for (let d = a; d <= b + 0.01; d += 0.78) {
      fin(d, near, 0.13, 0.75);
      fin(d, far, 0.13, 0.75);
    }
    for (let o = far; o <= near + 0.01; o += 0.78) {
      fin(b, o, 0.75, 0.13);
      fin(a, o, 0.75, 0.13);
    }
    const slabs = [];
    for (let y = y0; y <= y1 + 0.1; y += 4.575)
      slabs.push(B(b - a + 0.5, 0.34, near - far + 0.5, cd, y, co));
    add(white, "n", slabs, { cast: true });
    add(white, "n", B(b - a + 1, 0.5, near - far + 1, cd, y0 - 0.2, co));
    add(shop, "n", B(b - a - 7, y0, near - far - 5, cd - 1.5, y0 / 2, co));
    for (let d = b - 1.6; d > a; d -= 9)
      add(white, "n", cyl(0.55, y0, 14, ...V(d, y0 / 2, near - 0.9)));
    add(dark, "n", B(b - a + 4, 0.06, near - far + 4, cd, 0.38, co), {
      cast: false,
    });
  }
  // clipped bamboo in low white planters, and small trees in the forecourt
  const LIME = ["#eaffb8", "#dcf7a0", "#f4ffc4", "#cfee92"].map(col);
  for (const [o, from, to] of [
    [-16.6, -7, -96],
    [-18.6, -8, -28],
  ])
    for (let d = from; d > to; d -= rr(1.9, 2.4)) {
      const h = rr(2.7, 3.5) + (d > -20 ? 0.6 : 0);
      plant(
        "small",
        at(d, 0.5, o + rr(-0.2, 0.2), {
          ry: R() * 6,
          sx: h * 1.16,
          sy: h,
          sz: h * 1.16,
        }),
        pick(LIME),
      );
    }
  add(white, "n", B(90, 0.55, 0.22, -52, 0.62, -15.1), { cast: true });
  // the blue-black blocks beyond it
  block(-96, -30, 26, 20, 0, 13, "#d8d4c8", [3, 0.4, 0.2]);

  // ---- north, right of the road: a white garden wall under a green hedge, a low stone restaurant with a slatted front
  const stone = std(
      { map: tex.pla_d, normalMap: tex.pla_n, color: 0xfff6e2, roughness: 0.9 },
      {
        key: "f_stone",
        color:
          "{float u=vGW.x+vGW.z;vec2 q=vec2(u/1.2,vGW.y/.6),f=abs(fract(q)-.5);diffuseColor.rgb*=1.5+.2*hsh(floor(q));diffuseColor.rgb*=1.-.2*smoothstep(.47,.5,max(f.x,f.y))*(1.-smoothstep(.1,.5,fwidth(q.y)));}",
        light:
          "reflectedLight.indirectDiffuse+=material.diffuseColor*vec3(1.,.72,.4)*uNight*.5*smoothstep(10.,1.,vGW.y);",
      },
    ),
    wall = std(
      { color: 0xe6e3da, roughness: 0.9 },
      {
        key: "f_white2",
        color:
          "diffuseColor.rgb*=.74+.3*vns(vGW.xy*vec2(.5,1.6))+.08*vns(vGW.xy*6.);",
        light:
          "reflectedLight.indirectDiffuse+=material.diffuseColor*vec3(1.,.75,.42)*uNight*.32;",
      },
    ),
    gold = lampMat(0xffa63a, 0.02, 1.5),
    leafy = std(
      { color: 0x86a860, roughness: 0.95 },
      {
        key: "f_leafy",
        color:
          "{float n=vns(vGW.xy*5.+vGW.z*5.)*.6+vns(vGW.xy*17.+vGW.z*13.)*.4;diffuseColor.rgb=vec3(.075,.135,.035)*(.35+1.5*n*n);}",
        light:
          "reflectedLight.indirectDiffuse+=material.diffuseColor*vec3(1.,.85,.4)*uNight*.8*vns(vGW.xx*.12+3.);",
      },
    );
  add(wall, "n", B(48, 2.1, 0.3, -40, 1.4, 16.2), { cast: true });
  add(wall, "n", B(48.4, 0.12, 0.5, -40, 2.5, 16.2));
  for (let d = -17; d > -64; d -= 6)
    add(wall, "n", B(0.55, 2.4, 0.55, d, 1.5, 16.2));
  add(leafy, "n", B(47, 2, 1.7, -40, 3.1, 17.3), { cast: true });
  for (let d = -17; d > -64; d -= rr(1.1, 1.7)) {
    const h = rr(1, 1.5);
    plant(
      "small",
      at(d, 3.5, 17 + rr(-0.5, 0.4), {
        ry: R() * 6,
        sx: h * 1.5,
        sy: h,
        sz: h * 1.5,
      }),
    );
  }
  {
    const [d, off, w, l] = [-37, 28, 25, 15];
    add(stone, "n", B(w, 9.6, l, d, 5.1, off), { cast: true });
    add(stone, "n", B(w + 0.8, 0.5, l + 0.8, d, 10, off));
    add(gold, "n", B(w * 0.72, 4.2, 0.1, d - 2.6, 7, off - l / 2 - 0.1));
    for (let y = 4.9; y < 9.2; y += 0.3)
      add(dark, "n", B(w * 0.74, 0.12, 0.12, d - 2.6, y, off - l / 2 - 0.32));
    for (let k = 0; k < 7; k++)
      add(
        dark,
        "n",
        B(0.1, 4.4, 0.16, d - 11.8 + k * 3.07, 7, off - l / 2 - 0.36),
      );
    add(dark, "n", B(w + 3, 0.3, 4.6, d, 4.5, off - l / 2 - 1.6), {
      cast: true,
    });
    add(shop, "n", B(w * 0.9, 3.2, 0.1, d, 2.6, off - l / 2 - 0.06));
    // the glass dome on its roof
    add(
      steel,
      "n",
      new T.SphereGeometry(3.4, 14, 5, 0, 6.3, 0, 1.1).translate(
        ...V(d - 6, 8.6, off + 1),
      ),
    );
  }
  // an old house with a red roof and its turret
  const roofRed = std({ color: 0x8f3026, roughness: 0.8 });
  for (const [d, off, w, h, r] of [
    [-64, 30, 12, 8, 3.6],
    [-59, 23, 4.6, 10.5, 4.4],
  ]) {
    add(wall, "n", B(w, h, w, d, h / 2, off));
    add(
      roofRed,
      "n",
      new T.ConeGeometry(w * 0.82, r, 4)
        .rotateY(Math.PI / 4)
        .translate(...V(d, h + r / 2, off)),
    );
  }
  for (const [k, d, off, h] of [
    ["rain", -17, 21.5, 8.5],
    ["wide", -23, 34, 11],
    ["rain", -53, 21, 9],
    ["rain", -72, 19, 9.5],
    ["wide", -80, 25, 11],
  ])
    plant(k, at(d, 0.35, off, { ry: R() * 6, sx: h, sy: h, sz: h }));
  // further up, trees close over the road
  for (let d = -84; d > -330; d -= rr(7, 11))
    for (const q of both) {
      const h = rr(8, 12);
      plant(
        R() < 0.6 ? "rain" : "wide",
        at(d, 0.35, q * rr(14.5, 19) - (q < 0 && d > -100 ? 2 : 0), {
          ry: R() * 6,
          sx: h * 1.1,
          sy: h,
          sz: h * 1.1,
        }),
      );
    }

  // ---- the towers up the road
  const lit = lampMat(0xe8f1ff, 0.03, 0.9),
    bronze = std({ color: 0x9a7a4c, roughness: 0.4, metalness: 0.5 });
  const cap = (d, off, y, r, h, sides = 4) =>
    add(
      lit,
      "n",
      new T.CylinderGeometry(0.02 * r, r, h, sides, 1)
        .rotateY(Math.PI / sides)
        .translate(...V(d, y + h / 2, off)),
    );
  const mast = (d, off, y, h) =>
    add(steel, "n", cyl(0.35, h, 5, ...V(d, y + h / 2, off)));
  const NAVY = "#5f8296",
    GLASS = "#89a9ba",
    SAND = "#cfc3ae";
  // left of the gap
  block(-228, -45, 20, 20, 0, 106, "#41525f", [2.4, 0.22, 0.06]);
  block(-226, -50, 20, 13, 0, 122, "#33414c", [2.4, 0.1, 0.12]);
  block(-262, -31, 24, 15, 0, 64, "#b7a98a", [3, 0.36, 0.1]);
  block(-330, -27, 22, 23, 0, 82, "#5e94b5", [2.2, 0.14, 0.05]);
  {
    // a fan-shaped crown on a slim shaft
    const sh = new T.Shape();
    sh.moveTo(-3, 0);
    sh.lineTo(3, 0);
    sh.quadraticCurveTo(5, 13, 13.5, 17);
    sh.quadraticCurveTo(9, 27, 0, 28);
    sh.quadraticCurveTo(-9, 27, -13.5, 17);
    sh.quadraticCurveTo(-5, 13, -3, 0);
    add(
      bronze,
      "n",
      new T.ExtrudeGeometry(sh, { depth: 3, bevelEnabled: false })
        .rotateY(Math.PI / 2)
        .translate(...V(-319, 74, -27)),
    );
    add(
      lit,
      "n",
      new T.TorusGeometry(4.6, 0.8, 6, 24)
        .rotateY(Math.PI / 2)
        .translate(...V(-315.6, 92, -27)),
    );
  }
  // right of the gap
  block(-420, 26, 18, 18, 0, 88, "#6f8fa3", [2.2, 0.12, 0.05]);
  for (let k = 0; k < 4; k++)
    add(
      lit,
      "n",
      new T.ConeGeometry(2.6, 6, 3).translate(...V(-411, 91, 19.5 + k * 4.4)),
    );
  block(-300, 52, 24, 24, 0, 84, SAND, [2.6, 0.32, 0.3]);
  block(-300, 52, 19, 19, 84, 6, SAND, [2.6, 0.3, 0.3]);
  cap(-300, 52, 90, 15, 13);
  mast(-300, 52, 102, 12);
  block(-206, 44, 26, 34, 0, 62, "#93a9b4", [30, 0.3, 0]);
  block(-206, 44, 34, 24, 0, 62, "#93a9b4", [30, 0.3, 0]);
  block(-206, 44, 20, 22, 62, 5, "#7e939e", [30, 0.3, 0]);
  block(-236, 66, 26, 20, 0, 58, SAND, [2.8, 0.34, 0.24]);
  block(-322, 92, 34, 34, 0, 168, NAVY, [2.2, 0.2, 0.14]);
  block(-322, 92, 40, 24, 0, 140, NAVY, [2.2, 0.2, 0.14]);
  block(-322, 92, 24, 40, 0, 140, NAVY, [2.2, 0.2, 0.14]);
  cap(-322, 92, 168, 23, 24);
  mast(-322, 92, 190, 16);
  {
    // a hotel under a round arch
    const sh = new T.Shape();
    sh.moveTo(-16, 0);
    sh.lineTo(16, 0);
    sh.lineTo(16, 70);
    sh.absarc(0, 70, 16, 0, Math.PI, false);
    add(
      std(
        { color: 0xb09f8d, roughness: 0.7 },
        {
          key: "f_arch",
          color:
            "{vec2 q=vec2(vGW.z/3.,vGW.y/3.6),f=fract(q),w=fwidth(q);float g=step(.2,f.x)*step(f.x,.8)*step(.3,f.y);g=mix(g,.42,smoothstep(.3,1.,max(w.x,w.y)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.07,.09,.11),g*.85);}",
          frag: (f) =>
            f.replace(
              "#include <emissivemap_fragment>",
              "{vec2 q=vec2(vGW.z/3.,vGW.y/3.6),f=fract(q);totalEmissiveRadiance+=vec3(1.,.74,.42)*uNight*.7*step(.2,f.x)*step(f.x,.8)*step(.3,f.y)*step(.6,hsh(floor(q)));}",
            ),
        },
      ),
      "n",
      new T.ExtrudeGeometry(sh, { depth: 18, bevelEnabled: false })
        .rotateY(Math.PI / 2)
        .translate(...V(-272, 0, 118)),
    );
    mast(-262, 118, 86, 16);
  }
  block(-190, 82, 30, 26, 0, 48, GLASS, [30, 0.24, 0]);
  block(-150, 84, 26, 24, 0, 30, "#8a7c6a", [3.4, 0.3, 0.3]);
  // one going up: floor slabs, columns, and a tower crane
  {
    const [d, off, w, l, n] = [-112, 56, 30, 24, 13],
      raw = std({ color: 0x6f625a, roughness: 0.95 });
    block(d, off, w - 3, l - 3, 0, n * 3.8, "#3a3532", [6, 1, 0]);
    for (let k = 1; k <= n; k++)
      add(raw, "n", B(w, 0.5, l, d, k * 3.8, off), { cast: false });
    for (let i = 0; i <= 5; i++) {
      const u = d - w / 2 + 0.6 + (i * (w - 1.2)) / 5;
      add(raw, "n", B(0.7, n * 3.8, 0.7, u, n * 1.9, off - l / 2 + 0.6));
      if (i < 5)
        add(
          raw,
          "n",
          B(0.7, n * 3.8, 0.7, d + w / 2 - 0.6, n * 1.9, off - l / 2 + i * 5),
        );
    }
  }
  block(-78, 62, 26, 24, 0, 30, "#d9cbb2", [3.6, 0.3, 0.34]);
  block(-52, 66, 22, 22, 0, 40, "#e6dfd1", [4.4, 0.42, 0.24]);

  const lattice = (mat, side, a, b, w, step) => {
    const A = new T.Vector3(...a),
      Z = new T.Vector3(...b),
      dir = Z.clone().sub(A),
      long = dir.length();
    dir.normalize();
    const u =
        Math.abs(dir.y) > 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0),
      v = new T.Vector3().crossVectors(dir, u).normalize(),
      t = new T.Vector3().crossVectors(v, dir).normalize(),
      p = (k, i, j) =>
        A.clone()
          .addScaledVector(dir, k)
          .addScaledVector(v, (i * w) / 2)
          .addScaledVector(t, (j * w) / 2)
          .toArray();
    const four = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    four.forEach(([i, j], q) => {
      add(mat, side, bar(p(0, i, j), p(long, i, j), w * 0.11));
      const [i2, j2] = four[(q + 1) % 4];
      for (let k = 0, f = 0; k < long - 0.1; k += step, f ^= 1)
        add(
          mat,
          side,
          bar(
            f ? p(k, i, j) : p(k, i2, j2),
            f
              ? p(Math.min(long, k + step), i2, j2)
              : p(Math.min(long, k + step), i, j),
            w * 0.06,
          ),
        );
    });
  };
  {
    const grey = std({ color: 0x8f989c, roughness: 0.6 });
    const [d, off] = [-96, 47];
    lattice(grey, "n", V(d, 0, off), V(d, 74, off), 1.9, 2.4);
    lattice(
      grey,
      "n",
      V(d + 12, 71, off + 3),
      V(d - 26, 98, off - 8),
      1.5,
      2.4,
    );
    add(grey, "n", B(5, 2.6, 2.6, d + 11, 70, off + 3));
    add(grey, "n", bar(V(d, 82, off), V(d - 24, 97, off - 7.5), 0.12));
    add(grey, "n", bar(V(d, 74, off), V(d, 82, off), 0.4));
  }

  // ---- posts, cables, signals and light boxes by the road
  const cement = std({ map: tex.pla_d, color: 0xb1a48f, roughness: 0.95 }),
    cable = std({ color: 0x0f1011, roughness: 0.7 });
  const poles = (side, off, list) => {
    const arms = [
      [10.9, 1.1, 3],
      [9.3, 0.9, 3],
      [8.1, 0.5, 2],
    ];
    list.forEach((d, i) => {
      add(cement, side, B(0.34, 12, 0.3, d, 6, off), { cast: true });
      for (const [y, w] of arms) {
        add(cable, side, B(0.12, 0.12, w * 2, d, y, off));
        for (const o of [-w, 0, w])
          add(cable, side, cyl(0.06, 0.32, 5, ...V(d, y + 0.2, off + o)));
      }
      if (i % 2) add(steelDark, side, B(0.8, 1.1, 0.7, d + 0.5, 7.3, off));
      if (!i) return;
      const e = list[i - 1];
      for (const [y, w, n] of arms)
        for (let k = 0; k < n; k++) {
          const o = off + (n > 1 ? -w + (2 * w * k) / (n - 1) : 0),
            f = (u) =>
              V(
                e + (d - e) * u,
                y + 0.35 - Math.sin(Math.PI * u) * (0.7 + 0.25 * k),
                o,
              );
          for (let j = 0; j < 6; j++)
            add(
              cable,
              side,
              bar(f(j / 6), f((j + 1) / 6), y < 9 ? 0.05 : 0.028),
            );
        }
    });
  };
  poles("n", -12.6, [-13, -38, -64, -92]);
  poles("n", 13.2, [-20, -47, -75, -102]);
  poles("s", -12.6, [38, 64, 90, 118]);
  // cables over the road
  for (const [a, b, y] of [
    [-13, -20, 10.8],
    [-13, -47, 9.6],
    [-38, -20, 8.9],
    [-38, -47, 10.4],
    [-64, -47, 9.2],
  ])
    for (let k = 0; k < 2; k++) {
      const f = (u) =>
        V(
          a + (b - a) * u,
          y + 0.3 * k - Math.sin(Math.PI * u) * (0.9 + 0.3 * k),
          -12.6 + 25.8 * u,
        );
      for (let j = 0; j < 8; j++)
        add(cable, "n", bar(f(j / 8), f((j + 1) / 8), 0.032));
    }
  // signals at the crossing up the road
  const go = lampMat(0x18e08a, 2.2, 7),
    stop = lampMat(0xff2413, 2.2, 7),
    blue = std({ color: 0x1c5fae, roughness: 0.4 });
  for (const [d, off, q, y] of [
    [-70, -12, 1, 6],
    [-70, 12, -1, 6],
    [-60, 0.9, 0, 4.2],
  ]) {
    add(steelDark, "n", cyl(0.09, y + 0.4, 8, ...V(d, y / 2 + 0.3, off)));
    if (q)
      add(steelDark, "n", bar(V(d, y, off), V(d, y + 0.3, off + q * 5), 0.1));
    for (const o of q ? [0, 4.6] : [0]) {
      add(dark, "n", B(0.3, 1.1, 0.42, d + 0.1, y + 0.1, off + q * o));
      add(
        off > 10 ? stop : go,
        "n",
        cyl(0.13, 0.04, 10, 0, 0, 0)
          .rotateZ(Math.PI / 2)
          .translate(
            ...V(d + 0.28, y - 0.2 + (off > 10 ? 0.62 : 0), off + q * o),
          ),
      );
    }
  }
  add(blue, "n", B(0.06, 0.55, 2.3, -58, 5, 12.4));
  add(steelDark, "n", cyl(0.06, 5.2, 8, ...V(-58.1, 2.7, 12.4)));
  // light boxes: plain colour, no advertisement
  const picture = (() => {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 128;
    const g = c.getContext("2d"),
      f = g.createLinearGradient(0, 0, 64, 128);
    f.addColorStop(0, "#0f7f74");
    f.addColorStop(0.5, "#e9e2cf");
    f.addColorStop(0.52, "#f08a3c");
    f.addColorStop(1, "#c8392e");
    g.fillStyle = f;
    g.fillRect(0, 0, 64, 128);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  })();
  const glow = (map, key) =>
      std(
        { map, roughness: 0.4, emissive: 0xffffff, emissiveMap: map },
        {
          key,
          frag: (f) =>
            f.replace(
              "#include <emissivemap_fragment>",
              "#include <emissivemap_fragment>\ntotalEmissiveRadiance*=.12+uNight*1.1;",
            ),
        },
      ),
    ad = glow(picture, "f_ad"),
    blank = lampMat(0xf4efe4, 0.25, 1.1);
  for (const [d, off, w, h, y, mat] of [
    [-11.5, -13.6, 1.7, 2.9, 2.2, ad],
    [-34, -13.6, 1.4, 2.4, 2, blank],
    [-23, 13.9, 1.7, 2.6, 2.6, blank],
    [-52, 13.4, 3.2, 3, 5.4, blank],
  ]) {
    add(dark, "n", B(0.24, h + 0.2, w + 0.2, d, y + h / 2, off), {
      cast: true,
    });
    add(dark, "n", cyl(0.09, y + 0.2, 8, ...V(d, y / 2 + 0.2, off)));
    add(
      mat,
      "n",
      new T.PlaneGeometry(w, h)
        .rotateY(Math.PI / 2)
        .translate(...V(d + 0.13, y + h / 2, off)),
    );
  }
  for (let d = -26; d > -90; d -= 22)
    both.forEach((q) => {
      const o = { ry: (q * Math.PI) / 2, sx: 2.6, sy: 1.9, sz: 2.6 };
      set("lampPost", at(d, 0.4, q * 11.9, o));
      set("lampGlow", at(d, 0.4, q * 11.9, o));
    });

  // ---- south: the wide median, its trees and shrubs between striped kerbs
  const BED = [15, 190];
  both.forEach((q) =>
    add(
      striped,
      "s",
      B(BED[1] - BED[0], 0.36, 0.24, (BED[0] + BED[1]) / 2, 0.5, q * 1.75),
    ),
  );
  add(striped, "s", B(0.24, 0.36, 3.6, BED[0], 0.5, 0));
  plain(B(BED[1] - BED[0], 0.3, 3.4, (BED[0] + BED[1]) / 2, 0.5, 0), lawn);
  for (let d = BED[0] + 1; d < 120; d += rr(0.9, 1.5)) {
    const h = rr(0.8, 1.7) * (d < 40 ? 1 : 1.2);
    plant(
      "small",
      at(d, 0.6, rr(-1, 1), {
        ry: R() * 6,
        sx: h * 1.45,
        sy: h,
        sz: h * 1.45,
      }),
      pick(LIME),
    );
  }
  for (let d = 20, i = 0; d < 186; d += rr(8, 10.5), i++) {
    const h = i ? rr(5.6, 6.8) : 5;
    plant(
      i % 3 ? "wide" : "rain",
      at(d, 0.6, rr(-0.4, 0.4), {
        ry: R() * 6,
        sx: h,
        sy: h,
        sz: h * 0.86,
      }),
      pick(LIME),
    );
  }
  // the park's trees lean out over the pavement, two of them in flower
  flame(CX + 33, WIRE - 15, 6.6, 0.8);
  flame(CX + 50, WIRE - 15.6, 7.2, 0.9);
  for (const [d, off, h] of [
    [62, -16.4, 9],
    [71, -17, 10.5],
    [81, -16.6, 10],
    [92, -17, 11.5],
    [104, -16.6, 10.5],
    [116, -17, 12],
    [130, -17, 11],
    [145, -17, 12],
    [161, -16.5, 11],
    [178, -16, 12],
  ])
    plant(
      d % 2 ? "rain" : "wide",
      at(d, 0.35, off, { ry: R() * 6, sx: h, sy: h, sz: h }),
    );
  // the sign for Sarasin Road, on an arm over the pavement
  {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 176;
    const g = c.getContext("2d");
    g.fillStyle = "#1552a8";
    g.fillRect(0, 0, 512, 176);
    g.strokeStyle = g.fillStyle = "#fff";
    g.lineWidth = 6;
    g.beginPath();
    for (const [i, [x, y]] of [
      [12, 12],
      [440, 12],
      [498, 88],
      [440, 164],
      [12, 164],
    ].entries())
      g[i ? "lineTo" : "moveTo"](x, y);
    g.closePath();
    g.stroke();
    g.textAlign = "center";
    const face =
      "'Sukhumvit Set', Thonburi, 'Leelawadee UI', 'Noto Sans Thai', sans-serif";
    g.font = "600 74px " + face;
    g.fillText("ถ.สารสิน", 226, 94);
    g.font = "500 40px " + face;
    g.fillText("Sarasin Rd.", 226, 146);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    const [d, off, y] = [19, -10, 6.9];
    add(
      glow(t, "f_ad"),
      "s",
      new T.PlaneGeometry(2.5, 0.86)
        .rotateY(-Math.PI / 2)
        .translate(...V(d - 0.05, y, off)),
    );
    add(steel, "s", B(0.05, 0.9, 2.54, d, y, off));
    add(steel, "s", [
      cyl(0.09, 7.6, 10, ...V(d + 0.1, 4, -12)),
      bar(V(d + 0.1, y + 0.62, -12), V(d + 0.1, y + 0.62, -9), 0.08),
      bar(V(d + 0.1, y - 0.62, -12), V(d + 0.1, y - 0.62, -9), 0.08),
    ]);
  }

  // ---- south, left of the road: a building site behind its hoarding, a white block of flats, and the blue towers beyond
  {
    const hoard = std({ color: 0x4a3a30, roughness: 0.8 }),
      zinc = std(
        {
          map: tex.cor_d,
          normalMap: tex.cor_n,
          color: 0xc9d0d4,
          roughness: 0.5,
        },
        {
          key: "f_zinc",
          color:
            "{float l=dot(diffuseColor.rgb,vec3(.33));diffuseColor.rgb=vec3(.5,.53,.56)*(.6+l*1.4);}",
        },
      ),
      redPaint = std({ color: 0xc9301f, roughness: 0.55 });
    add(hoard, "s", B(62, 4.4, 0.2, 60, 2.5, 17), { cast: true });
    add(zinc, "s", B(62, 2, 0.12, 60, 5.7, 17.1), { cast: true });
    add(hoard, "s", B(0.2, 4.4, 24, 29, 2.5, 29), { cast: true });
    for (let d = 24; d < 92; d += rr(5, 8)) {
      const h = rr(3.4, 5);
      plant(
        "wide",
        at(d, 0.35, 15, { ry: R() * 6, sx: h, sy: h, sz: h }),
        pick(LIME),
      );
    }
    // a lorry crane with its boom up, and a piling rig
    lattice(redPaint, "s", V(52, 1.5, 28), V(45, 27, 22), 1.1, 1.7);
    add(redPaint, "s", B(4, 2.4, 2.6, 53, 3, 28.6));
    add(steelDark, "s", bar(V(45, 27, 22), V(45, 17, 22), 0.07));
    add(redPaint, "s", B(0.7, 1.1, 0.7, 45, 16.6, 22));
    lattice(redPaint, "s", V(66, 0, 36), V(66, 30, 36), 1.5, 2);
  }
  block(82, 47, 15, 20, 0, 52, "#eeebe2", [4.6, 0.46, 0.2]);
  block(77, 41, 10, 9, 0, 46, "#f3f1ea", [3.2, 0.36, 0.5]);
  block(84, 55, 12, 9, 0, 56, "#e7e3d8", [3.2, 0.36, 0.5]);
  block(168, 62, 22, 27, 0, 47, "#33485e", [2, 0.1, 0.1]);
  block(236, 63, 20, 22, 0, 104, "#3f6fa3", [2.4, 0.2, 0.14]);
  block(236, 63, 21, 23, 62, 4, "#6d93b5", [2.4, 0.5, 0.3]);
  block(236, 63, 17, 19, 104, 5, "#c9d1d5", [2.4, 0.3, 0.4]);
  block(282, 58, 24, 36, 0, 92, "#7ba4c4", [2.2, 0.12, 0.05]);
  block(250, 36, 18, 20, 0, 90, "#b9cdd3", [2.6, 0.24, 0.24]);
  block(250, 36, 15, 14, 90, 5, "#dfe5e6", [2.6, 0.1, 0.5]);
  block(262, 38, 18, 24, 0, 50, "#a9c0c9", [2.6, 0.24, 0.24]);
  block(300, 25, 18, 11, 0, 64, "#2f4252", [2.2, 0.12, 0.08]);
  block(205, 40, 26, 14, 0, 20, "#a3614e", [3.4, 0.34, 0.3]);

  heap.forEach(({ mat, geo, o }) =>
    plain(join(geo), mat, { noMirror: true, ...o }),
  );
}
