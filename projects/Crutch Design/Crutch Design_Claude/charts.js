// The flat figures, as SVG strings. Every number comes from analyse() in mech.js.
import {GEO, MAT} from './mech.js';
import {BANDS, RAMP, STRESS_MAX} from './model3d.js';

export const ROW_NAME = {
  handle: 'הצינור העליון, מתחת לידית',
  topHole: 'הקדח העליון ביותר',
  outerButton: 'קדח הכפתור, צינור עליון',
  innerButton: 'קדח הכפתור, צינור תחתון',
  overlap: 'הצינור התחתון, בקצה החפיפה',
};
// one formatter per precision: toLocaleString builds a new one on every call, which cost 4 ms a frame
const FORMAT = [0, 1, 2].map((d) => new Intl.NumberFormat('en-US', {minimumFractionDigits: d, maximumFractionDigits: d}));
export const f = (v, d = 0) => FORMAT[d].format(v);

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const STOPS = RAMP.map(hex);
/** the 3D shader's colour scale, for the flat figures and the legend */
export const rampCss = (mpa) => {
  const v = ((Math.floor(Math.min(0.9999, Math.max(0, mpa / STRESS_MAX)) * BANDS) + 0.5) / BANDS) * 4;
  const i = Math.min(3, Math.floor(v));
  return `rgb(${STOPS[i].map((a, k) => Math.round(a + (STOPS[i + 1][k] - a) * (v - i))).join()})`;
};

const niceMax = (v) => [10, 20, 30, 40, 50, 60, 80, 100, 120, 160, 200, 250, 300, 400, 500, 600, 800].find((n) => n >= v) ?? Math.ceil(v / 100) * 100;
const txt = (x, y, s, anchor = 'middle', cls = '') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}" class="${cls}">${s}</text>`;
const he = (x, y, s, anchor = 'middle', cls = '') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${{start: 'end', end: 'start', middle: 'middle'}[anchor]}" direction="rtl" class="${cls}">${s}</text>`;

export const stressAt = (a, tube, z) => {
  const {p, L, Di, full} = a;
  const M = Math.abs(tube === 'o' ? L.Mo(z) : L.Mi(z));
  const F = tube === 'o' ? L.No(z) : L.Ni(z);
  return F / full[tube].A + (M * (tube === 'o' ? p.D : Di)) / 2 / full[tube].I;
};

// ------------------------------------------------------------ stress against height
export function profileChart(a, w) {
  const {p, L} = a;
  const H = 330;
  const m = {l: 44, r: 14, t: 10, b: 40};
  const top = p.h + GEO.cuff;
  const X = niceMax(a.max.nominal * 1.12);
  const x = (v) => m.l + (v / X) * (w - m.l - m.r);
  const y = (z) => H - m.b - (z / 1250) * (H - m.t - m.b);
  const run = (tube, z0, z1) => {
    const pts = [];
    for (let i = 0; i <= 160; i++) {
      const z = z0 + ((z1 - z0) * i) / 160;
      pts.push(`${x(stressAt(a, tube, z)).toFixed(1)},${y(z).toFixed(1)}`);
    }
    return pts.join(' ');
  };
  let s = '';
  const step = [2, 5, 10, 20, 25, 50, 100, 200].find((n) => X / n <= 5) ?? 500;
  for (let v = 0; v <= X; v += step) s += `<line x1="${x(v)}" x2="${x(v)}" y1="${m.t}" y2="${H - m.b}" class="grid"/>` + txt(x(v), H - m.b + 16, f(v));
  for (const z of [0, 250, 500, 750, 1000, 1250]) s += txt(m.l - 8, y(z) + 4, f(z), 'end');
  s += txt((m.l + w - m.r) / 2, H - 6, 'σ [MPa]') + `<text transform="translate(11 ${(H - m.b) / 2}) rotate(-90)" text-anchor="middle">z [mm]</text>`;
  s += `<line x1="${m.l}" x2="${w - m.r}" y1="${y(p.h)}" y2="${y(p.h)}" class="ref"/>` + he(w - m.r, y(p.h) - 6, `ידית, ${p.h} מ"מ`, 'end', 'strong');
  s += `<polyline points="${run('o', L.zo, top)}" class="so"/><polyline points="${run('i', GEO.innerBottom, GEO.innerTop)}" class="si"/>`;
  for (const r of a.rows) {
    if (!r.hole) continue;
    s += `<circle cx="${x(r.nominal)}" cy="${y(r.z)}" r="4.5" class="dot ${r.tube}"/>`;
  }
  const q = a.max;
  s += `<circle cx="${x(q.nominal)}" cy="${y(q.z)}" r="5.5" class="dot hot"/>`;
  const right = x(q.nominal) > w * 0.6;
  s += txt(x(q.nominal) + (right ? -11 : 11), y(q.z) + (q.id === 'handle' ? 18 : 5), `${f(q.nominal, 1)} MPa`, right ? 'end' : 'start', 'strong');
  s += `<g class="cross" visibility="hidden"><line x1="${m.l}" x2="${w - m.r}" y1="0" y2="0"/></g><rect x="${m.l}" y="${m.t}" width="${w - m.l - m.r}" height="${H - m.t - m.b}" fill="transparent" class="hit"/>`;
  return {svg: `<svg viewBox="0 0 ${w} ${H}" width="${w}" height="${H}" role="img" aria-label="מאמץ נומינלי לאורך הקב">${s}</svg>`, zAt: (py) => Math.max(0, Math.min(top, ((H - m.b - py) / (H - m.t - m.b)) * 1250)), y};
}

