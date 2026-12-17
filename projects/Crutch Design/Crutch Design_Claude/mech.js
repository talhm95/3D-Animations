// The mechanics of an adjustable forearm crutch. Units: N, mm, MPa. No three.js in here: the 3D model, the charts and
// the figures all read from analyse(), so nothing on screen can disagree with anything else.
//
// Height z runs up from the ground. The handle points to +x, so the hand force P acts at x = +e.
//   upper tube (outer): carries the handle, the cuff and the row of adjustment holes
//   lower tube (inner): carries the rubber tip and the spring button, which sits at a fixed height above the ground
//
// Statics. With the cuff unloaded the crutch is a two-force member: the force runs straight from the tip to the palm
// and M(z) = P * (distance from that line to the tube axis) = P e z / h. A loaded cuff adds a horizontal force
// C = P e / (h + hv), which takes part of the moment off the tube.

export const MAT = {name: '6061-T6', E: 68900, Sy: 276, Sut: 310, Sf: 96.5, peterson: 0.51, rho: 2.7e-6};
// Marin factors for the fatigue strength: machined surface, 99 % reliability; the size factor depends on the diameter
export const MARIN = {ka: 4.51 * MAT.Sut ** -0.265, ke: 0.814, axial: 0.85};
export const G0 = 9.81;

export const GEO = {
  zButton: 505, // button height above the ground
  firstHole: 265, // topmost hole below the handle
  pitch: 25,
  holes: 10,
  outerBelow: 515, // the outer tube ends this far below the handle
  innerTop: 565,
  innerBottom: 18,
  cuff: 222, // cuff force above the handle
  clearance: 1, // outer bore minus inner outside diameter
};
export const H_MIN = GEO.zButton + GEO.firstHole;
export const H_MAX = H_MIN + GEO.pitch * (GEO.holes - 1);

export const DEFAULTS = {h: 845, mass: 100, load: 'walk', holes: 'side', cuff: false, D: 28, t: 2.5, ti: 2, d: 8, e: 55, kHandle: 1};
export const SHARE = {walk: 0.5, misuse: 1}; // part of the body weight on one crutch

// ------------------------------------------------------------ sections
/** Tube section, optionally with a hole of diameter d through both walls. dir 'plane': the hole runs along the bending
 * direction (it removes the most stressed fibres); 'side': across it, through the neutral axis. */
export function section(D, t, d = 0, dir = 'side') {
  const ro = D / 2;
  const ri = ro - t;
  let A = Math.PI * (ro * ro - ri * ri);
  let I = (Math.PI / 4) * (ro ** 4 - ri ** 4);
  if (d > 0) {
    // integrate the two removed wall pieces over v, the coordinate across the hole
    const n = 200;
    const a = Math.min(d / 2, ri * 0.999);
    let dA = 0;
    let dI = 0;
    for (let i = 0; i < n; i++) {
      const v = -a + ((i + 0.5) * 2 * a) / n;
      const uo = Math.sqrt(ro * ro - v * v);
      const ui = Math.sqrt(ri * ri - v * v);
      const w = (2 * a) / n;
      dA += 2 * (uo - ui) * w;
      dI += dir === 'plane' ? ((2 * (uo ** 3 - ui ** 3)) / 3) * w : 2 * (uo - ui) * v * v * w;
    }
    A -= dA;
    I -= dI;
  }
  return {A, I, c: ro};
}

/** Net-section stress concentration of a hole, flat-plate approximation (Heywood): Kt = 2 + (1 - d/D)^3 */
export const holeKt = (d, D) => 2 + (1 - d / D) ** 3;
export const notchQ = (d) => 1 / (1 + MAT.peterson / (d / 2));
export const holeKf = (d, D) => 1 + notchQ(d) * (holeKt(d, D) - 1);

/** Corrected fatigue strength of a tube of outside diameter D (non-rotating bending: d_e = 0.37 D) */
export function fatigueStrength(D) {
  const de = 0.37 * D;
  const kb = de > 2.79 ? 1.24 * de ** -0.107 : 1;
  return MARIN.ka * kb * MARIN.ke * MAT.Sf;
}

