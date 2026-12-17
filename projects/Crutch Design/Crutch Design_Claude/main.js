// The page: the crutch fills the screen, glass panels float over it. State lives in `p` (what is being designed) and `ui`
// (how it is shown); every change runs analyse() once and everything redraws from its result. It opens by taking the
// crutch apart: `now.ex` runs from 0 (assembled) through 0.5 (parts) to 1 (layers of the tube wall).
import {warmUp} from 'teardown-kit/warm.js';
import {f, goodmanChart, profileChart, rampCss, ROW_NAME, sectionChart, stressAt} from './charts.js';
import {analyse, DEFAULTS, G0, GEO, H_MAX, H_MIN, holeKt, MARIN, MAT, notchQ, SHARE} from './mech.js';
import {BANDS, buildCrutch, ss, STRESS_MAX} from './model3d.js';
import {createStage} from './stage.js';

// deflections are drawn this many times larger: 20, less when the crutch would fold up on screen
const scaleOf = (a) => [20, 10, 5, 2, 1].find((k) => k * a.yMax <= 48) ?? 1;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const $ = (id) => document.getElementById(id);
const ltr = (s) => `<bdi dir="ltr">${s}</bdi>`;
const iso = (s) => `\u2066${s}\u2069`; // the same for plain text: keeps numbers and units in order inside Hebrew

const SLIDERS = [
  ['h', 'גובה הידית', 'מ"מ', H_MIN, H_MAX, GEO.pitch, 0],
  ['mass', 'משקל המשתמש', 'ק"ג', 40, 150, 5, 0],
];
const DESIGN = [
  ['D', 'קוטר הצינור העליון', 'מ"מ', 25, 32, 1, 0],
  ['t', 'עובי דופן, צינור עליון', 'מ"מ', 1, 3, 0.25, 2],
  ['ti', 'עובי דופן, צינור תחתון', 'מ"מ', 1, 3, 0.25, 2],
  ['d', 'קוטר קדחי הכוונון', 'מ"מ', 5, 10, 0.5, 1],
  ['e', 'מרחק כף היד מציר הצינור', 'מ"מ', 30, 80, 5, 0],
  ['kHandle', 'ריכוז מאמצים בחיבור הידית, Kf', '', 1, 2.5, 0.1, 1],
];
const CHOICES = [
  ['load', 'מקרה עומס', [['walk', 'הליכה', 'חצי משקל'], ['misuse', 'שימוש חריג', 'כל המשקל']]],
  ['holes', 'כיוון קדחי הכוונון', [['side', 'בצד', 'על הציר הניטרלי'], ['plane', 'קדימה־אחורה', 'במישור הכפיפה']]],
  ['cuff', 'תומך האמה', [['off', 'לא נושא עומס', 'מחמיר'], ['on', 'נושא עומס', 'לוחץ על האמה']]],
];
const VIEWS = [['all', 'כל הקב'], ['button', 'מנגנון הכוונון'], ['weak', 'הנקודה החלשה'], ['handle', 'ידית ותומך']];
const TOGGLES = [['stress', 'מאמצים'], ['moment', 'מומנט'], ['cut', 'חתך']];
const STOPS = [[0, 'מורכב'], [0.5, 'חלקים'], [1, 'שכבות']];

// ------------------------------------------------------------ markup
const slider = ([k, name, unit, a, b, step]) =>
  `<label class="sl" for="${k}"><span>${name}</span><output id="${k}-v" for="${k}"></output><input type="range" id="${k}" min="${a}" max="${b}" step="${step}" aria-label="${name}${unit ? `, ${unit}` : ''}"></label>`;
const choice = ([k, name, opts]) =>
  `<fieldset class="ch"><legend>${name}</legend><div>${opts.map(([v, t, sub]) => `<label><input type="radio" name="${k}" id="${k}-${v}" value="${v}"><span>${t}<small>${sub}</small></span></label>`).join('')}</div></fieldset>`;

document.getElementById('app').innerHTML = `
<section id="stage" aria-label="הדמיית תלת־ממד של הקב">
  <canvas id="gl"></canvas><svg id="leads" aria-hidden="true"></svg><div id="labels"></div>
  <div id="legend"><span>מאמץ, MPa</span><div dir="ltr"><b>0</b><i>${Array.from({length: BANDS}, (_, i) => `<u style="background:${rampCss(((i + 0.5) * STRESS_MAX) / BANDS)}"></u>`).join('')}</i><b>${STRESS_MAX}+</b></div><small id="mag"></small></div>
</section>
<h1>קב אמה מתכוונן</h1>
<div id="dock">
  <div id="take" class="glass">
    <button id="replay" aria-label="הפעלת הפירוק"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M8 5.2v13.6L19 12z" fill="currentColor"/></svg></button>
    <div><input type="range" id="ex" min="0" max="1" step="0.001" value="0" aria-label="פירוק הקב: מורכב, חלקים, שכבות"><div id="stops">${STOPS.map(([v, t]) => `<button data-ex="${v}">${t}</button>`).join('')}</div></div>
  </div>
  <div id="bar">
    <div class="seg glass" role="group" aria-label="מבט">${VIEWS.map(([k, t]) => `<button id="view-${k}">${t}</button>`).join('')}</div>
    <div class="tog glass"><button id="play"></button>${TOGGLES.map(([k, t]) => `<button id="tog-${k}" aria-pressed="false">${t}</button>`).join('')}<button id="bare">מסך נקי</button></div>
  </div>
</div>
<div id="side"><button id="live" aria-expanded="false" aria-controls="pane"></button><div id="pane">
<section id="controls">
  ${SLIDERS.map(slider).join('')}
  ${CHOICES.map(choice).join('')}
  <p id="swap"></p>
  <h2>מידות לתכן</h2>
  ${DESIGN.map(slider).join('')}
  <button id="reset">חזרה לערכי ההתחלה</button>
</section>
<section id="results">
  <div id="verdict" aria-live="polite"></div>
  <div id="figs"></div>
  <h2>מאמץ לאורך הקב</h2>
  <p class="key"><span><i class="o"></i>צינור עליון</span><span><i class="i"></i>צינור תחתון</span><span><i class="r"></i>חתך עם קדח</span></p>
  <div class="chart" id="c-profile"></div>
  <div class="two">
    <div><h2>חתך בקדח העליון</h2><div class="chart" id="c-section"></div></div>
    <div><h2>התעייפות, דיאגרמת גודמן</h2><div class="chart" id="c-goodman"></div></div>
  </div>
  <h2>כל הנקודות שנבדקו</h2>
  <div class="scroll"><table id="table"></table></div>
  <details id="calc"><summary>החישוב הידני, שלב אחר שלב</summary><div id="steps"></div></details>
  <details><summary>הנחות המודל</summary><ul id="assume"></ul></details>
</section>
</div></div>
<div id="curtain"></div>
<div id="tip" hidden></div>`;

