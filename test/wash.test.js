import test from 'node:test';
import assert from 'node:assert/strict';
import { createWash, STAGE_IDS, cycleWater } from '../src/sim/wash.js';

test('stages run in the correct order and end in DONE', () => {
  const w = createWash({ speed: 0.6 });
  assert.equal(w.start(), true);
  assert.equal(w.start(), false, 'cannot start twice');
  const seen = [w.state];
  let done = false;
  for (let i = 0; i < 4000 && !done; i++) for (const e of w.update(0.05)) { if (e.type === 'stage') seen.push(e.id); else done = true; }
  assert.ok(done);
  assert.deepEqual(seen, STAGE_IDS);
  assert.equal(w.state, 'IDLE');
  assert.equal(w.cycles, 1);
});

test('water: most of a cycle runs on reclaimed water; rinse is fresh', () => {
  const w = createWash({ speed: 0.55 });
  w.start();
  for (let i = 0; i < 5000 && w.running; i++) w.update(0.05);
  const c = cycleWater(0.55);
  assert.ok(Math.abs(w.totalUsed - c.used) < 2, `${w.totalUsed} vs ${c.used}`);
  assert.ok(c.used > 60 && c.used < 200, 'a realistic tunnel cycle uses tens to ~200 litres');
  assert.ok(c.reused / c.used > 0.5 && c.reused / c.used < 0.85);
  assert.ok(c.fresh > 0, 'spot-free rinse needs fresh water');
});

test('progress and remaining time are monotonic', () => {
  const w = createWash(); w.start();
  let lastP = -1, lastR = Infinity;
  while (w.running) { w.update(0.1); if (!w.running) break; assert.ok(w.progress >= lastP - 1e-9); assert.ok(w.remaining() <= lastR + 1e-9); lastP = w.progress; lastR = w.remaining(); }
});

test('effects match the stage', () => {
  const w = createWash(); w.start();
  while (w.running && w.state !== 'BRUSH') w.update(0.05);
  assert.equal(w.effects().brush, 1);
  while (w.running && w.state !== 'DRY') w.update(0.05);
  assert.equal(w.effects().blow, 1);
  assert.equal(w.effects().spray, 0);
});
