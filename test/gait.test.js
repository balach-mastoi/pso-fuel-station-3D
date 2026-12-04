import test from 'node:test';
import assert from 'node:assert/strict';
import { createGait, updateGait, legPhases, stepGait, cruiseSpeed, PROFILES, GAITS, PATTERNS, RIDE_STEPS } from '../src/sim/gait.js';

test('speed ladder walks through every gait in order', () => {
  const G = createGait('horse');
  const seen = [];
  for (let v = 0; v <= 11; v += 0.05) { const g = updateGait(G, v, 0.5); if (seen[seen.length - 1] !== g) seen.push(g); }
  assert.deepEqual(seen, GAITS);
  for (let v = 11; v >= 0; v -= 0.05) updateGait(G, v, 0.5);
  assert.equal(G.gait, 'stand');
});

test('hysteresis: hovering at a threshold does not flicker', () => {
  const G = createGait('horse');
  for (let i = 0; i < 30; i++) updateGait(G, 3.0, 0.5);
  assert.equal(G.gait, 'trot');
  const before = G.transitions;
  for (let i = 0; i < 200; i++) updateGait(G, PROFILES.horse.canter + (i % 2 ? 0.3 : -0.3), 0.1);
  assert.equal(G.transitions, before, 'no transitions inside the hysteresis band');
  assert.equal(G.gait, 'trot');
});

test('minimum dwell time between gait changes', () => {
  const G = createGait('dogL', { dwell: 0.5 });
  updateGait(G, 2, 1); assert.equal(G.gait, 'trot');
  updateGait(G, 0.5, 0.1); assert.equal(G.gait, 'trot', 'held for dwell');
  updateGait(G, 0.5, 0.5); assert.equal(G.gait, 'walk');
});

test('footfall patterns: duty factor drops as gaits speed up; trot is diagonal', () => {
  assert.ok(PATTERNS.walk.duty > PATTERNS.trot.duty && PATTERNS.trot.duty > PATTERNS.canter.duty && PATTERNS.canter.duty > PATTERNS.gallop.duty);
  const t = PATTERNS.trot.offsets; assert.equal(t[0], t[3]); assert.equal(t[1], t[2]); assert.notEqual(t[0], t[1]);
});

test('leg phases: standing keeps all four feet planted; walking keeps at least two', () => {
  const G = createGait('horse');
  let ph = legPhases(G, 0, 0.1); assert.ok(ph.every(l => l.planted));
  for (let i = 0; i < 30; i++) updateGait(G, 1.2, 0.5);
  assert.equal(G.gait, 'walk');
  for (let i = 0; i < 200; i++) { ph = legPhases(G, 1.2, 0.013); assert.ok(ph.filter(l => l.planted).length >= 2); for (const l of ph) assert.ok(l.t >= 0 && l.t <= 1); }
});

test('hoppers bound instead of trotting', () => {
  const G = createGait('rabbit'); for (let i = 0; i < 10; i++) updateGait(G, 2, 0.5);
  legPhases(G, 2, 0.01); assert.notEqual(G.gait, 'walk');
});

test('riding steps: W/S move one gait at a time, never gallop, never below stand', () => {
  assert.equal(stepGait('stand', 1), 'walk'); assert.equal(stepGait('walk', 1), 'trot'); assert.equal(stepGait('trot', 1), 'canter');
  assert.equal(stepGait('canter', 1), 'canter'); assert.equal(stepGait('walk', -1), 'stand'); assert.equal(stepGait('stand', -1), 'stand');
  assert.ok(!RIDE_STEPS.includes('gallop'));
  for (const g of RIDE_STEPS) { const G = createGait('horse'); const v = cruiseSpeed(PROFILES.horse, g); for (let i = 0; i < 20; i++) updateGait(G, v, 0.5); assert.equal(G.gait, g, 'cruise speed of ' + g + ' selects ' + g); }
});
