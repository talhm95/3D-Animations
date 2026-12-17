// The crutch as three.js geometry, built from code in millimetres: x forward (handle side), y up, z sideways.
// The tubes carry the stress map in their shader: nominal stress from mech.js along the height and round the
// circumference, multiplied near each hole by Kirsch's solution for a hole in a stretched plate. The holes are cut in
// the shader too, so changing their size or direction never rebuilds a boolean.
import * as THREE from 'three';
import {GEO, H_MIN} from './mech.js';

const V2 = THREE.Vector2;
const V3 = THREE.Vector3;
export const STRESS_MAX = 60; // top of the colour scale, MPa
export const BANDS = 12;
export const RAMP = ['#e6ecec', '#ffdc73', '#ff9d33', '#e2432b', '#7d0f22'];

// ------------------------------------------------------------ shared material code
const lin = RAMP.map((c) => new THREE.Color(c));
// a clear film: thin face-on, dense and bright where it turns edge-on
const FILM = `float rim = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.2);
diffuseColor.a = min(1.0, diffuseColor.a * (0.72 + 2.2 * rim));
outgoingLight += diffuseColor.rgb * (0.12 + 1.1 * rim);
`;
function stressMaterial(u, {flat = false, film = false, ...look} = {}) {
  const m = new THREE.MeshStandardMaterial({color: '#d6dde0', metalness: 0.92, roughness: 0.27, alphaToCoverage: true, side: THREE.DoubleSide, ...look});
  m.customProgramCacheKey = () => (flat ? 'cut' : film ? 'film' : 'tube');
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aT;\nvarying vec4 vT;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvT = aT;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec4 vT; // height along the tube, x/R, z/R, 1 on a hole's own wall
uniform sampler2D uTex;
uniform vec2 uSpan, uWin;
uniform float uH, uN; // the topmost hole, and how many follow it one pitch apart
uniform float uA, uR, uPlane, uLoad, uOn;
uniform vec3 uRamp[5];
float kirsch(float r, float c) { // von Mises stress round a hole (r in radii, c = cos of the angle from the load)
  float i2 = 1.0 / (r * r), i4 = i2 * i2;
  float c2 = 2.0 * c * c - 1.0, s2 = sqrt(max(0.0, 1.0 - c2 * c2));
  float rr = 0.5 * (1.0 - i2) + 0.5 * (1.0 - 4.0 * i2 + 3.0 * i4) * c2;
  float tt = 0.5 * (1.0 + i2) - 0.5 * (1.0 + 3.0 * i4) * c2;
  float rt = -0.5 * (1.0 + 2.0 * i2 - 3.0 * i4) * s2;
  return sqrt(max(0.0, rr * rr - rr * tt + tt * tt + 3.0 * rt * rt));
}
float near(float lat, float dh, float i) { // how much hole number i raises the stress here
  float q = length(vec2(lat, dh));
  return i < -0.5 || i > uN - 0.5 || q >= uA * 6.0 ? 1.0 : kirsch(max(q / uA, 1.0), dh / max(q, 1e-3));
}
vec3 ramp(float v) {
  v = (floor(clamp(v, 0.0, 0.9999) * ${BANDS}.0) + 0.5) / ${BANDS}.0 * 4.0;
  if (v < 1.0) return mix(uRamp[0], uRamp[1], v);
  if (v < 2.0) return mix(uRamp[1], uRamp[2], v - 1.0);
  if (v < 3.0) return mix(uRamp[2], uRamp[3], v - 2.0);
  return mix(uRamp[3], uRamp[4], v - 3.0);
}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
if (vT.x > uWin.x && vT.x < uWin.y) discard; // this stretch is drawn by the layers
float lat = uR * mix(vT.y, vT.z, uPlane);
// only the nearest hole and its two neighbours reach this point; a loop over all ten took the driver seconds to compile
float i = clamp(floor((uH - vT.x) / ${GEO.pitch}.0 + 0.5), 0.0, uN - 1.0);
float dh = vT.x - uH + i * ${GEO.pitch}.0;
float q = length(vec2(lat, dh));
float cover = vT.w < 0.5 ? smoothstep(-0.5, 0.5, (q - uA) / max(fwidth(q), 1e-4)) : 1.0;
float boost = near(lat, dh, i) * near(lat, dh - ${GEO.pitch}.0, i - 1.0) * near(lat, dh + ${GEO.pitch}.0, i + 1.0);
if (cover < 0.02) discard;
diffuseColor.a *= cover;
vec2 ab = texture2D(uTex, vec2((vT.x - uSpan.x) / (uSpan.y - uSpan.x), 0.5)).xy;
float sig = abs(ab.x - ab.y * vT.y) * boost * uLoad;
diffuseColor.rgb = mix(diffuseColor.rgb, ramp(sig / ${STRESS_MAX}.0), uOn);`,
      )
      // keep the colours close to the legend: a cut face is unshaded, a tube only half shaded while the map is on
      .replace('#include <opaque_fragment>', `outgoingLight = mix(outgoingLight, diffuseColor.rgb * 0.94, ${flat ? '1.0' : '0.5 * uOn'});\n${film ? FILM : ''}#include <opaque_fragment>`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.0, uOn);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.55, uOn);');
  };
  return m;
}