/** Fatigue factor for a load that goes 0 -> peak -> 0. ax and be are the signed axial and bending parts of the peak
 * stress at the point, kf its notch factor. Goodman for a tensile mean; a compressive mean gives no credit. */
export function fatigue(ax, be, kf, Se) {
  const sm = (kf * (ax + be)) / 2;
  const sa = Math.abs((kf * (ax / MARIN.axial + be)) / 2);
  const n = sm > 0 ? 1 / (sa / Se + sm / MAT.Sut) : Se / sa;
  return {n, sm, sa};
}

// ------------------------------------------------------------ internal loads
export function loads(p, share = SHARE[p.load]) {
  const P = p.mass * G0 * share;
  const span = p.cuff ? p.h + GEO.cuff : p.h;
  const H = (P * p.e) / span; // horizontal force at the tip
  const zo = p.h - GEO.outerBelow; // lower end of the outer tube
  const zi = GEO.innerTop;
  const M = (z) => (z <= p.h ? H * z : p.cuff ? Math.max(0, H * (p.h + GEO.cuff - z)) * -1 : 0);
  // in the overlap the tubes touch at the two ends, so the inner moment falls linearly to zero at its top
  const Mi = (z) => (z <= zo ? M(z) : z >= zi ? 0 : (M(zo) * (zi - z)) / (zi - zo));
  const Mo = (z) => (z < zo ? 0 : M(z) - Mi(z));
  // the axial force changes tube at the button
  const Ni = (z) => (z <= GEO.zButton ? P : 0);
  const No = (z) => (z > GEO.zButton && z <= p.h ? P : 0);
  return {P, H, C: p.cuff ? H : 0, zo, zi, M, Mi, Mo, Ni, No};
}

// ------------------------------------------------------------ deflection and buckling
const N = 400;
/** EI y'' = -M, then a rigid rotation that brings y to zero at the tip and at the upper support. Returns y on a grid. */
function integrate(M, EI, top, support) {
  const dz = top / N;
  const y = new Float64Array(N + 1);
  let s = 0;
  for (let i = 1; i <= N; i++) {
    const zm = (i - 0.5) * dz;
    const k = M(zm) / EI(zm);
    y[i] = y[i - 1] + s * dz + (k * dz * dz) / 2;
    s += k * dz;
  }
  const at = (z) => {
    const u = Math.min(N - 1e-9, Math.max(0, z / dz));
    const i = Math.floor(u);
    return y[i] + (y[i + 1] - y[i]) * (u - i);
  };
  const r = at(support) / support;
  for (let i = 0; i <= N; i++) y[i] -= r * i * dz;
  return {y, at};
}

const stiffness = (p) => {
  const o = section(p.D, p.t).I;
  const i = section(innerD(p), p.ti).I;
  const zo = p.h - GEO.outerBelow;
  return (z) => MAT.E * ((z >= zo ? o : 0) + (z <= GEO.innerTop ? i : 0));
};
export const innerD = (p) => p.D - 2 * p.t - GEO.clearance;

/** Deflection toward +x, for the given loads. The handle side is compressed, so the middle bows to -x. */
export function deflection(p, L) {
  const top = p.h + GEO.cuff + 40;
  const f = integrate(L.M, stiffness(p), top, p.cuff ? p.h + GEO.cuff : p.h);
  return f.at;
}

/** Critical load of the stepped column, pinned at the tip and at the hand, by Vianello's iteration. */
export function buckling(p) {
  const EI = stiffness(p);
  let y = (z) => Math.sin((Math.PI * z) / p.h);
  let Pcr = 0;
  for (let k = 0; k < 14; k++) {
    const prev = y;
    const f = integrate((z) => -prev(z), EI, p.h, p.h);
    let m = 0;
    let num = 0;
    let den = 0;
    for (let i = 0; i <= N; i++) {
      const z = (i * p.h) / N;
      const v = f.at(z);
      m = Math.max(m, Math.abs(v));
      num += prev(z) * v;
      den += v * v;
    }
    Pcr = num / den;
    y = (z) => f.at(z) / m;
  }
  return Pcr;
}

