import test from 'node:test';
import assert from 'node:assert/strict';
import { STEPS, createJourney, planCustomer, createJourneyStats, median, lognormal, arrivalsPerHour, weighted, MODEL } from '../src/sim/journey.js';
import { makeRng } from '../src/core/rng.js';
import CAP from '../src/data/capstone.json' with { type: 'json' };

test('steps advance strictly in order', () => {
  const j = createJourney('c1', {}, 0);
  assert.equal(j.advance('recognise', 1), false);
  STEPS.forEach((s, i) => assert.equal(j.advance(s, i * 10), true));
  assert.ok(j.done && j.complete());
  assert.equal(j.advance('decide', 200), false);
  assert.equal(j.dwell(), 80 - 10);
});

test('advanceTo fills zero-length steps', () => {
  const j = createJourney('c2');
  j.advanceTo('pump', 5);
  assert.deepEqual(j.history.map(h => h.step), STEPS.slice(0, 5));
});

test('planning follows the capstone vehicle mix and caps', () => {
  const r = makeRng('t', 'journey');
  const N = 4000, c = { car: 0, moto: 0, rickshaw: 0, commercial: 0 }, k = {};
  let win = 0, fast = 0, cars = 0;
  for (let i = 0; i < N; i++) {
    const p = planCustomer(r, CAP.stats);
    c[p.vclass]++; k[p.kind] = (k[p.kind] || 0) + 1;
    if (p.vclass === 'car') { cars++; if (p.extra === 'carWindow') win++; if (p.kind === 'fast') fast++; }
    assert.ok(['premier', 'hioctane', 'diesel'].includes(p.grade));
    if (p.kind === 'moto') assert.ok(p.preset && p.preset.type === 'amount');
    assert.ok(p.pumpS >= 35);
  }
  assert.ok(Math.abs(c.car / N - 0.63) < 0.03, 'car share ' + c.car / N);
  assert.ok(Math.abs(c.moto / N - 0.25) < 0.03);
  assert.ok(k.shaheen > 0 && k.ev > 0 && k.fast > 0 && k.moto > 0);
  assert.ok(Math.abs(win / cars - 0.09) < 0.035, 'car window ' + win / cars);
});

test('forced plans for Show-me demos', () => {
  const r = makeRng('t', 'f');
  assert.equal(planCustomer(r, CAP.stats, { kind: 'moto', vclass: 'moto', vehicle: 'moto70' }).kind, 'moto');
  assert.equal(planCustomer(r, CAP.stats, { extra: 'carWindow', vclass: 'car' }).extra, 'carWindow');
});

test('dwell model: simulated fuel-only median ≈ forecourtSeconds (200 s)', () => {
  const r = makeRng('t', 'dwell');
  const d = [];
  for (let i = 0; i < 3000; i++) {
    const p = planCustomer(r, CAP.stats, { vclass: 'car', kind: 'car', extra: 'none' });
    const queue = r() < 0.4 ? r() * 40 : 0;       // light queueing as in the build
    d.push(MODEL.driveInS + queue + p.pumpS + MODEL.driveOutS);
  }
  const m = median(d);
  assert.ok(Math.abs(m - CAP.stats.forecourtSeconds.value) < 25, 'median ' + m);
});

test('stats summary', () => {
  const S = createJourneyStats();
  for (let i = 0; i < 5; i++) {
    const j = createJourney('x' + i, { kind: i ? 'car' : 'fast', extra: i === 2 ? 'carWindow' : 'none', fuelOnly: i !== 2 }, i * 60);
    STEPS.forEach((s, n) => j.advance(s, i * 60 + n * 25));
    S.start(i * 60); S.finish(j, i * 60 + 250);
  }
  S.order('app', 100); S.delivered();
  const s = S.summary(600);
  assert.equal(s.completed, 5); assert.equal(s.simulated, true);
  assert.equal(s.medianDwell, 175); assert.equal(s.carWindowDeliveries, 1);
  assert.equal(s.fastLaneShare, 0.2); assert.equal(s.attachRate, 0.2);
});

test('helpers', () => {
  assert.equal(median([3, 1, 2]), 2); assert.equal(median([]), 0);
  assert.ok(Math.abs(lognormal(100, 0.3, Math.exp(-0.5 * 0), 0.25) - 100) < 1e-6);
  assert.ok(arrivalsPerHour(18) > arrivalsPerHour(3));
  assert.ok(arrivalsPerHour(18, 1) < arrivalsPerHour(18));
  assert.equal(weighted([['a', 1], ['b', 0]], 0.99), 'a');
});