// ------------------------------------------------------------ state
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let p = {...DEFAULTS};
const ui = {view: 'all', playing: !still, stress: true, moment: true, cut: false, probeZ: null, ex: 0, intro: !still, data: true};
let A;

const canvas = $('gl');
const st = createStage(canvas);
const crutch = buildCrutch();
st.scene.add(crutch.root);

const grade = (n) => (n < 1 ? ['bad', '✕', 'לא עומד'] : n < 1.5 ? ['warn', '!', 'נמוך'] : ['ok', '✓', 'תקין']);
const num = (v, d) => f(v, d);

function update() {
  A = analyse(p);
  const modes = [
    {n: A.nFatigue, name: 'התעייפות', row: A.weak, side: A.weak.fat.side},
    {n: A.nStatic, name: 'כניעה', row: A.max, side: 'compression'},
    {n: A.nBuckling, name: 'קריסה', row: null},
  ];
  const worst = modes.reduce((a, b) => (b.n < a.n ? b : a));
  A.focus = worst.row ? worst : modes[0];
  crutch.setAnalysis(A);

  for (const [k, , unit, , , , d] of [...SLIDERS, ...DESIGN]) {
    const el = $(k);
    if (Number(el.value) !== p[k]) el.value = p[k];
    $(`${k}-v`).textContent = `${num(p[k], d)}${unit ? ` ${unit}` : ''}`;
    el.style.setProperty('--k', `${((p[k] - el.min) / (el.max - el.min)) * 100}%`);
  }
  for (const [k] of CHOICES) $(`${k}-${k === 'cuff' ? (p.cuff ? 'on' : 'off') : p[k]}`).checked = true;

  $('mag').textContent = `עיוות מוגדל ${iso(`×${scaleOf(A)}`)}`;
  const other = analyse({...p, holes: p.holes === 'side' ? 'plane' : 'side'});
  $('swap').innerHTML = `בכיוון הקדחים השני, מקדם ההתעייפות היה <b>${num(other.nFatigue, 1)}</b> במקום <b>${num(A.nFatigue, 1)}</b>.`;

  const [cls, icon, word] = grade(worst.n);
  const load = worst.name === 'התעייפות' ? 'בהליכה' : p.load === 'walk' ? 'בהליכה' : 'בשימוש חריג';
  $('verdict').innerHTML = `<h2>${worst.row ? `הנקודה החלשה: ${ROW_NAME[worst.row.id]}` : 'הסכנה העיקרית: קריסת העמוד'}</h2><p><span class="st ${cls}"><i>${icon}</i>${word}</span> מצב הכשל הקרוב ביותר ${load} הוא ${worst.name}, עם מקדם ביטחון ${num(worst.n, 1)}.</p>`;
  const fig = (label, v, unit, n) => {
    const g = n === undefined ? '' : `<span class="st ${grade(n)[0]}"><i>${grade(n)[1]}</i>${grade(n)[2]}</span>`;
    return `<div><span>${label}</span><b>${ltr(`${v}${unit ? `<small> ${unit}</small>` : ''}`)}</b>${g}</div>`;
  };
  $('figs').innerHTML =
    fig('מקדם ביטחון בהתעייפות', num(A.nFatigue, 1), '', A.nFatigue) +
    fig('מקדם ביטחון סטטי', num(A.nStatic, 1), '', A.nStatic) +
    fig('מקדם ביטחון בקריסה', num(A.nBuckling, 1), '', A.nBuckling) +
    fig('מאמץ נומינלי מרבי', num(A.max.nominal, 1), 'MPa') +
    fig('כפיפה מרבית', num(A.yMax, 1), 'mm') +
    fig('מסת הצינורות', num(A.kg, 2), 'kg');
  $('live').innerHTML = `${[['התעייפות', A.nFatigue], ['סטטי', A.nStatic], ['קריסה', A.nBuckling]].map(([t, n]) => `<span>${t} <b>${num(n, 1)}</b></span>`).join('')}<i aria-label="פקדים ונתונים"></i>`;
  table();
  steps();
  charts();
  dirty = true;
}

