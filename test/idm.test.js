import test from 'node:test';
import assert from 'node:assert/strict';
import { IDM, idmAccel, sStar, integrate, equilibriumGap, stepPlatoon, mobil, freeAccel } from '../src/sim/idm.js';

const p = IDM.car;

test('free road: accelerates from rest at a, approaches v0', () => {
  assert.ok(Math.abs(idmAccel(0, Infinity, 0, p) - p.a) < 1e-9);
  assert.ok(Math.abs(idmAccel(p.v0, Infinity, 0, p)) < 1e-9);
  let v = 0; for (let i = 0; i < 600; i++) v = integrate(v, idmAccel(v, Infinity, 0, p), 0.1).v;
  assert.ok(v > p.v0 * 0.97 && v <= p.v0 + 1e-6, 'v=' + v);
});

test('desired gap: s* = s0 at rest, grows with speed and closing rate', () => {
  assert.equal(sStar(0, 0, p), p.s0);
  assert.ok(sStar(10, 0, p) > sStar(5, 0, p));
  assert.ok(sStar(10, 3, p) > sStar(10, 0, p));
  assert.equal(sStar(10, -50, p), p.s0, 'opening fast never below s0');
});

test('closing on a standing obstacle brakes and stops before it, never negative speed', () => {
  let x = 0, v = 13;
  for (let i = 0; i < 1000; i++) {
    const a = idmAccel(v, 100 - x, v, p);
    const r = integrate(v, a, 0.1); v = r.v; x += r.ds;
    assert.ok(v >= 0);
    assert.ok(x < 100, 'passed the stop line');
  }
  assert.ok(100 - x > p.s0 * 0.6 && 100 - x < p.s0 * 1.6, 'stopped at s0, gap=' + (100 - x));
  assert.ok(v < 0.05);
});

test('equilibrium gap is a fixed point of the IDM', () => {
  for (const v of [2, 6, 10]) { const s = equilibriumGap(v, p); assert.ok(Math.abs(idmAccel(v, s, 0, p)) < 1e-6); }
  assert.equal(equilibriumGap(p.v0, p), Infinity);
});

test('platoon start-up from a red light: no collisions, everyone moves', () => {
  const cars = []; for (let i = 0; i < 12; i++) cars.push({ x: -i * (p.len + 2.2), v: 0, p, len: p.len });
  for (let k = 0; k < 900; k++) {
    stepPlatoon(cars, 0.1, k < 100 ? { x: 2.5 } : null);
    for (let i = 1; i < cars.length; i++) assert.ok(cars[i - 1].x - cars[i - 1].len - cars[i].x > 0.2, 'collision at step ' + k);
  }
  assert.ok(cars.every(c => c.v > 5), 'all released');
});

test('mixed traffic with an emergency stop at 50 km/h: no collision (B_MAX)', () => {
  const cars = [{ x: 0, v: 13.9, p, len: p.len }];
  for (let i = 1; i < 8; i++) { const q = i % 3 === 0 ? IDM.moto : i % 4 === 0 ? IDM.bus : p; cars.push({ x: cars[i - 1].x - cars[i - 1].len - equilibriumGap(9, q), v: 9, p: q, len: q.len }); }
  for (let k = 0; k < 600; k++) {
    if (k === 20) cars[0].v0 = 0;  // leader brakes to a stop
    stepPlatoon(cars, 0.1);
    for (let i = 1; i < cars.length; i++) assert.ok(cars[i - 1].x - cars[i - 1].len > cars[i].x);
  }
  assert.ok(cars.every(c => c.v < 0.3));
});

test('MOBIL: unsafe change rejected, beneficial change accepted', () => {
  assert.equal(mobil({ accOld: -1, accNew: 1, newFollowerAccAfter: -5 }), false);
  assert.equal(mobil({ accOld: -1, accNew: 1, newFollowerAccAfter: -0.5 }), true);
  assert.equal(mobil({ accOld: 0.5, accNew: 0.55, newFollowerAccAfter: 0 }), false);
  assert.ok(freeAccel(5, p, 0) < 0);
});
