import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createDispense, simulate, ZERO_CHECK_S, FLOW } from '../src/sim/dispense.js';
import { amountPaisa, mlForAmount, reading, fmtPKR, consistent, toPaisa } from '../src/sim/meter.js';

const PR = JSON.parse(readFileSync(new URL('../src/data/prices.json', import.meta.url)));
const grades = PR.grades;

test('prices.json is labelled indicative and has the three grades', () => {
  assert.match(PR.label, /indicative/);
  assert.match(PR.label, /fortnightly/);
  assert.ok(PR.lookupDate);
  assert.deepEqual(grades.map(g => g.id), ['premier', 'hioctane', 'diesel']);
  for (const g of grades) assert.ok(g.rate > 100 && g.rate < 1000 && g.density.min < g.density.max);
});

test('meter is paisa-exact and matches round(litres*rate*100)/100', () => {
  for (let i = 0; i < 5000; i++) {
    const ml = (i * 7919) % 80000, rp = 25000 + (i * 104729) % 15000;
    const a = amountPaisa(ml, rp);
    const ref = Math.round(ml * rp / 1000);  // integer ml here
    assert.equal(a, ref);
    assert.ok(consistent(ml, rp, a / 100));
  }
  assert.equal(fmtPKR(123456789), '1,234,567.89');
  assert.equal(reading(10000, 31000).text.amount, '3,100.00');
  assert.equal(reading(1234, 31000).text.litres, '1.23');
});

test('amount preset stops at exactly the preset', () => {
  for (const pre of [200, 300, 500, 1000, 1234, 5000]) for (const g of grades) {
    const rp = toPaisa(g.rate), ml = mlForAmount(pre * 100, rp);
    assert.equal(amountPaisa(ml, rp), pre * 100);
    assert.ok(amountPaisa(ml - 0.001, rp) < pre * 100);
  }
});

test('state machine runs in order with zero-check, preset and receipt', () => {
  const ev = [];
  const d = createDispense({ id: 3, kind: 'car', grades, onEvent: (t, p) => ev.push([t, p]) });
  assert.equal(d.lift(), false, 'cannot lift before touching the static pad');
  assert.ok(d.touchStatic());
  assert.ok(d.lift());
  assert.equal(d.state, 'zeroCheck');
  assert.equal(d.display.prompt, 'Check zero');
  assert.equal(d.display.amount, 0);
  d.update(ZERO_CHECK_S - 0.1); assert.equal(d.state, 'zeroCheck');
  d.update(0.2); assert.equal(d.state, 'grade');
  assert.ok(d.selectGrade('premier'));
  assert.ok(d.setPreset({ type: 'amount', value: 3000 }));
  assert.ok(d.insertNozzle(45));
  assert.ok(d.trigger());
  let t = 0; while (d.state === 'flowing') { d.update(0.05); t += 0.05; }
  assert.equal(d.state, 'presetReached');
  assert.equal(d.reading.amount, 3000);
  // flow realistic: 3000/310 = 9.68 L at ~37.5 L/min -> ~15-18 s
  assert.ok(t > 14 && t < 22, 'flow time ' + t);
  assert.ok(d.hangup());
  while (d.state !== 'idle') d.update(0.1);
  const order = d.history;
  const want = ['static', 'lift', 'zeroCheck', 'grade', 'preset', 'nozzleIn', 'flowing', 'presetReached', 'hangup', 'totaliser', 'receipt', 'idle'];
  assert.deepEqual(order, want);
  const types = ev.map(e => e[0]);
  assert.deepEqual(types, ['pump:static', 'pump:lift', 'pump:zero', 'pump:start', 'pump:stop', 'pump:hangup', 'receipt:ready']);
  assert.ok(Math.abs(d.lastSale.totaliser - d.lastSale.litres) < 1e-9);
});

test('auto shut-off when the tank is full', () => {
  const d = createDispense({ kind: 'car', grades });
  const { sale } = simulate(d, { grade: 'diesel', tankSpace: 12.5 });
  assert.equal(sale.end, 'autoShutoff');
  assert.equal(sale.ml, 12500);
  assert.equal(sale.amountPaisa, amountPaisa(12500, 34000));
});

test('motorcycles flow slower and take small rupee presets', () => {
  assert.ok(FLOW.moto.lpm < FLOW.car.min);
  assert.ok(FLOW.car.lpm >= 35 && FLOW.car.lpm <= 40);
  const d = createDispense({ kind: 'moto', grades });
  const { sale, seconds } = simulate(d, { grade: 'premier', preset: { type: 'amount', value: 500 }, tankSpace: 9 });
  assert.equal(sale.amount, 500);
  assert.ok(seconds > 8);
});

test('emergency stop halts flow and shows STOP, reset returns to idle', () => {
  const ev = [];
  const d = createDispense({ grades, onEvent: (t) => ev.push(t) });
  d.touchStatic(); d.lift(); d.update(2.1); d.selectGrade('premier'); d.insertNozzle(40); d.trigger(); d.update(1);
  const ml = d.ml; assert.ok(ml > 0);
  d.emergencyStop(true); d.update(1);
  assert.equal(d.state, 'estop'); assert.equal(d.display.prompt, 'STOP'); assert.equal(d.ml, ml);
  d.reset(); assert.equal(d.state, 'idle');
  assert.ok(ev.includes('safety:estop'));
});

test('totaliser accumulates over sales', () => {
  const d = createDispense({ grades, totaliser: 1000 });
  simulate(d, { grade: 'premier', preset: { type: 'litres', value: 10 } });
  simulate(d, { grade: 'premier', preset: { type: 'litres', value: 5 } });
  assert.equal(d.totaliserMl, 1015000);
});