function table() {
  const cell = (n) => `<td class="n">${ltr(num(n, 1))}${n < 1.5 ? ` <span class="st ${grade(n)[0]}"><i>${grade(n)[1]}</i></span>` : ''}</td>`;
  $('table').innerHTML =
    '<thead><tr><th>מקום</th><th>σ, MPa</th><th>סטטי</th><th>התעייפות</th></tr></thead><tbody>' +
    A.rows.map((r) => `<tr${r === A.focus.row ? ' class="hot"' : ''}><td>${ROW_NAME[r.id]}</td><td class="n">${ltr(num(r.nominal, 1))}</td>${cell(r.nStatic)}${cell(r.nFatigue)}</tr>`).join('') +
    `<tr><td>לחיצת הכפתור על דופן הקדח</td><td class="n">${ltr(num(A.bearing, 1))}</td>${cell(A.nBearing)}<td class="n">–</td></tr></tbody>`;
}

/** the alternating and mean stress, written out; Shigley divides the axial part of σa by 0.85 */
function fatLines(w) {
  const W = A.W;
  const F = w.tube === 'o' ? W.No(w.z) : W.Ni(w.z);
  const M = Math.abs(w.tube === 'o' ? W.Mo(w.z) : W.Mi(w.z));
  const ax = F / w.s.A;
  const y = w.fat.side === 'edge' ? p.d / 2 : w.s.c;
  const be = (M * y) / w.s.I;
  const sign = w.fat.side === 'tension' ? -1 : 1;
  const op = sign < 0 ? '−' : '+';
  return [
    `σa = Kf·|σ_M ${op} σ_P/${MARIN.axial}|/2 = ${num(w.kf, 2)}·(${num(be, 1)} ${op} ${num(ax / MARIN.axial, 1)})/2 = ${num(w.fat.sa, 1)} MPa`,
    `σm = ${sign < 0 ? '' : '−'}Kf·(σ_M ${op} σ_P)/2 = ${num(w.fat.sm, 1)} MPa`,
  ];
}

