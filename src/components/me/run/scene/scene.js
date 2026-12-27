// Scene credits: three.js (MIT), Microsoft Rocketbox avatars and motion (MIT, Copyright Microsoft Corporation),
// Poly Haven textures, trees and sky (CC0). See src/assets/bangkok-run/CREDITS.md
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneRig } from "three/addons/utils/SkeletonUtils.js";
import {
  mergeGeometries,
  toCreasedNormals,
} from "three/addons/utils/BufferGeometryUtils.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { FRONT_POND, FRONT_ROADS, buildFront } from "./front.js";
import { buildArrivals } from "./arrivals.js";
import { SHORT, TAIL, pacer, sway } from "./hair.js";
import { TIP, buildLake } from "./lake.js";
import { STEPS, lapAt } from "./lap.js";
import { buildResting } from "./resting.js";
import { buildDogs } from "./dogs.js";
import { buildKid } from "./kid.js";
import { buildMonitors } from "./monitor.js";
import {
  BRANCH_MASK,
  CROSSING,
  LEFT_MASK,
  buildBranchPath,
  buildBranchRunners,
  onBranch,
  onLeft,
} from "./branch.js";
import {
  CROSS_MASK,
  PLANT,
  buildPlanter,
  crossPath,
  onCross,
  planted,
} from "./planter.js";
import { FROM, LEAD, at, clamp, dy, half, hd, px, ss } from "./path.js";

// From MRT Lumphini through Lumphini Park and over the Green Bridge into Benjakitti Forest Park, Bangkok.
// Metres; s runs along the walkway, "lat" across it. Water level is y = 0. path.js has the line itself; front.js builds everything with s < FROM.
const S0 = -40,
  START = -LEAD - 40,
  GROUND = FRONT_ROADS[1].s + 15,
  HEAVY = -140, // the spot with the most to draw
  END = 508,
  LAND = 372,
  XW = 108,
  B1 = 150,
  T0 = 212,
  T1 = 345; // expressway, end of the bridge, start and end of the park track
const PATH = `float ss(float a,float b,float x){return smoothstep(a,b,x);}
float pathX(float s){return 3.2*sin(s/64.)*(1.-ss(140.,205.,s))+ss(342.,400.,s)*(9.*sin((s-345.)/32.)+3.*sin(s/21.));}
float deckY(float s){return 5.6+1.9*ss(58.,104.,s)-7.1*ss(116.,216.,s)+3.9*ss(338.,392.,s);}`;
let seed = 23;
const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + R() * (b - a),
  pick = (a) => a[Math.floor(R() * a.length)];
// y is absolute; D() measures it from the deck
const M = (s, lat, y, o = {}) => {
  const a = hd(s),
    c = Math.cos(a),
    n = Math.sin(a),
    [x, z] = at(s);
  return new T.Matrix4().compose(
    new T.Vector3(x + lat * c, y, z - lat * n),
    new T.Quaternion().setFromEuler(
      new T.Euler(o.rx || 0, a + (o.ry || 0), o.rz || 0, "YXZ"),
    ),
    new T.Vector3(o.sx || 1, o.sy || 1, o.sz || 1),
  );
};
const D = (s, lat, y, o) => M(s, lat, dy(s) + y, o);
const W = (x, y, z, o = {}) =>
  new T.Matrix4().compose(
    new T.Vector3(x, y, z),
    new T.Quaternion().setFromEuler(
      new T.Euler(o.rx || 0, o.ry || 0, o.rz || 0, "YXZ"),
    ),
    new T.Vector3(o.sx || 1, o.sy || 1, o.sz || 1),
  );
const P = (s, lat, y) => new T.Vector3().setFromMatrixPosition(M(s, lat, y));
const box = (w, h, d, x = 0, y = 0, z = 0, k = 0.34) => {
  const g = new T.BoxGeometry(w, h, d),
    p = g.attributes.position,
    n = g.attributes.normal,
    u = g.attributes.uv;
  g.translate(x, y, z);
  for (let i = 0; i < p.count; i++) {
    const X = p.getX(i),
      Y = p.getY(i),
      Z = p.getZ(i);
    if (Math.abs(n.getX(i)) > 0.5) u.setXY(i, Z * k, Y * k);
    else if (Math.abs(n.getY(i)) > 0.5) u.setXY(i, X * k, Z * k);
    else u.setXY(i, X * k, Y * k);
  }
  return g;
};
const cyl = (r, h, n = 10, x = 0, y = 0, z = 0) =>
  new T.CylinderGeometry(r, r, h, n).translate(x, y, z);
const join = (a) =>
  mergeGeometries(a.map((g) => (g.index ? g.toNonIndexed() : g)));
