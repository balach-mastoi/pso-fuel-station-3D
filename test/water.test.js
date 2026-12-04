import test from 'node:test';
import assert from 'node:assert/strict';
import { createWater, annualEstimate, rainMmPerHour, HYD } from '../src/sim/water.js';

test('no rain harvests nothing', () => {
  const w = createWater();
  for (let h = 0; h < 24; h++) w.step(1, 0);
  assert.equal(w.day.harvested, 0);
});

test('first flush is diverted, then the tank fills and never overflows its capacity', () => {
  const w = createWater({ tank0: 0 });
  w.step(0.05, 0.3);                       // light start of an event
  assert.ok(w.day.diverted > 0);
  for (let i = 0; i < 200; i++) w.step(0.25, 1);
  assert.ok(w.tank <= HYD.tankL + 1e-6);
  assert.ok(w.day.overflow > 0, 'a long monsoon storm overflows a 30 m³ tank');
  assert.ok(w.level() > 0.99);
});

test('rain intensity raises the tank level (tank follows rain)', () => {
  const a = createWater({ tank0: 5000 }), b = createWater({ tank0: 5000 });
  for (let i = 0; i < 10; i++) { a.step(0.2, 0); b.step(0.2, 0.7); }
  assert.ok(b.level() > a.level());
  assert.ok(rainMmPerHour(1) > rainMmPerHour(0.3));
});

test('honest model: most savings come from wash recycling, not rain', () => {
  const y = annualEstimate();
  assert.ok(y.rainShareOfSaving < 0.25, `rain share ${y.rainShareOfSaving}`);
  assert.ok(y.pctSaved > 60 && y.pctSaved < 85);
  const w = createWater({ tank0: 0 });
  for (let i = 0; i < 60; i++) w.wash();
  assert.ok(w.pctSaved() >= HYD.reclaim * 100 - 1e-9);
  assert.equal(w.savingSplit().rain, 0);
});