function steps() {
  const s = A.max;
  const w = A.weak;
  const tube = (r) => (r.tube === 'o' ? `${num(p.D)}×${num(p.t, 2)}` : `${num(A.Di, 1)}×${num(p.ti, 2)}`);
  const span = p.cuff ? `(h + ${GEO.cuff})` : 'h';
  const L = (t, ...eq) => `<li><p>${t}</p>${eq.map((e) => `<code dir="ltr">${e}</code>`).join('')}</li>`;
  const de = 0.37 * (w.tube === 'o' ? p.D : A.Di);
  const pt = {tension: 'הסיב המתוח (אחורי)', compression: 'הסיב הלחוץ (צד הידית)', edge: 'שפת הקדח'}[w.fat.side];
  const isHole = w.kf !== 1 && w.hole;
  $('steps').innerHTML = `<ol>${[
    L('הכוח על קב אחד:', `P = ${SHARE[p.load]} · ${p.mass} · ${G0} = ${num(A.L.P, 1)} N`),
    L(`החתך עם המאמץ הנומינלי הגדול ביותר: ${ROW_NAME[s.id]}. המומנט בגובה ${ltr(`z = ${num(s.z)} mm`)}:`, `M = P·e·z / ${span} = ${num(s.M)} N·mm${s.id === 'handle' || s.tube === 'o' && s.z > GEO.innerTop ? '' : ' (חלקו של הצינור בחפיפה)'}`),
    L(`תכונות החתך, צינור ${ltr(tube(s))} מ"מ${s.hole ? ` פחות קדח ${ltr(`⌀${num(p.d, 1)}`)}` : ''}:`, `A = ${num(s.s.A, 1)} mm²`, `I = ${num(s.s.I)} mm⁴`, `c = ${num(s.s.c, 1)} mm`),
    L('מאמץ נומינלי, לחיצה צירית וכפיפה:', `σ = P/A + M·c/I = ${num(-s.ax, 1)} + ${num(s.be, 1)} = ${num(s.nominal, 1)} MPa`),
    L('מקדם ביטחון סטטי:', `n = Sy/σ = ${MAT.Sy} / ${num(s.nominal, 1)} = ${num(s.nStatic, 1)}`),
    L(`חוזק התעייפות מתוקן, לצינור ${ltr(tube(w))}:`, `Se = ka·kb·ke·Sf = ${num(MARIN.ka, 2)} · ${num(1.24 * de ** -0.107, 2)} · ${MARIN.ke} · ${MAT.Sf} = ${num(w.Se, 1)} MPa`),
    ...(isHole ? [L('ריכוז מאמצים בקדח:', `Kt = 2 + (1 − d/D)³ = ${num(holeKt(p.d, w.tube === 'o' ? p.D : A.Di), 2)}`, `q = 1/(1 + ${MAT.peterson}/r) = ${num(notchQ(p.d), 2)}`, `Kf = 1 + q(Kt − 1) = ${num(w.kf, 2)}`)] : []),
    L(`הליכה היא מחזור ${ltr('0 → σ → 0')}. הנקודה הקובעת: ${ROW_NAME[w.id]}, ${pt}.`, ...fatLines(w)),
    w.fat.sm > 0 ? L('גודמן:', `1/n = σa/Se + σm/Sut  →  n = ${num(w.fat.n, 1)}`) : L('המאמץ הממוצע הוא לחיצה, ולכן אין לו תרומה לנזק וגם לא נותנים עליו הנחה:', `n = Se/σa = ${num(w.fat.n, 1)}`),
    L('קריסה, עמוד מדורג עם מפרק בכל קצה (פתרון נומרי):', `Pcr = ${num(A.Pcr)} N,  n = Pcr/P = ${num(A.nBuckling, 1)}`),
  ].join('')}</ol>`;
}
$('assume').innerHTML = [
  `החומר הוא אלומיניום ${ltr(MAT.name)}: ${ltr(`Sy = ${MAT.Sy}, Sut = ${MAT.Sut}, Sf = ${MAT.Sf} MPa`)} (ערכי ספרות מקובלים, כדאי לצטט מקור בעבודה).`,
  'הכוח פועל במישור הקב, בלי זעזועים ובלי כוח צדי. נעיצה בזווית או החלקה יגדילו את המומנט.',
  'כשתומך האמה לא נושא עומס, הקב הוא איבר דו־כוחי: הכוח עובר בקו ישר מהרצפה לכף היד.',
  'הקדחים עוברים דרך שתי הדפנות. הצבע סביב הקדח מחושב לפי פתרון קירש לפלטה, ומקדם הביטחון לפי Kt נומינלי של החתך הנקי.',
  'חיבור הידית לצינור מחושב כצינור חלק. אם יש שם קדח, ריתוך או מסמרה, צריך להעלות את Kf בפקד המתאים.',
  'סימון "תקין" פירושו מקדם ביטחון 1.5 ומעלה, "נמוך" בין 1 ל־1.5, ו"לא עומד" מתחת ל־1 (בהתעייפות: חיים סופיים, לא שבר מיידי). הסף הנדרש בפרויקט נקבע בדרישות שלכם.',
  'מקדם ההתעייפות מחושב תמיד לעומס הליכה, גם כשנבחר שימוש חריג.',
  'בפירוק לשכבות, ציפויי האנודייז מצוירים עבים בהרבה מהמציאות (בפועל מדובר במיקרונים) וצבעם נועד להבחנה. הציפוי, הליבה שבתוך הידית והדסקית שבקצה הגומי הם המחשה בלבד ולא נכללים בחישוב.',
  'התקן לקבי אמה הוא ISO 11334-1. ערכי העומס שלו לא נכללים כאן, וצריך לבדוק אותם בתקן עצמו.',
].map((s) => `<li>${s}</li>`).join('');

// ------------------------------------------------------------ charts and their tooltip
let prof;
function charts() {
  const w = (id) => Math.max(240, Math.floor($(id).clientWidth));
  prof = profileChart(A, w('c-profile'));
  $('c-profile').innerHTML = prof.svg;
  $('c-section').innerHTML = sectionChart(A, w('c-section'));
  $('c-goodman').innerHTML = goodmanChart(A, w('c-goodman'));
}
const chartSize = new ResizeObserver(() => charts());
const tip = $('tip');
const probe = (e) => {
  const r = $('c-profile').getBoundingClientRect();
  const z = prof.zAt(e.clientY - r.top);
  ui.probeZ = z;
  dirty = true;
  const g = $('c-profile').querySelector('.cross');
  g.setAttribute('visibility', 'visible');
  g.setAttribute('transform', `translate(0 ${prof.y(z)})`);
  const rows = [['גובה', `${num(z)} mm`], ['מומנט', `${num(Math.abs(A.L.M(z)) / 1000, 1)} N·m`]];
  if (z >= A.L.zo) rows.push(['צינור עליון', `${num(stressAt(A, 'o', z), 1)} MPa`]);
  if (z <= GEO.innerTop) rows.push(['צינור תחתון', `${num(stressAt(A, 'i', z), 1)} MPa`]);
  tip.innerHTML = rows.map(([a, b]) => `<span>${a}</span><b dir="ltr">${b}</b>`).join('');
  tip.hidden = false;
  tip.style.left = `${clamp(e.clientX + 14, 8, innerWidth - tip.offsetWidth - 8)}px`;
  tip.style.top = `${clamp(e.clientY - tip.offsetHeight - 12, 8, innerHeight)}px`;
};
const probeEnd = () => {
  ui.probeZ = null;
  tip.hidden = true;
  dirty = true;
  $('c-profile').querySelector('.cross')?.setAttribute('visibility', 'hidden');
};
$('c-profile').addEventListener('pointermove', (e) => (e.target.classList.contains('hit') ? probe(e) : probeEnd()));
$('c-profile').addEventListener('pointerdown', (e) => e.target.classList.contains('hit') && probe(e));
$('c-profile').addEventListener('pointerleave', probeEnd);

// ------------------------------------------------------------ controls
for (const [k] of [...SLIDERS, ...DESIGN])
  $(k).addEventListener('input', (e) => {
    p = {...p, [k]: Number(e.target.value)};
    update();
  });
for (const [k] of CHOICES)
  for (const el of document.getElementsByName(k))
    el.addEventListener('change', () => {
      p = {...p, [k]: k === 'cuff' ? el.value === 'on' : el.value};
      update();
      if (ui.view !== 'all') setView(ui.view);
    });
$('reset').addEventListener('click', () => {
  p = {...DEFAULTS};
  update();
});
const orbit = {az: 0, el: 0, k: 1};
function setView(v) {
  ui.view = v;
  // the adjustment mechanism hides inside the tubes: open them
  ui.cut = v === 'button';
  ui.moment = v === 'all';
  Object.assign(orbit, {az: 0, el: 0, k: 1});
  if (ui.ex > 0) go([0, 1.5]);
  buttons();
}
function buttons() {
  const whole = ui.ex === 0; // in pieces, none of these is on show
  for (const [k] of VIEWS) $(`view-${k}`).setAttribute('aria-pressed', whole && ui.view === k);
  for (const [k] of TOGGLES) $(`tog-${k}`).setAttribute('aria-pressed', whole && ui[k]);
  $('play').textContent = whole && ui.playing ? 'עצירה' : 'הליכה';
  $('bare').setAttribute('aria-pressed', !ui.data);
  $('live').setAttribute('aria-expanded', ui.open);
  const c = document.body.classList;
  c.toggle('intro', ui.intro);
  c.toggle('bare', !ui.data);
  c.toggle('open', ui.open);
  c.toggle('close', whole && ui.view !== 'all');
  fitPads();
  dirty = true;
}
for (const [k] of VIEWS) $(`view-${k}`).addEventListener('click', () => setView(k));
for (const [k] of TOGGLES)
  $(`tog-${k}`).addEventListener('click', () => {
    // these belong to the assembled crutch: asking for one of them puts it back together
    ui[k] = ui.ex > 0 || !ui[k];
    if (ui.ex > 0) go([0, 1.5]);
    buttons();
  });
$('play').addEventListener('click', () => {
  ui.playing = ui.ex > 0 || !ui.playing;
  if (ui.ex > 0) go([0, 1.5]);
  buttons();
});
$('bare').addEventListener('click', () => {
  ui.data = !ui.data;
  buttons();
});
$('live').addEventListener('click', () => {
  ui.open = !ui.open;
  buttons();
});

// ------------------------------------------------------------ taking it apart
let seq = []; // legs still to run: [to, seconds, wait before]
let leg = null;
function go(...legs) {
  seq = still ? [] : legs;
  leg = null;
  ui.ex = legs.at(-1)[0];
  if (ui.ex > 0) {
    ui.view = 'all';
    ui.cut = false;
    Object.assign(orbit, {az: 0, el: 0, k: 1});
  }
  dirty = true;
}
const APART = [[0.5, 2.3, 0.2], [1, 3, 0.55]];
$('ex').addEventListener('input', (e) => {
  seq = [];
  ui.ex = Number(e.target.value);
  ui.view = 'all';
  ui.cut = false;
  buttons();
});
for (const b of $('stops').children)
  b.addEventListener('click', () => {
    const to = Number(b.dataset.ex);
    go([to, 0.6 + 2.6 * Math.abs(to - now.ex)]);
    buttons();
  });
$('replay').addEventListener('click', () => {
  go(...(now.ex > 0.02 ? [[0, 0.5 + 0.9 * now.ex]] : []), ...APART);
  buttons();
});
// the opening belongs to the crutch alone; the first touch, or the layers opening, brings in the panels
const endIntro = () => {
  if (!ui.intro) return;
  ui.intro = false;
  buttons();
};
for (const n of ['pointerdown', 'keydown', 'wheel']) addEventListener(n, endIntro, {passive: true});

// orbit: drag sideways (and up or down with a mouse), wheel or pinch to zoom; a vertical swipe still scrolls the page
const ptr = new Map();
let pinch = 0;
canvas.addEventListener('pointerdown', (e) => {
  ptr.set(e.pointerId, [e.clientX, e.clientY]);
  canvas.setPointerCapture(e.pointerId);
  pinch = 0;
});
canvas.addEventListener('pointermove', (e) => {
  const q = ptr.get(e.pointerId);
  if (!q) return;
  const [dx, dy] = [e.clientX - q[0], e.clientY - q[1]];
  ptr.set(e.pointerId, [e.clientX, e.clientY]);
  if (ptr.size === 2) {
    const [a, b] = [...ptr.values()];
    const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (pinch) orbit.k = clamp((orbit.k * pinch) / d, 0.3, 2.2);
    pinch = d;
  } else {
    orbit.az -= dx * 0.008;
    orbit.el = clamp(orbit.el + dy * 0.005, -0.35, 1.1);
  }
  dirty = true;
});
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => ptr.delete(e.pointerId));
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    orbit.k = clamp(orbit.k * Math.exp(e.deltaY * 0.001), 0.3, 2.2);
    dirty = true;
  },
  {passive: false},
);

// ------------------------------------------------------------ labels with leaders
const LABELS = {
  all: [['cuff', -1], ['hand', 1], ['handle', 1], ['outer', 1], ['weak', -1], ['button', 1], ['inner', 1], ['tip', 1], ['moment', -1], ['ground', -1]],
  button: [['outer2', 1], ['button', 1], ['inner2', 1]],
  weak: [['weak', -1]],
  handle: [['cuff', -1], ['hand', 1], ['handle', 1]],
  parts: [['cuff', 1], ['core', 1], ['grip', 1], ['outer', -1], ['collar', -1], ['button', 1], ['inner', -1], ['washer', -1], ['tip', 1]],
  layers: [['filmO+t', 0], ['wallO-t', 0], ['filmI-b', 0], ['wallI+b', 0], ['button', 0], ['clip', 1]],
};
const labelText = (id) =>
  ({
    cuff: 'תומך אמה',
    handle: 'ידית',
    grip: 'מעטפת אחיזה רכה',
    hand: `כוח היד, ${num(A.L.P)} ניוטון`,
    outer: `צינור עליון, ${iso(`⌀${num(p.D)}`)} מ"מ`,
    outer2: 'צינור עליון',
    button: 'כפתור קפיצי',
    inner: `צינור תחתון, ${iso(`⌀${num(A.Di, A.Di % 1 ? 1 : 0)}`)} מ"מ`,
    inner2: 'צינור תחתון',
    collar: 'טבעת קצה',
    core: 'ליבה קשיחה',
    washer: 'דסקית פלדה',
    clip: 'קפיץ U',
    'filmO+t': 'ציפוי אנודייז חיצוני',
    'wallO-t': `דופן עליונה, ${iso(`${num(p.t, 2)}`)} מ"מ`,
    'filmI-b': 'ציפוי אנודייז פנימי',
    'wallI+b': `דופן תחתונה, ${iso(`${num(p.ti, 2)}`)} מ"מ`,
    tip: 'קצה גומי',
    ground: 'תגובת הרצפה',
    moment: `מומנט, עד ${iso(`${num(A.L.M(p.h) / 1000, 1)} N·m`)}`,
    weak: 'הנקודה החלשה',
  })[id];