// ------------------------------------------------------------ the section at a hole
export function sectionChart(a, w) {
  const {p} = a;
  const r = a.rows.find((q) => q.id === 'topHole');
  const H = 236;
  const R = 74;
  const cx = w / 2;
  const cy = 108;
  const ro = p.D / 2;
  const k = R / ro;
  const ri = (ro - p.t) * k;
  const sig = (u) => Math.abs(r.ax - (r.be * u) / ro);
  let strips = '';
  const n = 56;
  for (let i = 0; i < n; i++) {
    const u = -ro + ((i + 0.5) * p.D) / n;
    strips += `<rect x="${(cx - R + (i * 2 * R) / n).toFixed(2)}" y="${cy - R}" width="${((2 * R) / n + 0.6).toFixed(2)}" height="${2 * R}" fill="${rampCss(sig(u))}"/>`;
  }
  const hw = p.d * k;
  const plane = p.holes === 'plane';
  const gap = plane ? `<rect x="${cx - R - 2}" y="${cy - hw / 2}" width="${2 * R + 4}" height="${hw}" fill="#000"/>` : `<rect x="${cx - hw / 2}" y="${cy - R - 2}" width="${hw}" height="${2 * R + 4}" fill="#000"/>`;
  const ring = (q) => `M${cx - q},${cy}a${q},${q} 0 1,0 ${2 * q},0a${q},${q} 0 1,0 ${-2 * q},0`;
  let s = `<defs><clipPath id="ring"><path clip-rule="evenodd" d="${ring(R)}${ring(ri)}"/></clipPath><mask id="hole"><rect width="${w}" height="${H}" fill="#fff"/>${gap}</mask></defs><g mask="url(#hole)"><g clip-path="url(#ring)">${strips}</g><path d="${ring(R)}${ring(ri)}" class="edge"/></g>`;
  s += `<line x1="${cx}" x2="${cx}" y1="${cy - R - 20}" y2="${cy + R + 14}" class="ref"/>` + he(cx, cy - R - 24, 'ציר ניטרלי');
  const t = r.ax + r.be;
  const c = r.ax - r.be;
  s += he(cx - R - 12, cy - 4, 'מתיחה', 'end', 'strong') + txt(cx - R - 12, cy + 15, `${f(Math.max(0, t), 1)} MPa`, 'end');
  s += he(cx + R + 12, cy - 4, 'לחיצה', 'start', 'strong') + txt(cx + R + 12, cy + 15, `${f(-c, 1)} MPa`, 'start');
  s += `<path d="M${cx - 34},${H - 28}h68m-9,-5l9,5l-9,5" class="arrow"/>` + he(cx, H - 6, 'כיוון הידית');
  return `<svg viewBox="0 0 ${w} ${H}" width="${w}" height="${H}" role="img" aria-label="חתך בצינור העליון בגובה הקדח העליון">${s}</svg>`;
}

// ------------------------------------------------------------ Goodman
export function goodmanChart(a, w) {
  const H = 236;
  const m = {l: 40, r: 16, t: 14, b: 38};
  const Se = a.weak.Se;
  const x0 = -90;
  const x1 = 330;
  const yMax = Math.max(90, niceMax(a.weak.fat.sa * 1.1));
  const x = (v) => m.l + ((v - x0) / (x1 - x0)) * (w - m.l - m.r);
  const y = (v) => H - m.b - (v / yMax) * (H - m.t - m.b);
  let s = '';
  for (const v of [0, 100, 200, 300]) s += txt(x(v), H - m.b + 16, f(v));
  for (let i = 0; i <= 3; i++) {
    const v = (yMax * i) / 3;
    s += `<line x1="${m.l}" x2="${w - m.r}" y1="${y(v)}" y2="${y(v)}" class="grid"/>` + txt(m.l - 7, y(v) + 4, f(v), 'end');
  }
  s += `<line x1="${x(0)}" x2="${x(0)}" y1="${m.t}" y2="${H - m.b}" class="grid"/>`;
  s += `<path d="M${x(x0)},${y(0)}V${y(Se)}H${x(0)}L${x(MAT.Sut)},${y(0)}Z" class="safe"/><path d="M${x(x0)},${y(Se)}H${x(0)}L${x(MAT.Sut)},${y(0)}" class="limit"/>`;
  s += he(x(168), y(Se * 0.5) - 14, 'גבול גודמן', 'start', 'strong');
  for (const r of a.rows) if (r !== a.weak) s += `<circle cx="${x(r.fat.sm)}" cy="${y(r.fat.sa)}" r="4" class="dot rest"/>`;
  const {sm, sa, n} = a.weak.fat;
  const g = Math.min(n, yMax / sa);
  s += `<line x1="${x(0)}" y1="${y(0)}" x2="${x(sm * g)}" y2="${y(sa * g)}" class="ref"/><circle cx="${x(sm)}" cy="${y(sa)}" r="5.5" class="dot hot"/>`;
  s += txt(x(Math.max(sm, 0)) + 12, y(sa) + 5, `n = ${f(n, 1)}`, 'start', 'strong');
  s += txt((m.l + w - m.r) / 2, H - 5, 'σm [MPa]') + `<text transform="translate(10 ${(H - m.b) / 2}) rotate(-90)" text-anchor="middle">σa [MPa]</text>`;
  return `<svg viewBox="0 0 ${w} ${H}" width="${w}" height="${H}" role="img" aria-label="דיאגרמת גודמן">${s}</svg>`;
}
