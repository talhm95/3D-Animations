// npm test (in crutch/)
import assert from 'node:assert/strict';
import test from 'node:test';
import {analyse, buckling, DEFAULTS, deflection, GEO, holeHeights, innerD, loads, MAT, section} from './mech.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol * Math.abs(b), `${msg ?? ''} ${a} vs ${b}`);

test('tube section matches the textbook formula', () => {
  const s = section(28, 2.5);
  near(s.A, (Math.PI / 4) * (28 ** 2 - 23 ** 2), 1e-9);
  near(s.I, (Math.PI / 64) * (28 ** 4 - 23 ** 4), 1e-9);
});

test('a hole in the bending plane costs far more stiffness than one on the neutral axis', () => {
  const f = section(28, 2.5);
  const side = section(28, 2.5, 8, 'side');
  const plane = section(28, 2.5, 8, 'plane');
  near(side.A, f.A - 2 * 8 * 2.5, 0.01, 'net area');
  assert.ok(f.I - side.I < 0.02 * f.I);
  near(f.I - plane.I, 2 * 8 * 2.5 * 12.75 ** 2, 0.06, 'thin-wall estimate');
});

test('hand calculation under the handle: P e c / I + P / A', () => {
  const r = analyse(DEFAULTS).rows[0];
  const P = 100 * 9.81 * 0.5;
  near(r.M, P * 55, 1e-9);
  near(r.nominal, (P * 55 * 14) / section(28, 2.5).I + P / section(28, 2.5).A, 1e-9);
});

test('the cuff satisfies equilibrium: moment jump at the handle equals P e', () => {
  const p = {...DEFAULTS, cuff: true};
  const L = loads(p);
  near(L.M(p.h) - L.M(p.h + 1e-9), L.P * p.e, 1e-6);
  assert.ok(Math.abs(L.M(p.h + GEO.cuff)) < 1e-6);
  assert.ok(L.M(p.h) < loads(DEFAULTS).M(p.h));
});

test('the two tubes together always carry the full moment and axial force', () => {
  for (const h of [770, 845, 995]) {
    const L = loads({...DEFAULTS, h});
    for (let z = 20; z < h; z += 13) {
      near(L.Mo(z) + L.Mi(z), L.M(z), 1e-9);
      near(L.No(z) + L.Ni(z), L.P, 1e-9);
    }
  }
});

test('a hole lines up with the button at every height', () => {
  for (let h = 770; h <= 995; h += 25) assert.ok(holeHeights(h).includes(GEO.zButton));
});

test('at the lowest setting the topmost hole is the button hole, and both rows agree', () => {
  const r = analyse({...DEFAULTS, h: 770}).rows;
  near(r[1].nominal, r[2].nominal, 1e-9);
});

test('buckling lies between the Euler loads of the two tubes', () => {
  const p = {...DEFAULTS, h: 995};
  const euler = (I) => (Math.PI ** 2 * MAT.E * I) / p.h ** 2;
  const Pcr = buckling(p);
  assert.ok(Pcr > euler(section(innerD(p), p.ti).I) && Pcr < euler(section(p.D, p.t).I + section(innerD(p), p.ti).I), `${Pcr}`);
});

test('deflection: zero at the supports, bows away from the handle', () => {
  const p = DEFAULTS;
  const y = deflection(p, loads(p));
  assert.ok(Math.abs(y(0)) < 1e-9 && Math.abs(y(p.h)) < 1e-9);
  assert.ok(y(p.h * 0.55) < -0.5);
  // end moment on a uniform pinned beam: M L^2 / (9 sqrt(3) E I); the real one lies between the two tubes' values
  const M = loads(p).M(p.h);
  const d = (I) => (M * p.h ** 2) / (9 * Math.sqrt(3) * MAT.E * I);
  const m = analyse(p).yMax;
  assert.ok(m > d(section(28, 2.5).I + section(22, 2).I) && m < d(section(22, 2).I), `${m}`);
});

test('loads scale linearly and misuse doubles the stress', () => {
  near(analyse({...DEFAULTS, load: 'misuse'}).max.nominal, 2 * analyse(DEFAULTS).max.nominal, 1e-9);
});

test('turning the holes into the bending plane lowers the fatigue factor', () => {
  const side = analyse(DEFAULTS);
  const plane = analyse({...DEFAULTS, holes: 'plane'});
  assert.ok(plane.nFatigue < side.nFatigue);
  assert.equal(plane.weak.id, 'topHole');
});