const nodes = new Map();
const node = (id) => {
  if (!nodes.has(id)) {
    const el = document.createElement('span');
    el.className = `lb ${id === 'weak' ? 'hot' : ''}`;
    $('labels').appendChild(el);
    nodes.set(id, el);
  }
  return nodes.get(id);
};
const widths = new Map();
const write = (id) => {
  const el = node(id);
  const t = labelText(id);
  if (el.hidden) el.hidden = false;
  // measuring forces a layout: once per text, not once per frame
  if (el.textContent !== t || !widths.has(id)) {
    el.textContent = t;
    widths.set(id, el.offsetWidth);
  }
  return el;
};
function labels(pose) {
  // one set of labels per stage of the disassembly, each fading out before the next one fades in
  const x = now.ex;
  const [set, fade] =
    x < 0.25 ? [LABELS[ui.view], 1 - ss(0, 0.1, x)] : x < 0.72 ? [LABELS.parts, ss(0.4, 0.49, x) * (1 - ss(0.53, 0.62, x))] : [LABELS.layers, ss(0.88, 0.98, x)];
  const shown = ui.intro && x < 0.25 ? 0 : fade;
  $('labels').style.opacity = $('leads').style.opacity = shown;
  if (shown < 0.01) return;
  const apart = x >= 0.25;
  const on = [];
  const {w, h} = st.size;
  const narrow = w < 520;
  const mid = st.project(crutch.anchor('outer').setX(0).setZ(0))[0];
  for (const [id, where] of set) {
    if (id === 'moment' && !ui.moment) continue;
    if ((id === 'hand' || id === 'ground') && pose.load < 0.15) continue;
    if (narrow && ui.view === 'all' && ['inner', 'ground', 'tip'].includes(id) && !apart) continue;
    const [x, y] = st.project(crutch.anchor(id));
    if (y < 0 || y > h || x < 0 || x > w) continue;
    on.push({id, side: where || (x < mid ? -1 : 1), x, y, ly: y});
  }
  const free = w - pad.left - pad.right;
  // no room beside the open layers: their names go above and below them, clear of the tube in the middle
  if (x >= 0.72 && free < 620) {
    const ends = (e) => ['+', '-'].map((d) => st.project(crutch.anchor(`filmO${d}${e}`))[1]);
    const [up, down] = [Math.min(...ends('t')) - 34, Math.max(...ends('b')) + 34];
    const tight = on.filter((l) => l.id !== 'button' && l.id !== 'clip');
    $('leads').innerHTML = tight
      .map((l) => {
        write(l.id);
        const lw = widths.get(l.id);
        const top = l.id.endsWith('t');
        const ly = top ? up : down;
        const left = l.side < 0 ? clamp(l.x - lw / 2, pad.left, mid - 34 - lw) : clamp(l.x - lw / 2, mid + 34, w - pad.right - lw);
        node(l.id).style.transform = `translate(${left.toFixed(1)}px, ${(ly - 12).toFixed(1)}px)`;
        return `<path d="M${l.x.toFixed(1)},${l.y.toFixed(1)}L${clamp(l.x, left + 6, left + lw - 6).toFixed(1)},${(ly + (top ? 13 : -13)).toFixed(1)}"/><circle cx="${l.x.toFixed(1)}" cy="${l.y.toFixed(1)}" r="2.5"/>`;
      })
      .join('');
    for (const [id, el] of nodes) el.hidden = !tight.some((l) => l.id === id);
    return;
  }
  const gap = 27;
  // the half shells are wider than the points their labels aim at
  const wing = x >= 0.72 ? ['+t', '+b', '-t', '-b'].map((e) => st.project(crutch.anchor(`filmO${e}`))[0]) : [];
  const reach = clamp(free * 0.22, narrow ? 62 : 100, 200);
  for (const side of [-1, 1]) {
    const col = on.filter((l) => l.side === side).sort((a, b) => a.y - b.y);
    for (let i = 1; i < col.length; i++) col[i].ly = Math.max(col[i].ly, col[i - 1].ly + gap);
    for (const l of col) l.edge = side > 0 ? Math.max(mid + reach, ...col.map((c) => c.x + 22), ...wing.map((q) => q + 30)) : Math.min(mid - reach, ...col.map((c) => c.x - 22), ...wing.map((q) => q - 30));
    const low = h - pad.bottom - 8;
    for (let i = col.length - 1; i >= 0; i--) col[i].ly = Math.min(col[i].ly, i === col.length - 1 ? low : col[i + 1].ly - gap);
  }
  let lines = '';
  const used = new Set();
  for (const l of on) {
    const el = write(l.id);
    used.add(l.id);
    const lw = widths.get(l.id);
    const left = clamp(l.side > 0 ? l.edge : l.edge - lw, pad.left + 4, w - pad.right - lw - 4);
    el.style.transform = `translate(${left.toFixed(1)}px, ${(l.ly - 12).toFixed(1)}px)`;
    const ex = l.side > 0 ? left - 4 : left + lw + 4;
    lines += `<path d="M${l.x.toFixed(1)},${l.y.toFixed(1)}L${(ex - l.side * 12).toFixed(1)},${l.ly.toFixed(1)}H${ex.toFixed(1)}"/><circle cx="${l.x.toFixed(1)}" cy="${l.y.toFixed(1)}" r="${l.id === 'weak' ? 5 : 2.5}" class="${l.id === 'weak' ? 'hot' : ''}"/>`;
  }
  for (const [id, el] of nodes) el.hidden = !used.has(id);
  $('leads').innerHTML = lines;
}

