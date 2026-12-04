import test from 'node:test';
import assert from 'node:assert/strict';
import { createSession, CHARGERS, VEHICLES, timeTo, taper, powerKw } from '../src/sim/charging.js';

test('constant power below 80 %, tapering above', () => {
  assert.equal(taper(0.5), 1);
  assert.ok(taper(0.9) < 0.6 && taper(0.9) > 0.4);
  const p50 = powerKw(CHARGERS.dc, VEHICLES.sedan, 0.5), p95 = powerKw(CHARGERS.dc, VEHICLES.sedan, 0.95);
  assert.equal(p50, 60);
  assert.ok(p95 < p50 * 0.4);
});

test('fast to 80, slow after: each % above 80 takes over twice as long as below', () => {
  const a = timeTo(CHARGERS.dc, VEHICLES.sedan, 0.2, 0.8), b = timeTo(CHARGERS.dc, VEHICLES.sedan, 0.8, 1.0);
  assert.ok(a / 60 > 30 && a / 60 < 45, `20→80 in ${a / 60} min`);
  assert.ok(b / (0.2) > a / 0.6 * 2, 'per-% time after 80 is much slower');
});

test('session integrates energy, cost and stops at target', () => {
  const s = createSession({ charger: CHARGERS.dc, vehicle: VEHICLES.hatch, soc0: 0.2, target: 0.8 });
  const m0 = s.minutesLeft();
  let lastSoc = s.soc;
  for (let i = 0; i < 4000 && !s.done; i++) { s.step(5); assert.ok(s.soc >= lastSoc); lastSoc = s.soc; }
  assert.ok(s.done);
  assert.equal(s.soc, 0.8);
  const packKWh = 0.6 * VEHICLES.hatch.kWh;
  assert.ok(s.kWh > packKWh && s.kWh < packKWh * 1.15, `grid kWh ${s.kWh}`);
  assert.ok(Math.abs(s.pkr - s.kWh * s.rate) < 1e-6);
  assert.ok(Math.abs(s.secs / 60 - m0) < 2, 'minutesLeft predicted the session length');
  assert.equal(s.kw, 0);
});

test('AC is limited by the onboard charger', () => {
  assert.equal(powerKw(CHARGERS.ac, VEHICLES.hatch, 0.5), 7.4);
  assert.equal(powerKw(CHARGERS.dc120, VEHICLES.hatch, 0.5), 50);
});