// ------------------------------------------------------------ the whole check
export const holeHeights = (h) => Array.from({length: GEO.holes}, (_, i) => h - GEO.firstHole - GEO.pitch * i);

/** Every section worth checking: nominal stress, static factor for the chosen load case, fatigue factor for walking. */
export function analyse(p) {
  const L = loads(p);
  const W = loads(p, SHARE.walk);
  const Di = innerD(p);
  const plane = p.holes === 'plane';
  const full = {o: section(p.D, p.t), i: section(Di, p.ti)};
  const net = {o: section(p.D, p.t, p.d, p.holes), i: section(Di, p.ti, p.d, p.holes)};
  const Se = {o: fatigueStrength(p.D), i: fatigueStrength(Di)};
  const kf = {o: holeKf(p.d, p.D), i: holeKf(p.d, Di)};

  const check = (id, tube, z, hole, k = 1) => {
    const s = hole ? net[tube] : full[tube];
    const at = (Q) => {
      const M = tube === 'o' ? Q.Mo(z) : Q.Mi(z);
      const F = tube === 'o' ? Q.No(z) : Q.Ni(z);
      return {M, F, ax: -F / s.A, be: (Math.abs(M) * s.c) / s.I};
    };
    const now = at(L);
    const w = at(W);
    const nominal = Math.abs(now.ax) + now.be;
    // candidate points: the two extreme fibres, and the hole edge when the hole sits on the neutral axis
    const kFibre = hole && plane ? kf[tube] : k;
    const pts = [
      {side: 'tension', ...fatigue(w.ax, w.be, kFibre, Se[tube])},
      {side: 'compression', ...fatigue(w.ax, -w.be, kFibre, Se[tube])},
    ];
    if (hole && !plane) pts.push({side: 'edge', ...fatigue(w.ax, (-w.be * (p.d / 2)) / s.c, kf[tube], Se[tube])});
    const worst = pts.reduce((a, b) => (b.n < a.n ? b : a));
    return {id, tube, z, hole, M: now.M, F: now.F, s, ax: now.ax, be: now.be, nominal, nStatic: MAT.Sy / nominal, fat: worst, nFatigue: worst.n, pts, Se: Se[tube], kf: worst.side === 'edge' ? kf[tube] : kFibre};
  };

  const zs = holeHeights(p.h);
  const rows = [
    check('handle', 'o', p.h, false, p.kHandle),
    // just above the button, where the outer tube has taken over the axial force
    check('topHole', 'o', Math.max(zs[0], GEO.zButton + 1e-6), true),
    check('outerButton', 'o', GEO.zButton + 1e-6, true),
    check('innerButton', 'i', GEO.zButton, true),
    check('overlap', 'i', L.zo, false),
  ];
  const max = rows.reduce((a, b) => (b.nominal > a.nominal ? b : a));
  const weak = rows.reduce((a, b) => (b.nFatigue < a.nFatigue ? b : a));
  const Pcr = buckling(p);
  const bearing = L.P / (2 * p.d * Math.min(p.t, p.ti));
  const y = deflection(p, L);
  let yMax = 0;
  for (let z = 0; z <= p.h; z += 5) yMax = Math.max(yMax, Math.abs(y(z)));
  const kg = MAT.rho * (full.o.A * (GEO.outerBelow + GEO.cuff + 25) + full.i.A * (GEO.innerTop - GEO.innerBottom));
  return {p, L, W, Di, full, net, Se, kf, rows, max, weak, nStatic: max.nStatic, nFatigue: weak.nFatigue, Pcr, nBuckling: Pcr / L.P, bearing, nBearing: MAT.Sy / bearing, y, yMax, kg, zs};
}