// ------------------------------------------------------------ the frame
const pad = {top: 60, bottom: 80, left: 20, right: 20}; // px of the stage covered by panels; eases toward padTo
const padTo = {...pad};
function fitPads() {
  const [W, H] = [innerWidth, innerHeight];
  const phone = W < 700;
  const seen = !ui.intro && ui.data;
  // offsetLeft and offsetTop ignore the slide-in transforms
  padTo.right = !phone && seen ? W - (W >= 1180 ? $('controls') : $('side')).offsetLeft + 8 : 14;
  padTo.left = W >= 1180 && seen ? $('results').offsetLeft + $('results').offsetWidth + 8 : 14;
  padTo.top = phone ? 92 : 70;
  // the dock and the legend sit under the crutch, in the middle of what the panels leave free
  document.documentElement.style.setProperty('--shift', `${(padTo.left - padTo.right) / 2}px`);
  document.documentElement.style.setProperty('--free', `${W - padTo.left - padTo.right}px`);
  padTo.bottom = (phone && ui.open ? 50 + 0.48 * H : H - $('dock').offsetTop) + 14; // the sheet's height is still animating
  dirty = true;
}
/** Camera framing while the crutch comes apart: the assembled view, then all the parts, then close on the layers. */
const viewOf = () => {
  const x = now.ex;
  const a = viewIn();
  a.d = st.fit(a.w, a.hh, pad);
  if (x === 0) return a;
  const wide = st.size.w > 520;
  const plane = p.holes === 'plane';
  const mix = (b, k) => {
    b.d = st.fit(b.w, b.hh, pad);
    for (const q of ['x', 'y', 'az', 'el']) a[q] += (b[q] - a[q]) * k;
    a.d = Math.exp(Math.log(a.d) + (Math.log(b.d) - Math.log(a.d)) * k);
  };
  mix({x: 45, y: (p.h + 262 + 85 - 110) / 2, w: wide ? 640 : 400, hh: p.h + 262 + 85 + 110 + 120, az: 0.62, el: 0.12}, ss(0, 0.5, x));
  mix({x: 0, y: GEO.zButton - 15, w: wide ? 390 : 290, hh: 290, az: plane ? 0.42 : 1.14, el: 0.24}, ss(0.5, 1, x));
  return a;
};
const viewIn = () => {
  const h = p.h;
  const wide = st.size.w > 520;
  const side = A.focus.side;
  return {
    all: {x: 18, y: (h + 262 - 100) / 2, w: wide ? 520 : 330, hh: h + 262 + 130, az: 0.42, el: 0.1},
    button: {x: 0, y: GEO.zButton - 16, w: 150, hh: 210, az: p.holes === 'plane' ? 0.3 : 0.55, el: 0.16},
    weak: {x: 0, y: A.focus.row.id === 'handle' ? h - 62 : A.focus.row.z, w: 130, hh: 170, az: side === 'tension' ? -1.15 : side === 'compression' ? 1.05 : 0.35, el: A.focus.row.id === 'handle' ? -0.12 : 0.14},
    handle: {x: 36, y: h + 105, w: 260, hh: 400, az: 0.75, el: 0.2},
  }[ui.view];
};
const cam = {x: 10, y: 900, az: -0.75, el: -0.04, d: 1500}; // opens close on the handle
const now = {h: p.h, press: 0, ex: 0, phase: 0, stress: 0, t: 0};
let dirty = true;
let tier = 0;
// [sharpness, blurred glass]: steps down while the device cannot keep up; the metal stays sharp longer than the blur
const TIERS = [[2, true], [1.5, true], [1.5, false], [1.25, false], [1, false]];
const slow = {sum: 0, n: 0};
let visible = true;
const watchStage = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
watchStage.observe($('stage'));

