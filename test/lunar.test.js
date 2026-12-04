import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../src/sim/lunar.js';

test('new moon (2024-04-08 total solar eclipse) has ~0 illumination and moon ≈ sun longitude', () => {
  const p = L.moonPhase(new Date('2024-04-08T18:21:00Z'));
  assert.ok(p.illum < 0.01 && p.elongation < 2, JSON.stringify(p));
});
test('full moons (2025-03-14 eclipse, 2024-01-25) are > 99 % lit', () => {
  for (const d of ['2025-03-14T06:55:00Z', '2024-01-25T17:54:00Z']) { const p = L.moonPhase(new Date(d)); assert.ok(p.illum > 0.99, d + ' ' + p.illum); assert.equal(p.name, 'Full moon'); }
});
test('first quarter 2026-01-26 04:47 UTC is ~50 % lit and waxing', () => {
  const p = L.moonPhase(new Date('2026-01-26T04:47:00Z'));
  assert.ok(Math.abs(p.illum - 0.5) < 0.05 && p.waxing, JSON.stringify(p));
});
test('mean synodic month 29.53 d: phase repeats and new moons fall 29.53 d apart', () => {
  assert.ok(Math.abs(L.SYNODIC_MONTH - 29.53) < 0.001);
  const t0 = new Date('2026-02-03T17:00:00Z');
  const a = L.moonAge(t0), b = L.moonAge(new Date(t0.getTime() + L.SYNODIC_MONTH * 86400000));
  assert.ok(Math.abs(a.frac - b.frac) < 1e-6);
  // true elongation: ~0 at 2024-04-08, ~0 again one synodic month later (2024-05-08 03:22 UTC)
  const p = L.moonPhase(new Date('2024-05-08T03:22:00Z')); assert.ok(p.elongation < 3);
});
test('moon position for the site is finite and declination within ±29°', () => {
  for (let i = 0; i < 40; i++) {
    const m = L.moonPosition(new Date(Date.UTC(2026, 0, 1) + i * 86400000 * 0.9));
    for (const k of ['alt', 'az', 'ra', 'dec', 'illum']) assert.ok(Number.isFinite(m[k]));
    assert.ok(Math.abs(m.dec) < 29.5);
  }
});