const tubeUniforms = () => {
  const data = new Uint16Array(256 * 4);
  const tex = new THREE.DataTexture(data, 256, 1, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  return {
    uTex: {value: tex}, uSpan: {value: new V2(0, 1)}, uH: {value: 0}, uN: {value: 1},
    uA: {value: 4}, uR: {value: 14}, uPlane: {value: 0}, uLoad: {value: 1}, uOn: {value: 1}, uRamp: {value: lin}, uWin: {value: new V2(1, -1)},
  };
};

// ------------------------------------------------------------ geometry helpers
/** A tube along a planar path: at(s) -> {x, y, tx, ty}. s doubles as the height used for stress and deflection.
 * half: +1 or -1 builds only the half shell facing that way along the holes' axis. */
function tubeGeometry({at, s0, s1, ro, ri, rings = 96, segs = 56, holes = [], a = 0, plane = false, half = 0}) {
  const mid = (plane ? 0 : Math.PI / 2) + (half < 0 ? Math.PI : 0);
  const f0 = half ? mid - Math.PI / 2 : 0;
  const turn = half ? Math.PI : Math.PI * 2;
  const pos = [];
  const nor = [];
  const aT = [];
  const idx = [];
  const put = (s, r, c, sn, sign, w = 0) => {
    const q = at(s);
    const nx = q.ty;
    const ny = -q.tx;
    pos.push(q.x + r * c * nx, q.y + r * c * ny, r * sn);
    nor.push(sign * c * nx, sign * c * ny, sign * sn);
    aT.push(s, (r * c) / ro, (r * sn) / ro, w);
    return pos.length / 3 - 1;
  };
  for (const [r, sign] of [[ro, 1], [ri, -1]]) {
    const base = pos.length / 3;
    for (let i = 0; i <= rings; i++)
      for (let j = 0; j <= segs; j++) {
        const f = f0 + (j / segs) * turn;
        put(s0 + ((s1 - s0) * i) / rings, r, Math.cos(f), Math.sin(f), sign);
      }
    for (let i = 0; i < rings; i++)
      for (let j = 0; j < segs; j++) {
        const p = base + i * (segs + 1) + j;
        const q = p + segs + 1;
        if (sign > 0) idx.push(p, q, p + 1, p + 1, q, q + 1);
        else idx.push(p, p + 1, q, p + 1, q + 1, q);
      }
  }
  // the two end rings
  for (const [s, up] of [[s0, -1], [s1, 1]]) {
    const q = at(s);
    const base = pos.length / 3;
    for (let j = 0; j <= segs; j++) {
      const f = f0 + (j / segs) * turn;
      for (const r of [ri, ro]) {
        put(s, r, Math.cos(f), Math.sin(f), 1);
        nor.splice(-3, 3, up * q.tx, up * q.ty, 0);
      }
    }
    for (let j = 0; j < segs; j++) {
      const p = base + j * 2;
      idx.push(p, p + 1, p + 2, p + 2, p + 1, p + 3);
    }
  }
  // the two long edges of a half shell
  if (half)
    for (const [f, e] of [[f0, -1], [f0 + turn, 1]]) {
      const base = pos.length / 3;
      for (let i = 0; i <= rings; i++)
        for (const r of [ri, ro]) {
          put(s0 + ((s1 - s0) * i) / rings, r, Math.cos(f), Math.sin(f), 1);
          nor.splice(-3, 3, -e * Math.sin(f), 0, e * Math.cos(f));
        }
      for (let i = 0; i < rings; i++) {
        const p = base + i * 2;
        idx.push(p, p + 1, p + 2, p + 2, p + 1, p + 3);
      }
    }
  // the walls of the holes: the exact curve of a cylinder of radius a through the tube
  const n = 28;
  for (const h of holes)
    for (const dir of half ? [half] : [1, -1]) {
      const base = pos.length / 3;
      for (let k = 0; k <= n; k++) {
        const f = (k / n) * Math.PI * 2;
        const v = a * Math.cos(f);
        for (const r of [ri, ro]) {
          const u = dir * Math.sqrt(r * r - v * v);
          const [c, s] = plane ? [u / r, v / r] : [v / r, u / r];
          put(h + a * Math.sin(f), r, c, s, 1, 1);
          nor.splice(-3, 3, plane ? 0 : -Math.cos(f), -Math.sin(f), plane ? -Math.cos(f) : 0);
        }
      }
      for (let k = 0; k < n; k++) {
        const p = base + k * 2;
        idx.push(p, p + 1, p + 2, p + 2, p + 1, p + 3);
      }
    }
  return finish(pos, nor, aT, idx);
}

/** The two cut faces of a tube sliced along its axis, at z = 0. */
function capGeometry({at, s0, s1, ro, ri, rings = 96}) {
  const pos = [];
  const nor = [];
  const aT = [];
  const idx = [];
  for (const c of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= rings; i++) {
      const s = s0 + ((s1 - s0) * i) / rings;
      const q = at(s);
      for (const r of [ri, ro]) {
        pos.push(q.x + r * c * q.ty, q.y - r * c * q.tx, 0);
        nor.push(0, 0, 1);
        aT.push(s, (r * c) / ro, 0, 0);
      }
    }
    for (let i = 0; i < rings; i++) {
      const p = base + i * 2;
      idx.push(p, p + 1, p + 2, p + 2, p + 1, p + 3);
    }
  }
  return finish(pos, nor, aT, idx);
}