const fitStage = () => {
  const r = $('stage').getBoundingClientRect();
  st.resize(Math.round(r.width), Math.round(r.height), Math.min(devicePixelRatio || 1, TIERS[tier][0]));
  document.body.classList.toggle('lite', !TIERS[tier][1]);
  widths.clear();
  fitPads();
};
const stageSize = new ResizeObserver(fitStage);

let shadowOf = '';
let barAt = '';
let shadowWait = 0;
let last = performance.now();
function frame(t) {
  requestAnimationFrame(frame);
  const raw = (t - last) / 1000;
  const dt = clamp(raw, 0, 0.05);
  last = t;
  if (!visible || document.hidden) return;
  // drop the resolution when the device cannot keep up
  if ((ui.playing || now.ex > 0) && raw < 0.25 && tier < TIERS.length - 1) {
    slow.sum += raw;
    if (++slow.n === 45) {
      if (slow.sum / 45 > 0.026) {
        // skip steps that change nothing on this screen
        const same = (i) => Math.min(devicePixelRatio || 1, TIERS[i][0]) === Math.min(devicePixelRatio || 1, TIERS[i + 1][0]) && TIERS[i][1] === TIERS[i + 1][1];
        while (tier < TIERS.length - 2 && same(tier)) tier++;
        tier++;
        fitStage();
      }
      slow.sum = slow.n = 0;
    }
  }

  // adjusting the height: press the button, slide, let it snap into the next hole
  const gap = p.h - now.h;
  const moving = Math.abs(gap) > 0.2;
  const ease = (v, to, rate) => (Math.abs(to - v) < 1e-3 ? to : v + (to - v) * (1 - Math.exp(-dt * rate)));
  now.press = ease(now.press, moving ? 1 : 0, moving ? 22 : 26);
  if (moving && (now.press > 0.85 || still)) now.h = still ? p.h : now.h + clamp(gap * (1 - Math.exp(-dt * 7)), -620 * dt, 620 * dt) + Math.sign(gap) * Math.min(Math.abs(gap), 12 * dt);
  else if (!moving) now.h = p.h;
  now.t += dt;
  if (seq.length) {
    leg ??= {from: now.ex, t: 0};
    leg.t += dt;
    const [to, dur, wait = 0] = seq[0];
    const u = clamp((leg.t - wait) / dur, 0, 1);
    now.ex = leg.from + (to - leg.from) * (u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2);
    if (u === 1) {
      seq = seq.slice(1);
      leg = null;
    }
    if (ui.intro && now.ex > 0.62) endIntro();
  } else now.ex = ease(now.ex, ui.ex, still ? 1e3 : 10);
  const bar = $('ex');
  if (seq.length || Math.abs(bar.value - ui.ex) > 2e-3) bar.value = seq.length ? now.ex : ui.ex;
  if (bar.value !== barAt) bar.style.setProperty('--k', `${(barAt = bar.value) * 100}%`);
  now.stress = ease(now.stress, ui.stress && !ui.intro ? 1 : 0, 9);
  if (ui.playing) now.phase = (now.phase + dt / 1.9) % 1;
  // one step: the crutch is loaded for about two thirds of the cycle
  const walk = ui.playing ? (now.phase < 0.66 ? Math.sin((Math.PI * now.phase) / 0.66) ** 0.8 : 0) : 1;
  const load = (ui.intro ? 0 : 1) * walk * (1 - clamp(now.press * 1.4, 0, 1)) * (1 - ss(0, 0.3, now.ex)); // nothing bends once it is coming apart

  const v = viewOf();
  const apart = ss(0, 0.4, now.ex);
  // in pieces it turns slowly to and fro, and the studio lights glide along the metal
  const sway = still ? 0 : apart * 0.2 * Math.sin(now.t * 0.32);
  const target = {x: v.x, y: v.y, az: v.az + orbit.az + sway, el: clamp(v.el + orbit.el, -0.3, 1.35), d: v.d * orbit.k};
  let camMoving = apart > 0 && !still;
  for (const k of Object.keys(padTo)) {
    const n = ease(pad[k], padTo[k], still ? 1e3 : 4);
    if (Math.abs(n - pad[k]) > 0.05) camMoving = true;
    pad[k] = n;
  }
  const rate = ui.intro ? 2.3 : seq.length ? 3 : 5.5;
  for (const k of Object.keys(target)) {
    const n = ease(cam[k], target[k], still ? 1e3 : rate);
    if (Math.abs(n - cam[k]) > 1e-4) camMoving = true;
    cam[k] = n;
  }
  const busy = ui.playing || moving || camMoving || now.press > 0 || seq.length > 0 || now.ex !== ui.ex || now.stress % 1 !== 0;
  if (!busy && !dirty) return;
  dirty = false;
  const pose = {h: now.h, load, press: now.press, ex: now.ex, scale: scaleOf(A), cut: ui.cut, stress: now.stress, showMoment: ui.moment && !ui.intro, showLine: ui.view === 'all' || ui.view === 'handle', probeZ: ui.probeZ, t: now.t};
  crutch.pose(pose);
  st.scene.environmentRotation.y = still ? 0 : 0.7 * apart * Math.sin(now.t * 0.4);
  $('legend').classList.toggle('off', !ui.stress || now.ex > 0.05 || ui.intro);
  // the shadow follows the parts as they move, not the small sway under load
  const shape = [now.h.toFixed(1), now.ex.toFixed(3), p.D, p.holes].join();
  if (shape !== shadowOf && --shadowWait < 0) {
    shadowOf = shape;
    shadowWait = seq.length > 1 || (seq.length && leg) ? 2 : 0; // every third frame is enough while it flies apart
    st.renderer.shadowMap.needsUpdate = true;
  }
  st.setFloor(-190 * ss(0, 0.55, now.ex)); // after the line above: it has to know whether the shadow is redrawn
  st.look(cam, pad);
  st.draw();
  labels(pose);
}