const bar = (a, b, w, d = w) => {
  const A = new T.Vector3(...a),
    B = new T.Vector3(...b),
    g = new T.BoxGeometry(w, d, A.distanceTo(B));
  return g.applyMatrix4(
    new T.Matrix4().compose(
      A.clone().add(B).multiplyScalar(0.5),
      new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 0, 1),
        B.clone().sub(A).normalize(),
      ),
      new T.Vector3(1, 1, 1),
    ),
  );
};
// Scene files arrive as bytes; the tree meshes inside their JSON are base64 text
const bytes = (b) => {
  if (typeof b !== "string") return b;
  const s = atob(b),
    a = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
  return a;
};
async function texture(b64, name, srgb, repeat) {
  const bmp = await createImageBitmap(
    new Blob([bytes(b64)], {
      type: name.endsWith("png") ? "image/png" : "image/jpeg",
    }),
    { imageOrientation: "flipY", premultiplyAlpha: "none" },
  );
  const t = new T.Texture(bmp);
  t.flipY = false;
  t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

/** Glow that stays in `texture` for the last pass to add. Blending it into the picture cost a second multisample resolve. */
class GlowPass extends UnrealBloomPass {
  get texture() {
    return this.renderTargetsHorizontal[0].texture;
  }
  render(renderer, _, read) {
    const draw = (material, target) => {
      this._fsQuad.material = material;
      renderer.setRenderTarget(target);
      this._fsQuad.render(renderer);
    };
    this.highPassUniforms.tDiffuse.value = read.texture;
    this.highPassUniforms.luminosityThreshold.value = this.threshold;
    draw(this.materialHighPassFilter, this.renderTargetBright);
    let from = this.renderTargetBright;
    for (let i = 0; i < this.nMips; i++) {
      const blur = this.separableBlurMaterials[i],
        across = this.renderTargetsHorizontal[i],
        down = this.renderTargetsVertical[i];
      blur.uniforms.colorTexture.value = from.texture;
      blur.uniforms.direction.value = UnrealBloomPass.BlurDirectionX;
      draw(blur, across);
      blur.uniforms.colorTexture.value = across.texture;
      blur.uniforms.direction.value = UnrealBloomPass.BlurDirectionY;
      draw(blur, down);
      from = down;
    }
    const mix = this.compositeMaterial.uniforms;
    mix.bloomStrength.value = this.strength;
    mix.bloomRadius.value = this.radius;
    mix.bloomTintColors.value = this.bloomTintColors;
    draw(this.compositeMaterial, this.renderTargetsHorizontal[0]);
  }
}

export async function createGreenMile(canvas, A, opt = {}) {
  const tick = (p) => {
    opt.onProgress?.(p);
    return new Promise((r) => setTimeout(r, 0));
  };
  seed = 23;
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: "high-performance",
    preserveDrawingBuffer: !!opt.keep,
  });
  renderer.outputColorSpace = T.LinearSRGBColorSpace;
  renderer.info.autoReset = false;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const tex = {};
  let done = 0;
  const names = Object.keys(A).filter((n) => /\.(jpg|png)$/.test(n));
  await Promise.all(
    names.map(async (n) => {
      tex[n.split(".")[0]] = await texture(
        A[n],
        n,
        !/_(n|a|bodyn)\./.test(n),
        /^(asp|pav|pla|tra|cor|gra|rain_w|wide_w|small_w)/.test(n),
      );
      await tick((0.5 * ++done) / names.length);
    }),
  );
  tex.sky.wrapS = T.RepeatWrapping;
  tex.sky.generateMipmaps = false;
  tex.sky.minFilter = T.LinearFilter;

  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(48, 1.6, 0.15, 1900);
  const sun = new T.DirectionalLight(0xffffff, 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2560, 2560);
  Object.assign(sun.shadow.camera, {
    left: -46,
    right: 46,
    top: 46,
    bottom: -46,
    near: 1,
    far: 190,
  });
  sun.shadow.bias = -0.0011;
  sun.shadow.normalBias = 0.075;
  sun.shadow.radius = 2.2;
  scene.add(sun, sun.target);
  const MODES = [
    {
      sunDir: new T.Vector3(-0.74, 0.6, 0.16).normalize(),
      sun: [1, 0.86, 0.66],
      power: 5.4,
      env: 0.74,
      fog: [0.71, 0.75, 0.79],
      far: 1150,
      exp: 0.8,
      bloom: 0.1,
      sky: 1,
    },
    {
      sunDir: new T.Vector3(-0.5, 0.7, -0.35).normalize(),
      sun: [0.42, 0.55, 0.9],
      power: 0.3,
      env: 1.3,
      fog: [0.034, 0.03, 0.05],
      far: 420,
      exp: 1.45,
      bloom: 0.42,
      sky: 1,
    },
  ];
  const shared = {
    uTime: { value: 0 },
    uNight: { value: 0 },
    uFog: { value: new T.Color() },
    uFar: { value: 600 },
    uSunC: { value: new T.Color() },
    uSunD: { value: new T.Vector3() },
    uLamps: { value: Array.from({ length: 8 }, () => new T.Vector4()) },
  };

  // ---- every material reads the same air, and at night the same lamps
  const GLSL =
    `uniform float uTime,uNight,uFar;uniform vec3 uFog,uSunC,uSunD;uniform vec4 uLamps[8];varying vec3 vGW;${PATH}
  float hsh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float vns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hsh(i),hsh(i+vec2(1,0)),f.x),mix(hsh(i+vec2(0,1)),hsh(i+vec2(1,1)),f.x),f.y);}
  vec3 lamps(vec3 P,vec3 N){if(uNight<.01)return vec3(0.);float s=-P.z,b=ss(36.,46.,s)*(1.-ss(340.,356.,s)),w=ss(150.,156.,s)*(1.-ss(204.,212.,s))+ss(350.,358.,s);vec3 c=vec3(0.);
    if(b>0.)for(int j=-1;j<2;j++){float q=(floor(s/22.)+float(j)+.5)*22.;vec3 L=vec3(pathX(q)-2.2,deckY(q)+4.35,-q)-P;float d=dot(L,L);c+=vec3(1.,.74,.46)*max(0.,dot(N,L)/sqrt(d)*.72+.28)*88./(d+7.)*b;}
    if(w>0.){float a=dpx(s),lat=(P.x-pathX(s))/sqrt(1.+a*a),h=P.y-deckY(s);float e=1.-ss(${END}.,${END + 14}.,s);for(int k=0;k<2;k++){float sd=k==0?-1.:1.;vec2 L=vec2(sd*2.32-lat,.98-h);float d=dot(L,L);c+=vec3(1.,.62,.3)*max(0.,dot(N.xy,L)/sqrt(d)*.6+.4)*1.5/(d+.3)*w*e;}}
    c+=vec3(.21,.19,.2)*(.6+.4*N.y)*(1.-ss(20.,44.,s));if(s<60.)for(int k=0;k<8;k++){vec4 q=uLamps[k];if(q.w<=0.)continue;vec3 L=q.xyz-P;float d=dot(L,L);c+=vec3(1.,.72,.44)*max(0.,dot(N,L)/sqrt(d)*.66+.34)*q.w/(d+.6+q.w*.08);}
    return c*uNight;}`.replace(
      "vec3 lamps",
      "float dpx(float s){return (pathX(s+.1)-pathX(s-.1))/.2;}\n  vec3 lamps",
    );
  const AIR =
    "{vec3 V=vGW-cameraPosition;float fd=length(V);float ff=1.-exp(-pow(fd/uFar,1.25));vec3 air=uFog*(1.+.35*pow(max(0.,dot(V/fd,uSunD)),4.)*(1.-uNight));gl_FragColor.rgb=mix(gl_FragColor.rgb,air,ff);}";
  const lit = (m, extra = {}) => {
    m.envMapIntensity = extra.env ?? 1;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, shared, extra.uniforms || {});
      sh.vertexShader = sh.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying vec3 vGW;uniform float uTime;" +
            (extra.vhead || ""),
        )
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n" + (extra.vbegin || ""),
        )
        .replace(
          "#include <project_vertex>",
          "#include <project_vertex>\n{vec4 gw=vec4(transformed,1.);\n#ifdef USE_INSTANCING\ngw=instanceMatrix*gw;\n#endif\nvGW=(modelMatrix*gw).xyz;}" +
            (extra.vbody || ""),
        );
      let f = sh.fragmentShader.replace(
        "#include <common>",
        "#include <common>\n" + GLSL + (extra.fhead || ""),
      );
      if (extra.color)
        f = f.replace(
          "#include <color_fragment>",
          "#include <color_fragment>\n" + extra.color,
        );
      f = f.replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>\n{vec3 wn=inverseTransformDirection(normal,viewMatrix);reflectedLight.indirectDiffuse+=(lamps(vGW,wn)+vec3(.085,.075,.1)*uNight)*BRDF_Lambert(material.diffuseColor);${extra.light || ""}}`,
      );
      f = f.replace(
        "#include <opaque_fragment>",
        "#include <opaque_fragment>\n" + AIR,
      );
      if (extra.frag) f = extra.frag(f);
      sh.fragmentShader = f;
    };
    m.customProgramCacheKey = () => extra.key || "lit";
    return m;
  };
  const std = (o, e) => lit(new T.MeshStandardMaterial(o), e);
  // a lamp: dark glass by day, glowing at night
  const lampMat = (c, day, night) =>
    std(
      { color: 0x8a8a86, roughness: 0.3, emissive: c, emissiveIntensity: 1 },
      {
        key: "lamp" + day + night,
        frag: (f) =>
          f.replace(
            "#include <emissivemap_fragment>",
            `totalEmissiveRadiance*=mix(${day.toFixed(2)},${night.toFixed(2)},uNight);`,
          ),
      },
    );

  // ---- instancing, split into blocks along the route so anything behind us is skipped
  const pools = {};
  const pool = (name, geo, mat, o = {}) => {
    pools[name] = { geo, mat, o, m: [], c: [], a: [] };
  };
  let old = true; // while the Green Bridge scene is built, whatever falls inside the first part is left out
  const put = (name, m, c, a) => {
    const p = pools[name];
    if (old && -m.elements[14] < FROM) return;
    p.m.push(m);
    p.c.push(c || null);
    if (a) p.a.push(...a);
  };
  const lods = [];
  // metres after which small things are left out: they would be thinner than a pixel there
  const FAR = {
    picket: 150,
    flare: 130,
    post: 170,
    grass: 120,
    reed: 170,
    lotus: 160,
    litter: 45,
    hwin: 170,
    ac: 130,
    tank: 260,
    benchW: 120,
    benchF: 120,
    bin: 140,
    egret: 170,
    egretD: 80,
    leg: 240,
    beam: 240,
    // the far end of the route: from the start these are a pixel or two behind the haze and the trees
    mound: 300,
    k_flower: 220,
    k_frond: 330,
    k_trunk: 330,
    k_shaft: 330,
    k_swan: 220,
    pier: 300,
  };
  const flush = () =>
    Object.entries(pools).forEach(([n, p]) => {
      if (!p.m.length || p.done) return;
      p.done = true;
      const groups = {},
        sz = p.o.block || 45;
      p.m.forEach((m, i) => {
        const k = p.o.whole
          ? 0
          : m.block ||
            // cards that never turn into full trees do not need small blocks
            (/^(rain|wide|small)I/.test(n) &&
              Math.abs(m.elements[12]) >= 34 &&
              Math.floor(-m.elements[14] / 260) +
                "," +
                Math.sign(m.elements[12])) ||
            Math.floor(-m.elements[14] / sz) +
              "," +
              (m.elements[12] >= 34 ? 1 : m.elements[12] <= -34 ? -1 : 0);
        (groups[k] = groups[k] || []).push(i);
      });
      Object.values(groups).forEach((ids) => {
        const g = p.a.length ? p.geo.clone() : p.geo,
          im = new T.InstancedMesh(g, p.mat, ids.length);
        ids.forEach((id, j) => {
          im.setMatrixAt(j, p.m[id]);
          if (p.c[id]) im.setColorAt(j, p.c[id]);
        });
        if (p.a.length)
          g.setAttribute(
            "aT",
            new T.InstancedBufferAttribute(
              new Float32Array(
                ids.flatMap((id) => p.a.slice(id * 4, id * 4 + 4)),
              ),
              4,
            ),
          );
        im.computeBoundingSphere();
        im.name = n;
        im.castShadow = !!p.o.cast;
        im.receiveShadow = p.o.recv !== false;
        if (p.o.depth) im.customDepthMaterial = p.o.depth;
        im.userData.noMirror = !!p.o.noMirror;
        im.userData.far = p.o.far || FAR[n];
        {
          const q = n.match(/^(rain|wide|small)(L|W|I)/);
          if (q) {
            const z = ids.map((id) => -p.m[id].elements[14]);
            im.userData.lod = q[2];
            im.userData.key = Object.keys(groups).find(
              (k) => groups[k] === ids,
            );
            im.userData.z = [Math.min(...z), Math.max(...z)];
            if (im.userData.key[0] === "F") {
              const x = ids.map((id) => p.m[id].elements[12]);
              im.userData.x = [Math.min(...x), Math.max(...x)];
            }
            lods.push(im);
          }
        }
        im.userData.fixed = true;
        scene.add(im);
      });
    });

  const fixed = [];
  const plain = (g, m, o = {}) => {
    const x = new T.Mesh(g, m);
    fixed.push(x);
    x.receiveShadow = o.recv !== false;
    x.castShadow = !!o.cast;
    x.userData.noMirror = !!o.noMirror;
    g.computeBoundingSphere();
    const { radius } = g.boundingSphere;
    x.userData.far = o.far || (radius < 20 ? 80 + radius * 100 : 0);
    scene.add(x);
    return x;
  };
  // a strip that follows the walkway: cross-section points [lat, y above the deck], swept from a to b
  const sweep = (
    pts,
    a,
    b,
    { step = 1.5, k = 0.34, abs = false, edge = null } = {},
  ) => {
    const pos = [],
      uv = [],
      idx = [],
      n = pts.length;
    let i = 0;
    for (let s = a; s <= b + 0.01; s += step, i++) {
      let run = 0;
      pts.forEach(([l, y], j) => {
        const L = edge ? edge(s, l) : l;
        if (j) run += Math.hypot(l - pts[j - 1][0], y - pts[j - 1][1]);
        const p = abs ? P(s, L, y) : P(s, L, dy(s) + y);
        pos.push(p.x, p.y, p.z);
        uv.push(run * k, s * k);
      });
      if (i)
        for (let j = 0; j < n - 1; j++) {
          const q = i * n + j;
          idx.push(q - n, q, q - n + 1, q, q + 1, q - n + 1);
        }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const f = g.toNonIndexed();
    f.computeVertexNormals();
    return n === 2 ? (g.computeVertexNormals(), g.toNonIndexed()) : f;
  };
  const tube = (lat, y, r, a, b, step = 1.5) =>
    sweep(
      [
        [lat - r, y],
        [lat - r, y + r],
        [lat, y + r * 1.4],
        [lat + r, y + r],
        [lat + r, y - r],
        [lat - r, y - r],
        [lat - r, y],
      ].map((q) => q),
      a,
      b,
      { step },
    );

  // ---- the walkway
  const RUB = (c) => `vec3(${c.map((v) => v.toFixed(3)).join()})`;
  const deckMat = std(
    {
      map: tex.tra_d,
      normalMap: tex.tra_n,
      roughness: 0.86,
      normalScale: new T.Vector2(0.18, 0.18),
      side: T.DoubleSide,
    },
    {
      key: "deck",
      color: `float s=-vGW.z,a=dpx(s),lat=(vGW.x-pathX(s))/sqrt(1.+a*a);float grit=dot(diffuseColor.rgb,vec3(.6,.3,.1))/.1;float park=step(150.,s);
    float aw=fwidth(lat)+.004,az=fwidth(s)+.004;vec3 g=${RUB([0.036, 0.108, 0.064])},c=g;
    float w1=.5+.35*sin(lat*1.3+s*.05);float red=1.-smoothstep(62.+w1*7.,62.+w1*7.+.05,s);c=mix(c,${RUB([0.42, 0.088, 0.105])},red);
    float lil=smoothstep(.0,.05,s-76.-w1*7.)*(1.-smoothstep(0.,.05,s-98.+w1*8.));c=mix(c,${RUB([0.27, 0.19, 0.44])},lil);
    float az2=max(aw,az);float gA=1.-smoothstep(.25,1.1,az2*120.),gB=1.-smoothstep(.25,1.1,az2*55.);vec2 gp=vGW.xz+vec2(0.,vGW.y);mat2 gr1=mat2(.8,.6,-.6,.8),gr2=mat2(.34,.94,-.94,.34);float g1=clamp((vns(gr1*gp*150.)*.5+vns(gr2*gp*97.)*.5-.5)*2.2+.5,0.,1.),g2=clamp((vns(gr2*gp*74.)*.6+vns(gr1*gp*51.)*.4-.5)*2.3+.5,0.,1.);c*=1.+(g1-.5)*.75*gA+(g2-.5)*.4*gB;c=mix(c,vec3(.3,.32,.3),smoothstep(.86,.97,g2)*.35*gB);c*=1.-.22*smoothstep(.55,.8,vns(vGW.xz*vec2(1.6,.35)+7.))-.16*smoothstep(1.2,2.1,abs(lat+.1));float mot=.82+.36*vns(vGW.xz*vec2(.7,.35))*.6+.2*vns(vGW.xz*3.1)*.6;c*=mix(1.,grit,.55)*mot;
    float yl=smoothstep(aw,0.,abs(lat+2.12)-.075);c=mix(c,${RUB([0.72, 0.42, 0.03])}*(.8+.3*vns(vGW.xz*4.)),yl);
    float wl=smoothstep(aw,0.,abs(lat-.95)-.04)*step(fract(s/3.),.5);c=mix(c,vec3(.62),wl*.85);
    float edge=max(smoothstep(-aw,aw,-lat-2.3),smoothstep(-aw,aw,lat-2.05));vec2 tq=vec2(lat*2.5,s*1.25);vec2 tf=abs(fract(tq)-.5);float tj=smoothstep(.5-.02-az*1.3,.5-.01,max(tf.x,tf.y));vec3 gr=vec3(.3,.295,.285)*(.8+.35*hsh(floor(tq)))*(.85+.3*vns(vGW.xz*30.));gr*=1.-.55*tj;c=mix(c,gr,edge);
    vec3 pk=vec3(.34,.33,.31)*(.8+.3*vns(vGW.xz*.9)+.12*vns(vGW.xz*9.));pk*=1.+(g1-.5)*.3*gA+(g2-.5)*.14*gB;pk*=.9+.2*vns(vec2(lat*2.,s*38.))*(1.-smoothstep(.2,.9,az*38.));pk=mix(pk,pk*vec3(.62,.6,.55),smoothstep(.5,.8,vns(vGW.xz*vec2(.8,1.7)+13.)*.7+vns(vGW.xz*6.)*.3)*.5+.35*smoothstep(1.5,2.15,abs(lat)));float pj=smoothstep(.012+az,.004,abs(fract(s/2.4)-.5)*2.4);pk*=1.-.6*pj;float pe=smoothstep(-aw,aw,abs(lat)-2.12);pk=mix(pk,vec3(.09,.095,.1),pe);c=mix(c,pk,park);
    float tr=smoothstep(-.02,.02,s-207.-vns(vec2(lat*3.,1.))*.1)*(1.-step(346.,s));vec3 as=vec3(.082,.085,.09)*(.75+.5*vns(vGW.xz*vec2(1.3,.16)))*(.8+.45*hsh(floor(vGW.xz*70.))*(1.-smoothstep(.2,.9,az*70.)));as*=1.+(g1-.5)*.7*gA+(g2-.5)*.7*gB;as+=vec3(.1,.098,.09)*smoothstep(.8,.96,g2)*gB;as=mix(as,vec3(.15,.14,.12),smoothstep(.66,.9,vns(vGW.xz*vec2(2.,.7)+3.))*.16);as*=1.+.16*exp(-pow((abs(lat+.1)-1.52)*1.6,2.));
    {float pc=floor(s/19.);vec2 po=vec2((hsh(vec2(pc,3.))-.5)*2.6,(pc+.3+.4*hsh(vec2(pc,5.)))*19.),pz=vec2(.5+.5*hsh(vec2(pc,7.)),1.+1.7*hsh(vec2(pc,8.)));vec2 pq=abs(vec2(lat,s)-po)-pz;float pd=max(pq.x,pq.y)+.02*vns(vGW.xz*9.);as*=mix(1.,.72,smoothstep(.02,-.02,pd)*step(.45,hsh(vec2(pc,1.))));as*=1.-.45*smoothstep(.035+aw,.0,abs(pd))*step(.45,hsh(vec2(pc,1.)));}
    {float v1=abs(vns(vGW.xz*vec2(.8,.22)+vns(vGW.xz*4.)*.3+vns(vGW.xz*17.)*.05)-.5);as*=1.-.3*smoothstep(.004+aw*.3,.0,v1)*smoothstep(.62,.74,vns(vGW.xz*.21+4.))*(1.-smoothstep(.01,.05,aw));}
    float pl=step(219.,s)*step(s,326.2)*(1.-step(260.3,s)*step(s,265.9));float ln=smoothstep(aw,0.,abs(abs(lat)-2.55)-.05)+smoothstep(aw,0.,abs(lat-1.43)-.05)*step(fract(s/3.),.42)*pl;float zb=(step(262.,s)*step(s,264.4)+step(327.6,s)*step(s,330.))*step(abs(lat),2.35)*step(.42,fract(lat*1.9+.1));float wear=smoothstep(.12,.5,vns(vGW.xz*6.)*.6+vns(vGW.xz*21.)*.4);as=mix(as,vec3(.66,.65,.62),clamp(ln*(1.-step(261.,s)*step(s,265.4))*(1.-step(326.6,s)*step(s,331.))+zb,0.,1.)*mix(.55,1.,wear));c=mix(c,as,tr);diffuseColor.rgb=c;`,
    },
  );
  const edge = (s, l) =>
    Math.abs(l) >= 2.5 ? Math.sign(l) * (half(s) + Math.abs(l) - 2.9) : l;
  plain(
    sweep(
      [
        [-2.9, 0],
        [2.9, 0],
      ],
      FROM,
      TIP,
      { step: 0.75, edge },
    ),
    deckMat,
    { cast: true },
  );
  const steelDark = std({ color: 0x24282b, roughness: 0.5, metalness: 0.55 }),
    steel = std({ color: 0xb4b8ba, roughness: 0.34, metalness: 0.9 }),
    granite = std({ map: tex.pla_d, color: 0x74746f, roughness: 0.6 }),
    conc = std({
      map: tex.pla_d,
      normalMap: tex.pla_n,
      color: 0xb9b6ae,
      roughness: 0.9,
    });
  [granite, conc, steelDark].forEach((m) => (m.side = T.DoubleSide));
  [
    [FROM, T0 - 6],
    [T1, TIP],
  ].forEach(([a, b]) => {
    plain(
      sweep(
        [
          [-2.9, 0],
          [-3.05, 0],
          [-3.05, -0.55],
          [-2.5, -0.55],
        ],
        a,
        b,
        { edge },
      ),
      steelDark,
      { cast: true },
    );
    plain(
      sweep(
        [
          [2.9, 0],
          [3.05, 0],
          [3.05, -0.55],
          [2.5, -0.55],
        ],
        a,
        b,
        { edge },
      ),
      steelDark,
      { cast: true },
    );
  });
  // planted granite trough on the right of the bridge, low kerb on the left
  [
    [FROM, 86],
    [130, B1 - 8],
  ].forEach(([a, b]) =>
    plain(
      sweep(
        [
          [2.28, 0],
          [2.28, 0.42],
          [2.36, 0.42],
          [2.36, 0.3],
          [2.86, 0.3],
          [2.86, 0.42],
          [2.95, 0.42],
          [2.95, -0.1],
        ],
        a,
        b,
      ),
      granite,
      { cast: true },
    ),
  );
  plain(
    sweep(
      [
        [2.6, 0],
        [2.6, 0.12],
        [2.95, 0.12],
        [2.95, 0],
      ],
      86,
      130,
    ),
    granite,
    { cast: true },
  );
  plain(
    sweep(
      [
        [-2.6, 0],
        [-2.6, 0.12],
        [-2.9, 0.12],
        [-2.9, 0],
      ],
      FROM,
      B1,
    ),
    granite,
    { cast: true },
  );
  pool(
    "picket",
    new T.CylinderGeometry(0.021, 0.021, 1.2, 7, 1, true).translate(0, 0.62, 0),
    steel,
    { cast: true, noMirror: true },
  );
  for (let s = FROM; s < B1; s += 0.155) {
    put("picket", D(s, -2.78, 0));
    if (s < 144.6) put("picket", D(s, 3, 0));
  }
  plain(
    join([tube(-2.78, 0.16, 0.02, FROM, B1), tube(3, 0.16, 0.02, FROM, 144.6)]),
    steel,
    { noMirror: true },
  );
  // the skywalk rail: pale steel pickets that lean outward, washed gold from the foot at night
  const pale = std(
    {
      color: 0x9aa7ad,
      roughness: 0.45,
      metalness: 0.55,
      emissive: 0xffa04a,
      emissiveIntensity: 1,
    },
    {
      key: "pale",
      vhead: "varying float vPy;",
      vbody: "vPy=position.y;",
      fhead: "varying float vPy;",
      frag: (f) =>
        f.replace(
          "#include <emissivemap_fragment>",
          "totalEmissiveRadiance*=uNight*(.16+.75*exp(-max(vPy,0.)*3.2));",
        ),
    },
  );
  pool(
    "flare",
    new T.BoxGeometry(0.018, 1.16, 0.05).translate(0, 0.58, 0),
    pale,
    { cast: true, noMirror: true },
  );
  const flared = (a, b) => {
    for (let s = a; s < b; s += 0.13)
      [-1, 1].forEach((q) =>
        put("flare", D(s, q * (half(s) - 0.12), -0.02, { rz: -q * 0.2 })),
      );
    const w = (s, l) => Math.sign(l) * (half(s) + Math.abs(l));
    [-1, 1].forEach((q) => {
      plain(
        sweep(
          [
            [q * 0.07, 1.1],
            [q * 0.17, 1.13],
            [q * 0.17, 1.09],
            [q * 0.07, 1.06],
            [q * 0.07, 1.1],
          ],
          a,
          b,
          { step: 0.75, edge: w },
        ),
        steelDark,
        { cast: true },
      );
      plain(
        sweep(
          [
            [q * -0.2, 0.05],
            [q * -0.16, 0.07],
          ],
          a,
          b,
          { step: 0.75, edge: w },
        ),
        led,
        { recv: false },
      );
    });
  };
  const led = Object.assign(lampMat(0xffa65a, 0.02, 5), { side: T.DoubleSide });
  pale.side = steelDark.side = T.DoubleSide;
  pool(
    "post",
    join([
      box(0.05, 1.12, 0.09, 0, 0.56, 0),
      box(0.09, 0.04, 0.12, 0, 0.02, 0),
    ]),
    steelDark,
    { cast: true },
  );
  flared(B1, T0 - 4);
  flared(T1 + 3, TIP);
  // lamp posts on the bridge
  pool(
    "lampPost",
    join([
      cyl(0.045, 4.5, 10, 0, 2.25, 0),
      bar([0, 4.45, 0], [0.75, 4.5, 0], 0.05),
      box(0.55, 0.05, 0.16, 0.95, 4.5, 0),
    ]),
    steelDark,
    { cast: true },
  );
  pool(
    "lampGlow",
    box(0.48, 0.02, 0.11, 0.95, 4.468, 0),
    lampMat(0xffd2a0, 0.1, 16),
    { recv: false },
  );
  for (let s = -33; s < T1; s += 22) {
    const l = s > T0 ? -3.6 : -2.98;
    put("lampPost", D(s, l, 0));
    put("lampGlow", D(s, l, 0));
  }
  // the park track has lamps on its right too, between those on the left (branch.js puts one at the corner of the plaza)
  for (const s of [220, 242, 286, 308, 324]) {
    const m = D(s, 3.6, 0, { ry: Math.PI });
    put("lampPost", m);
    put("lampGlow", m);
  }
  // what holds it up
  pool("pier", join([cyl(0.55, 1, 20, 0, 0.5, 0)]), conc, { cast: true });
  pool("cap", box(5.2, 0.7, 1.1), conc, { cast: true });
  pool("leg", cyl(0.16, 1, 14, 0, 0.5, 0), steelDark, { cast: true });
  pool("beam", box(4.4, 0.28, 0.2), steelDark);
  for (let s = -30; s < 196; s += 16)
    if (s < XW - 22 || s > XW + 22) {
      put("pier", M(s, 0, 0.4, { sy: dy(s) - 1.6 }));
      put("cap", D(s, 0, -0.92));
    }
  for (let s = 356; s < TIP; s += 9) {
    [-1.5, 1.5].forEach((l) => put("leg", M(s, l, -0.02, { sy: dy(s) - 0.6 })));
    put("beam", D(s, 0, -0.7));
  }
  await tick(0.56);

  // ---- plants
  const unpack = (d) => {
    const i16 = new Int16Array(bytes(d.p).buffer),
      i8 = new Int8Array(bytes(d.n).buffer),
      g = new T.BufferGeometry();
    g.setAttribute(
      "position",
      new T.BufferAttribute(
        Float32Array.from(i16, (v) => (v / 32767) * 1.5),
        3,
      ),
    );
    g.setAttribute(
      "normal",
      new T.BufferAttribute(
        Float32Array.from(i8, (v) => v / 127),
        3,
      ),
    );
    g.setAttribute(
      "uv",
      new T.BufferAttribute(new Float32Array(bytes(d.u).buffer), 2),
    );
    if (d.a)
      g.setAttribute(
        "aAO",
        new T.BufferAttribute(new Uint8Array(bytes(d.a).buffer), 1, true),
      );
    g.setIndex(new T.BufferAttribute(new Uint16Array(bytes(d.i).buffer), 1));
    return g;
  };
  const SWAY =
    "{vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nfloat k=position.y*.012;transformed.x+=sin(uTime*1.3+q.x*.35+q.z*.21)*k;transformed.z+=cos(uTime*1.05+q.z*.4+q.x*.13)*k;}";
  const leafMat = (map, alpha, tint, key = "leaf") =>
    std(
      {
        map,
        alphaMap: alpha,
        alphaTest: 0.32,
        alphaToCoverage: true,
        side: T.DoubleSide,
        roughness: 0.62,
        color: tint,
      },
      {
        env: 0.75,
        key,
        vhead: "attribute float aAO;varying float vAO;",
        vbegin: "vAO=aAO;" + SWAY,
        fhead: "varying float vAO;",
        color:
          "{float l=dot(diffuseColor.rgb,vec3(.3,.6,.1));diffuseColor.rgb=mix(vec3(l),diffuseColor.rgb,.74)*vec3(1.02,.94,.98)*.7*mix(.16,1.2,vAO*vAO)*clamp(pow(l/.075,.85),.22,2.);}",
        light:
          "{vec3 V=normalize(cameraPosition-vGW);float th=pow(max(0.,dot(-V,uSunD)*.5+.5),3.);reflectedLight.directSpecular*=.12;reflectedLight.indirectSpecular*=.5;reflectedLight.indirectDiffuse+=material.diffuseColor*vec3(1.1,1.2,.5)*uSunC*th*vAO*.16+material.diffuseColor*uSunC*.05*vAO;}",
        frag: (f) =>
          f.replace(
            "#include <normal_fragment_begin>",
            "vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;float faceDirection=1.;",
          ),
      },
    );
  const trees = {};
  for (const [k, tint] of [
    ["rain", 0xf2ffd8],
    ["wide", 0xe6ffc4],
    ["small", 0xffffff],
  ]) {
    const j = JSON.parse(new TextDecoder().decode(bytes(A[k + ".json"]))),
      dep = new T.MeshDepthMaterial({
        depthPacking: T.RGBADepthPacking,
        alphaMap: tex[k + "_a"],
        alphaTest: 0.4,
        side: T.DoubleSide,
      });
    pool(k + "L", unpack(j.leaf), leafMat(tex[k + "_c"], tex[k + "_a"], tint), {
      cast: true,
      recv: false,
      depth: dep,
      block: 60,
    });
    const wood = std(
      {
        map: tex[k + "_w"],
        roughness: 0.95,
        color: k === "rain" ? 0xe6d8c6 : 0xf4e8d6,
      },
      {
        key: "bark",
        env: 1.5,
        color:
          "{float m=vns(vGW.xz*2.1+vGW.y*1.3)*.6+vns(vec2(vGW.x+vGW.z,vGW.y)*7.)*.4;diffuseColor.rgb=mix(diffuseColor.rgb*1.5+.018,vec3(.17,.185,.13)*(.6+.7*m),smoothstep(.52,.75,m)*.55);}",
      },
    );
    j.wood.forEach((w, i) =>
      pool(k + "W" + i, unpack(w), wood, {
        cast: true,
        block: 60,
        noMirror: w.branch,
      }),
    );
    trees[k] = (m, c, full) => {
      const e = m.elements,
        x = e[12],
        z = e[14];
      const sy = Math.hypot(e[4], e[5], e[6]),
        sx = Math.hypot(e[0], e[1], e[2]);
      const kind = k + "I" + (R() < 0.5 ? 0 : 1),
        card = W(x, e[13], z, { sx: sx * (R() < 0.5 ? -1 : 1), sy, sz: 1 });
      card.block = m.block;
      put(kind, card, c);
      if (full ?? (Math.abs(x) < 34 && -z < END + 20)) {
        put(k + "L", m, c);
        // a shrub's leaves reach the ground, so nobody sees its branches
        if (k === "small" && sy < 1.6) return;
        j.wood.forEach((w, i) => put(k + "W" + i, m));
      }
    };
    // paint this tree from two sides
    const sc = new T.Scene();
    sc.add(
      new T.Mesh(
        pools[k + "L"].geo,
        new T.ShaderMaterial({
          side: T.DoubleSide,
          uniforms: {
            m: { value: tex[k + "_c"] },
            a: { value: tex[k + "_a"] },
          },
          vertexShader:
            "attribute float aAO;varying float o;varying vec2 v;void main(){o=aAO;v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
          fragmentShader:
            "uniform sampler2D m,a;varying float o;varying vec2 v;void main(){if(texture2D(a,v).g<.4)discard;vec3 c=texture2D(m,v).rgb;float l=dot(c,vec3(.3,.6,.1));gl_FragColor=vec4(mix(vec3(l),c,.74)*vec3(1.02,.94,.98)*.72*mix(.16,1.2,o*o)*clamp(pow(l/.075,.85),.22,2.),1.);}",
        }),
      ),
    );
    j.wood.forEach((w, i) =>
      sc.add(
        new T.Mesh(
          pools[k + "W" + i].geo,
          new T.MeshBasicMaterial({
            map: tex[k + "_w"],
            color: 0x9a9084,
            side: T.DoubleSide,
          }),
        ),
      ),
    );
    [0, 1].forEach((v) => {
      const t = new T.WebGLRenderTarget(512, 512, {
          type: T.HalfFloatType,
          generateMipmaps: true,
          minFilter: T.LinearMipmapLinearFilter,
          anisotropy: 4,
        }),
        cam = new T.OrthographicCamera(-0.75, 0.75, 1.3, -0.02, 0.1, 9);
      cam.position.set(v ? 4 : 0, 0, v ? 0 : 4);
      cam.lookAt(0, 0, 0);
      cam.updateMatrixWorld();
      const old = renderer.getClearColor(new T.Color());
      renderer.setClearColor(new T.Color(0.03, 0.055, 0.012), 0);
      renderer.setRenderTarget(t);
      renderer.clear();
      renderer.render(sc, cam);
      renderer.setRenderTarget(null);
      renderer.setClearColor(old, 1);
      const card = new T.PlaneGeometry(1.5, 1.32).translate(0, 0.64, 0),
        FACE =
          "{vec3 c=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;vec2 t=normalize(cameraPosition.xz-c.xz);";
      const mat = std(
        {
          map: t.texture,
          alphaTest: 0.38,
          alphaToCoverage: true,
          roughness: 0.7,
          side: T.DoubleSide,
          color: tint,
        },
        {
          env: 0.75,
          key: "card",
          light:
            "{vec3 V=normalize(cameraPosition-vGW);float th=pow(max(0.,dot(-V,uSunD)*.5+.5),3.);reflectedLight.directSpecular*=.12;reflectedLight.indirectSpecular*=.5;reflectedLight.indirectDiffuse+=material.diffuseColor*vec3(1.1,1.2,.5)*uSunC*th*.13+material.diffuseColor*uSunC*.06;}",
          frag: (f) =>
            f.replace(
              "#include <normal_fragment_begin>",
              "vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;float faceDirection=1.;",
            ),
        },
      );
      const was = mat.onBeforeCompile;
      mat.onBeforeCompile = (h) => {
        was(h);
        h.vertexShader = h.vertexShader
          .replace(
            "#include <beginnormal_vertex>",
            "vec3 objectNormal;" +
              FACE +
              "vec3 r=vec3(t.y,0.,-t.x);vec3 q=r*position.x*1.6+vec3(0.,(position.y-.62)*1.5+.35,0.)+vec3(t.x,0.,t.y)*.55;objectNormal=normalize(q);}",
          )
          .replace(
            "#include <begin_vertex>",
            "vec3 transformed;" +
              FACE +
              "transformed=vec3(t.y*position.x,position.y,-t.x*position.x*instanceMatrix[0].x);}",
          );
      };
      pool(k + "I" + v, card, mat, { block: 60, recv: false });
    });
  }
  const LEAFC = ["#ffffff", "#e9f7c4", "#cfe6b0", "#fff3b8", "#d9efce"].map(
    (c) => new T.Color(c),
  );
  const tree = (k, m, c, full) => trees[k](m, c || pick(LEAFC), full);
  // rain trees shade the bridge from both sides, except over the expressway; some stand tall enough to arch over it
  const clear = (s, m = 30) => s > XW - m && s < XW + m;
  pool(
    "bole",
    new T.CylinderGeometry(0.3, 0.42, 1, 12, 1, true).translate(0, 0.5, 0),
    std({ map: tex.rain_w, roughness: 0.95, color: 0x8f8478 }),
    { cast: true },
  );
  for (let s = -34; s < 200; s += rr(8, 12))
    [-1, 1].forEach((q) => {
      if (clear(s)) return;
      const h = rr(9, 12.5),
        arch = R() < 0.34 && s < 140 && s > 14;
      const at = s + rr(-3, 3),
        l = arch ? q * rr(6.4, 7.6) : q * rr(4.4 + h * 0.52, 7 + h * 0.56),
        up = arch ? rr(5.6, 6.6) : 0.3;
      tree("rain", M(at, l, up, { ry: rr(0, 6.28), sx: h, sy: h, sz: h }));
      if (arch) put("bole", M(at, l, 0.3, { sy: up }));
    });
  for (let i = 0; i < 40; i++) {
    const s = rr(-30, 160),
      q = R() < 0.5 ? -1 : 1;
    if (clear(s, 34)) continue;
    const h = rr(9, 15);
    tree(
      R() < 0.7 ? "rain" : "wide",
      M(s, q * rr(19, 60), 0.3, { ry: rr(0, 6.28), sx: h, sy: h, sz: h }),
    );
  }
  for (let s = -30; s < 160; s += rr(1.6, 3.2))
    [-1, 1].forEach((q) => {
      if (clear(s, 24)) return;
      if (R() < 0.7) {
        const h = rr(4.6, 7);
        tree(
          "small",
          M(s, q * rr(4.3, 5.4), 0.3, {
            ry: rr(0, 6.28),
            sx: h * 0.7,
            sy: h,
            sz: h * 0.7,
          }),
        );
      }
    });
  // the park track: one great spreading rain tree on the right, slim ones leaning over the lanes beyond it, open lawn on the left
  const G0 = 0.35,
    DEEP = new T.Color("#cfe6b0");
  tree(
    "wide",
    W(15.5, G0, -291, { ry: 2.4, sx: 17.5, sy: 12.5, sz: 17.5 }),
    DEEP,
  );
  tree("wide", W(21, G0, -322, { ry: 4.4, sx: 14, sy: 11.5, sz: 14 }), DEEP);
  tree("wide", W(17, G0, -238, { ry: 0.8, sx: 11, sy: 8.5, sz: 11 }), DEEP);
  [
    [6.4, 306, 11],
    [5.6, 314, 12.5],
    [6.8, 323, 11.5],
    [5.9, 333, 12],
    [7.4, 343, 10.5],
    [6.2, 352, 11],
  ].forEach(([x, s, h]) =>
    tree(
      "rain",
      W(x, G0, -s, {
        ry: rr(0, 6),
        rz: rr(0.05, 0.16),
        sx: h * 0.62,
        sy: h,
        sz: h * 0.62,
      }),
    ),
  );
  [
    [-9.5, 296, 9],
    [-8.2, 309, 10],
    [-10.5, 321, 9.5],
    [-8.6, 334, 10],
    [-9.8, 347, 9],
  ].forEach(([x, s, h]) =>
    tree(
      "rain",
      W(x, G0, -s, { ry: rr(0, 6), sx: h * 0.8, sy: h, sz: h * 0.8 }),
    ),
  );
  [
    [-11, 231, 10.5],
    [-10.4, 246, 9.5],
    [-11.5, 219, 10],
  ].forEach(([x, s, h]) =>
    tree(
      "rain",
      W(x, G0, -s, { ry: rr(0, 6), sx: h * 0.85, sy: h, sz: h * 0.85 }),
    ),
  );
  tree("rain", W(-25, G0, -270, { ry: 1.2, sx: 9, sy: 10.5, sz: 9 }), LEAFC[1]);
  tree("small", W(-7.4, G0, -276, { ry: 1, sx: 3.6, sy: 4.6, sz: 3.6 }));
  tree("small", W(-8.6, G0, -283, { ry: 3, sx: 3.2, sy: 5, sz: 3.2 }));
  tree("small", W(9.4, G0, -268.8, { ry: 3, sx: 4.6, sy: 4.4, sz: 4.6 }));
  tree("small", W(9.8, G0, -258, { ry: 5, sx: 4, sy: 3.6, sz: 4 }));
  for (let i = 0; i < 90; i++) {
    const s = rr(172, 372),
      q = R() < 0.5 ? -1 : 1,
      x = q * rr(24, 110),
      h = rr(8, 13);
    if (q < 0 && x > -84 && s > 226 && s < 356) continue;
    const kind = R() < 0.55 ? "wide" : "rain",
      m = W(x, G0, -s, { ry: rr(0, 6.28), sx: h * 1.1, sy: h, sz: h * 1.1 }),
      c = pick(LEAFC);
    if (onBranch(x, -s, h * 0.45) || onCross(x, -s, h * 0.45)) {
      R(); // as the tree would have, so everything after keeps its place
      R();
      continue;
    }
    tree(kind, m, c);
  }
  for (let i = 0; i < 26; i++) {
    const h = rr(8, 12);
    tree(
      "rain",
      W(rr(-150, -86), G0, -rr(230, 370), {
        ry: rr(0, 6),
        sx: h,
        sy: h,
        sz: h,
      }),
    );
  }
  for (let s = S0 + 6; s < B1 - 10; s += rr(0.5, 0.9)) {
    const h = rr(0.45, 0.85);
    tree("small", D(s, 2.6, 0.24, { ry: rr(0, 6.28), sx: h, sy: h, sz: h }));
  }
  await tick(0.62);

  // grass and reeds are painted once, then planted in their thousands
  const blades = (w, h, n, hues, reed) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    for (let i = 0; i < n; i++) {
      const x = w * (0.5 + (R() + R() - 1) * 0.36),
        lean = (x / w - 0.5) * w * rr(0.5, 1.2) + rr(-14, 14),
        H = h * rr(0.45, 0.98) * (1 - Math.abs(x / w - 0.5) * 0.7),
        [a, b, l] = pick(hues),
        t = rr(2, reed ? 5 : 4);
      const q = g.createLinearGradient(0, h, 0, h - H);
      q.addColorStop(0, `hsl(${a} ${b}% ${l * 0.35}%)`);
      q.addColorStop(0.5, `hsl(${a} ${b}% ${l}%)`);
      q.addColorStop(1, `hsl(${a - 8} ${b}% ${l * 1.35}%)`);
      g.fillStyle = q;
      g.beginPath();
      g.moveTo(x - t, h);
      g.quadraticCurveTo(
        x + lean * 0.2 - t * 0.7,
        h - H * 0.6,
        x + lean,
        h - H,
      );
      g.quadraticCurveTo(x + lean * 0.2 + t * 0.7, h - H * 0.6, x + t, h);
      g.fill();
      if (reed && R() < 0.14) {
        g.fillStyle = "#5a3a1e";
        g.beginPath();
        g.ellipse(x + lean * 0.8, h - H * 0.93, 3.6, 17, lean * 0.004, 0, 7);
        g.fill();
      }
    }
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const tuftGeo = (() => {
    const gs = [0, 1.05, 2.1].map((a) => {
      const g = new T.PlaneGeometry(1, 1, 1, 1).translate(0, 0.5, 0);
      g.rotateX(-0.08).rotateY(a);
      const n = g.attributes.normal;
      for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
      g.setAttribute(
        "aAO",
        new T.BufferAttribute(Float32Array.from([0.9, 0.9, 0.35, 0.35]), 1),
      );
      return g;
    });
    return mergeGeometries(gs);
  })();
  const tuftMat = (map) => {
    const m = leafMat(map, null, 0xffffff, "tuft");
    m.alphaTest = 0.3;
    return m;
  };
  pool(
    "grass",
    tuftGeo,
    tuftMat(
      blades(256, 192, 150, [
        [72, 52, 40],
        [64, 55, 46],
        [84, 48, 34],
        [54, 52, 50],
      ]),
    ),
    { block: 40, noMirror: true },
  );
  pool(
    "reed",
    tuftGeo,
    tuftMat(
      blades(
        256,
        320,
        84,
        [
          [88, 42, 28],
          [96, 40, 24],
          [78, 45, 32],
        ],
        true,
      ),
    ),
    { block: 40 },
  );
  // round planted mounds standing in the water, as in the real park
  const mound = (() => {
    const g = new T.SphereGeometry(1, 30, 9, 0, Math.PI * 2, 0, Math.PI / 2),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        k =
          1 +
          0.09 * Math.sin(Math.atan2(z, x) * 3 + 1) +
          0.05 * Math.sin(Math.atan2(z, x) * 7);
      p.setXYZ(i, x * k, y ** 0.8, z * k);
    }
    g.computeVertexNormals();
    const u = g.attributes.uv;
    for (let i = 0; i < p.count; i++)
      u.setXY(i, p.getX(i) * 1.6, p.getZ(i) * 1.6);
    return g;
  })();
  const grassGround = std(
    { map: tex.gra_d, normalMap: tex.gra_n, roughness: 0.95, color: 0xa3b26c },
    {
      key: "ggrass",
      env: 0.7,
      color:
        "{float w=vns(vGW.xz*.22)*.6+vns(vGW.xz*1.1)*.4;diffuseColor.rgb*=mix(vec3(.72,.92,.5),vec3(1.25,1.12,.62),w);diffuseColor.rgb*=mix(vec3(.3,.26,.2),vec3(1.),smoothstep(.02,.28,vGW.y));}",
    },
  );
  pool("mound", mound, grassGround, { block: 60, cast: false });
  const spots = [];
  const bankX = (s) => 74 + 70 * ss(470, 560, s);
  for (let i = 0; i < 900 && spots.length < 120; i++) {
    const s = rr(LAND + 13, 560),
      near = R() < 0.55,
      x =
        px(s) +
        (R() < 0.5 ? -1 : 1) * (near ? rr(4.5, 22) : rr(18, bankX(s) - 4)),
      r = rr(2.4, 6.4) * (near ? 0.85 : 1.15);
    if (s > 482 && R() < 0.86) continue;
    if (Math.abs(x - px(s)) < r + 2.6 && R() < 0.8) continue;
    if (spots.some((q) => Math.hypot(q[0] - x, q[1] + s) < q[2] + r + 0.9))
      continue;
    spots.push([x, -s, r]);
  }
  spots.forEach(([x, z, r]) => {
    const h = r * rr(0.15, 0.24),
      lat = Math.abs(x - px(-z));
    put("mound", W(x, -0.04, z, { ry: rr(0, 6), sx: r, sy: h, sz: r }));
    const n = Math.round(r * r * (lat < 26 ? 5.2 : lat < 45 ? 2 : 0.8));
    for (let i = 0; i < n; i++) {
      const a = rr(0, 6.28),
        q = Math.sqrt(R()) * 0.97,
        y = h * (1 - q * q) ** 0.4 - 0.07,
        k = lat < 26 ? 1 : 1.7;
      put(
        "grass",
        W(x + Math.cos(a) * q * r, y, z + Math.sin(a) * q * r, {
          ry: rr(0, 6),
          sx: rr(0.7, 1.2) * k,
          sy: rr(0.34, 0.72) * k,
          sz: rr(0.7, 1.2) * k,
        }),
        new T.Color().setHSL(rr(0.17, 0.3), 0.5, rr(0.48, 0.74)),
      );
    }
    if (R() < 0.62) {
      const a = rr(0, 6.28),
        m = Math.round(r * 3);
      for (let i = 0; i < m; i++) {
        const b = a + rr(-0.9, 0.9),
          q = r * rr(0.95, 1.16);
        put(
          "reed",
          W(x + Math.cos(b) * q, -0.05, z + Math.sin(b) * q, {
            ry: rr(0, 6),
            sx: rr(0.8, 1.2),
            sy: rr(1, 1.9),
            sz: rr(0.8, 1.2),
          }),
        );
      }
    }
    if (lat > r * 0.4 + 6.5 && -z < 462 && R() < 0.62) {
      const k = R() < 0.6 ? "rain" : "wide",
        t = k === "rain" ? rr(7.5, 12.5) : rr(5.5, 8.5);
      tree(
        k,
        W(x + rr(-0.6, 0.6), h * 0.8, z + rr(-0.6, 0.6), {
          ry: rr(0, 6.28),
          sx: t,
          sy: t,
          sz: t,
        }),
      );
    }
  });
  // lotus pads, floating in rafts
  {
    const g = new T.CircleGeometry(0.5, 14, 0.2, 5.9).rotateX(-Math.PI / 2),
      p = g.attributes.position;
    for (let i = 1; i < p.count; i++) p.setY(i, 0.018 + (i % 2) * 0.012);
    g.computeVertexNormals();
    pool(
      "lotus",
      g,
      std(
        { color: 0x5f8f3a, roughness: 0.42, side: T.DoubleSide },
        { key: "lotus", color: "diffuseColor.rgb*=.75+.5*vns(vGW.xz*7.);" },
      ),
      { noMirror: true },
    );
    for (let i = 0; i < 60; i++) {
      const s = rr(LAND + 14, 492),
        cx = px(s) + (R() < 0.5 ? -1 : 1) * rr(3.6, 24),
        n = 26 + R() * 50,
        w = rr(1.6, 5);
      for (let k = 0; k < n; k++) {
        const a = rr(0, 6.28),
          d = Math.sqrt(R()) * w,
          x = cx + Math.cos(a) * d * 1.5,
          z = -s + Math.sin(a) * d;
        if (spots.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2] * 1.02))
          continue;
        const c = rr(0.55, 1.25);
        put(
          "lotus",
          W(x, 0.012 + R() * 0.02, z, {
            ry: rr(0, 6),
            sx: c,
            sy: 1 + R() * 2,
            sz: c,
          }),
          new T.Color().setHSL(rr(0.2, 0.29), 0.3, rr(0.6, 0.95)),
        );
      }
    }
  }
  // the far shore
  for (let s = LAND + 6; s < 700; s += rr(4, 7))
    [-1, 1].forEach((q) => {
      const k = R() < 0.6 ? "rain" : "wide",
        t = rr(9, 15);
      if (s < 700)
        tree(
          k,
          W(q * (bankX(s) + rr(5, 26)), 0.6, -s, {
            ry: rr(0, 6.28),
            sx: t * 1.1,
            sy: t,
            sz: t * 1.1,
          }),
        );
    });
  for (let x = -150; x < 150; x += rr(5, 8)) {
    const t = rr(9, 15);
    tree(
      R() < 0.6 ? "rain" : "wide",
      W(x, 0.6, -rr(712, 735), {
        ry: rr(0, 6.28),
        sx: t * 1.2,
        sy: t,
        sz: t * 1.2,
      }),
    );
  }
  await tick(0.68);

  // ---- ground
  const flat = (x0, x1, s0, s1, y, k) => {
    const g = new T.PlaneGeometry(x1 - x0, s1 - s0)
        .rotateX(-Math.PI / 2)
        .translate((x0 + x1) / 2, y, -(s0 + s1) / 2),
      p = g.attributes.position,
      u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) * k, p.getZ(i) * k);
    return g;
  };
  const yard = std(
    { map: tex.pla_d, normalMap: tex.pla_n, roughness: 0.95, color: 0x8b867c },
    {
      key: "yard",
      color:
        "{float w=vns(vGW.xz*.13)*.6+vns(vGW.xz*.7)*.4;diffuseColor.rgb*=mix(vec3(.5,.55,.32),vec3(.95),smoothstep(.35,.6,w));}",
    },
  );
  plain(flat(-420, 9, GROUND, 68, 0.35, 0.2), yard);
  plain(flat(-9, 9, 68, XW - 19, 0.35, 0.2), yard);
  plain(flat(-9, 9, XW + 19, 166, 0.35, 0.2), yard);
  const lawn = std(
    { map: tex.gra_d, normalMap: tex.gra_n, roughness: 0.95 },
    {
      key: "lawn",
      env: 0.7,
      color:
        "{float w=vns(vGW.xz*.09)*.55+vns(vGW.xz*.5)*.3+vns(vGW.xz*3.)*.15;vec3 t=diffuseColor.rgb;float l=dot(t,vec3(.3,.6,.1));t=mix(t,l*vec3(.7,1.2,.26),.75);diffuseColor.rgb=t*mix(vec3(.3,.4,.26),vec3(.72,.7,.5),w);float bare=smoothstep(.7,.86,vns(vGW.xz*.16+9.)*.7+vns(vGW.xz*1.4)*.3);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.14,.08)*(.7+.6*l*3.),bare*.8);float f=smoothstep(.9,0.,abs(abs(vGW.x)-3.1));diffuseColor.rgb*=1.-.25*f*step(-342.,-abs(vGW.z));}",
    },
  );
  plain(flat(-420, 420, 166, LAND, 0.35, 0.2), lawn);
  plain(flat(9, 420, GROUND, XW - 19, 0.35, 0.2), lawn);
  plain(flat(-420, -9, 68, XW - 19, 0.35, 0.2), lawn);
  [
    [-420, -9],
    [9, 420],
  ].forEach(([a, b]) => plain(flat(a, b, XW + 19, 166, 0.35, 0.2), lawn));
  // short turf along the track edges, so the asphalt does not end in a ruler line
  for (let s = T0 - 10; s < T1 + 14; s += 0.16)
    [-1, 1].forEach((q) => {
      const l = q * (R() < 0.55 ? rr(2.92, 3.3) : rr(3.2, 9)),
        m = M(s, l, 0.3, {
          ry: rr(0, 6),
          sx: rr(0.3, 0.6),
          sy: rr(0.12, 0.26),
          sz: rr(0.3, 0.6),
        }),
        c = new T.Color().setHSL(rr(0.25, 0.31), 0.55, rr(0.42, 0.6));
      if (!onBranch(l, -s, 0.2) && !onLeft(l, -s, 0.2) && !onCross(l, -s, 0.2))
        put("grass", m, c); // not on the side paths; the draws above keep the random sequence as it was
    });
  // the canna lilies down the middle of the track; their own random numbers, so nothing after moves
  buildPlanter({ std, pool, put, plain, tex });
  // the skywalk that swings in from the left on concrete piers
  {
    const C = new T.CatmullRomCurve3(
        [
          [-96, -214],
          [-62, -236],
          [-36, -246],
          [-17, -262],
          [-12.5, -284],
          [-22, -302],
          [-44, -316],
          [-80, -330],
        ].map(([x, z]) => new T.Vector3(x, 4.3, z)),
      ),
      n = 300,
      pt = C.getSpacedPoints(n),
      L = C.getLength(),
      up = new T.Vector3(0, 1, 0),
      nor = pt.map((_, i) =>
        new T.Vector3()
          .crossVectors(
            up,
            pt[Math.min(n, i + 1)].clone().sub(pt[Math.max(0, i - 1)]),
          )
          .normalize(),
      );
    const sw = (sec) => {
      const pos = [],
        uv = [],
        idx = [],
        k = sec.length;
      pt.forEach((p, i) => {
        sec.forEach(([l, y]) => {
          pos.push(p.x + nor[i].x * l, p.y + y, p.z + nor[i].z * l);
          uv.push(l * 0.3, (i / n) * L * 0.3);
        });
        if (i)
          for (let j = 0; j < k - 1; j++) {
            const q = i * k + j;
            idx.push(q - k, q - k + 1, q, q, q - k + 1, q + 1);
          }
      });
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      const f = g.toNonIndexed();
      f.computeVertexNormals();
      return f;
    };
    plain(
      sw([
        [-1.9, 0],
        [1.9, 0],
        [1.9, -0.5],
        [-1.9, -0.5],
        [-1.9, 0],
      ]),
      conc,
      { cast: true },
    );
    [-1, 1].forEach((q) => {
      plain(
        sw([
          [q * 2.02, 1.1],
          [q * 2.14, 1.1],
          [q * 2.14, 1.05],
          [q * 2.02, 1.05],
          [q * 2.02, 1.1],
        ]),
        steelDark,
        { cast: true },
      );
      plain(
        sw([
          [q * 1.78, 0.05],
          [q * 1.82, 0.07],
        ]),
        led,
      );
    });
    const m = Math.floor(L / 0.17),
      pp = C.getSpacedPoints(m);
    pp.forEach((p, i) => {
      const d = pp[Math.min(m, i + 1)].clone().sub(pp[Math.max(0, i - 1)]),
        a = Math.atan2(-d.z, d.x) + Math.PI / 2;
      [-1, 1].forEach((q) => {
        const x = p.x + Math.cos(a) * q * 1.88,
          z = p.z - Math.sin(a) * q * 1.88;
        put("flare", W(x, p.y - 0.06, z, { ry: a, rz: -q * 0.17 }));
      });
      if (i % 60 === 20) {
        put("pier", W(p.x, 0.3, p.z, { sx: 0.62, sy: p.y - 0.8, sz: 0.62 }));
        put(
          "beam",
          W(p.x, p.y - 0.62, p.z, { ry: a, sy: 1.6, sz: 2.4, sx: 0.8 }),
        );
      }
    });
  }
  const shore = (q) => {
    const pos = [],
      uv = [],
      idx = [];
    let i = 0;
    for (let s = LAND; s <= 720; s += 6, i++) {
      const b = Math.max(3, bankX(s) * ss(LAND - 14, LAND + 26, s));
      [
        [b - 3, -0.35],
        [b + 3, 0.75],
        [b + 60, 1],
        [b + 420, 1],
      ].forEach(([x, y]) => {
        pos.push(q * x, s < LAND + 1 ? 0.35 : y, -s);
        uv.push(x * 0.2, s * 0.2);
      });
      if (i)
        for (let j = 0; j < 3; j++) {
          const a = i * 4 + j,
            t = [a - 4, a - 3, a, a - 3, a + 1, a];
          idx.push(...(q > 0 ? t : t.reverse()));
        }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  [-1, 1].forEach((q) => plain(shore(q), grassGround));
  plain(flat(-600, 600, 706, 1500, 0.7, 0.2), grassGround);
  {
    const g = flat(-60, 60, LAND - 0.5, LAND + 16, 0, 0.2),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++)
      p.setY(i, p.getZ(i) > -(LAND + 5) ? 0.36 : -0.5);
    g.computeVertexNormals();
    plain(g, grassGround);
  }

  // ---- the expressway underneath: near-black asphalt, yellow lines beside a concrete median, a steel mesh fence on each parapet
  const roadMat = std(
    { map: tex.asp_d, normalMap: tex.asp_n, roughness: 0.88 },
    {
      key: "xway",
      color: `{float r=-vGW.z-108.,a=abs(r),x=vGW.x,aw=fwidth(r)+.008,ax=fwidth(x)+.01;float gl=dot(diffuseColor.rgb,vec3(.33));vec3 c=vec3(.046,.048,.052)*(.62+gl*2.6);
      c*=.86+.3*vns(vec2(x*.035,r*.9));c*=1.+.16*exp(-pow((abs(mod(a-1.4,3.5)-1.75)-.85)*2.2,2.))*step(1.4,a)*step(a,15.2);c*=1.-.22*exp(-pow((mod(a-1.4,3.5)-1.75)*2.4,2.))*vns(vec2(x*.12,floor(a/3.5)));c=mix(c,vec3(.085,.08,.072),smoothstep(15.6,17.6,a)*(.35+.5*vns(vGW.xz*vec2(.3,1.4))));
      float seam=smoothstep(.02+aw,.0,abs(abs(mod(a-1.4,3.5))-.12))*.25;c*=1.-seam*(1.-smoothstep(.05,.3,aw));
      float dirt=.72+.28*vns(vGW.xz*vec2(1.3,3.));float ye=smoothstep(.09+aw,.09,abs(a-1.02));c=mix(c,vec3(.62,.33,.03)*dirt,ye*.95);
      float ed=smoothstep(.08+aw,.08,abs(a-15.2));float da=0.;for(int i=0;i<3;i++)da=max(da,smoothstep(.07+aw,.07,abs(a-(4.9+float(i)*3.5))));da*=mix(.3,smoothstep(-ax,ax,3.2-abs(mod(x,11.)-5.5)*2.),1.-smoothstep(2.,6.,ax));
      float bl=step(r,0.)*smoothstep(.09+aw,.09,abs(a-14.72))*mix(.5,smoothstep(-ax,ax,.9-abs(mod(x,2.8)-1.4)*2.),1.-smoothstep(1.,3.,ax))*smoothstep(4.,8.,x)*smoothstep(180.,120.,x);
      float gore=step(r,0.)*smoothstep(.55+aw,.55,abs(a-16.4))*smoothstep(-ax,ax,1.-abs(mod(x+a*.35,3.)-1.5)*2.)*step(2.,x)*step(x,24.);
      c=mix(c,vec3(.56,.56,.54)*dirt,clamp(ed+da+bl+gore*.9,0.,1.)*.92);diffuseColor.rgb=c;}`,
      light:
        "{float r=abs(vGW.z+108.);float dx=(.5-abs(fract(vGW.x/33.)-.5))*33.;float L=1./(1.+dx*dx*.013+(r-4.)*(r-4.)*.016);reflectedLight.indirectDiffuse+=material.diffuseColor*vec3(1.,.72,.42)*uNight*(.12+1.9*L);}",
    },
  );
  const median = std(
    { map: tex.pla_d, normalMap: tex.pla_n, color: 0xb9a583, roughness: 0.92 },
    {
      key: "median",
      color:
        "diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.33))),diffuseColor.rgb,.3)*1.5;diffuseColor.rgb*=.62+.5*vns(vGW.xz*vec2(.7,3.))*smoothstep(.2,1.3,vGW.y)+.16*vns(vGW.xy*4.);",
    },
  );
  const mesh = std(
    {
      color: 0x8f9894,
      roughness: 0.5,
      metalness: 0.35,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    },
    {
      key: "mesh",
      color:
        "{float u=vGW.x,y=(vGW.y-1.42)/1.12,au=fwidth(u),ay=fwidth(y);float rail=0.;for(int i=0;i<3;i++)rail=max(rail,smoothstep(.03+ay,.03,abs(y-(.03+float(i)*.47))));float post=smoothstep(.045+au,.045,abs(mod(u,2.4)-1.2));float wire=mix(smoothstep(.009+au,.009,abs(mod(u,.09)-.045)),.26,smoothstep(.03,.08,au));diffuseColor.a=max(max(rail,post),wire);}",
    },
  );
  {
    const LONG = 2200;
    plain(flat(-LONG / 2, LONG / 2, XW - 19, XW + 19, 0.4, 0.22), roadMat);
    [-1, 1].forEach((q) => {
      plain(box(LONG, 1.05, 0.42, 0, 0.9, -(XW + q * 18.1)), conc, {
        cast: true,
      });
      plain(box(LONG, 0.22, 1.1, 0, 0.4, -(XW + q * 18.5)), conc);
      const g = new T.PlaneGeometry(1300, 1.12).translate(
        0,
        1.98,
        -(XW + q * 18.1),
      );
      plain(g, mesh, { recv: false, noMirror: true }).renderOrder = 2;
    });
    plain(
      join([
        box(LONG, 0.3, 0.86, 0, 0.55, -XW),
        box(LONG, 0.95, 0.44, 0, 0.87, -XW),
      ]),
      median,
      { cast: true },
    );
  }
  pool(
    "roadPole",
    join([
      cyl(0.09, 9, 10, 0, 4.5, 0),
      bar([0, 8.9, 0], [0, 9.3, 2.2], 0.08),
      bar([0, 8.9, 0], [0, 9.3, -2.2], 0.08),
      box(0.22, 0.1, 0.8, 0, 9.32, 2.5),
      box(0.22, 0.1, 0.8, 0, 9.32, -2.5),
    ]),
    steel,
    { cast: true },
  );
  pool(
    "roadLamp",
    join([
      box(0.18, 0.02, 0.7, 0, 9.26, 2.5),
      box(0.18, 0.02, 0.7, 0, 9.26, -2.5),
    ]),
    lampMat(0xffc078, 0.05, 20),
  );
  for (let x = -660; x <= 660; x += 33) {
    if (Math.abs(x) < 10) continue;
    const o = { sy: 1.32, sz: 1.5 };
    put("roadPole", W(x, 1.2, -XW, o));
    put("roadLamp", W(x, 1.2, -XW, o));
  }

  // ---- homes along the bridge
  const corr = std(
    {
      map: tex.cor_d,
      normalMap: tex.cor_n,
      roughness: 0.6,
      metalness: 0.25,
      side: T.DoubleSide,
    },
    {
      key: "corr",
      color:
        "{float g=vns(vGW.xz*.6)*.6+vns(vGW.xz*2.7)*.4;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.085,.035),smoothstep(.5,.78,g)*.75);}",
    },
  );
  const wall = std(
    { map: tex.pla_d, normalMap: tex.pla_n, roughness: 0.92 },
    {
      key: "wall",
      color:
        "{float g=vns(vec2(vGW.x+vGW.z,vGW.y*.5)*.8)*.6+vns(vec2(vGW.x+vGW.z,vGW.y*.3)*3.)*.4;diffuseColor.rgb*=mix(.5,1.08,smoothstep(.15,.65,g))*mix(.6,1.,smoothstep(.3,1.6,vGW.y));}",
    },
  );
  pool("house", box(1, 1, 1, 0, 0.5, 0, 1), wall, { cast: true, block: 60 });
  const roofG = (() => {
    const g = join([
      new T.PlaneGeometry(1.16, 0.64)
        .rotateX(-Math.PI / 2 + 0.42)
        .translate(0, 0.13, 0.28),
      new T.PlaneGeometry(1.16, 0.64)
        .rotateX(-Math.PI / 2 - 0.42)
        .translate(0, 0.13, -0.28),
    ]);
    const u = g.attributes.uv;
    for (let i = 0; i < u.count; i++)
      u.setXY(i, u.getX(i) * 3, u.getY(i) * 1.6);
    return g;
  })();
  pool("roof", roofG, corr, { cast: true, block: 60 });
  // the verges of the expressway: a hedge line and street trees, seen when you look along the road
  {
    const keep = seed;
    seed = 4711;
    [-1, 1].forEach((q) => {
      for (let x = 11; x < 330; x += rr(5, 8.5))
        [-1, 1].forEach((e) => {
          const far = rr(24, 29),
            h = x < 34 ? rr(4.2, 5.6) : rr(6, 10.5);
          if (R() < 0.84)
            tree(
              R() < 0.6 ? "rain" : "wide",
              W(q * x, 0.3, -(XW + e * far), {
                ry: rr(0, 6),
                sx: h,
                sy: h,
                sz: h,
              }),
            );
          if (x > 40 && R() < 0.6) {
            const k = rr(8, 13);
            tree(
              "wide",
              W(q * x, 0.3, -(XW + e * rr(38, 62)), {
                ry: rr(0, 6),
                sx: k,
                sy: k,
                sz: k,
              }),
            );
          }
        });
      for (let x = 8; x < 150; x += rr(1.1, 1.9))
        [-1, 1].forEach((e) => {
          const h = rr(1.1, 1.9);
          tree(
            "small",
            W(q * x, 0.3, -(XW + e * rr(20.4, 21.6)), {
              ry: rr(0, 6),
              sx: h,
              sy: h,
              sz: h,
            }),
          );
        });
    });
    seed = keep;
  }
  const winMat = std(
    { map: tex.win, roughness: 0.15, emissive: 0xffffff, emissiveMap: tex.win },
    {
      key: "hwin",
      vhead: "attribute vec4 aT;varying vec4 vT;",
      vbody: "vT=aT;vMapUv=vec2(aT.x+uv.x*.25,uv.y);vEmissiveMapUv=vMapUv;",
      fhead: "varying vec4 vT;",
      frag: (f) =>
        f
          .replace(
            "#include <emissivemap_fragment>",
            "#include <emissivemap_fragment>\ntotalEmissiveRadiance*=uNight*vT.y;",
          )
          .replace(
            "#include <color_fragment>",
            "diffuseColor.rgb=mix(vec3(.05,.065,.075),diffuseColor.rgb,.12);",
          ),
    },
  );
  pool("hwin", new T.PlaneGeometry(1, 1), winMat, { block: 60 });
  pool(
    "tank",
    join([
      cyl(0.62, 1.5, 20, 0, 0.75, 0),
      new T.SphereGeometry(0.62, 20, 8, 0, 6.3, 0, 1.57)
        .scale(1, 0.35, 1)
        .translate(0, 1.5, 0),
    ]),
    steel,
    { cast: true },
  );
  pool("ac", box(0.86, 0.6, 0.34), std({ color: 0xc9c6bd, roughness: 0.6 }));
  const WALLC = [
      "#e9e2d2",
      "#d6c8ae",
      "#bfcfc9",
      "#e4cdb6",
      "#f2efe6",
      "#c3cbd2",
      "#d9b9a0",
    ].map((c) => new T.Color(c)),
    ROOFC = ["#ffffff", "#c9b39c", "#b9c6cc", "#d49a7c", "#9fb5a6"].map(
      (c) => new T.Color(c),
    );
  [-1, 1].forEach((q) => {
    for (let row = 0; row < 3; row++)
      for (let s = -36 + row * 5; s < 148;) {
        const w = rr(7, 13),
          dp = rr(7, 10),
          c = s + w / 2,
          lat = q * (15.5 + row * 13 + rr(-1, 1.5));
        s += w + rr(0.6, 2.6);
        if (clear(c, 32)) continue;
        const h = pick([3.2, 5.6, 6, 6.4]) + row * rr(0, 3),
          ry = Math.PI / 2;
        put("house", M(c, lat, 0.3, { ry, sx: w, sy: h, sz: dp }), pick(WALLC));
        const flatTop = h > 7.4;
        if (!flatTop)
          put(
            "roof",
            M(c, lat, 0.3 + h + dp * 0.08, { ry, sx: w, sy: dp, sz: dp }),
            pick(ROOFC),
          );
        else put("tank", M(c + rr(-2, 2), lat, 0.3 + h));
        if (row > 1) continue;
        for (let f = 0; f < Math.floor(h / 2.8); f++)
          for (let u = 1.3; u < w - 1; u += 2.4) {
            const k = R() < 0.4 ? 1 : 0;
            put(
              "hwin",
              M(c - w / 2 + u + 0.3, lat - q * (dp / 2 + 0.03), 1.9 + f * 2.9, {
                ry: (-q * Math.PI) / 2,
                sx: 1.4,
                sy: 1.25,
              }),
              null,
              [(k ? pick([1, 2]) : 0) * 0.25, k ? rr(0.7, 1.6) : 0.02, 0, 0],
            );
            if (R() < 0.25)
              put(
                "ac",
                M(
                  c - w / 2 + u + 1.2,
                  lat - q * (dp / 2 + 0.2),
                  1.5 + f * 2.9,
                  { ry: (-q * Math.PI) / 2 },
                ),
              );
          }
      }
  });
  // the old factory hall with its long pale roof, and a camera post by the path
  put(
    "house",
    W(-62, 0.35, -372, { sx: 88, sy: 4.6, sz: 17 }),
    new T.Color("#b5795c"),
  );
  put(
    "roof",
    W(-62, 4.95 + 1.2, -372, { sx: 80, sy: 17, sz: 17 }),
    new T.Color("#ffffff"),
  );
  put("post", W(5.2, 0.35, -252, { sx: 1.2, sy: 2.6, sz: 0.8 }));
  put("ac", W(5.2, 1.9, -251.9, { sx: 0.6, sy: 1.1, sz: 0.8 }));
  // the lattice pylons that stand beside the path, and their lines
  const pylon = (() => {
    const g = [],
      H = 26,
      w = (y) => 1.5 * (1 - y / H) + 0.28;
    for (const [a, b] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ])
      g.push(bar([a * w(0), 0, b * w(0)], [a * w(H), H, b * w(H)], 0.12));
    for (let y = 0; y < H; y += 1.7) {
      const y2 = Math.min(H, y + 1.7),
        p = w(y),
        q = w(y2);
      [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].forEach(([a, b]) => {
        const u = (k, yy, ww) =>
          a ? [a * ww, yy, k * ww] : [k * ww, yy, b * ww];
        g.push(
          bar(u(-1, y, p), u(1, y2, q), 0.05),
          bar(u(1, y, p), u(-1, y2, q), 0.05),
          bar(u(-1, y, p), u(1, y, p), 0.05),
        );
      });
    }
    [17, 20.5, 24].forEach((y) => {
      g.push(
        bar([-3.2, y, 0], [3.2, y, 0], 0.14),
        bar([-3.2, y, 0], [0, y + 1.1, 0], 0.06),
        bar([3.2, y, 0], [0, y + 1.1, 0], 0.06),
      );
    });
    return join(g);
  })();
  pool("pylon", pylon, steel, { cast: true, block: 60 });
  const PY = [
    [-32, 5.6],
    [64, 5.4],
    [84, 5.8],
    [140, 5.6],
  ];
  PY.forEach(([s, l]) => put("pylon", M(s, l, 0.3)));
  {
    const w = [];
    for (let i = 1; i < 3; i++)
      [-3.1, 3.1].forEach((o) =>
        [16.9, 20.4, 23.9].forEach((y) => {
          const a = P(PY[i][0], PY[i][1] + o, y + 0.3),
            b = P(PY[i + 1][0], PY[i + 1][1] + o, y + 0.3);
          w.push(
            new T.TubeGeometry(
              new T.CatmullRomCurve3(
                [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) =>
                  a
                    .clone()
                    .lerp(b, t)
                    .add(new T.Vector3(0, -2.6 * 4 * t * (1 - t), 0)),
                ),
              ),
              14,
              0.018,
              4,
            ),
          );
        }),
      );
    plain(mergeGeometries(w), steelDark, { recv: false });
  }
  await tick(0.74);

  // ---- the skyline: real floor heights, glass that catches the sky unevenly, rooms lit at night
  const towerMat = std(
    { roughness: 0.5, side: T.FrontSide },
    {
      key: "tower",
      env: 1.15,
      vhead:
        "attribute vec4 aT;varying vec4 vT;varying vec3 vL;varying vec3 vNn;varying vec2 vR;",
      vbody:
        "vT=aT;vR=vec2(abs(normal.x)>.5?position.z:position.x,position.y);vNn=normal;vL=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));",
      fhead:
        "varying vec4 vT;varying vec3 vL;varying vec3 vNn;varying vec2 vR;float gGlass,gLit;vec3 gWarm;",
      color: `{float u=abs(vNn.x)>.5?vL.z:vL.x;vec2 q=vec2(u/mix(1.5,3.2,step(.5,vT.x)),vL.y/3.5);vec2 id=floor(q),f=fract(q);float ay=fwidth(q.y),ax=fwidth(q.x);float ky=1.-smoothstep(.25,.9,ay),kx=1.-smoothstep(.25,.9,ax);float roof=step(.5,abs(vNn.y));float hA=hsh(vec2(vT.y,1.)),hB=hsh(vec2(vT.y,2.)),hC=hsh(vec2(vT.y,3.));float rx=abs(vR.x),core=step(rx,.07+.09*hA)*step(.35,hB),pierZ=step(.44,rx),bay=step(.5,fract(q.x*.25+hA))*step(.55,hC),svc=step(abs(vR.y-.52),.011)+step(.972,vR.y);vec3 base=diffuseColor.rgb;float g;vec3 c;
      if(vT.x<.5){g=1.;c=base*.3;float sp=mix(.28,smoothstep(.3-ay,.3+ay,1.-f.y)*0.+step(f.y,.28),ky);c=mix(c,base*.5,sp*.8);float mu=mix(.06,smoothstep(.05+ax,.03,min(f.x,1.-f.x)),kx);c=mix(c,vec3(.32),mu*.6);g=1.-mu*.6-sp*.25;if(vT.z>.5){c=mix(base*vec3(.5,.62,.78),base*.35,sp*.5);c=mix(c,vec3(.2,.23,.26),mu*.4);g=1.-mu*.35-sp*.1;}}
      else if(vT.x<1.5){float band=mix(.42,smoothstep(.42+ay,.42-ay,f.y),ky);float pier=mix(.2,smoothstep(.1+ax,.1-ax,min(f.x,1.-f.x)),kx);float so=max(band,pier);c=mix(vec3(.045,.055,.065),base,so);g=1.-so;}
      else if(vT.x>2.5){float par=smoothstep(.4+ay,.4-ay,f.y),pr=smoothstep(.06+ax,.06-ax,min(f.x,1.-f.x)),r1=hsh(id+vT.y),r2=hsh(id*1.9+3.+vT.y);vec3 rec=mix(vec3(.045,.045,.05),base*.42,step(.5,r1)*.7);rec=mix(rec,mix(vec3(.32,.1,.08),vec3(.1,.17,.3),step(.5,r2)),step(.82,r1)*step(abs(f.x-.5),.26)*step(f.y,.78)*.75);c=mix(rec,base*(.62+.4*r2),par);c=mix(c,base*.95,max(pr,smoothstep(.07+ay,.07-ay,f.y)));c=mix(base*.5,c,min(kx,ky));g=(1.-par)*(1.-pr)*.35;}
      else{float fin=mix(.22,smoothstep(.13+ax,.13-ax,min(f.x,1.-f.x)),kx);float band=mix(.18,smoothstep(.16+ay,.16-ay,f.y),ky);float so=max(fin,band*.7);c=mix(vec3(.035,.085,.08),base,so);g=1.-so;}
      if(vT.x>.5){float up=smoothstep(.62,1.,f.y)*ky;c*=1.-.45*up*g;float rail=bay*step(f.y,.4)*ky;c=mix(c,base*vec3(.72,.78,.8),rail*.55);c=mix(c,base*.62,bay*.35*(1.-g));c=mix(c,mix(vec3(.05,.075,.09),base*.4,.25),core*.8);g=mix(g,.85,core*.8);c*=1.-.3*pierZ*step(vT.x,1.5)*step(.5,hB);}else{c*=1.-.35*core;c=mix(c,base*.62,step(.5,hC)*(1.-smoothstep(.0,.03+ax*.25,abs(fract(q.x/6.)-.5)-.44))*.0);}
      c=mix(c,base*.3,svc*mix(.75,.35,vT.z));g*=1.-svc*.8;c*=.88+.2*vns(vec2(vL.x*.8+vL.z*.8+vT.y*7.,vL.y*.035))-.12*smoothstep(.09,.0,vR.y);if(vT.x>.5)c=mix(c,vec3(.32,.3,.27),step(.74,hsh(id*1.37+vT.y*5.))*g*.32*min(kx,ky));c=mix(c,vec3(.3),roof);g*=1.-roof;gGlass=g;float r=hsh(id+vT.y*17.);float fl=hsh(vec2(id.y,vT.y*3.));gLit=(1.-.45*vT.z)*mix(.16,step(vT.x<.5?.84-fl*.42:.76,r),min(kx,ky))*g*(.45+.9*hsh(id*1.7+vT.y));gWarm=mix(vec3(1.,.7,.4),vec3(.75,.88,1.),step(vT.x<.5?.45:.86,hsh(id*3.1+vT.y)));diffuseColor.rgb=c*(.9+.2*vns(vL.xy*.05+vT.y*9.));}`,
      frag: (f) =>
        f
          .replace(
            "#include <roughnessmap_fragment>",
            "float roughnessFactor=mix(.75,.07,gGlass);",
          )
          .replace(
            "#include <metalnessmap_fragment>",
            "float metalnessFactor=mix(0.,.32,gGlass);",
          )
          .replace(
            "#include <normal_fragment_maps>",
            "{float u=abs(vNn.x)>.5?vL.z:vL.x;vec2 id=floor(vec2(u/3.,vL.y/3.5));vec3 j=vec3(hsh(id+vT.y)-.5,hsh(id*1.3+vT.y+4.)-.5,hsh(id*2.1+vT.y)-.5);normal=normalize(normal+j*.035*gGlass);}",
          )
          .replace(
            "#include <emissivemap_fragment>",
            "totalEmissiveRadiance+=gWarm*gLit*uNight*.62;",
          )
          .replace("fd/uFar", "fd/(uFar*(1.+1.1*vT.z*(1.-uNight)))"),
    },
  );
  const TB = { block: 1e5, whole: true, recv: false, noMirror: false };
  pool("tower", new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), towerMat, TB);
  pool(
    "spire",
    new T.ConeGeometry(0.7071, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0),
    std({ color: 0x6f8a96, roughness: 0.3, metalness: 0.4 }),
    TB,
  );
  pool("mast", cyl(0.5, 1, 6, 0, 0.5, 0), steel, TB);
  pool("beacon", new T.SphereGeometry(1, 8, 6), lampMat(0xff2010, 0.1, 9), TB);
  pool("crown", box(1, 1, 1, 0, 0.5, 0), lampMat(0xffd9a8, 0.15, 1.6), TB);
  const GL = ["#8fc1d6", "#7fa9b8", "#9ed0c6", "#6f93ad", "#a9c4cc"].map(
      (c) => new T.Color(c),
    ),
    WH = ["#e8e6df", "#d9d2c4", "#cfd3d4", "#e2d4c0", "#c9c2b6"].map(
      (c) => new T.Color(c),
    );
  const tower = (x, z, w, d, h, st, col, ry = 0) => {
    put(
      "tower",
      W(x, 0, z, { ry, sx: w, sy: h, sz: d }),
      col || pick(st === 1 ? WH : GL),
      [st, R() * 50, 0, 0],
    );
    if (h > 58 && Math.sin(x * 12.9 + z * 3.1) > -0.1) {
      const t = st === 1 ? 1 : 0,
        o = Math.sin(x) > 0 ? 1 : -1,
        wx = w * 0.62 * o;
      put(
        "tower",
        W(x + Math.cos(ry) * wx, 0, z - Math.sin(ry) * wx, {
          ry,
          sx: w * 0.4,
          sy: h * (0.78 + 0.1 * Math.sin(z)),
          sz: d * 0.8,
        }),
        t ? WH[Math.abs(Math.round(x)) % 5] : GL[Math.abs(Math.round(z)) % 5],
        [t, Math.abs(x * 1.7) % 50, 0, 0],
      );
      put(
        "tower",
        W(x, 0, z, { ry, sx: w * 1.7, sy: 13, sz: d * 1.45 }),
        WH[Math.abs(Math.round(z)) % 5],
        [1, Math.abs(z) % 50, 0, 0],
      );
    }
    if (h > 70) {
      put(
        "tower",
        W(x, h, z, { ry, sx: w * 0.62, sy: h * 0.045 + 3, sz: d * 0.62 }),
        pick(WH),
        [1, R() * 50, 0, 0],
      );
      if (R() < 0.5) {
        put("mast", W(x, h + 5, z, { sx: 0.8, sy: rr(8, 20), sz: 0.8 }));
        put("beacon", W(x, h + 22, z, { sx: 0.7, sy: 0.7, sz: 0.7 }));
      }
    }
  };
  const taken = [];
  const free = (x, z, r) =>
    !taken.some((t) => Math.hypot(t[0] - x, t[1] - z) < t[2] + r) &&
    taken.push([x, z, r]);
  // the ones you would recognise: a pointed glass tower, three slim green towers by the lake, a blue slab
  [[-205, -560, 46, 205]].forEach(([x, z, w, h]) => {
    free(x, z, 40);
    tower(x, z, w, w, h * 0.82, 0, new T.Color("#8ec6dd"));
    put(
      "tower",
      W(x, h * 0.82, z, { sx: w * 0.78, sy: h * 0.1, sz: w * 0.78 }),
      new T.Color("#8ec6dd"),
      [0, 3, 0, 0],
    );
    put(
      "spire",
      W(x, h * 0.92, z, { sx: w * 0.78, sy: h * 0.2, sz: w * 0.78 }),
    );
    put("mast", W(x, h * 1.1, z, { sx: 1, sy: 18, sz: 1 }));
    put("beacon", W(x, h * 1.1 + 18, z));
  });
  [
    [70, -905, 178],
    [112, -930, 192],
    [156, -915, 184],
    [196, -950, 170],
  ].forEach(([x, z, h]) => {
    free(x, z, 24);
    put(
      "tower",
      W(x, 0, z, { ry: 0.3, sx: 25, sy: h, sz: 25 }),
      new T.Color("#dfe9e4"),
      [2, R() * 9, 0, 0],
    );
    put(
      "tower",
      W(x - 4, h, z, { ry: 0.3, sx: 13, sy: 12, sz: 20 }),
      new T.Color("#e8efec"),
      [2, 5, 0, 0],
    );
    put("crown", W(x - 4, h + 12, z, { ry: 0.3, sx: 13, sy: 1.6, sz: 20 }));
  });
  free(-60, -900, 30);
  tower(-60, -900, 52, 26, 128, 0, new T.Color("#5e93c4"), -0.2);
  free(-128, -880, 26);
  tower(-128, -880, 40, 30, 96, 1, new T.Color("#efece4"));
  free(8, -960, 26);
  tower(8, -960, 34, 34, 150, 0, new T.Color("#9ab9c4"), 0.5);
  for (let i = 0, n = 0; i < 3000 && n < 170; i++) {
    const a = rr(-1.75, 1.75),
      d = rr(300, 1050),
      x = Math.sin(a) * d * 1.1,
      z =
        -330 - Math.cos(a) * d * 0.95 + (Math.abs(a) > 1.1 ? rr(-60, 330) : 0);
    if (Math.abs(x) < 200 && z > -830) continue;
    const w = rr(18, 42),
      dd = rr(18, 40),
      far = Math.hypot(x, z + 270);
    if (!free(x, z, Math.max(w, dd) * 0.8)) continue;
    n++;
    tower(
      x,
      z,
      w,
      dd,
      rr(22, 60) + Math.max(0, R() - 0.45) * 190 * clamp(far / 520, 0.35, 1),
      pick([0, 0, 1, 1, 1, 2]),
      null,
      rr(-0.5, 0.5),
    );
  }
  for (let i = 0; i < 90; i++) {
    const x = (R() < 0.5 ? -1 : 1) * rr(62, 230),
      s = rr(-60, 150);
    if (clear(s, 36)) continue;
    if (!free(x, -s, 12)) continue;
    tower(x, -s, rr(12, 22), rr(12, 20), rr(12, 40), 1, null, rr(-0.1, 0.1));
  }

  // ---- what stands along the expressway, set out from photographs taken on the bridge. +x looks south towards Rama IV, -x north
  {
    const keep = seed;
    seed = 6151;
    const purge = (names, test) =>
      names.forEach((n) => {
        const p = pools[n];
        if (!p) return;
        const ix = p.m
          .map((_, i) => i)
          .filter((i) => !test(p.m[i].elements[12], -p.m[i].elements[14]));
        if (p.a.length) p.a = ix.flatMap((i) => p.a.slice(i * 4, i * 4 + 4));
        p.c = ix.map((i) => p.c[i]);
        p.m = ix.map((i) => p.m[i]);
      });
    const TREES = Object.keys(pools)
      .filter((n) => /^(rain|wide|small)(L|W|I)/.test(n))
      .concat("bole");
    purge(
      TREES,
      (x, s) =>
        (s > 86 && s < 130 && Math.abs(x) < 9) ||
        (x > 7.2 && s > 70 && s < 153) ||
        (x > 24 && s > 34 && s < 153) ||
        (x > 30 && s > XW - 1.1 * x && s < 153),
    );
    purge(
      ["house", "roof", "hwin", "tank", "ac"],
      (x, s) =>
        (x > 7 && s > 40 && s < 153) || (x > 30 && s > XW - 0.9 * x && s < 153),
    );
    purge(["tower", "mast", "beacon", "spire", "crown"], (x, s) => {
      const d = Math.hypot(x, s - XW);
      return (
        Math.abs(s - XW) < 44 ||
        (x > 30 && s > -340 && s < XW + 0.28 * x && d < 1150) ||
        (x > 0 && s > 90 && s < XW + 0.7 * x + 30 && d < 520) ||
        (x < -30 && Math.abs(s - XW) < 1.25 * -x + 24 && d < 360)
      );
    });
    // land beyond the old edge of the map
    [
      [420, 1300, -800, XW - 19],
      [420, 1300, XW + 19, LAND],
      [-1300, -420, -800, XW - 19],
      [-1300, -420, XW + 19, LAND],
      [-420, 420, -800, -120],
    ].forEach(([a, b, c, d]) => plain(flat(a, b, c, d, 0.33, 0.2), lawn));
    const DEEPER = ["#ffffff", "#f1ffd0", "#e4f7bc", "#fffbd0", "#d8efb0"].map(
        (c) => new T.Color(c),
      ),
      bush = (x, s, w, h, k = "small", c) =>
        tree(
          k,
          W(x, 0.3, -s, { ry: rr(0, 6.28), sx: w, sy: h, sz: w }),
          c || pick(DEEPER),
        );
    // right of the road, looking south: an overgrown plot, thick along the fence, open in the middle
    for (let x = 9; x < 170; x += rr(1.5, 3.4)) {
      const h = rr(1.1, 2.7);
      bush(x, rr(84.5, 87.5), h * rr(1.1, 1.6), h);
    }
    for (let i = 0; i < 70; i++) {
      const x = rr(12, 150),
        s = rr(50, 85),
        h = rr(1.4, 3.6);
      if (x > 45 && x < 105 && s < 80 && s > 64 && R() < 0.8) continue;
      bush(x, s, h * rr(1.1, 1.7), h, R() < 0.75 ? "small" : "wide");
    }
    [
      [16, 66, 4.6],
      [27, 80, 3.6],
      [38, 83, 3.8],
      [118, 78, 5],
      [132, 70, 6],
      [148, 82, 5.5],
    ].forEach(([x, s, h]) => bush(x, s, h * 1.2, h, "wide"));
    for (let i = 0; i < 2600; i++) {
      const x = 8 + 62 * R() ** 1.4,
        s = rr(48, 88.6),
        t = rr(0.5, 1.1);
      if (Math.sin(x * 0.31) * Math.sin(s * 0.27 + 1) < -0.25) continue;
      put(
        "grass",
        W(x, 0.3, -s, {
          ry: rr(0, 6),
          sx: t * 1.3,
          sy: t * rr(0.3, 0.62),
          sz: t * 1.3,
        }),
        new T.Color().setHSL(rr(0.24, 0.3), 0.5, rr(0.36, 0.52)),
      );
    }
    // trees that close the plot off, further back and under the towers
    for (let i = 0; i < 120; i++) {
      const a = rr(7, 62) / 57.3,
        d = rr(165, 400),
        h = rr(7, 12.5),
        x = d * Math.cos(a),
        s = XW - d * Math.sin(a);
      if (s > 84 || (x > 165 && x < 268 && s > 14)) continue;
      bush(x, s, h * 1.25, h, R() < 0.6 ? "rain" : "wide");
    }
    // old houses with grey tiled roofs behind a rusty fence
    const tile = std(
      {
        map: tex.cor_d,
        normalMap: tex.cor_n,
        roughness: 0.85,
        side: T.DoubleSide,
      },
      {
        key: "tile",
        color:
          "{float l=dot(diffuseColor.rgb,vec3(.33));diffuseColor.rgb=vec3(.235,.225,.21)*(.55+l*1.5)*(.7+.55*vns(vGW.xz*.9));}",
      },
    );
    pool("tile", roofG, tile, { cast: true, block: 60 });
    {
      const sh = new T.Shape();
      [
        [-0.5, 0],
        [0.5, 0],
        [0.5, 0.095],
        [0, 0.325],
        [-0.5, 0.095],
      ].forEach(([a, b], i) => (i ? sh.lineTo(a, b) : sh.moveTo(a, b)));
      pool(
        "gable",
        new T.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false })
          .translate(0, 0, -0.5)
          .rotateY(Math.PI / 2),
        wall,
        { block: 60 },
      );
    }
    const home = (x, s, w, h, dp, ry, c) => {
      const m = (lx, y, lz, o = {}) =>
        W(x, 0.3, -s, { ry }).multiply(W(lx, y, lz, o));
      put("house", m(0, 0, 0, { sx: w, sy: h, sz: dp }), new T.Color(c));
      put(
        "gable",
        m(0, h, 0, { sx: w * 0.99, sy: dp, sz: dp * 0.99 }),
        new T.Color(c),
      );
      put(
        "tile",
        m(0, h + dp * 0.08, 0, { sx: w * 1.04, sy: dp, sz: dp * 1.06 }),
      );
      for (let u = -w / 2 + 1.6; u < w / 2 - 1; u += 2.5)
        put(
          "hwin",
          m(u, 1.7, -dp / 2 - 0.03, { ry: Math.PI, sx: 1.5, sy: 1.1 }),
          null,
          [0.25 * pick([0, 1, 2]), rr(0.02, 1.1), 0, 0],
        );
      put(
        "hwin",
        m(-w / 2 - 0.03, 1.8, 0, { ry: -Math.PI / 2, sx: 1.6, sy: 1.1 }),
        null,
        [0.25, rr(0.3, 1.2), 0, 0],
      );
    };
    home(104, 53, 15, 3.6, 9, 0.12, "#eae7de");
    home(91, 38, 17, 4.2, 10, 0.2, "#dcd6c8");
    home(121, 41, 14, 3.4, 9, -0.1, "#f0eee8");
    home(74, 30, 13, 3.6, 9, 0.3, "#cfd3d2");
    home(140, 56, 13, 3.4, 8, 0.05, "#e2ddd0");
    home(128, 24, 16, 5.8, 9, 0.1, "#e9e2d2");
    home(60, 46, 11, 3.2, 8, 0.35, "#d9d4c8");
    [
      [96, 61.5, 44, 0.06, 0xa8845e],
      [60, 57, 30, 0.2, 0x9b8a72],
    ].forEach(([x, s, w, ry, c]) => {
      const m = plain(
        box(w, 2.2, 0.08, 0, 1.4, 0),
        std(
          { map: tex.cor_d, normalMap: tex.cor_n, color: c, roughness: 0.8 },
          { key: "corr2", color: "diffuseColor.rgb=diffuseColor.rgb*3.4+.06;" },
        ),
        { cast: true },
      );
      m.position.set(x, 0, -s);
      m.rotation.y = ry;
    });
    // the zinc sheet and the coil of cable hung on it, close by the bridge
    plain(
      join([
        box(9.5, 1.9, 0.05, 13.4, 2.45, -(XW - 17.86)),
        box(9.5, 0.06, 0.09, 13.4, 3.4, -(XW - 17.86)),
        box(9.5, 0.06, 0.09, 13.4, 1.7, -(XW - 17.82)),
      ]),
      std(
        {
          map: tex.cor_d,
          normalMap: tex.cor_n,
          color: 0xb9c2c8,
          roughness: 0.42,
          metalness: 0.4,
        },
        {
          key: "zinc",
          color:
            "{float l=dot(diffuseColor.rgb,vec3(.33));diffuseColor.rgb=vec3(l)*vec3(.95,1.,1.05)*1.8*(.75+.4*vns(vGW.xy*1.3));}",
        },
      ),
      { cast: true },
    );
    plain(
      join(
        [0, 0.05, -0.04]
          .map((o) =>
            new T.TorusGeometry(0.42 + o, 0.045, 8, 28)
              .rotateY(0.15)
              .translate(17.7, 2.5 + o, -(XW - 17.7)),
          )
          .concat(
            new T.TubeGeometry(
              new T.CatmullRomCurve3(
                [
                  [17.9, 2.9],
                  [19, 2.75],
                  [20.6, 2.3],
                  [22, 2.5],
                ].map(([x, y]) => new T.Vector3(x, y, -(XW - 17.75))),
              ),
              20,
              0.035,
              6,
            ),
          ),
      ),
      std({ color: 0x0c0d0e, roughness: 0.6 }),
    );
    // white warehouse roofs beyond the plot
    {
      const sh = new T.Shape();
      [
        [-0.5, 0],
        [0.5, 0],
        [0.5, 0.62],
        [0, 1],
        [-0.5, 0.62],
      ].forEach(([a, b], i) => (i ? sh.lineTo(a, b) : sh.moveTo(a, b)));
      const g = new T.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false })
          .translate(0, 0, -0.5)
          .rotateY(Math.PI / 2),
        u = g.attributes.uv,
        p = g.attributes.position;
      for (let i = 0; i < u.count; i++)
        u.setXY(i, p.getX(i) * 14 + p.getZ(i) * 3, p.getY(i) * 2);
      pool(
        "shed",
        g,
        std(
          { map: tex.cor_d, normalMap: tex.cor_n, roughness: 0.55 },
          {
            key: "shed",
            color:
              "{float l=dot(diffuseColor.rgb,vec3(.33));diffuseColor.rgb=vec3(.62,.64,.65)*(.7+l*.9)*(.8+.3*vns(vGW.xz*.35));}",
          },
        ),
        { cast: true, block: 200 },
      );
      for (let i = 0; i < 6; i++)
        put(
          "shed",
          W(208 + i * 5 + (i % 2) * 6, 0.3, -(80 - i * 12.2), {
            sx: 74 - i * 5,
            sy: 6.6 + (i % 3) * 0.7,
            sz: 11.6,
          }),
        );
      put("shed", W(158, 0.3, -82.5, { sx: 22, sy: 3.6, sz: 6 }));
    }

    // left of the road, looking south: a wall of weeping asoke trees, then clipped hedge, then the blue trusses of the walkway
    for (let x = 9.5; x < 84; x += rr(0.62, 0.86)) {
      const h = rr(3.9, 4.7);
      bush(
        x,
        129.2 + rr(-0.35, 0.35),
        rr(2.3, 2.9),
        h,
        "small",
        pick(DEEPER.slice(0, 3)),
      );
    }
    for (let x = 82; x < 260; x += rr(1.1, 1.6)) {
      const h = rr(1.2, 1.6);
      bush(x, 129.2 + rr(-0.3, 0.3), h * 1.4, h);
    }
    for (let x = 22; x < 420; x += rr(4.5, 7.5)) {
      const h = rr(8, 12);
      bush(x, rr(155, 164), h * 1.15, h, R() < 0.6 ? "rain" : "wide");
    }
    {
      const S = 141.5,
        Y = 5.62,
        blue = std({ color: 0x3b80d8, roughness: 0.45, metalness: 0.1 }),
        g = [],
        V = (x, y, l) => [x, Y + y, -(S + l)],
        X0 = 48,
        SP = 59,
        LN = 57.4,
        N = 12,
        HW = 2.95;
      const top = (t) => 3.3 + 2.9 * Math.sin(Math.PI * t) ** 0.85;
      for (let k = 0; k < 2; k++) {
        const x0 = X0 + k * SP,
          at = (i) => x0 + (LN * i) / N;
        for (const q of [-1, 1]) {
          const l = q * HW;
          g.push(bar(V(x0, -0.12, l), V(x0 + LN, -0.12, l), 0.26, 0.42));
          g.push(
            bar(V(at(0), 0, l), V(at(1), top(1 / N), l), 0.28, 0.3),
            bar(V(at(N), 0, l), V(at(N - 1), top(1 / N), l), 0.28, 0.3),
          );
          for (let i = 1; i < N - 1; i += 2) {
            g.push(
              bar(
                V(at(i), top(i / N), l),
                V(at(i + 2), top((i + 2) / N), l),
                0.3,
                0.32,
              ),
              bar(V(at(i), top(i / N), l), V(at(i + 1), 0, l), 0.19, 0.22),
              bar(
                V(at(i + 1), 0, l),
                V(at(i + 2), top((i + 2) / N), l),
                0.19,
                0.22,
              ),
            );
          }
        }
        for (let i = 1; i < N; i += 2) {
          const h = top(i / N);
          g.push(bar(V(at(i), h, -HW), V(at(i), h, HW), 0.2, 0.24));
          if (i < N - 1) {
            const h2 = top((i + 2) / N);
            g.push(
              bar(V(at(i), h, -HW), V(at(i + 2), h2, HW), 0.1),
              bar(V(at(i), h, HW), V(at(i + 2), h2, -HW), 0.1),
            );
          }
        }
        for (const e of [1, N - 1])
          g.push(
            bar(
              V(at(e) + (e === 1 ? -1.1 : 1.1), top(1 / N) - 0.8, -HW),
              V(at(e) + (e === 1 ? -1.1 : 1.1), top(1 / N) - 0.8, HW),
              0.14,
              0.2,
            ),
          );
        for (let i = 0; i <= N; i += 2)
          g.push(bar(V(at(i), -0.42, -HW), V(at(i), -0.42, HW), 0.2, 0.3));
      }
      plain(join(g), blue, { cast: true });
      // the deck: from our walkway round into the trusses and on along the road
      const y0 = dy(147.2),
        C = new T.CatmullRomCurve3(
          [
            [px(147.2) + 2.75, y0, 147.2],
            [14, y0 - 0.04, 146.1],
            [28, 5.66, 143.2],
            [44, Y, 141.6],
            [60, Y, S],
            [120, Y, S],
            [170, Y, S],
            [230, Y, S + 0.5],
            [330, Y - 0.6, S + 3],
          ].map(([x, y, s]) => new T.Vector3(x, y, -s)),
          false,
          "centripetal",
        ),
        n = 220,
        pt = C.getSpacedPoints(n),
        L = C.getLength(),
        up = new T.Vector3(0, 1, 0),
        nor = pt.map((_, i) =>
          new T.Vector3()
            .crossVectors(
              up,
              pt[Math.min(n, i + 1)].clone().sub(pt[Math.max(0, i - 1)]),
            )
            .normalize(),
        );
      const strip = (sec) => {
        const pos = [],
          uv = [],
          idx = [],
          k = sec.length;
        pt.forEach((p, i) => {
          sec.forEach(([l, y]) => {
            pos.push(p.x + nor[i].x * l, p.y + y, p.z + nor[i].z * l);
            uv.push(l * 0.3, (i / n) * L * 0.3);
          });
          if (i)
            for (let j = 0; j < k - 1; j++) {
              const q = i * k + j;
              idx.push(q - k, q - k + 1, q, q, q - k + 1, q + 1);
            }
        });
        const g = new T.BufferGeometry();
        g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
        g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
        g.setIndex(idx);
        const f = g.toNonIndexed();
        f.computeVertexNormals();
        return f;
      };
      const pave = std(
          {
            map: tex.pla_d,
            normalMap: tex.pla_n,
            color: 0xd6d2c8,
            roughness: 0.85,
            side: T.DoubleSide,
          },
          { key: "pave" },
        ),
        amber = std(
          {
            map: tex.pla_d,
            color: 0xf0952a,
            roughness: 0.8,
            side: T.DoubleSide,
            emissive: 0xff8a1e,
          },
          {
            key: "amber",
            frag: (f) =>
              f.replace(
                "#include <emissivemap_fragment>",
                "totalEmissiveRadiance*=uNight*.55;",
              ),
          },
        );
      plain(
        strip([
          [-1.75, 0],
          [1.75, 0],
        ]),
        pave,
      );
      [-1, 1].forEach((q) => {
        plain(
          strip([
            [q * 1.75, 0.002],
            [q * 2.4, 0.002],
          ]),
          amber,
        );
        plain(
          strip([
            [q * 2.4, 0.1],
            [q * 2.52, 0.1],
            [q * 2.52, -0.45],
            [q * 2.2, -0.45],
          ]),
          conc,
          { cast: true },
        );
        [0.35, 0.62, 0.88, 1.15].forEach((h) =>
          plain(
            strip([
              [q * 2.42, h],
              [q * 2.46, h + 0.02],
              [q * 2.46, h - 0.03],
              [q * 2.42, h - 0.03],
              [q * 2.42, h],
            ]),
            h > 1 ? steelDark : steel,
            { recv: false },
          ),
        );
      });
      plain(
        strip([
          [-2.4, -0.45],
          [2.4, -0.45],
        ]),
        steelDark,
      );
      pt.forEach((p, i) => {
        if (i % 2) return;
        const a = Math.atan2(nor[i].x, nor[i].z);
        [-1, 1].forEach((q) =>
          put(
            "post",
            W(p.x + nor[i].x * q * 2.44, p.y, p.z + nor[i].z * q * 2.44, {
              ry: a + Math.PI / 2,
            }),
          ),
        );
      });
      [
        [14, 146.1],
        [30, 142.9],
      ].forEach(([x, s]) =>
        put("leg", W(x, 0.3, -s, { sx: 1.8, sy: 4.8, sz: 1.8 })),
      );
      for (const x of [48.4, 77, 106.4, 136, 164.6, 196, 228, 262, 296])
        [-1.9, 1.9].forEach((l) =>
          put(
            "leg",
            W(x, 0.3, -(S + l + (x > 230 ? 1.4 : 0)), {
              sx: 1.25,
              sy: 4.85,
              sz: 1.25,
            }),
          ),
        );
    }
    // the power line carries on beside the road
    {
      const PP = [[PY[3][0], PY[3][1]]]
          .map(([s, l]) => P(s, l, 0))
          .concat(
            [
              [126, 151],
              [246, 156],
              [380, 158],
            ].map(([x, s]) => {
              put("pylon", W(x, 0.3, -s, { ry: Math.PI / 2 }));
              return new T.Vector3(x, 0, -s);
            }),
          ),
        w = [];
      for (let i = 0; i < 3; i++)
        [-3.1, 3.1].forEach((o) =>
          [16.9, 20.4, 23.9].forEach((y) => {
            const a = PP[i]
                .clone()
                .add(
                  i
                    ? new T.Vector3(0, y + 0.3, o)
                    : new T.Vector3(o, y + 0.3, 0),
                ),
              b = PP[i + 1].clone().add(new T.Vector3(0, y + 0.3, o));
            w.push(
              new T.TubeGeometry(
                new T.CatmullRomCurve3(
                  [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) =>
                    a
                      .clone()
                      .lerp(b, t)
                      .add(new T.Vector3(0, -3 * 4 * t * (1 - t), 0)),
                  ),
                ),
                16,
                0.022,
                4,
              ),
            );
          }),
        );
      plain(mergeGeometries(w), steelDark, { recv: false });
    }

    // painted panels: road signs over each carriageway and the big boards
    const paint = (w, h, fn) => {
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        fn(c.getContext("2d"));
        const t = new T.CanvasTexture(c);
        t.colorSpace = T.SRGBColorSpace;
        t.anisotropy = 8;
        return t;
      },
      board = (t, glow) =>
        std(
          { map: t, emissive: 0xffffff, emissiveMap: t, roughness: 0.6 },
          {
            key: "board" + glow,
            frag: (f) =>
              f.replace(
                "#include <emissivemap_fragment>",
                `#include <emissivemap_fragment>\ntotalEmissiveRadiance*=uNight*${glow.toFixed(2)};`,
              ),
          },
        );
    const signs = (list) =>
      paint(1024, 230, (g) =>
        list.forEach(([bg, th, en], i) => {
          const x = i * 512 + 6;
          g.fillStyle = "#fff";
          g.beginPath();
          g.roundRect(x, 6, 500, 218, 16);
          g.fill();
          g.fillStyle = bg;
          g.beginPath();
          g.roundRect(x + 7, 13, 486, 204, 12);
          g.fill();
          g.fillStyle = "#fff";
          g.textAlign = "center";
          g.font =
            "700 74px 'Sarabun','Noto Sans Thai',Thonburi,'Leelawadee UI',sans-serif";
          g.fillText(th, x + 215, 100, 400);
          g.font = "600 52px 'Helvetica Neue',Arial,sans-serif";
          g.fillText(en, x + 215, 180, 400);
          g.lineWidth = 13;
          g.strokeStyle = "#fff";
          g.beginPath();
          g.moveTo(x + 445, 176);
          g.lineTo(x + 445, 62);
          g.moveTo(x + 418, 92);
          g.lineTo(x + 445, 58);
          g.lineTo(x + 472, 92);
          g.stroke();
        }),
      );
    [
      [
        1,
        [
          ["#0f6a43", "พระราม 4", "Rama IV"],
          ["#174f9e", "บางนา  ดาวคะนอง", "Bang Na  Dao Khanong"],
        ],
      ],
      [
        -1,
        [
          ["#0f6a43", "สุขุมวิท  เพลินจิต", "Sukhumvit  Phloen Chit"],
          ["#174f9e", "ดินแดง", "Din Daeng"],
        ],
      ],
    ].forEach(([q, t]) => {
      const x = q * 176,
        r = q * 9,
        g = [
          box(0.4, 9.6, 0.4, x, 5.1, -(XW + q * 0.9)),
          box(0.4, 9.6, 0.4, x, 5.1, -(XW + q * 17.4)),
        ];
      [8.2, 9.9].forEach((y) =>
        g.push(box(0.22, 0.22, 16.6, x + q * 0.35, y, -(XW + r))),
      );
      for (let i = 0; i < 10; i++)
        g.push(
          bar(
            [x + q * 0.35, 8.2, -(XW + q * (0.9 + i * 1.65))],
            [x + q * 0.35, 9.9, -(XW + q * (0.9 + (i + 1) * 1.65))],
            0.1,
          ),
        );
      plain(join(g), steel, { cast: true });
      plain(
        new T.PlaneGeometry(14.6, 3.3)
          .rotateY((-q * Math.PI) / 2)
          .translate(x - 0.05 * q, 9, -(XW + r)),
        board(signs(t), 0.4),
        { recv: false },
      );
    });
    const ad = (hue) =>
      paint(1024, 512, (g) => {
        const [a, b, c, d] = hue;
        const l = g.createLinearGradient(0, 0, 1024, 512);
        l.addColorStop(0, a);
        l.addColorStop(1, b);
        g.fillStyle = l;
        g.fillRect(0, 0, 1024, 512);
        for (let i = 0; i < 26; i++) {
          g.fillStyle = pick([a, b, c, d, "#ffffff"]);
          g.globalAlpha = rr(0.35, 0.95);
          g.beginPath();
          const x = rr(0, 1024),
            y = rr(0, 512),
            r = rr(18, 110);
          if (i % 3) g.arc(x, y, r, 0, 6.3);
          else g.roundRect(x - r, y - r * 0.6, r * 2, r * 1.2, 26);
          g.fill();
        }
        g.globalAlpha = 1;
        g.fillStyle = "#fff";
        g.font = "800 150px 'Helvetica Neue',Arial,sans-serif";
        g.textAlign = "center";
        g.fillText("BANGKOK", 512, 300, 900);
      });
    const pinkAd = ad(["#e0338a", "#5b2bb5", "#ff9a3d", "#29b6c9"]),
      blueAd = ad(["#1377c9", "#0b3f86", "#39c0ea", "#ffffff"]);
    [
      [238, 43, 24, 12.4, 17, pinkAd],
      [262, 133, 9, 5.4, 9.5, blueAd],
      [286, 139, 11, 5.6, 9.2, blueAd],
    ].forEach(([x, s, w, h, y, t]) => {
      plain(
        new T.PlaneGeometry(w, h)
          .rotateY(-Math.PI / 2)
          .translate(x, y + h / 2, -s),
        board(t, 0.95),
        { recv: false },
      );
      const g = [box(0.7, h + 0.4, w + 0.5, x + 0.45, y + h / 2, -s)];
      for (const q of [-0.36, 0, 0.36])
        g.push(box(0.5, y, 0.5, x + 0.6, y / 2, -(s + q * w)));
      plain(join(g), steelDark, { cast: true });
    });
    // the message sign on the median
    plain(
      join([
        box(0.5, 1.9, 1.25, 55, 5.6, -XW),
        cyl(0.09, 4.6, 8, 55, 2.9, -XW),
      ]),
      steelDark,
      { cast: true },
    );

    // buildings, by bearing from the bridge (degrees right of due south) and distance
    const by =
        (q) =>
        (deg, d, w, h, dp, st, c, ry = 0) => {
          const a = deg / 57.3,
            x = q * d * Math.cos(a),
            s = XW - q * d * Math.sin(a);
          put(
            "tower",
            W(x, 0, -s, { ry: ry - q * a * 0.6, sx: dp, sy: h, sz: w }),
            new T.Color(c),
            [st, R() * 50, 1, 0],
          );
          return [x, s];
        },
      south = by(1),
      north = by(-1);
    // the long walk-up flats across the end of the road
    [
      [56, 74, 33],
      [-22, 76, 31],
    ].forEach(([s, w, h]) => {
      put(
        "tower",
        W(432, 0, -s, { sx: 13, sy: h, sz: w }),
        new T.Color("#d9d6cd"),
        [3, R() * 50, 1, 0],
      );
      for (let i = 0; i < 5; i++)
        put(
          "tower",
          W(432, h, -(s - w * 0.4 + i * w * 0.2), { sx: 6, sy: 3.4, sz: 5 }),
          new T.Color("#cfccc4"),
          [1, i, 0, 0],
        );
    });
    south(-3.4, 780, 24, 92, 24, 0, "#3a434c");
    south(-10.8, 820, 27, 97, 24, 0, "#5f9dc4");
    south(-13.6, 840, 34, 84, 26, 0, "#2f6196");
    south(-19, 720, 70, 72, 30, 0, "#3c74ab");
    south(-24.5, 660, 84, 44, 24, 1, "#dfe2e2");
    south(-31, 700, 40, 88, 28, 0, "#4d6f86");
    south(-37, 640, 34, 70, 26, 1, "#d8d2c6");
    south(9.3, 830, 25, 128, 25, 1, "#d6cfc1");
    south(13.1, 850, 27, 116, 26, 2, "#c9ccca");
    south(19, 720, 30, 102, 22, 0, "#6ea6cf");
    south(20.6, 722, 8, 104, 23, 1, "#f1f1ee");
    south(23, 640, 44, 38, 22, 1, "#e6e3da");
    // One Bangkok stood here; it is by the junction outside the MRT now (lumphini.js). The numbers it drew are drawn still, so
    // nothing after it moves
    for (let i = 0; i < 7; i++) R();
    // Silom and Sathorn behind, one of them with a lit pyramid
    for (let i = 0; i < 17; i++) {
      const a = 48 + i * 2.6 + rr(-0.8, 0.8),
        h = rr(95, 215),
        w = rr(26, 44),
        [x, s] = south(
          a,
          rr(820, 1080),
          w,
          h,
          w * 0.8,
          pick([0, 0, 1, 2]),
          pick(["#50697c", "#7f97a6", "#cfc8ba", "#8fb0bf", "#b9bfc2"]),
          rr(-0.3, 0.3),
        );
      if (i === 9) {
        put("spire", W(x, h, -s, { sx: w * 0.9, sy: 34, sz: w * 0.8 }));
        put("crown", W(x, h - 5, -s, { sx: w * 0.9, sy: 5, sz: w * 1.04 }));
      }
    }
    south(57, 230, 34, 25, 17, 3, "#a9b6c0", 0.2);
    // the other way: Phloen Chit and Sukhumvit over the trees
    [
      [8, 420, 36, 58, 0, "#6e94a8"],
      [13, 520, 40, 132, 0, "#4f6f86"],
      [18, 460, 30, 90, 1, "#e2dccd"],
      [-9, 440, 34, 74, 1, "#ddd6c6"],
      [-14, 560, 38, 150, 0, "#587c92"],
      [-19, 480, 28, 104, 2, "#d9dfdc"],
      [24, 560, 44, 170, 0, "#3f596d"],
      [-25, 600, 40, 128, 1, "#cfc8ba"],
      [4.5, 860, 34, 140, 0, "#6f8fa2"],
      [-4, 900, 36, 160, 0, "#5b7c90"],
      [31, 520, 36, 86, 1, "#e6e0d2"],
      [-32, 520, 40, 96, 0, "#6b8a9a"],
      [38, 480, 34, 72, 0, "#7c98a6"],
      [44, 560, 40, 118, 1, "#ddd8cc"],
      [51, 500, 32, 64, 2, "#d5dbd9"],
    ].forEach(([a, d, w, h, st, c]) =>
      north(a, d, w, h, w * 0.8, st, c, rr(-0.25, 0.25)),
    );
    [
      [26, 290, 60, 24],
      [-27, 300, 52, 22],
      [38, 280, 44, 21],
    ].forEach(([a, d, w, h]) => north(a, d, w, h, 13, 3, "#d4cfc3"));
    // greenery thick on both sides, looking north
    for (let x = 9; x < 210; x += rr(1.6, 3.2))
      [-1, 1].forEach((e) => {
        const h = rr(1.4, 3.4);
        bush(-x, XW + e * rr(20.8, 24), h * 1.4, h);
      });
    for (let i = 0; i < 90; i++) {
      const x = -rr(30, 340),
        e = i % 2 ? 1 : -1,
        h = rr(7, 12);
      bush(x, XW + e * rr(29, 58), h * 1.2, h, R() < 0.6 ? "rain" : "wide");
    }
    // a flyover closes the far end each way
    [-1, 1].forEach((q) => {
      plain(box(11, 1.7, 420, q * 690, 8.2, -XW), conc);
      for (const s of [-60, -21, 21, 60])
        plain(box(2, 7.4, 2.4, q * 690, 3.7, -(XW + s)), conc);
    });
    seed = keep;
  }

  // ---- traffic: Thailand drives on the left. Every lane keeps its own pace, so nothing drives through anything
  const traffic = (() => {
    const keep = seed;
    seed = 3307;
    const prism = (pts, w, bv) => {
      const sh = new T.Shape();
      pts.forEach((p, i) =>
        i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1]),
      );
      const d = w - 2 * bv;
      return new T.ExtrudeGeometry(
        sh,
        bv
          ? {
              depth: d,
              bevelEnabled: true,
              bevelSize: bv,
              bevelThickness: bv,
              bevelOffset: -bv,
              bevelSegments: 2,
              curveSegments: 4,
            }
          : { depth: d, bevelEnabled: false },
      )
        .translate(0, 0, -d / 2)
        .rotateY(Math.PI / 2);
    };
    const smooth = (pts, n) =>
      new T.CatmullRomCurve3(
        pts.map((p) => new T.Vector3(p[0], p[1], 0)),
        false,
        "centripetal",
      )
        .getPoints((pts.length - 1) * n)
        .map((p) => [p.x, p.y]);
    const tuck = (g, from, amt) => {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i);
        if (y > from) p.setX(i, p.getX(i) * (1 - (y - from) * amt));
      }
      g.computeVertexNormals();
      return g;
    };
    // shapes are side views with the nose to +x; parts: 0 body, 1 roof, 2 glass, 3 black, 4 metal, 5 tail light, 6 headlight, 7 taxi sign, 8 plate
    const SHAPE = {
      sedan: {
        L: 2.27,
        W: 1.76,
        wh: 1.36,
        r: 0.32,
        body: [
          [-2.2, 0.4],
          [-2.28, 0.7],
          [-2.2, 0.96],
          [-1.7, 1.03],
          [-0.3, 0.97],
          [0.95, 0.93],
          [1.66, 0.82],
          [2.08, 0.68],
          [2.27, 0.5],
          [2.22, 0.34],
        ],
        cab: [
          [-1.98, 0.98],
          [-1.2, 1.36],
          [-0.4, 1.47],
          [0.18, 1.43],
          [1.28, 0.9],
        ],
        roof: [
          [-1.18, 1.37],
          [-0.4, 1.487],
          [0.2, 1.445],
        ],
        low: 0.27,
      },
      suv: {
        L: 2.33,
        W: 1.84,
        wh: 1.38,
        r: 0.37,
        body: [
          [-2.24, 0.46],
          [-2.33, 0.8],
          [-2.26, 1.1],
          [-1.2, 1.14],
          [0.8, 1.1],
          [1.76, 1.02],
          [2.2, 0.82],
          [2.33, 0.56],
          [2.24, 0.42],
        ],
        cab: [
          [-2.18, 1.1],
          [-1.86, 1.6],
          [-1.0, 1.74],
          [0.12, 1.7],
          [1.08, 1.07],
        ],
        roof: [
          [-1.95, 1.6],
          [-1.0, 1.77],
          [0.14, 1.72],
        ],
        low: 0.36,
      },
      pickup: {
        L: 2.66,
        W: 1.86,
        wh: 1.62,
        r: 0.39,
        body: [
          [-2.62, 0.58],
          [-2.66, 1.08],
          [-1.6, 1.1],
          [0.9, 1.1],
          [2.0, 1.04],
          [2.5, 0.84],
          [2.66, 0.6],
          [2.58, 0.46],
        ],
        cab: [
          [-0.86, 1.08],
          [-0.7, 1.62],
          [-0.2, 1.74],
          [0.52, 1.7],
          [1.36, 1.07],
        ],
        roof: [
          [-0.72, 1.62],
          [-0.2, 1.77],
          [0.54, 1.72],
        ],
        low: 0.44,
        bed: true,
      },
      van: {
        L: 2.42,
        W: 1.84,
        wh: 1.4,
        r: 0.34,
        body: [
          [-2.36, 0.4],
          [-2.42, 1.0],
          [-2.32, 1.92],
          [-1.2, 2.06],
          [0.9, 2.03],
          [1.3, 1.9],
          [1.96, 1.16],
          [2.34, 0.92],
          [2.42, 0.5],
        ],
        low: 0.28,
        van: true,
      },
      truck: {
        L: 2.95,
        W: 1.95,
        wh: 1.75,
        r: 0.42,
        body: [
          [1.05, 0.5],
          [1.05, 2.0],
          [1.9, 2.04],
          [2.5, 1.95],
          [2.86, 1.2],
          [2.95, 0.55],
        ],
        low: 0.42,
        truck: true,
      },
    };
    // a motorcycle and its rider: 1 is the shirt, 2 the helmet
    const bike = (fine) => {
      const out = [],
        add = (g, m) => {
          const q = g.index ? g.toNonIndexed() : g;
          q.deleteAttribute("uv");
          q.setAttribute(
            "aM",
            new T.Float32BufferAttribute(
              new Float32Array(q.attributes.position.count).fill(m),
              1,
            ),
          );
          out.push(q);
        };
      for (const z of [-0.64, 0.62])
        add(
          fine
            ? new T.CylinderGeometry(0.28, 0.28, 0.1, 14)
                .rotateZ(Math.PI / 2)
                .translate(0, 0.28, z)
            : box(0.1, 0.52, 0.5, 0, 0.28, z),
          3,
        );
      add(box(0.28, 0.34, 0.86, 0, 0.55, 0.22), 0);
      add(bar([0, 0.36, -0.12], [0, 0.42, -0.42], 0.3, 0.08), 3);
      add(bar([0, 0.4, -0.62], [0, 0.78, -0.42], 0.34, 0.16), 0);
      add(box(0.25, 0.1, 0.72, 0, 0.77, 0.24), 3);
      add(box(0.2, 0.09, 0.05, 0, 0.66, 0.68), 5);
      add(box(0.2, 0.13, 0.05, 0, 0.84, -0.6), 6);
      add(box(0.2, 0.15, 0.02, 0, 0.46, 0.74), 8);
      add(box(0.6, 0.05, 0.05, 0, 0.99, -0.46), 3);
      add(
        new T.CylinderGeometry(0.21, 0.17, 0.56, fine ? 10 : 5)
          .scale(1, 1, 0.68)
          .rotateX(-0.12)
          .translate(0, 1.12, 0.12),
        1,
      );
      add(
        new T.SphereGeometry(0.15, fine ? 12 : 6, fine ? 8 : 4).translate(
          0,
          1.55,
          0.04,
        ),
        2,
      );
      for (const q of [-1, 1]) {
        add(bar([q * 0.22, 1.33, 0.1], [q * 0.27, 1.02, -0.42], 0.1), 1);
        add(bar([q * 0.11, 0.86, 0.2], [q * 0.2, 0.78, -0.2], 0.15), 3);
        add(bar([q * 0.2, 0.8, -0.2], [q * 0.17, 0.36, -0.14], 0.12), 3);
      }
      add(box(0.56, 0.012, 1.5, 0, 0.018, 0), 9);
      return mergeGeometries(out);
    };
    const make = (k, fine) => {
      if (k === "bike") return bike(fine);
      const S = SHAPE[k],
        out = [],
        add = (g, m) => {
          let q = g;
          if (fine && m < 3) {
            if (!q.index)
              q.setIndex([...Array(q.attributes.position.count).keys()]);
            q = toCreasedNormals(q, 0.75);
          } else if (q.index) q = q.toNonIndexed();
          q.deleteAttribute("uv");
          q.setAttribute(
            "aM",
            new T.Float32BufferAttribute(
              new Float32Array(q.attributes.position.count).fill(m),
              1,
            ),
          );
          out.push(q);
        },
        line = (p) => (fine ? smooth(p, 3) : p),
        bv = (b) => (fine ? b : 0),
        hw = S.W / 2,
        { L } = S;
      add(
        tuck(
          prism(
            line(S.body).concat([
              [S.body[S.body.length - 1][0] - 0.12, S.low],
              [S.body[0][0] + 0.12, S.low],
            ]),
            S.W,
            bv(0.09),
          ),
          0.7,
          0.1,
        ),
        0,
      );
      if (S.cab) {
        const cw = S.W * 0.87,
          tk = 0.26,
          y0 = S.cab[0][1];
        add(tuck(prism(line(S.cab), cw, bv(0.05)), y0, tk), 2);
        add(
          tuck(
            prism(
              line(S.roof).concat(
                [...S.roof].reverse().map(([x, y]) => [x * 0.94, y - 0.07]),
              ),
              cw * 0.985,
              bv(0.03),
            ),
            y0,
            tk,
          ),
          1,
        );
        if (fine) {
          const t = cw / 2,
            inn = (y) => t * (1 - (y - y0) * tk),
            pil = (a, b, w) =>
              [-1, 1].forEach((q) =>
                add(
                  bar(
                    [q * (inn(a[1]) - 0.015), a[1], -a[0]],
                    [q * (inn(b[1]) - 0.015), b[1], -b[0]],
                    0.05,
                    w,
                  ),
                  1,
                ),
              ),
            n = S.cab.length;
          pil(S.cab[n - 1], S.cab[n - 2], 0.07);
          pil(S.cab[0], S.cab[1], k === "sedan" ? 0.16 : 0.12);
          pil([-0.32, y0], [-0.3, S.cab[2][1] - 0.02], 0.09);
        }
      }
      if (S.van) {
        [-1, 1].forEach((q) =>
          add(box(0.04, 0.56, 3.1, q * (hw * 0.93), 1.5, 0.62), 2),
        );
        add(box(1.4, 0.55, 0.05, 0, 1.5, L - 0.04), 2);
        add(
          prism(
            [
              [1.28, 1.93],
              [1.36, 1.93],
              [2.0, 1.2],
              [1.9, 1.2],
            ],
            1.5,
            0,
          ),
          2,
        );
      }
      if (S.truck) {
        add(box(2.05, 2.15, 3.85, 0, 1.95, 1.02), 1);
        add(box(1.7, 0.5, 5.4, 0, 0.7, 0.2), 3);
        add(
          prism(
            [
              [2.52, 1.92],
              [2.58, 1.92],
              [2.9, 1.28],
              [2.82, 1.28],
            ],
            1.6,
            0,
          ),
          2,
        );
        [-1, 1].forEach((q) =>
          add(box(0.04, 0.5, 0.9, q * 0.93, 1.6, -1.8), 2),
        );
      }
      if (S.bed) {
        add(box(1.5, 0.05, 1.62, 0, 1.1, 1.74), 3);
      }
      for (const z of [S.wh, -S.wh])
        for (const q of [1, -1]) {
          if (fine) {
            add(
              new T.CylinderGeometry(S.r + 0.07, S.r + 0.07, 0.03, 16)
                .rotateZ(Math.PI / 2)
                .translate(q * (hw - 0.012), S.r + 0.02, z),
              3,
            );
            add(
              new T.CylinderGeometry(S.r, S.r, 0.2, 16)
                .rotateZ(Math.PI / 2)
                .translate(q * (hw - 0.07), S.r, z),
              3,
            );
            add(
              new T.CylinderGeometry(S.r * 0.62, S.r * 0.62, 0.02, 10)
                .rotateZ(Math.PI / 2)
                .translate(q * (hw + 0.035), S.r, z),
              4,
            );
          } else add(box(0.2, S.r * 2, S.r * 1.9, q * (hw - 0.08), S.r, z), 3);
        }
      const ty = S.van ? 0.95 : S.cab ? S.body[2][1] - 0.13 : 0.75,
        hy = S.truck ? 0.78 : S.body[S.body.length - 3][1] - 0.02;
      [1, -1].forEach((q) => {
        add(
          box(
            S.van ? 0.14 : 0.36,
            S.van ? 0.4 : 0.15,
            0.08,
            q * (hw - (S.van ? 0.12 : 0.24)),
            ty,
            L - 0.05,
          ),
          5,
        );
        add(box(0.36, 0.13, 0.12, q * (hw - 0.27), hy, -L + 0.1), 6);
        if (fine)
          add(
            box(
              0.16,
              0.12,
              0.09,
              q * (hw + 0.06),
              S.cab ? S.cab[0][1] + 0.05 : 1.35,
              S.cab ? -0.78 : -1.72,
            ),
            0,
          );
      });
      add(box(0.44, 0.13, 0.03, 0, S.van ? 0.62 : 0.6, L + 0.005), 8);
      add(box(0.44, 0.12, 0.03, 0, 0.45, -L - 0.005), 8);
      add(box(hw * 1.1, 0.16, 0.05, 0, hy - 0.05, -L + 0.045), 3);
      add(box(S.W * 0.93, 0.12, 0.05, 0, 0.36, L - 0.02), 3);
      if (k === "sedan") add(box(0.46, 0.13, 0.16, 0, 1.53, -0.02), 7);
      add(box(S.W * 1.04, 0.012, L * 2.02, 0, 0.018, 0), 9);
      return mergeGeometries(out);
    };
    const mat = std(
      { roughness: 0.32, metalness: 0.12 },
      {
        key: "traffic",
        env: 1.25,
        vhead:
          "attribute float aM;attribute vec3 aP;attribute vec3 aQ;varying vec3 vP;varying vec3 vQ;varying float vM;varying float vY;",
        vbegin: "if(aM>6.5&&aM<7.5&&aQ.x+aQ.y+aQ.z<0.)transformed*=0.;",
        vbody: "vM=aM;vY=position.y;vP=aP;vQ=abs(aQ);",
        fhead:
          "varying vec3 vP;varying vec3 vQ;varying float vM;varying float vY;float cM;",
        color:
          "cM=floor(vM+.5);diffuseColor.rgb=cM<.5?mix(vP,vQ,smoothstep(.79,.8,vY)):cM<1.5?vQ:cM<2.5?vec3(.085,.105,.125):cM<3.5?vec3(.013):cM<4.5?vec3(.4):cM<5.5?vec3(.32,.012,.01):cM<6.5?vec3(.62,.64,.66):cM<7.5?vec3(.7,.5,.06):cM<8.5?vec3(.62,.6,.52):vec3(.006);",
        frag: (f) =>
          f
            .replace(
              "#include <roughnessmap_fragment>",
              "float roughnessFactor=cM<1.5?.3:cM<2.5?.06:cM<3.5?.9:cM<6.5?.25:.9;",
            )
            .replace(
              "#include <metalnessmap_fragment>",
              "float metalnessFactor=cM<1.5?.12:cM<2.5?.92:cM>3.5&&cM<4.5?.8:0.;",
            )
            .replace(
              "#include <emissivemap_fragment>",
              "if(cM>4.5&&cM<5.5)totalEmissiveRadiance+=vec3(1.,.035,.015)*mix(.1,8.,uNight);else if(cM>5.5&&cM<6.5)totalEmissiveRadiance+=vec3(1.,.93,.8)*mix(.06,9.,uNight);else if(cM>6.5&&cM<7.5)totalEmissiveRadiance+=vec3(1.,.7,.2)*mix(.1,1.1,uNight);",
            ),
      },
    );
    const C = (h) => new T.Color(h),
      PLAIN = [
        "#f1f1ef",
        "#f1f1ef",
        "#ecebe6",
        "#f4f4f4",
        "#17181a",
        "#17181a",
        "#1c1e21",
        "#8f9498",
        "#b9bcbd",
        "#5b5f63",
        "#b7a98c",
        "#7c1a1c",
        "#1f3a63",
        "#6a6d70",
      ].map(C),
      TAXI = [
        ["#0f8a3f", "#f2c414"],
        ["#0f8a3f", "#f2c414"],
        ["#0f8a3f", "#f2c414"],
        ["#d83a86", "#d83a86"],
        ["#f0a51c", "#f0a51c"],
        ["#f0a51c", "#f0a51c"],
        ["#2468b0", "#2468b0"],
      ].map((c) => c.map(C));
    const SPAN = 1120;
    const roads = [{ s: XW, show: 560, span: SPAN }],
      list = [],
      half = { sedan: 2.3, suv: 2.4, pickup: 2.7, van: 2.5, truck: 3 };
    // on a Saturday or Sunday in Bangkok about half the cars: nobody is stuck on the way into town, and the gaps open up
    const weekend = !!opt.weekend,
      spaced = weekend ? 1.4 : 1;
    for (const dir of [1, -1])
      [3.15, 6.65, 10.15, 13.5].forEach((a, i) => {
        const busy = dir < 0 && !weekend,
          v = busy ? 9.5 - i * 0.7 : 17 - i * 1.4;
        let at = rr(0, 12),
          last = 0;
        const row = [];
        while (at < SPAN - 14) {
          const u = R(),
            kind =
              u < 0.46
                ? "sedan"
                : u < 0.7
                  ? "suv"
                  : u < 0.84
                    ? "pickup"
                    : u < 0.94
                      ? "van"
                      : i > 1
                        ? "truck"
                        : "sedan",
            taxi = kind === "sedan" && R() < 0.24,
            p = pick(PLAIN),
            t = pick(TAXI),
            c1 = taxi
              ? t[0]
              : kind === "truck"
                ? C("#e9e9e6")
                : kind === "van"
                  ? pick(PLAIN.slice(0, 5))
                  : p,
            c2 = taxi ? t[1] : c1;
          at +=
            last +
            half[kind] +
            (busy
              ? rr(3.5, 9) + (R() < 0.3 ? rr(6, 22) : 0)
              : (rr(9, 24) + (R() < 0.35 ? rr(10, 34) : 0)) * spaced);
          last = half[kind];
          row.push({
            dir,
            v,
            kind,
            at,
            z: -(XW + dir * a) + rr(-0.22, 0.22),
            c1,
            c2,
            taxi,
            road: roads[0],
          });
        }
        list.push(...row);
      });
    // Rama IV, Wireless Road and the car park beside it
    const car = (
      road,
      dir,
      v,
      at,
      z,
      kind = pick(["sedan", "sedan", "suv", "suv", "pickup", "van"]),
    ) => {
      const taxi = v > 0 && kind === "sedan" && R() < 0.4,
        t = pick(TAXI),
        c1 = taxi ? t[0] : pick(PLAIN);
      list.push({
        dir,
        v,
        kind,
        at,
        z,
        c1,
        c2: taxi ? t[1] : kind === "bike" ? pick(SHIRT) : c1,
        taxi,
        road,
      });
      return half[kind] || 1;
    };
    const SHIRT = [
      "#1d4fa8",
      "#17181a",
      "#17181a",
      "#1c8f4a",
      "#e07a1c",
      "#c9c4ba",
      "#7a2030",
    ].map(C);
    FRONT_ROADS.forEach((f) => {
      const road = { show: 300, span: SPAN, ...f };
      roads.push(road);
      // Wireless Road: every lane its own pace, bumper to bumper on the way out, motorcycles between the lanes.
      // At the weekend the way out flows like the way in, and every gap is wider
      [
        [1, f.south],
        [-1, weekend ? f.south : f.north],
      ].forEach(([dir, lanes]) =>
        lanes?.forEach(([a, v, short, long]) => {
          let at = rr(0, 6);
          while (at < road.span - 7) {
            const h = car(
              road,
              dir,
              v,
              at + 2.7,
              -(f.s + dir * a) + rr(-0.1, 0.1),
            );
            at += h * 2 + 0.5 + rr(short, long) * (weekend ? 1.6 : 1);
          }
        }),
      );
      f.bikes?.forEach(([a, dir, v0, short, long]) => {
        const v = weekend && dir < 0 ? v0 + 4 : v0; // with no jam to filter through they keep up with the cars
        for (
          let at = rr(0, 9);
          at < road.span - 5;
          at += rr(short, long) * (weekend ? 2 : 1)
        )
          car(road, dir, v, at, -(f.s + dir * a) + rr(-0.12, 0.12), "bike");
      });
      for (const dir of f.lanes ? [1, -1] : [])
        f.lanes.forEach((a, i) => {
          const v = 9 - i * 1.2;
          for (
            let at = rr(0, 12);
            at < SPAN - 14;
            at += rr(9, 26) * (weekend ? 2 : 1)
          ) {
            car(road, dir, v, at, -(f.s + dir * a) + rr(-0.2, 0.2));
            if (f.rise && !i) list[list.length - 1].up = true; // the inside lane goes over the flyover
          }
        });
      // the car park by Wireless Road is a dog park now: its cars are still drawn, so the random sequence after them is as it was, then left out
      const lot = { s: f.s, show: 200, span: SPAN },
        kept = list.length;
      f.oldLot?.forEach(([x, s, dir]) =>
        car(lot, dir, 0, x * dir + SPAN / 2, -s),
      );
      list.length = kept;
    });
    const nK = [...Object.keys(SHAPE), "bike"],
      sets = {};
    nK.forEach((k) => {
      const n = list.filter((c) => c.kind === k).length;
      [1, 0].forEach((fine) => {
        const g = make(k, !!fine),
          cap = fine ? Math.min(n, 90) : n;
        g.setAttribute(
          "aP",
          new T.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(
            T.DynamicDrawUsage,
          ),
        );
        g.setAttribute(
          "aQ",
          new T.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(
            T.DynamicDrawUsage,
          ),
        );
        const m = new T.InstancedMesh(g, mat, cap);
        m.instanceMatrix.setUsage(T.DynamicDrawUsage);
        m.frustumCulled = false;
        m.castShadow = !!fine;
        m.receiveShadow = true;
        m.name = "traffic";
        m.userData.noMirror = true;
        m.count = 0;
        scene.add(m);
        sets[k + fine] = m;
      });
    });
    const rot = [
        new T.Matrix4().makeRotationY(-Math.PI / 2),
        new T.Matrix4().makeRotationY(Math.PI / 2),
      ],
      fw = new T.Vector3();
    seed = keep;
    /** `gone` is how far behind the camera a road may be before its cars are left out. */
    return (t, gone) => {
      let any = false;
      for (const r of roads) {
        const ahead = r.s + camera.position.z;
        r.on = ahead > -gone && ahead < 260;
        any ||= r.on;
      }
      Object.values(sets).forEach((m) => {
        m.count = 0;
        m.visible = any;
      });
      if (!any) return;
      camera.getWorldDirection(fw);
      const e = camera.position;
      for (const c of list) {
        if (!c.road.on) continue;
        const { span, shift } = c.road,
          x = (((c.at + t * c.v) % span) - span / 2) * c.dir,
          z = shift ? c.z - shift(x) * c.dir : c.z,
          dx = x - e.x,
          dz = z - e.z,
          d = Math.hypot(dx, dz),
          front = dx * fw.x + dz * fw.z;
        if (front < -9 || front < d * 0.42 - 9 || d > c.road.show) continue;
        let m = sets[c.kind + (d < (c.road.fine || 85) ? 1 : 0)];
        if (m.count >= m.instanceMatrix.count) m = sets[c.kind + 0];
        const i = m.count++,
          M4 = rot[c.dir > 0 ? 0 : 1];
        M4.elements[12] = x;
        M4.elements[13] = 0.41 + (c.up ? c.road.rise(x) : 0);
        M4.elements[14] = z;
        M4.toArray(m.instanceMatrix.array, i * 16);
        const a = m.geometry.attributes.aP.array,
          b = m.geometry.attributes.aQ.array,
          q = c.taxi ? 1 : -1;
        a[i * 3] = c.c1.r;
        a[i * 3 + 1] = c.c1.g;
        a[i * 3 + 2] = c.c1.b;
        b[i * 3] = c.c2.r * q;
        b[i * 3 + 1] = c.c2.g * q;
        b[i * 3 + 2] = c.c2.b * q;
      }
      Object.values(sets).forEach((m) => {
        m.visible = m.count > 0;
        if (m.count) {
          m.instanceMatrix.needsUpdate = true;
          m.geometry.attributes.aP.needsUpdate = true;
          m.geometry.attributes.aQ.needsUpdate = true;
        }
      });
    };
  })();
  for (let i = 0; i < 24; i++) R(); // the old traffic drew this many numbers; the rest of the scene stays as it was
  const vnear = (s) => 0.5 + 0.5 * Math.sin(s * 0.21) * Math.sin(s * 0.047 + 1);
  const extra = (() => {
    const keep = seed;
    seed = 90210;
    // blades of grass that stay around the viewer; each clump keeps its own spot on the lawn
    const N = 17000,
      B = 7,
      pos = [],
      idx = [],
      g = new T.InstancedBufferGeometry();
    for (let b = 0; b < B; b++) {
      const a = rr(0, 6.28),
        d = Math.sqrt(R()) * 0.1,
        x = Math.cos(a) * d,
        z = Math.sin(a) * d,
        f = rr(0, 6.28),
        w = rr(0.0035, 0.006),
        h = rr(0.55, 1),
        l = rr(0.015, 0.06),
        c = Math.cos(f),
        n = Math.sin(f),
        i = pos.length / 3;
      [
        [-w, 0, 0],
        [w, 0, 0],
        [-w * 0.8, 0.55 * h, l * 0.35],
        [w * 0.8, 0.55 * h, l * 0.35],
        [0, h, l],
      ].forEach(([u, y, v]) =>
        pos.push(x + u * c + v * n, y, z - u * n + v * c),
      );
      idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2, i + 2, i + 3, i + 4);
    }
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute(
      "normal",
      new T.Float32BufferAttribute(
        pos.map((_, i) => (i % 3 === 1 ? 1 : 0)),
        3,
      ),
    );
    g.setIndex(idx);
    g.setAttribute(
      "aO",
      new T.InstancedBufferAttribute(
        Float32Array.from(
          { length: N * 4 },
          (_, i) => [R() * 26, R() * 30, R() * 6.28, 0.6 + R() * 0.8][i % 4],
        ),
        4,
      ),
    );
    g.instanceCount = N;
    const uEye = { value: new T.Vector3() },
      blade = new T.Mesh(
        g,
        std(
          { roughness: 1, side: T.DoubleSide },
          {
            key: "blade",
            env: 0.8,
            uniforms: { uEye },
            vhead: `attribute vec4 aO;uniform vec3 uEye;varying vec3 vB;float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}`,
            vbegin: `{vec2 TT=vec2(26.,30.);vec2 c=aO.xy+TT*floor((uEye.xz-aO.xy)/TT+.5);float ax=abs(c.x),m=step(3.03,ax)*step(205.5,-c.y)*step(-c.y,351.);${LEFT_MASK}${BRANCH_MASK}${CROSS_MASK}vec2 e=abs(c-uEye.xz)/TT*2.;m*=smoothstep(1.,.72,max(e.x,e.y));float bare=smoothstep(.66,.8,vn(c*.16+9.)*.7+vn(c*1.4)*.3),w=vn(c*.7)*.6+vn(c*2.3)*.4;float h=aO.w*(.035+.075*w)*(1.-.85*bare)*(1.+.7*smoothstep(3.7,3.05,ax))*m;float C=cos(aO.z),S=sin(aO.z);vec3 p=vec3(position.x*C+position.z*S,position.y,position.z*C-position.x*S);p.xz*=m;float wd=sin(uTime*1.7+c.x*.8+c.y*.45)*.5+sin(uTime*2.9+c.x*2.1)*.25;transformed=vec3(c.x+p.x+wd*.02*p.y*p.y,.345+p.y*h,c.y+p.z);vB=vec3(position.y,hs(c),w);}`,
            fhead: "varying vec3 vB;",
            color:
              "diffuseColor.rgb=mix(vec3(.062,.098,.022),mix(vec3(.13,.205,.045),vec3(.23,.255,.085),vB.y*.65+.35*vB.z),smoothstep(0.,1.,vB.x));",
            light:
              "{vec3 V=normalize(cameraPosition-vGW);float th=pow(max(0.,dot(-V,uSunD)*.5+.5),3.);reflectedLight.directSpecular*=.1;reflectedLight.indirectDiffuse+=material.diffuseColor*vec3(1.1,1.2,.5)*uSunC*th*.14*vB.x;}",
          },
        ),
      );
    blade.frustumCulled = false;
    blade.receiveShadow = true;
    blade.userData.noMirror = true;
    scene.add(blade);
    // fallen leaves, thick along the kerbs and thin where people run
    const leafG = new T.BufferGeometry();
    leafG.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        [0, 0.004, -0.5, 0.26, 0.05, 0, 0, 0.012, 0.5, -0.26, 0.05, 0],
        3,
      ),
    );
    leafG.setAttribute(
      "uv",
      new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2),
    );
    leafG.setIndex([0, 2, 1, 0, 3, 2]);
    leafG.computeVertexNormals();
    pool("litter", leafG, std({ roughness: 0.9, side: T.DoubleSide }), {
      block: 30,
      noMirror: true,
    });
    const DRY = [
      "#8a6a34",
      "#a8873f",
      "#6b4a26",
      "#b89a4a",
      "#7d8040",
      "#94552a",
    ].map((c) => new T.Color(c));
    for (let i = 0; i < 5200; i++) {
      const s = rr(S0, 372),
        track = s > T0 - 4,
        q = R() < 0.5 ? -1 : 1,
        e = R() ** 2.4,
        l = track
          ? q * (3.6 - e * 3.4)
          : s < B1 - 8
            ? q > 0
              ? 2.22 - e * 2.6
              : -2.52 + e * 2.6
            : q * (half(s) - 0.15 - e * 2),
        z = rr(0.045, 0.1),
        open = Math.abs(s - XW) < 26 && R() < 0.7;
      if (open || vnear(s) < 0.35) continue;
      put(
        "litter",
        track && Math.abs(l) > 2.88
          ? M(s, l, 0.37, { ry: rr(0, 6.28), sx: z, sy: z, sz: z })
          : D(s, l, 0.004, { ry: rr(0, 6.28), sx: z, sy: z, sz: z }),
        pick(DRY),
      );
    }
    // benches, bins and the park sign
    const wood = std({ map: tex.rain_w, color: 0xd9b48a, roughness: 0.75 }),
      slats = [];
    for (let i = 0; i < 5; i++)
      slats.push(box(1.7, 0.035, 0.075, 0, 0.45, -0.17 + i * 0.09, 2));
    for (let i = 0; i < 3; i++)
      slats.push(box(1.7, 0.075, 0.03, 0, 0.6 + i * 0.1, -0.26 - i * 0.025, 2));
    pool("benchW", join(slats), wood, { cast: true });
    pool(
      "benchF",
      join(
        [-0.7, 0.7].flatMap((x) => [
          box(0.05, 0.43, 0.05, x, 0.215, 0.17),
          box(0.05, 0.43, 0.05, x, 0.215, -0.19),
          box(0.05, 0.04, 0.44, x, 0.42, -0.01),
          box(0.05, 0.42, 0.04, x, 0.64, -0.24),
          box(0.05, 0.03, 0.4, x, 0.63, 0.0),
        ]),
      ),
      steelDark,
      { cast: true },
    );
    [
      [222, 1],
      [238, 1],
      [252, -1],
      [276, 1],
      [300, 1],
      [316, -1],
      [333, 1],
    ].forEach(([s, q]) => {
      const m = W(q * 4.35, 0.35, -s, { ry: (-q * Math.PI) / 2 });
      put("benchW", m);
      put("benchF", m);
    });
    pool(
      "bin",
      join([
        cyl(0.23, 0.72, 20, 0, 0.42, 0),
        cyl(0.25, 0.05, 20, 0, 0.8, 0),
        cyl(0.2, 0.06, 20, 0, 0.03, 0),
      ]),
      std({ roughness: 0.5 }),
      { cast: true },
    );
    [
      [240.4, 1],
      [301.9, 1],
      [318, -1],
    ].forEach(([s, q]) =>
      ["#2f6b3c", "#c79a1e", "#2d5f96"].forEach((c, i) =>
        put("bin", W(q * 4.4, 0.35, -s - i * 0.58), new T.Color(c)),
      ),
    );
    {
      const c = document.createElement("canvas");
      c.width = 768;
      c.height = 384;
      const x = c.getContext("2d");
      x.fillStyle = "#1d4a38";
      x.fillRect(0, 0, 768, 384);
      x.fillStyle = "#e9efe6";
      x.font = "600 92px Anuphan, 'Sukhumvit Set', Thonburi, sans-serif";
      x.fillText("สวนเบญจกิติ", 48, 150);
      x.font = "500 50px Anuphan, system-ui, sans-serif";
      x.fillText("Benjakitti Forest Park", 50, 232);
      x.fillStyle = "#ff9a4d";
      x.fillRect(50, 280, 120, 8);
      const t = new T.CanvasTexture(c);
      t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = 8;
      const p = new T.PlaneGeometry(2, 1).translate(0, 1.35, 0.045);
      pool("sign", p, std({ map: t, roughness: 0.55 }));
      pool(
        "signB",
        join([
          box(2.06, 1.06, 0.08, 0, 1.35, 0),
          box(0.09, 1.5, 0.07, -0.8, 0.45, 0),
          box(0.09, 1.5, 0.07, 0.8, 0.45, 0),
        ]),
        steelDark,
        { cast: true },
      );
      const m = W(4.9, 0.35, -219.5, { ry: -0.32 });
      put("sign", m);
      put("signB", m);
    }
    buildBranchPath({
      tex,
      std,
      pool,
      put,
      plain,
      W,
      join,
      bar,
      steelDark,
      extra: [crossPath()], // the footpath over the second crossing, in the same concrete
    });
    // beside the crossing, as in the photographs: young trees on stakes, a loose line of shrubs, and trees of middle height
    // close to the track. Their random numbers are put back afterwards, so nothing built later moves.
    {
      const keep = seed;
      seed = 2611;
      CROSSING.young.forEach(([x, z]) => {
        const ry = rr(0, 6.28);
        tree("small", W(x, 0.35, z, { ry, sx: 1.4, sy: 2.7, sz: 1.4 }));
        put("stake", W(x, 0.35, z, { ry }));
      });
      CROSSING.shrubs.forEach(([x, z]) => {
        const h = rr(0.8, 1.25);
        tree(
          "small",
          W(x, 0.3, z, {
            ry: rr(0, 6.28),
            sx: h * rr(1.2, 1.6),
            sy: h,
            sz: h * rr(1.2, 1.6),
          }),
        );
      });
      CROSSING.trees.forEach(([x, z, h]) =>
        tree(
          "rain",
          W(x, 0.35, z, {
            ry: rr(0, 6.28),
            rz: (x < 0 ? -1 : 1) * rr(0.04, 0.1), // leaning a little over the track
            sx: h * 0.7,
            sy: h,
            sz: h * 0.7,
          }),
        ),
      );
      seed = keep;
    }
    // egrets wade in the shallows, and a few birds cross the sky by day
    const oval = (x, y, z, a, b, c, rx = 0) =>
      new T.SphereGeometry(1, 14, 10)
        .scale(a, b, c)
        .rotateX(rx)
        .translate(x, y, z)
        .toNonIndexed();
    pool(
      "egret",
      join(
        [
          oval(0, 0.44, 0, 0.075, 0.085, 0.19, 0.25),
          oval(0, 0.41, 0.2, 0.035, 0.03, 0.09, 0.5),
          bar([0, 0.48, -0.15], [0, 0.63, -0.22], 0.034),
          bar([0, 0.62, -0.22], [0, 0.76, -0.16], 0.028),
          oval(0, 0.785, -0.185, 0.024, 0.026, 0.045),
        ].map((q) => {
          q.deleteAttribute("uv");
          return q.index ? q.toNonIndexed() : q;
        }),
      ),
      std({ color: 0xf1f1ea, roughness: 0.8 }),
      { cast: true },
    );
    pool(
      "egretD",
      join([
        bar([0, 0.785, -0.22], [0, 0.775, -0.33], 0.012),
        bar([0.03, 0.38, 0], [0.03, 0, 0.01], 0.011),
        bar([-0.03, 0.38, 0], [-0.03, 0, -0.03], 0.011),
      ]),
      std({ color: 0x24211a, roughness: 0.6 }),
      { cast: true },
    );
    let n = 0;
    spots.forEach(([x, z, r]) => {
      const lat = Math.abs(x - px(-z));
      if (n < 11 && lat < 30 && lat > r + 3 && R() < 0.42) {
        n++;
        const a = rr(0, 6.28),
          m = W(x + Math.cos(a) * r * 1.04, -0.05, z + Math.sin(a) * r * 1.04, {
            ry: rr(0, 6.28),
            sx: 1.15,
            sy: 1.15,
            sz: 1.15,
          });
        put("egret", m);
        put("egretD", m);
      }
    });
    const wing = new T.InstancedBufferGeometry();
    wing.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        [
          0, 0, -0.24, 0, 0, 0.26, 0.34, 0, -0.06, 0.34, 0, 0.1, 0.78, 0, 0.12,
          -0.34, 0, -0.06, -0.34, 0, 0.1, -0.78, 0, 0.12,
        ],
        3,
      ),
    );
    wing.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3, 0, 1, 5, 1, 6, 5, 5, 6, 7]);
    wing.setAttribute(
      "aO",
      new T.InstancedBufferAttribute(
        Float32Array.from({ length: 64 }, (_, i) =>
          i % 4 === 0 ? Math.floor(i / 28) : R(),
        ),
        4,
      ),
    );
    wing.instanceCount = 16;
    const birds = new T.Mesh(
      wing,
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: { ...shared, uAt: uEye },
        vertexShader:
          "attribute vec4 aO;uniform float uTime,uNight;uniform vec3 uAt;void main(){float a=uTime*(.05+.02*aO.x)+aO.x*2.4+aO.y*.16,r=60.+26.*aO.x+aO.z*7.;float f=sin(uTime*(8.+aO.w*2.)+aO.y*40.)*step(.25,fract(uTime*.13+aO.y));vec3 p=position;p.y+=abs(p.x)*f*.75;p.x*=1.-.2*abs(f);float C=cos(-a),S=sin(-a);p=vec3(p.x*C+p.z*S,p.y,p.z*C-p.x*S)*.85;vec3 c=vec3(floor(uAt.x/80.+.5)*80.+cos(a)*r,26.+aO.x*9.+aO.z*4.+aO.w*2.,floor(uAt.z/120.+.5)*120.-70.+sin(a)*r);gl_Position=projectionMatrix*viewMatrix*vec4(c+p*(1.-uNight),1.);}",
        fragmentShader:
          "uniform vec3 uFog;void main(){gl_FragColor=vec4(mix(vec3(.05,.052,.06),uFog,.12),1.);}",
      }),
    );
    birds.frustumCulled = false;
    scene.add(birds);
    seed = keep;
    return { blade, birds, uEye };
  })();
  await tick(0.77);
  old = false;
  taken.splice(0, Infinity, ...taken.filter((t) => -t[1] > FROM)); // free the ground of what was left out
  const reseed = (n) => ([n, seed] = [seed, n])[0];
  const front = buildFront({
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
  });
  const lakeside = buildLake({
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
  });
  flush();
  await tick(0.8);

  // ---- water: a mirror of everything above it, broken by small ripples
  const mirror = { tex: { value: null }, mat: { value: new T.Matrix4() } };
  const water = new T.Mesh(
    flat(-150, 150, LAND + 3, 712, 0, 1),
    std(
      { color: 0x1d2a20, roughness: 0.4 },
      {
        key: "water",
        env: 0,
        uniforms: { uMirror: mirror.tex, uMirrorM: mirror.mat },
        vhead: "uniform mat4 uMirrorM;varying vec4 vMir;",
        vbody: "vMir=uMirrorM*vec4(vGW,1.);",
        fhead: "uniform sampler2D uMirror;varying vec4 vMir;",
        color:
          "float weed=smoothstep(.56,.7,vns(vGW.xz*.17)*.55+vns(vGW.xz*.6)*.3+vns(vGW.xz*3.)*.15)*(vGW.z>0.?.25:1.-ss(470.,500.,-vGW.z));diffuseColor.rgb=mix(diffuseColor.rgb*.55,vec3(.1,.15,.035)*(.6+.8*vns(vGW.xz*14.)),weed*.85);",
        frag: (f) =>
          f.replace(
            "#include <opaque_fragment>",
            `{vec3 V=cameraPosition-vGW;float dist=length(V);V/=dist;float t=uTime*.55;vec2 w=vGW.xz;vec2 rip=vec2(vns(w*1.7+t)-vns(w*1.7+vec2(5.2,1.3)-t*.8),vns(w*1.5+vec2(9.,3.)+t*.7)-vns(w*1.6-t));rip+=.5*vec2(vns(w*5.+t*2.)-.5,vns(w*5.3-t*1.7)-.5);float wind=.35+.65*smoothstep(.35,.7,vns(w*.05+t*.05));vec2 uv=vMir.xy/vMir.w+rip*vec2(.012,.03)*wind;
      vec3 rf=vec3(0.);for(int i=-2;i<3;i++)rf+=textureLod(uMirror,clamp(uv+vec2(0.,float(i)*.0035*wind),.001,.999),clamp(dist*.012,0.,1.6)).rgb;rf/=5.;float fr=.03+.97*pow(1.-max(0.,V.y),4.2);outgoingLight=outgoingLight*(1.-fr)+min(rf,vec3(8.))*mix(fr,fr*.25,weed)*.92;}
      #include <opaque_fragment>`,
          ),
      },
    ),
  );
  water.receiveShadow = true;
  scene.add(water);
  const pond = new T.Mesh(flat(...FRONT_POND, 0, 1), water.material);
  pond.receiveShadow = true;
  scene.add(pond);

  // ---- people
  const loader = new GLTFLoader(),
    clips = {};
  [
    "run",
    "idle",
    "w_run1",
    "w_run2",
    "w_stretch",
    "m_run1",
    "m_run2",
    "m_walk1",
    "m_walk2",
  ].forEach((n) => {
    const c = T.AnimationClip.parse(
      JSON.parse(new TextDecoder().decode(bytes(A[n + ".json"]))),
    );
    c.tracks.forEach((t) => {
      if (/Bip01\.position/.test(t.name))
        for (let i = 0; i < t.values.length; i += 3) {
          t.values[i] = 0;
          t.values[i + 2] = 0;
        }
    });
    c.tracks = c.tracks.filter((t) => !/MotionExtraction/.test(t.name));
    clips[n] = c;
  });
  const hair = sway(new T.Vector4()); // the runner's
  const body = async (n, maps) => {
    const g = (await loader.parseAsync(bytes(A[n + ".glb"]).buffer, "")).scene;
    g.traverse((o) => {
      if (!o.isMesh) return;
      o.frustumCulled = false;
      o.castShadow = o.receiveShadow = true;
      const nm = o.material.name;
      const worn = {
        run_hair: () => ({
          map: tex.run_hair,
          alphaTest: 0.35,
          side: T.DoubleSide,
          vertexColors: true,
          roughness: 0.62,
        }),
        run_rim: () => ({ color: 0xb9ad96, metalness: 1, roughness: 0.24 }),
        run_lens: () => ({
          color: 0x4d7fd0,
          transparent: true,
          opacity: 0.08,
          roughness: 0.3,
          side: T.DoubleSide,
          depthWrite: false,
        }),
        run_shoe: () => ({
          map: tex.run_shoe,
          roughness: 0.74,
          side: T.DoubleSide,
        }),
        run_metal: () => ({ color: 0xb9b4ab, metalness: 0.9, roughness: 0.36 }),
        run_band: () => ({ color: 0xff6a13, roughness: 0.82 }),
        run_screen: () => ({
          map: tex.run_watch,
          emissive: 0xffffff,
          emissiveMap: tex.run_watch,
          emissiveIntensity: 0.5,
          roughness: 0.12,
        }),
        run_chain: () => ({ color: 0xe4e8ea, metalness: 1, roughness: 0.26 }),
      }[nm];
      if (worn) {
        o.material =
          nm === "run_hair"
            ? std(worn(), { ...SHORT, uniforms: hair.uniforms })
            : std(worn());
        o.castShadow = /hair|shoe|metal|band/.test(nm);
        return;
      }
      o.material = std(
        /opacity/.test(nm)
          ? { map: maps.o, alphaTest: 0.4, side: T.DoubleSide, roughness: 0.8 }
          : /head/.test(nm)
            ? { map: maps.h, roughness: 0.6 }
            : { map: maps.b, normalMap: maps.n || null, roughness: 0.7 },
      );
    });
    const wrap = new T.Group();
    wrap.add(g);
    const hgt = new T.Box3().setFromObject(g).getSize(new T.Vector3()).y;
    g.scale.setScalar(1.78 / hgt);
    return wrap;
  };
  tex.run_hair.wrapS = T.RepeatWrapping;
  tex.run_hair.needsUpdate = true;
  const runner = await body("runner", {
    b: tex.run_body,
    h: tex.run_head,
    n: tex.run_bodyn,
  });
  scene.add(runner);
  const mix = new T.AnimationMixer(runner),
    aRun = mix.clipAction(clips.run),
    aIdle = mix.clipAction(clips.idle);
  aRun.play();
  aIdle.play();
  // The crowd: two Rocketbox sports bodies, a woman and a man, each with three Asian heads, and a kit painted by the shader from the rest pose.
  // Each look has its own hair, cut and way of moving; colours, height and pace change from person to person.
  const KIT = `uniform vec3 uTop,uBot,uShoe;uniform vec4 uCut;uniform float uSkinL;varying vec3 vKit;
#ifdef MESSI
uniform vec3 uTop2,uSleeve,uSock,uBand,uText;uniform float uStripe;uniform sampler2D uNum;
#endif
float kS(float e,float x){float w=max(fwidth(x),.05);return smoothstep(e-w,e+w,x);}
vec3 kit(vec3 c){vec3 p=vKit;float ax=abs(p.x),z=p.z,fr=step(p.y,3.);
  vec2 q=vec2(ax,z)-vec2(17.2,138.),d=normalize(vec2(18.7,-17.));float t=dot(q,d)/25.4,off=length(q-d*dot(q,d));
  float arm=max(step(.02,t)*step(off,7.5),step(26.,ax));
  float L=dot(c,vec3(.3,.59,.11)),k=clamp(L/uSkinL,.55,1.3);
  // top
  float top=0.,st=uCut.x;
  if(st>2.5){float nh=pow(ax/7.5,2.)+pow((z-146.)/mix(3.6,6.5,fr),2.);top=(1.-arm)*kS(94.,z)*kS(1.,nh)+arm*(1.-kS(.42,t))*step(.02,t);}
  else if(st>1.5){float nh=pow(ax/9.,2.)+pow((z-147.)/mix(9.,13.,fr),2.);top=(1.-arm)*kS(94.,z)*kS(1.,nh)*(1.-kS(130.,z)*kS(11.5,ax));}
  else{float band=kS(96.,z)*(1.-kS(130.,z));float nf=pow(ax/8.5,2.)+pow((z-147.)/19.,2.),cx=mix(3.,10.,smoothstep(126.,143.,z));
    float up=mix(1.-kS(2.3,abs(ax-cx))+(1.-kS(3.4,ax))*(1.-kS(134.,z)),kS(1.,nf)*(1.-kS(10.5,ax)),fr);top=(1.-arm)*max(band,kS(130.,z)*clamp(up,0.,1.));}
  // bottoms, shoes, socks
  float bot=(1.-arm)*(1.-kS(99.,z))*kS(uCut.y,z),wb=bot*kS(96.,z),hem=bot*(1.-kS(uCut.y+1.,z));
  float shoe=(1.-arm)*(1.-kS(8.5,z)),sole=shoe*(1.-kS(1.8,z)),sock=(1.-arm)*uCut.z*kS(8.5,z)*(1.-kS(11.5,z));
  float stripe=uCut.w*bot*(1.-kS(1.1,abs(ax-mix(15.5,13.,smoothstep(70.,99.,z)))))*step(uCut.y+2.,z);
  vec3 topC=uTop;
#ifdef MESSI
  topC=mix(mix(uTop,uTop2,step(.5,fract(p.x/uStripe+.5))),uSleeve,arm);
#endif
  vec3 o=c;
  o=mix(o,uBot*k*(1.-.25*wb-.2*hem),bot);o=mix(o,vec3(.92)*k,stripe);
  float over=st>1.5?kS(94.,z):1.;o=mix(o,topC*k*(st<1.5?1.-.3*kS(116.5,z)*(1.-kS(118.6,z)):1.),top*max(over,1.-bot));
  o=mix(o,vec3(.9)*k,sock);
#ifdef MESSI
  float ls=(1.-arm)*kS(8.5,z)*(1.-kS(46.,z));o=mix(o,mix(uSock,uBand,kS(38.,z)*(1.-kS(42.,z)))*k,ls);
  float sh=top*(1.-arm);vec2 bu=vec2(.5-p.x/26.,(142.-z)/34.),fu=vec2(.5+p.x/11.,.28+(131.-z)/10.*.72);
  float tb=(1.-fr)*step(0.,bu.x)*step(bu.x,1.)*step(0.,bu.y)*step(bu.y,1.)*texture2D(uNum,bu).a;
  float tf=fr*step(0.,fu.x)*step(fu.x,1.)*step(.28,fu.y)*step(fu.y,1.)*texture2D(uNum,fu).a;
  o=mix(o,uText*k,sh*max(tb,tf));
#endif
  o=mix(o,mix(uShoe*k*.95,vec3(.86),sole),shoe);return o;}`;
  // top: 1 sports bra down to the waist, 2 tank, 3 tee. hem: height of the leg opening in cm (74 shorts, 30 three-quarter, 11 full length)
  // s: which body (w women, m men); n: which of its three heads; many: how many people wear the look
  const LOOKS = [
    {
      s: "w",
      n: 1,
      many: 2,
      top: 1,
      hem: 74,
      socks: 1,
      stripe: 1,
      go: ["w_run1", "w_run2"],
    },
    {
      s: "w",
      n: 2,
      many: 2,
      top: 1,
      hem: 11,
      socks: 0,
      stripe: 0,
      go: ["w_run2", "w_run1"],
    },
    {
      s: "w",
      n: 3,
      many: 2,
      top: 2,
      hem: 30,
      socks: 1,
      stripe: 0,
      go: ["w_stretch"],
    },
    {
      s: "m",
      n: 1,
      many: 3,
      top: 2,
      hem: 70,
      socks: 1,
      stripe: 1,
      go: ["m_run1", "m_run2"],
    },
    {
      s: "m",
      n: 2,
      many: 2,
      top: 3,
      hem: 70,
      socks: 1,
      stripe: 0,
      go: ["m_run2", "m_run1"],
    },
    {
      s: "m",
      n: 3,
      many: 2,
      top: 3,
      hem: 11,
      socks: 0,
      stripe: 1,
      go: ["m_run1", "m_run2"],
    },
    {
      s: "m",
      n: 2,
      many: 2,
      top: 3,
      hem: 11,
      socks: 0,
      stripe: 0,
      go: ["m_walk1", "m_walk2"],
    },
  ];
  const TOPS = [
      0xe8336b, 0x2aa6a0, 0xf4f1ea, 0x8fb8de, 0xc9a2e6, 0xff8a3d, 0x1f2430,
      0xf2c94c, 0x7bc67e, 0x3b5bdb,
    ],
    BOTS = [
      0x1d2128, 0x24262c, 0x2b4a7a, 0x3a3d45, 0x4a3b5c, 0x5b6470, 0x1e3a34,
    ],
    SHOES = [
      0xf2f2f2, 0xff7a3d, 0x3b82f6, 0xe9e9e9, 0x111111, 0xd6f74a, 0xf06292,
    ];
  // each body's mean skin brightness, so a kit keeps its colour on any skin; and its height in metres
  const SETS = {
    w: { glb: "women.glb", skin: 0.4516, tall: 1.68 },
    m: { glb: "men.glb", skin: 0.3673, tall: 1.78 },
  };
  for (const [k, S] of Object.entries(SETS)) {
    S.g = (await loader.parseAsync(bytes(A[S.glb]).buffer, "")).scene;
    S.h = new T.Box3().setFromObject(S.g).getSize(new T.Vector3()).y;
    S.key = "kit" + k;
  }
  buildResting({ SETS, tex, std, scene, seats: lakeside.seats, tops: TOPS });
  const looks = LOOKS.map((L) => {
    const g = cloneRig(SETS[L.s].g),
      drop = [];
    g.traverse((o) => {
      if (o.isMesh && /\d$/.test(o.name) && +o.name.slice(-1) !== L.n)
        drop.push(o);
    });
    drop.forEach((o) => o.removeFromParent());
    return g;
  });
  const tails = []; // every ponytail in the crowd
  const dress = (g, L) => {
    const tail =
      L.s === "w" && Object.assign(sway(new T.Vector4()), { g, pace: pacer() });
    if (tail) {
      tails.push(tail);
      g.userData.tail = tail;
    }
    const S = SETS[L.s],
      // men carry their kit coordinates in _kit: their vertices placed on the women's bones
      kit = {
        key: S.key,
        vhead:
          (L.s === "m" ? "attribute vec3 _kit;" : "") + "varying vec3 vKit;",
        vbegin: L.s === "m" ? "vKit=_kit;" : "vKit=position;",
        fhead: KIT,
        color: "diffuseColor.rgb=kit(diffuseColor.rgb);",
        uniforms: {
          uTop: { value: new T.Color(pick(TOPS)) },
          uBot: { value: new T.Color(pick(BOTS)) },
          uShoe: { value: new T.Color(pick(SHOES)) },
          uCut: { value: new T.Vector4(L.top, L.hem, L.socks, L.stripe) },
          uSkinL: { value: S.skin },
        },
      };
    g.traverse((o) => {
      if (!o.isMesh) return;
      o.frustumCulled = false;
      o.castShadow = o.receiveShadow = true;
      o.material = /body/.test(o.name)
        ? std({ map: tex[L.s + "_body"], roughness: 0.72 }, kit)
        : /neck/.test(o.name)
          ? std({ map: tex[L.s + "_neck"], roughness: 0.72 }, kit)
          : /head/.test(o.name)
            ? std({ map: tex[L.s + "_h" + L.n], roughness: 0.6 })
            : std(
                {
                  map: tex[L.s + "_o" + L.n],
                  alphaTest: 0.6,
                  side: T.DoubleSide,
                  roughness: 0.8,
                },
                tail ? { ...TAIL, uniforms: tail.uniforms } : undefined,
              );
    });
  };
  const crowd = [];
  const AHEAD = 110,
    BACK = 40;
  // everyone in a random order where no two neighbours share a look, the first and last included: the crowd goes round in a loop
  const deck = LOOKS.flatMap((L, i) => Array(L.many).fill(i)),
    PEOPLE = deck.length;
  let order = deck;
  for (let tries = 0; tries < 400; tries++) {
    order = deck
      .map((v) => [R(), v])
      .sort((a, b) => a[0] - b[0])
      .map((p) => p[1]);
    if (order.every((v, i) => v !== order[(i + 1) % PEOPLE])) break;
  }
  for (let i = 0; i < PEOPLE; i++) {
    const L = LOOKS[order[i]],
      clip = pick(L.go),
      kind = /run/.test(clip) ? "run" : /walk/.test(clip) ? "walk" : "idle",
      g = new T.Group(),
      body = cloneRig(looks[order[i]]),
      S = SETS[L.s];
    dress(body, L);
    body.scale.setScalar((S.tall / S.h) * rr(0.92, 1));
    g.add(body);
    const v =
        kind === "run" ? rr(2.4, 3.1) : kind === "walk" ? rr(1.2, 1.4) : 0,
      m = new T.AnimationMixer(body),
      a = m.clipAction(clips[clip]);
    a.timeScale = v ? v / (kind === "run" ? 2.75 : 1.3) : rr(0.9, 1.1);
    a.play();
    if (body.userData.tail) body.userData.tail.a = a;
    a.time = R() * a.getClip().duration;
    const dir = i % 3 ? 1 : -1;
    g.visible = false;
    g.rotation.order = "YXZ";
    scene.add(g);
    const side = i % 8 === 4 ? -1 : 1,
      lane = dir > 0 ? rr(0.95, 1.6) : rr(-1.95, -1.65);
    crowd.push({
      g,
      m,
      a,
      kind,
      look: order[i],
      q: ((i + 0.5) / PEOPLE) * (AHEAD + BACK) - BACK + rr(-2, 2),
      lat: lane,
      lane,
      side,
      slip: 0,
      dir,
      v,
      turn: rr(0.7, 1.7),
      yaw: null,
      // on the Benjakitti track the walkers keep to the other lane, against its flow, as people do there
      contra: kind === "walk",
    });
  }
  // Messi, now and then: one rig, so there is never more than one of him, and his kit changes only while he is away.
  // Plain stripes, number and name; no club crests, sponsors or maker's marks.
  const MESSI_KITS = [
    {
      top: 0x1d4596,
      top2: 0xa50044,
      sleeve: 0x16234f,
      bot: 0x16234f,
      sock: 0x16234f,
      band: 0xa50044,
      text: 0xf2c230,
      shoe: 0xff6a2a,
      stripe: 9,
    },
    {
      top: 0x7db3e0,
      top2: 0xf4f6f8,
      sleeve: 0xf4f6f8,
      bot: 0x121212,
      sock: 0xf4f6f8,
      band: 0x7db3e0,
      text: 0x121212,
      shoe: 0xe8c66a,
      stripe: 7.5,
    },
  ];
  const shirt = document.createElement("canvas");
  shirt.width = shirt.height = 512;
  {
    const g = shirt.getContext("2d");
    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "bold 96px Arial, Helvetica, sans-serif";
    g.fillText("MESSI", 256, 66);
    g.font = "bold 340px Arial, Helvetica, sans-serif";
    g.fillText("10", 256, 336);
  }
  const shirtTex = new T.CanvasTexture(shirt);
  shirtTex.flipY = false;
  const mu = {
    uTop: { value: new T.Color() },
    uTop2: { value: new T.Color() },
    uSleeve: { value: new T.Color() },
    uBot: { value: new T.Color() },
    uSock: { value: new T.Color() },
    uBand: { value: new T.Color() },
    uText: { value: new T.Color() },
    uShoe: { value: new T.Color() },
    uStripe: { value: 9 },
    uNum: { value: shirtTex },
    uCut: { value: new T.Vector4(3, 70, 0, 0) },
    uSkinL: { value: SETS.m.skin },
  };
  const wear = (K) => {
    for (const n of [
      "top",
      "top2",
      "sleeve",
      "bot",
      "sock",
      "band",
      "text",
      "shoe",
    ])
      mu["u" + n[0].toUpperCase() + n.slice(1)].value.set(K[n]);
    mu.uStripe.value = K.stripe;
  };
  {
    const body = cloneRig(SETS.m.g),
      drop = [],
      kit = {
        key: "messi",
        vhead: "attribute vec3 _kit;varying vec3 vKit;",
        vbegin: "vKit=_kit;",
        fhead: "\n#define MESSI\n" + KIT,
        color: "diffuseColor.rgb=kit(diffuseColor.rgb);",
        uniforms: mu,
      };
    body.traverse((o) => {
      if (o.isMesh && /\d$/.test(o.name) && +o.name.slice(-1) !== 4)
        drop.push(o);
    });
    drop.forEach((o) => o.removeFromParent());
    body.traverse((o) => {
      if (!o.isMesh) return;
      o.frustumCulled = false;
      o.castShadow = o.receiveShadow = true;
      o.material = /head/.test(o.name)
        ? std({ map: tex.m_h4, roughness: 0.6 })
        : std(
            {
              map: tex[/neck/.test(o.name) ? "m_neck" : "m_body"],
              roughness: 0.72,
            },
            kit,
          );
    });
    body.scale.setScalar(1.7 / SETS.m.h);
    const g = new T.Group();
    g.add(body);
    g.visible = false;
    g.rotation.order = "YXZ";
    scene.add(g);
    const m = new T.AnimationMixer(body),
      a = m.clipAction(clips.m_run1);
    a.play();
    wear(MESSI_KITS[0]);
    crowd.push({
      g,
      m,
      a,
      kind: "run",
      x: true,
      live: false,
      wait: 40 + Math.random() * 50,
      q: -100,
      lat: 0.5,
      lane: 0.5,
      side: 1,
      slip: 0,
      dir: 1,
      v: 4.6,
      turn: 1,
      yaw: null,
    });
  }
  const star = crowd.find((k) => k.x);
  const arrivals = buildArrivals({ crowd, clips, LOOKS, lakeside, camera });
  // the water monitors: built last, so the kits of everyone above keep their colours
  const mon = buildMonitors({
    scene,
    std,
    cloneRig,
    looks,
    dress,
    LOOKS,
    SETS,
    clips,
  });
  // runners who turn off into the side path at the zebra crossing, or come out of it: built after the lizards for the same reason
  const branch = buildBranchRunners({
    scene,
    cloneRig,
    looks,
    dress,
    LOOKS,
    SETS,
    clips,
    P,
    dy,
  });
  // the dogs in the dog park and their people
  const dogs = buildDogs({
    scene,
    std,
    cloneRig,
    looks,
    dress,
    LOOKS,
    SETS,
    clips,
  });
  // now and then a boy with his toy, somewhere in Benjakitti
  const kid = await buildKid({
    load: async () =>
      (await loader.parseAsync(bytes(A["kid.glb"]).buffer, "")).scene,
    tex,
    std,
    clips,
    scene,
    lakeside,
  });
  await tick(0.88);

  // ---- sky
  const sky = new T.Mesh(
    new T.SphereGeometry(1500, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { ...shared, uSky: { value: tex.sky }, uPow: { value: 1 } },
      vertexShader:
        "varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 d;uniform sampler2D uSky;uniform float uNight,uPow;uniform vec3 uFog;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5);}
    void main(){vec3 n=normalize(d);float el=asin(clamp(n.y,-.03,1.))/3.14159265;float u=atan(n.x,-n.z)/6.2831853+.225;vec2 q=vec2(u,el+.504);q.y=clamp(q.y,.001,.999);vec3 c=texture2D(uSky,vec2(fract(q.x),q.y)).rgb;float up=max(n.y,0.);
      float gy=dot(c,vec3(.3,.6,.1));vec3 day=mix(vec3(gy),c,.72)*vec3(1.08,1.08,1.)*uPow*1.7;day=mix(day,uFog*1.18+vec3(.1,.05,.0)*max(0.,-n.x),exp(-up*13.)*.72);
      float cl=smoothstep(.12,.75,min(c.r,c.b));vec3 nt=mix(vec3(.02,.019,.034),vec3(.0045,.006,.016),pow(up,.45));nt+=cl*mix(vec3(.05,.034,.036),vec3(.012,.012,.018),pow(up,.5));vec2 sp=n.xz/(up+.3)*160.;float st=step(.9972,h(floor(sp)))*smoothstep(.5,.1,length(fract(sp)-.5));nt+=st*(1.-cl)*up*.35;nt=mix(nt,uFog*1.15,exp(-up*8.)*.8);
      gl_FragColor=vec4(mix(day,nt,uNight),1.);}`,
    }),
  );
  sky.frustumCulled = false;
  scene.add(sky);

  // ---- day or night
  const pm = new T.PMREMGenerator(renderer),
    envs = [];
  const lodAt = 78;
  const flatHide = (f) => {
    const h = [];
    scene.traverse((o) => {
      if (o !== sky && (o.isMesh || o.isSprite) && o.visible && f(o)) {
        o.visible = false;
        h.push(o);
      }
    });
    return () => h.forEach((o) => (o.visible = true));
  };
  let mode = MODES[0],
    shade = 0;
  const composer = new EffectComposer(
    renderer,
    new T.WebGLRenderTarget(8, 8, {
      type: T.HalfFloatType,
      samples: 2,
      depthTexture: new T.DepthTexture(8, 8),
    }),
  );
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new GlowPass(new T.Vector2(8, 8), 0.3, 0.7, 0.98);
  composer.addPass(bloom);
  const grade = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      uT: { value: 0 },
      uBlur: { value: 0 },
      uExp: { value: 1 },
      uN: { value: 0 },
      uC: { value: new T.Vector2(0.5, 0.52) },
      tAO: { value: null },
      tGlow: { value: null },
      uGlass: { value: 0 }, // 1 when seen through the runner's own glasses
      uAspect: { value: 1.6 },
    },
    vertexShader:
      "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: `varying vec2 v;uniform sampler2D tDiffuse;uniform float uT,uBlur,uExp,uN;uniform vec2 uC;uniform sampler2D tAO,tGlow;uniform float uGlass,uAspect;
    vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    // The runner's glasses, as the wearer sees them: both lenses melt into one wide window with a dip over the nose.
    // 1 on the edge of the lens, less inside. Measured from the height of the picture, so a phone shows only the middle of it.
    float lens(vec2 u){vec2 p=(u-.5)*2.;float x=sqrt(p.x*p.x*uAspect*uAspect+.002),up=smoothstep(-.12,.12,p.y),c=mix(.72,.5,up);
      vec2 q=vec2(abs(x-c)/(1.52-c),abs(p.y)/mix(.93,.9,up));q.x*=mix(1.,mix(.97,.74,up),step(x,c));return pow(pow(q.x,3.2)+pow(q.y,3.2),.3125);}
    void main(){vec2 seen=v;float f=uGlass>.5?lens(v):0.,in1=1.-smoothstep(.985,1.,f);
      // a lens for short sight makes the world a little smaller than it looks beside it
      vec2 v=uGlass>.5?mix(.5+(seen-.5)*.978,seen,in1):seen;vec2 d=v-uC;float r=length(d);vec3 c=vec3(0.);float j=h(v*977.+uT);int n=uBlur*smoothstep(.12,.75,r)<.002?1:9;for(int i=0;i<n;i++){float t=(float(i)+j)/9.;vec2 q=v-d*t*uBlur*smoothstep(.12,.75,r);vec2 ca=d*r*.002;c+=vec3(texture2D(tDiffuse,q+ca).r,texture2D(tDiffuse,q).g,texture2D(tDiffuse,q-ca).b);}c/=float(n);
      // beside the lens the eye is on its own, and everything is soft
      if(f>.985){vec3 b=vec3(0.);for(int i=0;i<16;i++){float a=float(i)*2.39996+j*.6,k=sqrt((float(i)+.5)/16.)*.013;b+=min(texture2D(tDiffuse,v+vec2(cos(a)/uAspect,sin(a))*k).rgb,vec3(6.));}c=mix(b/16.,c,in1);}
      c+=texture2D(tGlow,v).rgb;c*=mix(1.,texture2D(tAO,v).r,.9);
      if(uGlass>.5){
        // lamps mirrored faintly in the coating
        c+=in1*min(texture2D(tGlow,1.-seen).rgb,vec3(.3))*vec3(.025,.07,.04);
        // the thin metal rim, too close to the eye to be sharp, and softer still over the nose
        float nose=smoothstep(.34,.0,length((seen-vec2(.5,.1))*vec2(uAspect,1.))),w=mix(.03,.075,nose),m=smoothstep(w,0.,abs(f-1.02))*mix(.82,.5,nose);
        vec3 rim=mix(vec3(.05,.043,.035),vec3(.32,.27,.2),.6*smoothstep(.012,0.,abs(f-1.03)))*mix(1.,.16,uN);
        c=mix(c,rim*(.5+1.1*seen.y),m);c*=1.-.3*smoothstep(.24,.02,length((seen-vec2(.5,-.02))*vec2(uAspect,.9)));
      }
      c*=uExp;c*=1.-mix(.24,.4,uN)*smoothstep(.35,.95,r);c=aces(c);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(c,smoothstep(0.,1.,c),mix(.16,.0,uN));c=mix(c,c*mix(vec3(.97,1.,1.05),vec3(.93,1.,1.08),uN),(1.-l)*.5);c=mix(vec3(l),c,mix(.97,1.02,uN));c+=(h(v*vec2(1613.,997.)+fract(uT)*7.)-.5)*mix(.007,.008,uN);c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));gl_FragColor=vec4(c,1.);}`,
  });
  grade.uniforms.tGlow.value = bloom.texture; // ShaderPass copies its uniforms and drops render textures
  composer.addPass(grade);
  const aoA = new T.WebGLRenderTarget(8, 8, { depthBuffer: false }),
    aoB = aoA.clone(),
    quad = new FullScreenQuad(),
    VS =
      "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}";
  const Z =
    "uniform sampler2D tDepth;uniform vec2 uK,uPx;varying vec2 v;float zed(vec2 p){return 285./(1900.-1899.85*texture2D(tDepth,p).r);}";
  const aoMat = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tDepth: { value: null },
      uK: { value: new T.Vector2() },
      uPx: { value: new T.Vector2() },
    },
    vertexShader: VS,
    fragmentShader:
      Z +
      `vec3 at(vec2 p){float z=zed(p);return vec3((p*2.-1.)*uK*z,-z);}
    void main(){vec3 p=at(v);if(-p.z>90.){gl_FragColor=vec4(1.);return;}vec3 r=at(v+vec2(uPx.x,0.))-p,l=p-at(v-vec2(uPx.x,0.)),u=at(v+vec2(0.,uPx.y))-p,d=p-at(v-vec2(0.,uPx.y));vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(d.z)?u:d));
      float a=6.2831*fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))),R=.62,o=0.;vec2 k=R/(-p.z*uK)*.5;k=min(k,vec2(.12));
      for(int i=0;i<11;i++){float t=(float(i)+.6)/11.,b=a+float(i)*2.3999632;vec3 q=at(v+vec2(cos(b),sin(b))*k*t)-p;float dd=dot(q,q);o+=max(0.,dot(q,n)-.012+p.z*.0022)/(dd+.02)*smoothstep(R*R*1.6,0.,dd);}
      gl_FragColor=vec4(mix(clamp(1.-o*.115,.0,1.),1.,smoothstep(45.,90.,-p.z)));}`,
  });
  const aoSoft = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tDepth: aoMat.uniforms.tDepth,
      uK: aoMat.uniforms.uK,
      uPx: aoMat.uniforms.uPx,
      tA: { value: null },
    },
    vertexShader: VS,
    fragmentShader:
      Z +
      "uniform sampler2D tA;void main(){float z=zed(v),s=0.,w=0.;for(int x=-2;x<2;x++)for(int y=-2;y<2;y++){vec2 q=v+(vec2(x,y)+.5)*uPx;float k=1./(.02+abs(zed(q)-z)/z*6.);s+=texture2D(tA,q).r*k;w+=k;}gl_FragColor=vec4(s/w);}",
  });
  const shade3 = () => {
    const w = Math.max(8, (composer._width * composer._pixelRatio) >> 1),
      h = Math.max(8, (composer._height * composer._pixelRatio) >> 1);
    if (aoA.width !== w || aoA.height !== h) {
      aoA.setSize(w, h);
      aoB.setSize(w, h);
    }
    const t = Math.tan((camera.fov * Math.PI) / 360);
    aoMat.uniforms.uK.value.set(t * camera.aspect, t);
    aoMat.uniforms.uPx.value.set(1 / w, 1 / h);
    aoMat.uniforms.tDepth.value = composer.readBuffer.depthTexture;
    quad.material = aoMat;
    renderer.setRenderTarget(aoA);
    quad.render(renderer);
    quad.material = aoSoft;
    aoSoft.uniforms.tA.value = aoA.texture;
    renderer.setRenderTarget(aoB);
    quad.render(renderer);
    renderer.setRenderTarget(null);
    grade.uniforms.tAO.value = aoB.texture;
  };
  {
    const g = grade.render;
    grade.render = function (...x) {
      shade3();
      g.apply(this, x);
    };
  }
  function setNight(n) {
    shade = 0;
    n = n ? 1 : 0;
    mode = MODES[n];
    shared.uNight.value = n;
    shared.uFog.value.setRGB(...mode.fog);
    shared.uFar.value = mode.far;
    shared.uSunD.value.copy(mode.sunDir);
    shared.uSunC.value.setRGB(...mode.sun).multiplyScalar(mode.power);
    sun.color.setRGB(...mode.sun);
    sun.intensity = mode.power;
    sky.material.uniforms.uPow.value = mode.sky;
    grade.uniforms.uExp.value = mode.exp;
    grade.uniforms.uN.value = n;
    bloom.strength = mode.bloom;
    if (!envs[n]) {
      const cube = new T.WebGLCubeRenderTarget(256, {
          type: T.HalfFloatType,
          generateMipmaps: true,
          minFilter: T.LinearMipmapLinearFilter,
        }),
        cc = new T.CubeCamera(0.5, 1800, cube),
        back = flatHide((o) => !["tower", "spire"].includes(o.name));
      cc.position.set(0, 9, -330);
      sky.position.copy(cc.position);
      scene.environment = null;
      const g = new T.Mesh(
        new T.CircleGeometry(1400, 24).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({
          color: new T.Color(
            ...(n ? [0.012, 0.011, 0.013] : [0.16, 0.19, 0.1]),
          ),
        }),
      );
      g.position.set(0, -1, -330);
      scene.add(g);
      scene.updateMatrixWorld();
      cc.update(renderer, scene);
      scene.remove(g);
      back();
      envs[n] = pm.fromCubemap(cube.texture).texture;
      cube.dispose();
    }
    scene.environment = envs[n];
    scene.environmentIntensity = mode.env;
    state.night = !!n;
  }
  const state = { calls: 0, night: false, crowd, runner: null };

  const mcam = new T.PerspectiveCamera(),
    rt = new T.WebGLRenderTarget(768, 480, {
      type: T.HalfFloatType,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
      // like the picture of the run, so Safari can draw both with the same pipelines and builds half as many on loading
      samples: 2,
    });
  mirror.tex.value = rt.texture;
  // Parts that are never left out for their distance and share a material become one object: far fewer things to draw for the processor
  {
    const sets = new Map();
    fixed.forEach((o) => {
      const { geometry: g, material: m, userData: d } = o,
        size = (g.index || g.attributes.position).count;
      if ((d.far && d.far < 720) || m.transparent || d.alone || size > 12000)
        return;
      const key = [
        m.uuid,
        o.castShadow,
        o.receiveShadow,
        d.noMirror,
        Object.keys(g.attributes).sort(),
      ].join();
      if (!sets.has(key)) sets.set(key, []);
      sets.get(key).push(o);
    });
    sets.forEach((list) => {
      if (list.length < 2) return;
      const g = join(
          list.map((o) => {
            o.updateMatrix();
            return o.geometry.clone().applyMatrix4(o.matrix);
          }),
        ),
        [one] = list,
        all = new T.Mesh(g, one.material);
      g.computeBoundingSphere();
      all.castShadow = one.castShadow;
      all.receiveShadow = one.receiveShadow;
      all.userData.noMirror = one.userData.noMirror;
      all.userData.fixed = true;
      scene.add(all);
      list.forEach((o) => {
        o.removeFromParent();
        o.geometry.dispose();
      });
    });
  }
  // The same for the trees that are only cards: one object per kind. The blocks that show stand first in it, those that are full trees
  // just now last, so the count alone leaves them out; the mirror takes them all.
  const cards = [];
  {
    const kinds = {};
    for (let i = lods.length - 1; i >= 0; i--)
      if (lods[i].userData.lod === "I") {
        const [o] = lods.splice(i, 1);
        (kinds[o.name] ||= []).push(o);
      }
    for (const name in kinds) {
      const blocks = kinds[name],
        [one] = blocks,
        total = blocks.reduce((n, o) => n + o.count, 0),
        all = new T.InstancedMesh(one.geometry, one.material, total);
      all.instanceColor = new T.InstancedBufferAttribute(
        new Float32Array(total * 3).fill(1),
        3,
      );
      all.instanceMatrix.setUsage(T.DynamicDrawUsage);
      all.instanceColor.setUsage(T.DynamicDrawUsage);
      all.name = name;
      all.receiveShadow = one.receiveShadow;
      all.frustumCulled = false;
      all.userData.lod = "I";
      all.userData.fixed = true;
      scene.add(all);
      cards.push({
        all,
        total,
        shown: 0,
        blocks: blocks.map((o) => {
          o.removeFromParent();
          return {
            userData: o.userData,
            n: o.count,
            m: o.instanceMatrix.array,
            c: o.instanceColor?.array,
            on: null,
          };
        }),
      });
    }
  }
  // One material on both single and instanced objects needs a shader for each, and three.js looks it up again at every change from one to
  // the other: over a hundred times a frame in Lumphini. So each kind of object gets a copy of its own; the shaders stay shared.
  {
    const kinds = new Map();
    scene.traverse((o) => {
      const m = o.material;
      if (!m?.isMeshStandardMaterial || o.isSkinnedMesh) return;
      const kind = (o.isInstancedMesh ? 1 : 0) + (o.instanceColor ? 2 : 0);
      if (!kinds.has(m)) kinds.set(m, { [kind]: m });
      const mine = kinds.get(m);
      if (!mine[kind]) {
        const c = (mine[kind] = m.clone());
        c.onBeforeCompile = m.onBeforeCompile;
        c.customProgramCacheKey = m.customProgramCacheKey;
      }
      o.material = mine[kind];
    });
  }
  // Where everything stands is worked out here once a frame, only for what can move and shows. Left to three.js it was done anew for every
  // picture, the mirror included, for all that never moves and for every bone of everyone out of sight.
  fixed.forEach((o) => (o.userData.fixed = true));
  scene.updateMatrixWorld(true);
  scene.matrixWorldAutoUpdate = false;
  const place = () => {
    for (const o of scene.children)
      if (o.visible && !o.userData.fixed) o.updateMatrixWorld();
  };
  /** Put the blocks that show first. */
  const deal = (card) => {
    const { all, blocks } = card,
      m = all.instanceMatrix,
      c = all.instanceColor;
    let k = 0;
    for (const on of [true, false]) {
      for (const b of blocks) {
        if (b.on !== on) continue;
        m.array.set(b.m, k * 16);
        if (b.c) c.array.set(b.c, k * 3);
        else c.array.fill(1, k * 3, (k + b.n) * 3);
        k += b.n;
      }
      if (on) card.shown = all.count = k;
    }
    m.needsUpdate = c.needsUpdate = true;
  };
  const skip = [],
    small = [];
  scene.traverse((o) => {
    if (o.userData.lod) return;
    if (o.userData.noMirror || o === water || o === pond) skip.push(o);
    if (o.userData.far) small.push(o);
  });
  skip.push(
    runner,
    ...crowd.map((k) => k.g),
    ...mon.skip,
    ...branch.skip,
    ...dogs.skip,
  ); // the rail hides them from the water
  let mirrorAge = 9;
  const reflect = () => {
    mcam.projectionMatrix.copy(camera.projectionMatrix);
    mcam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    mcam.position.set(camera.position.x, -camera.position.y, camera.position.z);
    const f = new T.Vector3(0, 0, -1).applyQuaternion(camera.quaternion),
      u = new T.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    f.y *= -1;
    u.y *= -1;
    mcam.up.copy(u).negate();
    mcam.lookAt(mcam.position.clone().add(f));
    mcam.updateMatrixWorld();
    mirror.mat.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(mcam.projectionMatrix)
      .multiply(mcam.matrixWorldInverse);
    skip.forEach((o) => ((o.userData.v = o.visible), (o.visible = false)));
    // ripples hide the detail, so the mirror only needs the cards of the trees
    lods.forEach((o) => {
      o.userData.v = o.visible;
      o.visible = false;
    });
    cards.forEach((o) => (o.all.count = o.total));
    // and small things drop out of it at half the distance
    const faint = small.filter((o) => o.visible && o.userData.gone > 0.5);
    faint.forEach((o) => (o.visible = false));
    renderer.setRenderTarget(rt);
    renderer.clear();
    renderer.render(scene, mcam);
    renderer.setRenderTarget(null);
    faint.forEach((o) => (o.visible = true));
    skip.forEach((o) => (o.visible = o.userData.v));
    lods.forEach((o) => (o.visible = o.userData.v));
    cards.forEach((o) => (o.all.count = o.shown));
  };

  let ratio = opt.ratio || Math.min(window.devicePixelRatio || 1, 1.5),
    CW = 0,
    CH = 0,
    slow = 0, // seconds per frame lately
    late = 0, // share of the last frames that missed their turn
    frames = 0,
    flag = null,
    dry = false, // frame() sets everything up and draws nothing: to find out what the first picture needs
    eyes = false, // seen through the runner's own eyes
    turned = false, // in My view and facing back along the way
    behind = false, // the chip cannot keep up: shadows are redrawn half as often too
    blend = 0,
    time = 0;
  const size = () => {
    const w = canvas.clientWidth || 1,
      h = canvas.clientHeight || 1;
    if (w === CW && h === CH) return;
    CW = w;
    CH = h;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(ratio);
    composer.setSize(w, h);
    state.ratio = ratio;
  };
  // The runner's own way: the path as far as the end of the skywalk, then the lap (lap.js). Everyone else stays on the path.
  const wayAt = (s, lat, y) => {
      if (s <= TIP) return P(s, lat, y);
      const [u, t, h] = lapAt(s - TIP);
      return lakeside.place(
        [u + lat * Math.cos(h), t - lat * Math.sin(h)],
        y,
        new T.Vector3(),
      );
    },
    wayTurn = (s) => (s <= TIP ? hd(s) : hd(TIP) - lapAt(s - TIP)[2]),
    wayUp = (s) => {
      if (s <= TIP) return dy(s);
      const [u, t] = lapAt(s - TIP);
      return lakeside.height(u, t);
    };
  const UP = new T.Vector3(0, 1, 0),
    eye = new T.Vector3(),
    aim = new T.Vector3();
  // How far left and right someone can go: kerb and planter on the bridge, white line on the track, rails on the skywalk.
  // Given where they are (lat), the planter down the middle of the Benjakitti track keeps them to that side of it.
  const room = (s, lat) => {
    const r =
      s > 4 && s < B1 - 6
        ? [-2.05, s < FROM ? 1.55 : 1.72]
        : [0.5 - half(s), half(s) - 0.5];
    if (lat === undefined || !planted(s)) return r;
    return lat > PLANT.mid ? [PLANT.r + 0.38, r[1]] : [r[0], PLANT.l - 0.38];
  };
  // On the track: the run and those going its way keep right of the planter, those coming the other way left,
  // some walkers the other way round, and Messi passes wide on the right. They change sides where nothing is planted.
  // from halfway down the ramp, so there is time to move over before the planter starts
  const onTrack = (q) => q > T0 - 20 && q < T1;
  // Running back, the run joins those who go that way.
  const ownLane = (s, v) =>
    onTrack(s) ? (turned && v <= 0 ? -1.25 : 1) : s > TIP ? 0 : -0.75;
  const laneOf = (k, q) =>
    !onTrack(q)
      ? k.lane
      : k.x
        ? 2.05
        : k.contra
          ? k.dir > 0
            ? -2.1
            : 2.1
          : k.lane;
  const self = {
      s: 0,
      lat: -0.75,
      slip: 0,
      v: 0,
      turn: Math.PI,
      rest: 0,
      yaw: Math.PI,
    },
    lens = { s: -4.7, lat: -0.4, v: 0 };
  // Look ahead along the path and pick the line that leaves everyone enough room, without crossing in front of anybody
  const steer = (me, s, v, lat, lane, gap, list, side = lat) => {
    const sg = v < 0 ? -1 : 1,
      pace = Math.abs(v),
      // a few metres before the planter starts, already keep to the side it leaves them;
      // in its narrower lanes people pass closer, as they do there
      ahead = s + sg * 3,
      tight = planted(s) || planted(ahead),
      [lo, hi] = room(planted(s) || !planted(ahead) ? s : ahead, side);
    let best = lat,
      low = 1e9;
    for (let c = lo; c <= hi + 0.01; c += 0.13) {
      let cost = 0.75 * (c - lane) ** 2 + 0.3 * (c - lat) ** 2;
      for (const o of list) {
        if (o === me) continue;
        const d = (o.s - s) * sg;
        if (d < -1.2) continue;
        const closing = pace - o.v * sg,
          reach = clamp(2.4 + Math.max(0, closing) * 1.6, 2.4, 18);
        if (d > reach || (closing < 0.05 && d > 1.4)) continue;
        const w = 1 - (0.7 * Math.max(0, d - 1)) / reach,
          need =
            (tight ? Math.min(o.gap || gap, 0.82) : o.gap || gap) -
            Math.abs(c - o.lat);
        if (need > 0) cost += w * (5 + 16 * need);
        if (d < 1.7 && (o.lat - lat) * (o.lat - c) < 0) cost += 40;
      }
      if (cost < low) {
        low = cost;
        best = c;
      }
    }
    return best;
  };
  const glide = (p, to, pace, dt, still) => {
    if (still) {
      p.lat = to;
      p.slip = 0;
      return;
    }
    const top = 0.1 + pace * 0.36;
    p.slip +=
      (clamp((to - p.lat) * 3.4, -top, top) - p.slip) * (1 - Math.exp(-dt * 9));
    p.lat += p.slip * dt;
  };
  const swing = (from, to, k) =>
    from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;
  const near = [];
  let turns = 0,
    seen = near; // everyone nearby, and anything else on the path
  /** Messi's turn: after 40 to 90 s of running forward he comes from behind, passes and runs off ahead. False while he is away. */
  function messi(k, s, v, dt, still) {
    const pace = Math.abs(v),
      away = () => {
        k.on = false;
        k.g.visible = false;
        return false;
      };
    if (k.warm) {
      k.live = true;
      k.q = s + 6;
    } else if (!k.live) {
      if (!still && v > 0.3) k.wait -= dt;
      if (k.wait > 0 || v <= 0.3 || s < 10 - LEAD || s > END - 60 || mon.busy())
        return away();
      wear(MESSI_KITS[Math.random() < 0.5 ? 0 : 1]);
      k.live = true;
      k.q = s - 14;
      k.lat = k.lane = 0.2 + Math.random() * 0.5;
      k.yaw = null;
    }
    k.v = Math.max(4.6, pace + 2.2);
    k.a.timeScale = Math.min(k.v / 2.75, 2.2);
    if (!still) k.q += k.v * dt;
    if (!k.warm && (k.q > s + AHEAD || k.q < s - BACK - 5)) {
      k.live = false;
      k.wait = 40 + Math.random() * 50;
      return away();
    }
    return true;
  }
  const STOP = 495; // the last stop: the crowd carries on as if the run stood here while it goes round the plaza
  const me = { u: 0, t: 0, vu: 0, vt: 0 };
  /** Where the run is by the lake, for those who have to make room. */
  const lapping = (r, v) => {
    if (r < TIP - 4) return null;
    const l = r - TIP,
      [u, t, h] = l > 0 ? lapAt(l) : [0, l, 0];
    me.u = u + self.lat * Math.cos(h);
    me.t = t - self.lat * Math.sin(h);
    me.vu = v * Math.sin(h);
    me.vt = v * Math.cos(h);
    return me;
  };
  function people(r, v, dt, still, wide) {
    const s = Math.min(r, STOP),
      // people are drawn further the way the run looks than behind it
      ahead = turned ? BACK : AHEAD,
      behind = turned ? AHEAD : BACK,
      jump = still || Math.abs(r - self.s) > 2;
    // before near is emptied: seen may be the same list
    const turning = branch.update(
      s,
      v,
      dt,
      still,
      wide && behind,
      camera,
      seen,
      self,
      steer,
      glide,
    );
    near.length = 0;
    dogs.update(s, dt, still, camera);
    kid.update(camera, dt, still);
    const bits = mon.update(
      s,
      v,
      dt,
      still,
      state.night,
      star.live,
      self,
      camera.aspect < 0.9,
    );
    arrivals.update(s, dt, still, jump, wide, ahead, behind, lapping(r, v));
    crowd.forEach((k) => {
      if (k.trip) return;
      if (k.x) {
        if (!messi(k, s, v, dt, still)) return;
        if (!k.warm && arrivals.take(k, s, behind)) return;
      } else {
        if (!still) {
          const go = mon.pace(k, dt); // may step them back, so it goes first
          k.q += k.v * k.dir * dt * go * arrivals.ease(k, dt, still);
        }
        if (arrivals.take(k, s, behind)) return;
        const span = AHEAD + BACK;
        const at = s - behind + ((((k.q - s + behind) % span) + span) % span);
        if (Math.abs(at - k.q) > 1) {
          arrivals.restore(k);
          k.lat = laneOf(k, at);
          k.yaw = null;
        }
        k.q = at;
      }
      if (k.v && k.dir < 0 && k.q < START + 12) k.dir = 1;
      if (k.dir * k.lane < 0 && k.v) k.lane = k.dir > 0 ? 1.3 : -1.8;
      if (!k.v) {
        const t = k.q > T0 - 8 && k.q < T1 + 6;
        k.side = t ? 1 : k.side;
        const [lo, hi] = room(k.q);
        k.lat = t ? 3.45 : k.side > 0 ? hi + 0.02 : lo - 0.02;
      }
      k.s = k.q;
      k.vs = k.v * k.dir * (k.go ?? 1);
      k.on = k.q > START + 10 && k.q < TIP + 0.1;
      k.g.visible = k.on && k.q > s - (wide ? behind : 6.5) && k.q < s + ahead;
      if (k.on && Math.abs(k.q - s) < 72)
        near.push({ s: k.q, lat: k.lat, v: k.vs, k });
    });
    near.forEach((o) => (o.k.box = o));
    const { boxes } = arrivals;
    seen =
      bits.length || turning.length || boxes.length
        ? near.concat(bits, turning, boxes)
        : near;
    // after a jump (the view changes all at once) the run lands on its own side of the planter straight away
    self.hop = still || Math.abs(r - self.s) > 2;
    self.s = r;
    self.v = v;
    const pace = Math.abs(v);
    if (pace > 0.05 || self.hop)
      glide(
        self,
        steer(
          null,
          r,
          v,
          self.lat,
          ownLane(r, v),
          1.12,
          seen,
          self.hop ? ownLane(r, v) : self.lat,
        ),
        pace,
        dt,
        self.hop,
      );
    else self.slip *= Math.exp(-dt * 9);
    const all = [...seen, { s: r, lat: self.lat, v, gap: 1.08 }];
    if (!eyes) all.push({ ...lens, v, gap: 0.95 });
    near.forEach((o) => {
      const k = o.k;
      if (!k.v || k.go < 0.3) return; // someone waiting for a lizard stays where they stand
      glide(
        k,
        steer(o, k.q, k.vs, k.lat, laneOf(k, k.q), 0.92, all),
        k.v,
        dt,
        still,
      );
      o.lat = k.lat;
    });
    // a last word for sudden moves: whoever would touch steps aside at once
    near.forEach((o) => {
      const k = o.k,
        ds = Math.abs(k.q - r),
        dl = k.lat - self.lat;
      if (ds < 0.85 && Math.abs(dl) < 0.78) {
        const [lo, hi] = room(r, self.lat),
          q = dl < 0 ? -1 : 1,
          to = self.lat + q * 0.78,
          give = to < lo - 0.15 || to > hi + 0.15 ? 0 : 1;
        if (k.v && give) k.lat = to;
        else
          self.lat +=
            (clamp(k.lat - q * 0.78, lo, hi) - self.lat) *
            (still ? 1 : Math.min(1, dt * (5 + pace)));
      }
    });
    near.forEach((o, i) => {
      for (let j = i + 1; j < near.length; j++) {
        const p = near[j],
          ds = Math.abs(o.k.q - p.k.q),
          dl = p.k.lat - o.k.lat;
        if (ds > 0.6 || Math.abs(dl) > 0.62) continue;
        const push =
          (0.62 - Math.abs(dl)) *
          (still ? 1 : Math.min(1, dt * 12)) *
          (dl < 0 ? -1 : 1);
        if (o.k.v) o.k.lat -= push * (p.k.v ? 0.5 : 1);
        if (p.k.v) p.k.lat += push * (o.k.v ? 0.5 : 1);
      }
    });
    turns++;
    crowd.forEach((k, n) => {
      if (!k.on) return;
      const [lo, hi] = room(k.q, k.lat);
      if (k.v) k.lat = clamp(k.lat, lo, hi);
      if (!k.g.visible) return;
      k.g.position.copy(
        P(
          k.q,
          k.lat,
          k.q > T0 && k.q < T1 && Math.abs(k.lat) > 2.9 ? 0.36 : dy(k.q),
        ),
      );
      const bend = hd(k.q),
        to = k.v
          ? bend +
            (k.dir > 0
              ? Math.PI - Math.atan(k.slip / k.v) * 0.8
              : Math.atan(k.slip / k.v) * 0.8)
          : bend + k.side * k.turn;
      k.yaw =
        k.yaw === null || still ? to : swing(k.yaw, to, 1 - Math.exp(-dt * 6));
      k.g.rotation.set(0, k.yaw, 0);
      // far from the camera: no shadow, and a new pose every other frame
      const far = Math.abs(k.q - s) > 30;
      if (far !== k.far) {
        k.far = far;
        k.casts ||= k.g.getObjectsByProperty("castShadow", true);
        k.casts.forEach((o) => (o.castShadow = !far));
      }
      k.owed = (k.owed || 0) + dt;
      if (!still) {
        if (!far || (n + turns) % 2 === 0) {
          k.m.update(k.owed);
          k.owed = 0;
        }
      } else if (!k.once) {
        k.once = 1;
        k.m.update(0.3);
      }
    });
  }
  /** How far through the stride, both steps of it, in radians. */
  const stride = (a) => (a.time / a.getClip().duration) * 2 * Math.PI;
  function frame(s, v, dt, still, look) {
    if (flag) lighten();
    const yaw = look ? look.yaw : 0,
      pitch = look ? look.pitch : 0,
      // on the bends of the park bridge the view swings round, as when someone drags it
      wide = Math.abs(yaw) > 0.35 || Math.abs(wayTurn(s)) > 0.3,
      l = s - TIP, // metres into the lap
      steps = l > STEPS[0] - 0.4 && l < STEPS[1] + 0.4,
      hill = wayUp(s + 0.8) - wayUp(s - 0.8),
      slope = hill / 1.6;
    // changes over with the view side on, when neither way is in the picture
    turned = eyes && Math.cos(yaw) < (turned ? 0.1 : -0.1);
    size();
    time += dt;
    shared.uTime.value = still ? 1 : time;
    camera.aspect = CW / CH;
    const tall = camera.aspect < 0.9;
    camera.fov = eyes ? (tall ? 74 : 62) : tall ? 60 : 47;
    grade.uniforms.uAspect.value = camera.aspect;
    camera.updateProjectionMatrix();
    people(s, v, dt, still, wide);
    const lat = self.lat,
      back = (tall ? 5.2 : 4.7) + 1.5 * ss(TIP + 160, TIP + 171, s), // further off at the end of the lap
      spd = Math.abs(v),
      want = clamp((spd - 0.15) / 1.4, 0, 1);
    blend += (want - blend) * Math.min(1, dt * 9);
    if (still) blend = spd > 0.01 ? 1 : 0;
    const heading = v < 0 ? -1 : 1,
      reach = steps ? 0.76 : clamp(1 - slope * heading * 2.2, 0.76, 1.08); // shorter, quicker steps up a climb
    aRun.setEffectiveWeight(blend * Math.min(1, reach));
    aIdle.setEffectiveWeight(1 - blend * Math.min(1, reach));
    aRun.timeScale = Math.min(spd / (3.06 * reach), 2.1);
    mix.update(dt);
    hair.update(spd, stride(aRun), dt, still);
    for (const t of tails) {
      const { 12: x, 14: z } = t.g.matrixWorld.elements;
      t.update(t.pace({ x, z }, dt), t.a ? stride(t.a) : 0, dt, still);
    }
    runner.position.copy(wayAt(s, lat, wayUp(s))); // scrolling back turns the runner round instead of running in reverse
    self.rest = spd > 0.35 ? 0 : self.rest + dt;
    if (v < -0.35 && !still) self.turn = 0;
    else if (v > 0.35 || self.rest > 0.7 || still)
      self.turn = turned ? 0 : Math.PI;
    const drift = Math.atan(self.slip / Math.max(spd, 1)) * 0.85,
      face = wayTurn(s) + self.turn - (self.turn ? drift : -drift);
    self.yaw = still ? face : swing(self.yaw, face, 1 - Math.exp(-dt * 7));
    runner.rotation.set(
      blend * clamp(slope * heading * 1.1, -0.05, 0.14) -
        0.17 * (self.jolt || 0), // leans back from a lizard
      self.yaw,
      blend * clamp(self.slip * 0.045, -0.09, 0.09) * (self.turn ? 1 : -1),
      "YXZ",
    );
    lens.s = s - back;
    {
      const own = self.lat * 0.8 + 0.25,
        to =
          still || spd < 0.3
            ? own
            : steer(null, lens.s, v, lens.lat, own, 0.95, seen);
      lens.lat = self.hop
        ? own
        : lens.lat + (to - lens.lat) * (1 - Math.exp(-dt * (2.4 + spd * 0.12)));
    }
    const down = ss(1, 6, l) * (1 - ss(9, 15, l)), // on the steps
      bob = still
        ? 0
        : Math.sin(aRun.time * ((2 * Math.PI) / clips.run.duration) * 2) *
          (0.012 + Math.abs(slope) * 0.1) *
          blend,
      c = s - back;
    eye.copy(
      wayAt(
        c,
        lens.lat,
        wayUp(c) +
          1.78 +
          // lower behind the runner on the steps, and up at the end of the lap to see over the stage
          (l > 0 ? 0.75 * ss(158, 171, l) - 0.6 * down : 0) +
          bob +
          (still ? 0 : Math.sin(time * 0.7) * 0.012),
      ),
    );
    // look less far ahead where the path bends, so the runner stays in the picture
    const reachAhead =
      13 -
      10 * ss(98 - LEAD, 111 - LEAD, s) * (1 - ss(183 - LEAD, 199 - LEAD, s));
    aim.copy(
      P(
        s + reachAhead,
        lens.lat * 0.3 +
          0.87 -
          2.4 * ss(462, 488, s) + // and to the lawn on the left
          (still ? 0 : Math.sin(time * 0.43) * 0.05),
        dy(s + reachAhead) +
          1.78 +
          (((tall ? 3.9 : 2.3) - 1.78) * (reachAhead + back)) / (13 + back) -
          1.1 * ss(462, 488, s), // down a little at the end, to take in the path and the lawn
      ),
    );
    // on the lap: down the steps, then into the bend with the stage on the left, and up to the fountain at the end
    const lap = ss(-1, 9, l),
      ring = ss(36, 48, l) * (1 - ss(156, 168, l));
    if (lap) {
      const f = 13 - 6 * ring - 7 * down;
      aim.lerp(
        wayAt(
          s + f,
          lens.lat * 0.3 +
            0.87 -
            1.9 * ring +
            (still ? 0 : Math.sin(time * 0.43) * 0.05),
          wayUp(s + f) +
            1.78 +
            (((tall ? 3.9 : 2.3) - 1.78) * (f + back)) / (13 + back) -
            0.8 * down -
            0.5 * ss(158, 171, l),
        ),
        lap,
      );
    }
    let veer = 0, // what looking back adds to the turn of the view
      nod = 0;
    camera.position.copy(eye);
    camera.up.set(0, 1, 0);
    camera.lookAt(aim);
    camera.updateMatrixWorld();
    if ((tall || lap) && !eyes) {
      const n = runner.position.clone().project(camera).x,
        side = lap ? 0.4 : 0.5,
        o = n - clamp(n, -side, side);
      if (o) {
        aim.addScaledVector(
          new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 0),
          o *
            eye.distanceTo(aim) *
            Math.tan((camera.fov * Math.PI) / 360) *
            camera.aspect,
        );
        camera.lookAt(aim);
        camera.updateMatrixWorld();
      }
    }
    if (eyes) {
      // at the runner's eyes, looking at the ground some way ahead; the head dips with every step and leans with every other one
      const lean = still
          ? 0
          : Math.sin(aRun.time * ((2 * Math.PI) / clips.run.duration)) * blend,
        // the head's own rise and fall, calmer when the legs go faster than anyone's
        rise = still
          ? 0
          : (head.getWorldPosition(aim).y - runner.position.y - HEAD) *
            Math.min(1, 1.3 / Math.max(aRun.timeScale, 0.1));
      eye.copy(
        wayAt(
          s + 0.12 * Math.cos(yaw),
          lat + lean * 0.018,
          wayUp(s) + 1.66 + clamp(rise, -0.08, 0.14),
        ),
      );
      aim.copy(P(s + 13, lat * 0.6, dy(s + 13) + 1.12));
      if (lap) {
        const f = 13 - 5 * ring;
        aim.lerp(wayAt(s + f, lat * 0.6 - ring, wayUp(s + f) + 1.12), lap);
      }
      camera.position.copy(eye);
      camera.lookAt(aim);
      camera.rotateZ(lean * 0.006);
      camera.updateMatrixWorld();
      if (yaw) {
        // facing back means along the way back, bends and slopes included: the further round, the more of that
        const f = 13 - 5 * ring,
          part = (1 - Math.cos(yaw)) / 2,
          bearing = () => Math.atan2(eye.x - aim.x, eye.z - aim.z),
          rise = () =>
            Math.atan2(aim.y - eye.y, Math.hypot(aim.x - eye.x, aim.z - eye.z)),
          h = bearing(),
          up = rise();
        aim.copy(wayAt(s - f, lat * 0.6 - ring, wayUp(s - f) + 1.12));
        veer = swing(0, bearing() + Math.PI - h, part);
        nod = (rise() - up) * part;
      }
    }
    if (yaw || pitch) {
      camera.rotateOnWorldAxis(UP, yaw + veer);
      camera.rotateX(pitch + nod);
      camera.updateMatrixWorld();
    }
    sky.position.copy(camera.position);
    {
      const f = camera.getWorldDirection(aim);
      extra.uEye.value.copy(eye).addScaledVector(f.setY(0).normalize(), 12);
      extra.blade.visible = s > 176 && s < 392;
    }
    const fresh = still || shade++ % (behind ? 4 : 2) === 0;
    if (fresh) {
      // where the way bends, straight ahead of the runner rather than further along it
      const bends = s < 0 || l > 0,
        fore = turned ? -34 : 34,
        round = turned ? yaw - Math.PI : yaw,
        f = bends ? wayAt(s, 0, wayUp(s) - 1) : P(s + fore, 0, dy(s) - 1);
      if (bends) {
        f.x -= Math.sin(wayTurn(s)) * fore;
        f.z -= Math.cos(wayTurn(s)) * fore;
      }
      if (round) {
        const e = wayAt(eyes ? s : c, 0, wayUp(s) - 1);
        f.sub(e).applyAxisAngle(UP, round).add(e);
      }
      // in half-metre steps on every axis, so shadow edges hold still on a slope too
      f.x = Math.round(f.x * 2) / 2;
      f.y = Math.round(f.y * 2) / 2;
      f.z = Math.round(f.z * 2) / 2;
      sun.target.position.copy(f);
      sun.position.copy(f).addScaledVector(mode.sunDir, 80);
      sun.target.updateMatrixWorld();
    }
    traffic(still ? 0 : time, wide ? 90 : 31);
    if (mode === MODES[1]) front.light(shared.uLamps.value, s, yaw);
    grade.uniforms.uT.value = still ? 0.3 : time % 10;
    grade.uniforms.uBlur.value = still ? 0 : clamp((spd - 3) / 16, 0, 1) * 0.1;
    // Trees are cards beyond a distance, and small things are left out where they would be thinner than a pixel
    const { x: gx, z: gz } = wayAt(s, 0, 0),
      gs = -gz,
      gap = (v, [a, b]) => Math.max(a - v, v - b, 0);
    const full = ({ x, z }) =>
      x
        ? Math.hypot(gap(gx, x), gap(gs, z)) < 52
        : z[0] < gs + (turned ? 40 : lodAt) &&
          z[1] > gs - (turned ? lodAt : 40);
    lods.forEach((o) => {
      o.visible = full(o.userData);
      o.userData.off = !o.visible;
    });
    cards.forEach((card) => {
      let moved = false;
      card.blocks.forEach((b) => {
        const on = !(b.userData.key.endsWith(",0") && full(b.userData));
        if (on !== b.on) {
          b.on = on;
          moved = true;
        }
      });
      if (moved) deal(card);
    });
    small.forEach((o) => {
      const { center, radius } = o.boundingSphere || o.geometry.boundingSphere;
      o.userData.gone =
        (Math.hypot(center.x - eye.x, center.z - eye.z) - radius) /
        o.userData.far;
      o.visible = o.userData.gone < 1;
    });
    place();
    if (dry) return;
    renderer.info.reset();
    renderer.shadowMap.needsUpdate = fresh;
    // the mirror and the shadows take turns, so no frame has to pay for both
    const lake = s > 300;
    water.visible = lake;
    pond.visible = s < 200;
    const keep = lake ? 2 : front.pondKeep(s, yaw);
    mirrorAge++;
    if (keep && (still || mirrorAge > 8 || (!fresh && mirrorAge >= keep))) {
      reflect();
      mirrorAge = 0;
    }
    composer.render(dt);
    state.calls = renderer.info.render.calls;
    state.tris = renderer.info.render.triangles;
    if (!opt.ratio && !still) {
      // Standing still the page asks for fewer frames on purpose, so only the run counts.
      // A laptop slows its chip down after a while of steady work, so this goes on for the whole run
      if (spd > 0.3) {
        frames++;
        slow = slow ? slow * 0.9 + dt * 0.1 : dt;
        late = late * 0.98 + (dt > 0.025 ? 0.02 : 0);
      }
      if (frames > 40 && late > 0.08 && ratio > 0.7) flag = plant();
    }
  }
  /** Mark the end of this frame's work for the graphics chip; the next frame looks whether it got there. */
  const plant = () => {
    const gl = renderer.getContext(),
      mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    return mark;
  };
  /** The run dropped frames: draw a smaller picture if the chip is the cause. */
  function lighten() {
    const gl = renderer.getContext(),
      done = gl.getSyncParameter(flag, gl.SYNC_STATUS) === gl.SIGNALED;
    gl.deleteSync(flag);
    flag = null;
    // done in time: a browser saving power holds the rate back, and a softer picture would not help that
    if (!done) {
      // a big step when far behind, a small one when a few frames are late
      ratio = Math.max(0.7, ratio * clamp(0.0167 / slow, 0.75, 0.9));
      // the canvas keeps its size, only the pictures behind it shrink
      composer.setPixelRatio(ratio);
      state.ratio = ratio;
      behind = true;
      late = 0;
    }
    frames = done ? 30 : 0;
  }
  const pixel = new Uint8Array(4);
  /** Wait until the graphics chip has drawn everything, and say when that was. */
  const wait = () => {
    const gl = renderer.getContext();
    renderer.setRenderTarget(null);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    return performance.now();
  };
  /**
   * three.js draws every shadow with one shared material, and that takes over the picture of whatever it draws.
   * Which shader it needs then depends on what was drawn just before, so driving the route once cannot find them all:
   * one was still compiled in the middle of the run. Each kind of object casts here once in every version.
   */
  function shadowShaders() {
    const g = new T.PlaneGeometry(0.01, 0.01),
      all = new T.Group(),
      map = new T.Texture(),
      count = g.attributes.position.count;
    const skin = g
      .clone()
      .setAttribute(
        "skinIndex",
        new T.Uint16BufferAttribute(new Uint16Array(count * 4), 4),
      )
      .setAttribute(
        "skinWeight",
        new T.Float32BufferAttribute(new Float32Array(count * 4).fill(1), 4),
      );
    const kinds = [
      (m) => new T.Mesh(g, m),
      (m) => new T.InstancedMesh(g, m, 1),
      (m) => {
        const x = new T.InstancedMesh(g, m, 1);
        x.setColorAt(0, new T.Color());
        return x;
      },
      (m) => {
        const x = new T.SkinnedMesh(skin, m),
          bone = new T.Bone();
        x.add(bone);
        x.bind(new T.Skeleton([bone]));
        return x;
      },
    ];
    for (const side of [T.FrontSide, T.DoubleSide])
      for (const picture of [null, map])
        for (const kind of kinds) {
          const x = kind(new T.MeshBasicMaterial({ side, map: picture }));
          x.castShadow = true;
          x.frustumCulled = false;
          all.add(x);
        }
    all.position.copy(sun.target.position);
    scene.add(all);
    all.updateMatrixWorld(true);
    renderer.shadowMap.needsUpdate = true;
    // into the same kind of picture as the run, so nothing new has to be built to draw it
    renderer.setRenderTarget(composer.renderTarget1);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    scene.remove(all);
    all.traverse((o) => {
      o.material?.dispose();
      o.skeleton?.dispose();
      if (o.isInstancedMesh) o.dispose();
    });
    g.dispose();
    skin.dispose();
    map.dispose();
  }
  /** What the first picture draws: everything shown from the start, facing ahead, that falls in view. */
  function firstView() {
    dry = true;
    frame(-LEAD, 0, 0.016, true);
    dry = false;
    camera.updateMatrixWorld();
    const view = new T.Frustum().setFromProjectionMatrix(
        new T.Matrix4().multiplyMatrices(
          camera.projectionMatrix,
          camera.matrixWorldInverse,
        ),
      ),
      out = new Set();
    scene.traverseVisible((o) => {
      if (!(o.isMesh || o.isPoints || o.isLine)) return;
      let inView = true;
      try {
        inView = !o.frustumCulled || view.intersectsObject(o);
      } catch {
        // no bounds to test: count it in
      }
      if (inView) out.add(o);
    });
    return out;
  }
  /**
   * Get every shader ready without holding up the page. In Safari, the first time a device sees them, drawing the first
   * frame used to freeze the page for over 20 seconds at 92% (on an M2; longer on a phone): each shader was compiled when
   * first drawn, one after another, and then Safari built what it needs to draw with it. Here they are all asked for at
   * once, so the graphics chip compiles them side by side while the page waits on a timer (KHR_parallel_shader_compile;
   * browsers without it report them ready at once). Then one object for each is drawn into a tiny picture like the real
   * one, a few at a time, so the rest of that work is done in small steps.
   * Those of the first picture are asked for first, so it can be shown while the rest are still on their way:
   * returns the shaders still to wait for, and one object to draw with each.
   */
  async function prepare(soon) {
    const all = [];
    scene.traverse((o) => (o.isMesh || o.isPoints || o.isLine) && all.push(o));
    all.sort((a, b) => (soon.has(b) ? 1 : 0) - (soon.has(a) ? 1 : 0));
    const first = new Map(), // each shader, and the first object to use it
      now = new Set(); // the shaders the first picture needs
    // the run is drawn into the composer's picture, never straight to the screen, and that changes the shaders
    renderer.setRenderTarget(composer.renderTarget1);
    for (const o of all)
      renderer.compile(o, camera, scene).forEach((m) => {
        const p = renderer.properties.get(m).currentProgram;
        if (!p) return;
        if (!first.has(p)) first.set(p, o);
        if (soon.has(o)) now.add(p);
      });
    // and the passes that finish the picture (glow, colour), which the first picture needs too: only waited for, as they
    // are not drawn on their own
    const flat = new T.Scene(),
      quad = new T.PlaneGeometry(2, 2);
    for (const pass of [...composer.passes, composer.copyPass])
      for (const v of Object.values(pass || {}))
        for (const m of [v].flat())
          if (m?.isMaterial) {
            const q = new T.Mesh(quad, m);
            q.frustumCulled = false;
            flat.add(q);
          }
    renderer.compile(flat, camera).forEach((m) => {
      const p = renderer.properties.get(m).currentProgram;
      if (p && !first.has(p)) {
        first.set(p, null);
        now.add(p);
      }
    });
    quad.dispose();
    renderer.setRenderTarget(null);
    await settle(new Map([...now].map((p) => [p, first.get(p)])), 0.88, 0.93);
    return new Map([...first].filter(([p]) => !now.has(p)));
  }
  /**
   * Wait for these shaders (each with an object that uses it) to be compiled, then draw each object alone into a tiny
   * picture, so Safari builds what it needs to draw with it now and not mid-run. Drawing while others are still
   * compiling was tried: each draw then waits behind the compiling, and the page froze for longer.
   * Tells the page how far along it is, from `from` to `to`.
   */
  async function settle(programs, from, to) {
    const todo = new Map(programs),
      total = todo.size || 1,
      all = [];
    scene.traverse((o) => (o.isMesh || o.isPoints || o.isLine) && all.push(o));
    const tiny = new T.WebGLRenderTarget(4, 4, {
        type: T.HalfFloatType,
        samples: 2,
        depthTexture: new T.DepthTexture(4, 4),
      }),
      shadows = renderer.shadowMap.needsUpdate;
    const half = from + (to - from) * 0.4;
    while ([...todo.keys()].some((p) => !p.isReady())) {
      const done = [...todo.keys()].filter((p) => p.isReady()).length;
      await tick(from + ((half - from) * done) / total);
      await new Promise((r) => setTimeout(r, 30));
    }
    const list = [...new Set(todo.values())].filter(Boolean);
    let i = 0;
    while (i < list.length) {
      const keep = all.map((o) => [o, o.visible, o.frustumCulled]),
        lifted = [];
      all.forEach((o) => (o.visible = false));
      renderer.shadowMap.needsUpdate = false;
      // as many as fit in about 40 ms, so a phone that needs longer for each still answers in between
      const start = performance.now();
      do {
        const o = list[i++];
        for (let q = o.parent; q && q !== scene; q = q.parent)
          if (!q.visible) {
            q.visible = true;
            lifted.push(q);
          }
        o.visible = true;
        o.frustumCulled = false;
        renderer.setRenderTarget(tiny);
        renderer.render(scene, camera);
        o.visible = false;
      } while (i < list.length && performance.now() - start < 40);
      renderer.setRenderTarget(null);
      // groups first: a mesh can hold others, and keeps its own setting
      lifted.forEach((q) => (q.visible = false));
      keep.forEach(([o, v, c]) => ((o.visible = v), (o.frustumCulled = c)));
      renderer.shadowMap.needsUpdate = shadows;
      await tick(half + ((to - half) * i) / list.length);
    }
    tiny.dispose();
  }
  /** Draw the whole route once, tiny and unseen, so no shader compiles and no picture uploads in the middle of the run. */
  async function rehearse() {
    const keep = crowd.map(({ q, lat, lane, dir, side }) => ({
      q,
      lat,
      lane,
      dir,
      side,
    }));
    star.warm = true;
    mon.warm = true;
    const full = ratio;
    ratio = 0.2;
    CW = 0;
    // every 40 m, and the one short stretch with a shader of its own
    const spots = [348];
    for (let s = -LEAD; s <= END; s += 40) spots.push(s);
    for (const l of [12, 45, 75, 105, 135, 168]) spots.push(TIP + l);
    for (const [i, s] of spots.entries()) {
      for (const yaw of [0, Math.PI])
        frame(s, 0, 0.016, true, { yaw, pitch: 0 });
      await tick(0.96 + (0.03 * i) / spots.length);
    }
    shadowShaders();
    ratio = full;
    CW = 0;
    arrivals.reset();
    crowd.forEach((k, i) => Object.assign(k, keep[i], { yaw: null }));
    star.warm = false;
    star.live = false;
    mon.warm = false;
  }
  /** Pick the sharpest picture this computer can draw in time, before anyone sees it. */
  function fit() {
    const cost = (r) => {
      ratio = r;
      CW = 0;
      const ms = [];
      for (let i = 0; i < 7; i++) {
        const t = performance.now();
        frame(HEAVY, 0, 0, true);
        const done = wait();
        if (i > 1) ms.push(done - t);
      }
      return ms.sort((a, b) => a - b)[2];
    };
    const top = ratio;
    const budget = 13,
      most = cost(top);
    if (most > budget) {
      const least = top > 1 ? cost(1) : most; // time grows with the number of pixels, ratio squared
      const k = clamp((budget - least) / Math.max(most - least, 0.1), 0, 1);
      ratio = Math.sqrt(1 + k * (top * top - 1));
      // a slow graphics chip gets a softer picture rather than a jerky run
      if (least > 28) ratio = Math.max(0.7, Math.sqrt(28 / least));
    }
    CW = 0;
  }
  // the runner's own body is never drawn from there, but it still throws its shadow on the ground
  const LANDS = 0.39; // how far through the running clip a foot touches the ground, the other half a stride later
  const head = runner.getObjectByName("Bip01_Head"),
    HEAD = 1.545; // its height on average while running
  const bodily = [];
  runner.traverse((o) => {
    if (o.isMesh)
      bodily.push([o.material, o.material.colorWrite, o.material.depthWrite]);
  });
  function setEyes(on) {
    eyes = on;
    grade.uniforms.uGlass.value = on ? 1 : 0;
    bodily.forEach(([m, color, depth]) => {
      m.colorWrite = !on && color;
      m.depthWrite = !on && depth;
    });
  }
  setNight(opt.night);
  if (!opt.ratio) {
    // the first picture as soon as its own shaders are ready; the page shows it still while the rest get ready behind it
    const later = await prepare(firstView());
    frame(-LEAD, 0, 0.016, true);
    opt.onShow?.();
    await settle(later, 0.93, 0.96);
    await rehearse();
    fit();
    shade = 0;
  }
  size();
  frame(-LEAD, 0, 0.016, true);
  await tick(1);
  state.self = self;
  state.lens = lens;
  state.monitors = mon;
  state.branch = branch;
  state.dogs = dogs;
  state.kid = kid;
  return {
    // outside this file metres count from the MRT exit
    frame: (m, ...rest) => frame(m - LEAD, ...rest),
    setNight,
    setEyes,
    /** the runner's feet: steps a second, and seconds until the next one lands */
    steps() {
      const rate = (2 * aRun.timeScale) / clips.run.duration,
        half = ((aRun.time / clips.run.duration - LANDS) * 2) % 1;
      return { rate, next: rate ? (half < 0 ? -half : 1 - half) / rate : 0 };
    },
    /** a lizard is crossing just ahead: Auto-run waits */
    blocked: () => mon.blocked,
    state,
    camera,
    scene,
    renderer,
    dispose() {
      renderer.dispose();
      composer.dispose();
      rt.dispose();
      aoA.dispose();
      aoB.dispose();
      // Give the graphics memory back now rather than whenever the browser next clears up, a few hundred MB later.
      // A canvas still on the page (a hot reload while developing) is used again, and a lost context would leave it blank.
      if (!canvas.isConnected) renderer.forceContextLoss();
    },
  };
}