function finish(pos, nor, aT, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); // deform() rewrites it
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(aT, 4));
  g.setIndex(idx);
  g.userData.base = Float32Array.from(pos);
  return g;
}

/** Skin closed loops of equal point count, capped at both ends. */
function loft(loops) {
  const pos = [];
  const idx = [];
  const n = loops[0].length;
  for (const l of loops) for (const p of l) pos.push(...p);
  for (let i = 0; i < loops.length - 1; i++)
    for (let j = 0; j < n; j++) {
      const a = i * n + j;
      const b = i * n + ((j + 1) % n);
      idx.push(a, b, a + n, b, b + n, a + n);
    }
  for (const [i, flip] of [[0, 1], [loops.length - 1, 0]]) {
    const c = pos.length / 3;
    const m = loops[i].reduce((q, p) => q.map((v, k) => v + p[k] / n), [0, 0, 0]);
    pos.push(...m);
    for (let j = 0; j < n; j++) {
      const a = i * n + j;
      const b = i * n + ((j + 1) % n);
      idx.push(...(flip ? [a, c, b] : [a, b, c]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const lathe = (pts, seg = 56) => new THREE.LatheGeometry(pts.map(([r, y]) => new V2(r, y)), seg);
export const ss = (a, b, x) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
// the layers: which tube each belongs to, how far it opens, the stretch of height it covers (from the ground)
const LAYERS = [
  {id: 'filmO', tube: 'o', off: 96, from: 396, to: 584, film: '#35c9e6'},
  {id: 'wallO', tube: 'o', off: 69, from: 406, to: 574},
  {id: 'filmI', tube: 'i', off: 45, from: 416, to: 558, film: '#ffb057'},
  {id: 'wallI', tube: 'i', off: 24, from: 424, to: 550},
];

// ------------------------------------------------------------ the crutch
// the upper tube runs straight, then leans back toward the forearm
const BEND0 = 62;
const LEAN = (17 * Math.PI) / 180;
const BR = 150;
const TOP = GEO.cuff + 28;
/** centre line of the upper tube; s is the height relative to the handle */
const upperPath = (s) => {
  const yb = BEND0 + BR * Math.sin(LEAN);
  if (s <= BEND0) return {x: 0, y: s, tx: 0, ty: 1};
  if (s < yb) {
    const a = Math.asin((s - BEND0) / BR);
    return {x: -BR * (1 - Math.cos(a)), y: s, tx: -Math.sin(a), ty: Math.cos(a)};
  }
  return {x: -BR * (1 - Math.cos(LEAN)) - (s - yb) * Math.tan(LEAN), y: s, tx: -Math.sin(LEAN), ty: Math.cos(LEAN)};
};
const straight = (s) => ({x: 0, y: s, tx: 0, ty: 1});

export function buildCrutch() {
  const root = new THREE.Group();
  const plastic = new THREE.MeshStandardMaterial({color: '#eef3f4', roughness: 0.32, metalness: 0});
  const core = new THREE.MeshStandardMaterial({color: '#ff7a45', roughness: 0.42, metalness: 0});
  const soft = new THREE.MeshStandardMaterial({color: '#34444b', roughness: 0.72, metalness: 0});
  const rubber = new THREE.MeshStandardMaterial({color: '#39464b', roughness: 0.85, metalness: 0});
  const steel = new THREE.MeshStandardMaterial({color: '#dfe3e6', roughness: 0.25, metalness: 0.95});
  const CLIP = new THREE.Plane(new V3(0, 0, -1), 0);
  const collarMat = new THREE.MeshStandardMaterial({color: '#eef3f4', roughness: 0.32, side: THREE.DoubleSide});

  const U = {o: tubeUniforms(), i: tubeUniforms()};
  const mat = {o: stressMaterial(U.o, {envMapIntensity: 1.25}), i: stressMaterial(U.i, {envMapIntensity: 1.25})};
  const capMat = {o: stressMaterial(U.o, {flat: true}), i: stressMaterial(U.i, {flat: true})};
  // the layers share their tube's holes and dimensions, but never its window or its stress map
  const own = (k) => ({...U[k], uWin: {value: new V2(1, -1)}, uOn: {value: 0}});
  const wallMat = {o: stressMaterial(own('o'), {color: '#f2f6f7', roughness: 0.3, envMapIntensity: 1.55}), i: stressMaterial(own('i'), {color: '#f2f6f7', roughness: 0.3, envMapIntensity: 1.55})};
  const mesh = (g, m, parent = root) => {
    const q = new THREE.Mesh(g, m);
    q.castShadow = true;
    q.frustumCulled = false;
    parent.add(q);
    return q;
  };
  const tube = {o: mesh(new THREE.BufferGeometry(), mat.o), i: mesh(new THREE.BufferGeometry(), mat.i)};
  const cap = {o: mesh(new THREE.BufferGeometry(), capMat.o), i: mesh(new THREE.BufferGeometry(), capMat.i)};
  cap.o.castShadow = cap.i.castShadow = false;
  const G = {};
  for (const k of ['handle', 'cuff', 'collar', 'button', 'tip', 'washer']) root.add((G[k] = new THREE.Group()));
  G.grip = new THREE.Group();
  G.handle.add(G.grip);

  // handle: a palm-shaped grip on a sleeve round the tube
  {
    const st = [
      [8, 20, 15, 0], [20, 15.5, 13.5, 0.5], [34, 13.5, 13.5, 1.5], [56, 15, 15, 2], [78, 15, 14.5, 2.5], [98, 13.2, 13.2, 3.5],
      [114, 14, 13.4, 6], [124, 15.5, 13, 9], [130, 13, 10.5, 10], [133, 7, 6, 10],
    ];
    const cv = new THREE.CatmullRomCurve3(st.map((q) => new V3(q[1], q[2], q[3])));
    const xs = new THREE.CatmullRomCurve3(st.map((q) => new V3(q[0], 0, 0)));
    const skin = (k, x1) => {
      const loops = [];
      for (let i = 0; i <= 60; i++) {
        const q = cv.getPoint(i / 60);
        const x = xs.getPoint(i / 60).x * x1;
        loops.push(Array.from({length: 40}, (_, j) => {
          const f = (-j / 40) * Math.PI * 2; // this way round, so the faces point outward
          const e = (v) => Math.sign(v) * Math.abs(v) ** 0.9;
          return [x, q.z + k * q.x * e(Math.sin(f)), k * q.y * e(Math.cos(f))];
        }));
      }
      return loft(loops);
    };
    mesh(skin(1, 1), soft, G.grip); // soft sleeve
    mesh(skin(0.6, 0.94), core, G.handle); // rigid core inside it
  }
  const hub = mesh(new THREE.BufferGeometry(), plastic, G.handle);

  // cuff: an open ring that holds the forearm from behind
  const cuffMesh = mesh(new THREE.BufferGeometry(), plastic, G.cuff);
  const cuffGeometry = (ro) => {
    const R = 45;
    const amax = (128 * Math.PI) / 180;
    const loops = [];
    for (let i = 0; i <= 64; i++) {
      const k = (i / 64) * 2 - 1;
      const a = k * amax;
      const end = Math.sqrt(Math.max(0.02, 1 - Math.abs(k) ** 14));
      const hh = (37 - 13 * k * k) * end;
      const th = 2.6 * Math.max(0.35, end);
      loops.push(Array.from({length: 20}, (_, j) => {
        const f = (j / 20) * Math.PI * 2;
        const e = (v) => Math.sign(v) * Math.abs(v) ** 0.55;
        const y = hh * e(Math.sin(f));
        const r = R + th * e(Math.cos(f)) + 5 * (y / 37) ** 2 * Math.sign(y) * 0.6;
        return [ro + R + 2 - r * Math.cos(a), y, r * Math.sin(a)];
      }));
    }
    return loft(loops);
  };
  const saddle = mesh(new THREE.BufferGeometry(), plastic, G.cuff);

  const collar = mesh(new THREE.BufferGeometry(), collarMat, G.collar);
  const tip = mesh(new THREE.BufferGeometry(), rubber, G.tip);
  const washer = mesh(new THREE.BufferGeometry(), steel, G.washer);

  // the layers: two half shells each, opening along the button's axis
  // forceSinglePass: otherwise three draws a clear two-sided material twice and recompiles it on every frame
  const layers = LAYERS.map((l) => {
    const m = l.film
      ? stressMaterial(own(l.tube), {film: true, color: l.film, transparent: true, forceSinglePass: true, opacity: 0.46, metalness: 0.15, roughness: 0.08, alphaToCoverage: false, depthWrite: false, envMapIntensity: 1.7})
      : wallMat[l.tube];
    return {...l, mat: m, half: [1, -1].map((dir) => ({dir, mesh: mesh(new THREE.BufferGeometry(), m)}))};
  });
  // where the window was cut, the rest of each tube shows its wall
  const edgeMat = new THREE.MeshStandardMaterial({color: '#f4f7f8', metalness: 0.6, roughness: 0.35, side: THREE.DoubleSide});
  const edges = ['o', 'o', 'i', 'i'].map((k) => ({k, mesh: mesh(new THREE.BufferGeometry(), edgeMat)}));

  // spring button: two domed pins on a U spring inside the lower tube
  const pins = [new THREE.Group(), new THREE.Group()];
  const spring = new THREE.Group();
  const clip = new THREE.Group();
  clip.add(...pins, spring);
  G.button.add(clip);
  const pinMesh = pins.map((g) => mesh(new THREE.BufferGeometry(), steel, g));
  const springMesh = mesh(new THREE.BufferGeometry(), steel, spring);

  // forces
  const red = new THREE.MeshBasicMaterial({color: '#ff5a2b', toneMapped: false});
  const arrow = () => {
    const g = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 1, 16).translate(0, 0.5, 0), red);
    const head = new THREE.Mesh(new THREE.ConeGeometry(9, 24, 24).rotateX(Math.PI).translate(0, 12, 0), red);
    g.add(shaft, head);
    root.add(g);
    // the arrow's point sits at p, its shaft runs back along -dir
    g.userData.set = (p, dir, len) => {
      g.visible = len > 3;
      g.position.copy(p);
      g.quaternion.setFromUnitVectors(new V3(0, -1, 0), dir.clone().normalize());
      const hd = Math.min(1, len / 40);
      head.scale.setScalar(hd);
      shaft.position.y = 22 * hd;
      shaft.scale.y = Math.max(0.1, len - 22 * hd);
    };
    return g;
  };
  const arrows = {hand: arrow(), ground: arrow(), cuff: arrow()};
  const DASH = 46;
  const dashes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.9, 0.9, 1, 8), red, DASH);
  dashes.frustumCulled = false;
  root.add(dashes);
  // bending moment, drawn beside the tube at true height
  const MN = 80;
  const moment = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: 0.24, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false}));
  moment.geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((MN + 1) * 6), 3));
  moment.geometry.setIndex(Array.from({length: MN}, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3]).flat());
  moment.frustumCulled = false;
  const line = () => {
    const l = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({color: '#ffffff'}));
    l.geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((MN + 1) * 3), 3));
    l.frustumCulled = false;
    return l;
  };
  const mEdge = line();
  const mAxis = line();
  const momentG = new THREE.Group();
  momentG.add(moment, mEdge, mAxis);
  root.add(momentG);
  // marker ring for the height being read off a chart
  const probe = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 12, 64).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({color: '#ffffff', toneMapped: false}));
  probe.visible = false;
  root.add(probe);

  // millimetres drawn per N mm: one fixed scale, shrunk only when the diagram would leave the picture
  const momentScale = () => Math.min(70 / 27000, 130 / A.L.M(A.p.h));
  let A = null; // the current analysis
  let key = '';
  const half = THREE.DataUtils.toHalfFloat;

  /** New analysis: refill the stress tables, rebuild the geometry only when a dimension changed. */
  const setAnalysis = (an) => {
    A = an;
    const {p, L, Di, full} = an;
    const ro = {o: p.D / 2, i: Di / 2};
    const ri = {o: p.D / 2 - p.t, i: Di / 2 - p.ti};
    const span = {o: [-GEO.outerBelow, TOP], i: [GEO.innerBottom, GEO.innerTop]};
    for (const k of ['o', 'i']) {
      const u = U[k];
      const d = u.uTex.value.image.data;
      const [a, b] = span[k];
      for (let i = 0; i < 256; i++) {
        const z = a + ((i + 0.5) / 256) * (b - a) + (k === 'o' ? p.h : 0);
        const M = k === 'o' ? L.Mo(z) : L.Mi(z);
        const F = k === 'o' ? L.No(z) : L.Ni(z);
        d[i * 4] = half(-F / full[k].A);
        d[i * 4 + 1] = half((M * ro[k]) / full[k].I);
        d[i * 4 + 3] = half(1);
      }
      u.uTex.value.needsUpdate = true;
      u.uSpan.value.set(a, b);
      u.uA.value = p.d / 2;
      u.uR.value = ro[k];
      u.uPlane.value = p.holes === 'plane' ? 1 : 0;
      u.uN.value = k === 'o' ? GEO.holes : 1;
      u.uH.value = k === 'o' ? -GEO.firstHole : GEO.zButton;
    }
    const now = [p.D, p.t, p.ti, p.d, p.holes, p.h].join();
    if (now === key) return;
    key = now;
    const plane = p.holes === 'plane';
    const set = (m, g) => {
      m.geometry.dispose();
      m.geometry = g;
    };
    const common = {a: p.d / 2, plane};
    for (const l of layers) {
      const base = l.tube === 'o' ? p.h : 0;
      const grow = l.film ? 0.9 : 0;
      const s0 = Math.max(span[l.tube][0], l.from - base);
      const s1 = l.to - base;
      const hs = (l.tube === 'o' ? Array.from({length: GEO.holes}, (_, i) => -GEO.firstHole - GEO.pitch * i) : [GEO.zButton]).filter((z) => z > s0 + p.d && z < s1 - p.d);
      l.s = [s0, s1];
      for (const q of l.half)
        set(q.mesh, tubeGeometry({at: straight, s0, s1, ro: ro[l.tube] + grow, ri: l.film ? ro[l.tube] + 0.3 : ri[l.tube], rings: 4, segs: 40, holes: hs, half: q.dir, ...common}));
    }
    for (const [i, e] of edges.entries()) {
      const l = layers.find((q) => q.tube === e.k && !q.film);
      set(e.mesh, new THREE.RingGeometry(ri[e.k], ro[e.k], 48).rotateX(-Math.PI / 2));
      e.y = l.s[i % 2] + (e.k === 'o' ? p.h : 0);
      e.real = e.k === 'i' || i % 2 || l.s[0] > span.o[0];
    }
    set(washer, lathe([[4, 6], [ro.i + 3, 6], [ro.i + 3, 9], [4, 9], [4, 6]]));
    set(tube.o, tubeGeometry({at: upperPath, s0: span.o[0], s1: span.o[1], ro: ro.o, ri: ri.o, rings: 130, holes: Array.from({length: GEO.holes}, (_, i) => -GEO.firstHole - GEO.pitch * i), ...common}));
    set(tube.i, tubeGeometry({at: straight, s0: span.i[0], s1: span.i[1], ro: ro.i, ri: ri.i, rings: 80, holes: [GEO.zButton], ...common}));
    set(cap.o, capGeometry({at: upperPath, s0: span.o[0], s1: span.o[1], ro: ro.o, ri: ri.o, rings: 130}));
    set(cap.i, capGeometry({at: straight, s0: span.i[0], s1: span.i[1], ro: ro.i, ri: ri.i, rings: 80}));
    const R = ro.o;
    set(hub, lathe([[R + 0.2, -46], [R + 2.5, -46], [R + 4, -44], [R + 4.6, -30], [R + 6.5, -10], [R + 6.5, 14], [R + 4.6, 32], [R + 4, 42], [R + 2.5, 44], [R + 0.2, 44]]));
    set(collar, lathe([[ro.i + 0.2, -522], [R + 2.6, -522], [R + 3.6, -520], [R + 3.6, -501], [R + 2.6, -499], [R + 0.1, -499], [R + 0.1, -515], [ro.i + 0.2, -515], [ro.i + 0.2, -522]]));
    set(cuffMesh, cuffGeometry(R));
    set(saddle, lathe([[R + 0.2, -26], [R + 2.2, -26], [R + 3.4, -24], [R + 3.4, 24], [R + 2.2, 26], [R + 0.2, 26]]));
    const q = ro.i;
    set(tip, lathe([[0, 0], [19, 0], [22.5, 2.5], [23, 5], [23, 9], [21, 11], [21, 14], [22, 15], [22, 18], [19.5, 20], [18, 25], [q + 5, 36], [q + 4, 56], [q + 3, 60], [q + 1.5, 61.5], [q, 61.5]]));
    // button
    const pr = p.d / 2 - 0.25;
    const reach = R + 2.4;
    const back = ri.i - 2.2;
    for (const m of pinMesh) set(m, lathe([[0, back], [pr * 1.5, back], [pr * 1.5, back + 1.4], [pr, back + 1.4], [pr, reach - 1.8], [pr * 0.82, reach - 0.6], [pr * 0.45, reach], [0, reach + 0.15]], 32));
    pins[0].rotation.set(0, 0, -Math.PI / 2);
    pins[1].rotation.set(0, 0, Math.PI / 2);
    const w = back + 0.4;
    set(springMesh, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[w, 7, 0], [w, 0, 0], [w * 0.97, -18, 0], [w * 0.8, -40, 0], [w * 0.45, -56, 0], [0, -62, 0], [-w * 0.45, -56, 0], [-w * 0.8, -40, 0], [-w * 0.97, -18, 0], [-w, 0, 0], [-w, 7, 0]].map((v) => new V3(...v))), 80, 1.25, 10));
    springMesh.scale.z = 2.6;
    clip.rotation.y = plane ? 0 : Math.PI / 2;
    G.button.userData.travel = p.t + 3.4;
  };

  let tick = 0;
  const tmp = new V3();
  const dashM = new THREE.Matrix4();
  const qt = new THREE.Quaternion();
  const UP = new V3(0, 1, 0);
  /** Pose one frame. h: shown handle height; load 0..1; press 0..1; scale: deflection scale. ex 0..1 takes the crutch
   * apart: first the parts leave the tubes, then the tube walls open in layers; spread widens that fan, t breathes. */
  const pose = ({h, load, press, ex, scale, cut, stress, showMoment, showLine, probeZ, spread = 1, t = 0}) => {
    const {p, L} = A;
    tick++;
    const k = load * scale;
    const bend = (z) => k * A.y(Math.max(0, Math.min(p.h + TOP, z)));
    const slope = (z) => (bend(z + 2) - bend(z - 2)) / 4;
    const e1 = ss(0, 0.55, ex);
    const e2 = ss(0.45, 1, ex);

    const deform = (g, dy, abs) => {
      // nothing to do while it stands still, as it does in pieces; a new analysis resets this
      const is = `${k}/${dy}`;
      if (g.userData.is === is) return;
      g.userData.is = k ? `${is}/${tick}` : is;
      const base = g.userData.base;
      const at = g.attributes.aT.array;
      const out = g.attributes.position.array;
      let last = NaN;
      let b = 0;
      for (let i = 0, j = 0; i < base.length; i += 3, j += 4) {
        if (at[j] !== last) {
          last = at[j];
          b = k ? bend(last + abs) : 0;
        }
        out[i] = base[i] + b;
        out[i + 1] = base[i + 1] + dy;
        out[i + 2] = base[i + 2];
      }
      g.attributes.position.needsUpdate = true;
    };
    deform(tube.o.geometry, h, p.h);
    deform(tube.i.geometry, 0, 0);
    cap.o.visible = cap.i.visible = cut;
    if (cut) {
      deform(cap.o.geometry, h, p.h);
      deform(cap.i.geometry, 0, 0);
    }
    const planes = cut ? [CLIP] : null;
    for (const m of [mat.o, mat.i, collarMat])
      if ((m.clippingPlanes === null) === cut) {
        m.clippingPlanes = planes;
        m.needsUpdate = true;
      }
    for (const q of [U.o, U.i]) {
      q.uLoad.value = load;
      q.uOn.value = stress * (1 - e1);
    }
    // the layers
    const open = e2 > 0.001;
    const axis = p.holes === 'plane' ? [1, 0] : [0, 1];
    layers.forEach((l, i) => {
      const k = ss(0.1 * i, 0.64 + 0.12 * i, e2);
      const d = l.off * spread * k * (1 + 0.018 * Math.sin(t * 1.1 + i));
      if (l.film) l.mat.opacity = 0.46 * ss(0, 0.12, e2);
      for (const q of l.half) {
        q.mesh.visible = open;
        q.mesh.position.set(axis[0] * q.dir * d, l.tube === 'o' ? h : 0, axis[1] * q.dir * d);
        // each half turns a little, so its inside catches the light
        q.mesh.rotation.y = -0.42 * k * q.dir;
      }
      if (!l.film) U[l.tube].uWin.value.set(open ? l.s[0] - 0.01 : 1, open ? l.s[1] : -1);
    });
    for (const e of edges) {
      e.mesh.visible = open && !!e.real;
      e.mesh.position.y = e.y;
    }

    const ride = (g, z, dx, y) => {
      g.position.set(dx + bend(z), y, 0);
      g.rotation.z = -slope(z);
    };
    ride(G.handle, p.h, 105 * e1, h);
    G.grip.position.x = 125 * e1;
    const c = upperPath(GEO.cuff);
    ride(G.cuff, p.h + GEO.cuff, c.x + 105 * e1, h + GEO.cuff + 85 * e1);
    G.cuff.rotation.z += LEAN;
    ride(G.collar, L.zo, 0, h - 190 * e1);
    // the collar's lathe is drawn at its place on the upper tube: turn it about its own centre, not the handle
    G.collar.rotation.z = 0;
    ride(G.button, GEO.zButton, 0, GEO.zButton);
    G.tip.position.set(0, -110 * e1, 0);
    G.washer.position.set(0, -52 * e1, 0);
    G.washer.visible = e1 > 0;
    G.tip.rotation.z = -slope(20);
    const tr = G.button.userData.travel * press - 3 * e2;
    pins[0].position.x = -tr;
    pins[1].position.x = tr;
    spring.scale.x = 1 - tr / (A.Di / 2);

    // forces: the hand's, the ground's and the cuff's, with the line of action between tip and palm
    const on = load * (1 - e1);
    const len = on * (45 + 75 * Math.min(2.4, L.P / 490));
    const palm = tmp.set(p.e + bend(p.h), h + 19, 0).clone();
    const dirHand = p.cuff ? new V3(0, -1, 0) : new V3(-p.e, -p.h, 0);
    arrows.hand.userData.set(palm, dirHand, len);
    arrows.ground.userData.set(new V3(0, -1, 0), new V3(L.H / L.P, 1, 0), len);
    const cz = p.h + GEO.cuff;
    arrows.cuff.userData.set(new V3(c.x + p.D / 2 + 94 + bend(cz), h + GEO.cuff, 0), new V3(-1, 0, 0), p.cuff ? len * 0.6 : 0);
    dashes.visible = showLine && on > 0.02;
    if (dashes.visible) {
      const dir = new V3(L.H / L.P, 1, 0).normalize();
      qt.setFromUnitVectors(UP, dir);
      const step = p.h / dir.y / DASH;
      for (let i = 0; i < DASH; i++) {
        dashM.compose(tmp.copy(dir).multiplyScalar((i + 0.5) * step), qt, new V3(1, step * 0.56, 1));
        dashes.setMatrixAt(i, dashM);
      }
      dashes.instanceMatrix.needsUpdate = true;
    }
    momentG.visible = showMoment && ex < 0.02;
    if (momentG.visible) {
      const top = p.cuff ? p.h + GEO.cuff : p.h;
      const x0 = -78;
      const s = momentScale();
      const f = moment.geometry.attributes.position;
      const e = mEdge.geometry.attributes.position;
      const a = mAxis.geometry.attributes.position;
      for (let i = 0; i <= MN; i++) {
        // two samples at the handle, so the jump is a clean step
        const z = i <= MN / 2 ? (p.h * i) / (MN / 2) : p.h + 0.01 + ((top - p.h) * (i - MN / 2 - 1)) / (MN / 2 - 1);
        const v = x0 - L.M(Math.min(z, top)) * s * load;
        const y = Math.min(z, top);
        f.setXYZ(i * 2, x0, y, 0);
        f.setXYZ(i * 2 + 1, v, y, 0);
        e.setXYZ(i, v, y, 0);
        a.setXYZ(i, x0, y, 0);
      }
      f.needsUpdate = e.needsUpdate = a.needsUpdate = true;
    }
    probe.visible = probeZ != null && ex < 0.02;
    if (probe.visible) {
      const R = (probeZ < L.zo ? A.Di : p.D) / 2 + 5;
      probe.scale.setScalar(R);
      probe.position.set(upperPath(probeZ - p.h).x + bend(probeZ), probeZ, 0);
    }
    root.userData.state = {bend, h, load, len};
    root.updateMatrixWorld(true);
  };

  /** Where each label points, in world millimetres, for the pose just drawn. */
  const anchor = (id) => {
    const {p} = A;
    const {bend, h, load, len} = root.userData.state;
    const R = p.D / 2;
    const up = h - p.h;
    const layer = layers.find((l) => id.startsWith(l.id));
    if (layer) {
      // 'wallO+t': the top end of the half that opens to +, 'wallO-b': the bottom end of the other one
      const q = layer.half[id.includes('+') ? 0 : 1];
      const r = layer.tube === 'o' ? R : A.Di / 2;
      const plane = p.holes === 'plane';
      return q.mesh.localToWorld(new V3(plane ? q.dir * r : 0, layer.s[id.endsWith('t') ? 1 : 0], plane ? 0 : q.dir * r));
    }
    const at = {
      cuff: () => G.cuff.localToWorld(new V3(R + 2, 34, 42)),
      handle: () => G.grip.localToWorld(new V3(118, 10, 0)),
      grip: () => G.grip.localToWorld(new V3(118, 10, 0)),
      core: () => G.handle.localToWorld(new V3(92, 4, 0)),
      washer: () => G.washer.localToWorld(new V3(A.Di / 2 + 3, 8, 0)),
      clip: () => new V3(0, GEO.zButton - 61, 0),
      hand: () => new V3(p.e + bend(p.h), h + 19 + len * 0.6, 0),
      outer: () => new V3(bend(p.h - 150) + R * 0.6, p.h - 150 + up, R * 0.8),
      button: () => new V3(bend(GEO.zButton) + (p.holes === 'plane' ? R + 2 : 0), GEO.zButton, p.holes === 'plane' ? 0 : R + 2),
      inner: () => new V3(bend(180) + (A.Di / 2) * 0.6, 180, (A.Di / 2) * 0.8),
      collar: () => G.collar.localToWorld(new V3(R + 3, -510, 0)),
      outer2: () => new V3(bend(557) + R - p.t / 2, 557, 0),
      inner2: () => new V3(bend(430) + (A.Di - p.ti) / 2, 430, 0),
      tip: () => G.tip.localToWorld(new V3(20, 14, 10)),
      ground: () => new V3(0, -1 - len * 0.6, 0),
      moment: () => new V3(-78 - A.L.M(p.h) * momentScale() * 0.7 * load, p.h * 0.8, 0),
      weak: () => {
        const w = A.focus.row;
        const side = A.focus.side;
        const inner = w.tube === 'i';
        const r = inner ? A.Di / 2 : R;
        // a hole in the bending plane peaks at its side edges, not at its middle
        const edge = w.hole && p.holes === 'plane' ? p.d / 2 : 0;
        const x = side === 'edge' ? p.d / 2 : (side === 'tension' ? -1 : 1) * Math.sqrt(r * r - edge * edge);
        const z = w.id === 'handle' ? w.z - 49 : w.z;
        return new V3(x + bend(z), z + (inner ? 0 : up), side === 'edge' ? r : edge);
      },
    };
    return at[id]();
  };
  return {root, setAnalysis, pose, anchor, H_MIN};
}