// ------------------------------------------------------------ start
Object.assign(pad, {left: 14, right: 14});
ui.open = false;
update();
buttons();
fitStage();
stageSize.observe($('stage'));
chartSize.observe($('results'));
addEventListener('resize', fitPads);
now.phase = 0.33; // open at full load
/**
 * The dress rehearsal. Whatever is drawn for the first time (a shader, a label, a glass panel) can freeze an integrated
 * GPU for a second, so every state of the opening is drawn behind a curtain first, and only then do the lights go up.
 */
async function rehearse() {
  const pose = (ex) => ({h: p.h, load: 1, press: 0, ex, scale: scaleOf(A), cut: false, stress: 1, showMoment: true, showLine: true, probeZ: null});
  const opening = {...cam};
  crutch.pose(pose(1)); // the layers have to be visible for their materials to be compiled
  await warmUp(st.renderer, st.camera, [{scene: st.scene}]);
  ui.intro = false;
  buttons();
  for (const ex of [1, 1, 0.5, 0, 0]) {
    now.ex = ex;
    crutch.pose(pose(ex));
    const v = viewOf();
    for (const k of Object.keys(cam)) cam[k] = v[k];
    st.renderer.shadowMap.needsUpdate = true;
    st.look(cam, pad);
    st.draw();
    labels(pose(ex));
    st.finish();
    await new Promise(requestAnimationFrame);
  }
  Object.assign(cam, opening);
  ui.intro = !still;
}
rehearse().finally(() => {
  go(...APART.map(([to, dur, wait], i) => [to, dur, i ? wait : 1.3]));
  now.ex = still ? 1 : 0;
  buttons();
  Object.assign(pad, padTo);
  document.body.classList.add('ready');
  last = performance.now();
  requestAnimationFrame(frame);
});

// a republished page keeps the visitor's design
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({p}));
hot?.ready?.((d) => {
  if (!d?.p) return;
  p = {...DEFAULTS, ...d.p};
  update();
});
window.CRUTCH = {st, get A() { return A; }, ui, now, cam, pad, go, set: (q) => { p = {...p, ...q}; update(); }, setView};
