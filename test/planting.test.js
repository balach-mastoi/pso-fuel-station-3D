/* §3.4 planting rules against the real placement data (C3). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLAN, buildPlan, allViolations, drainViolations, planStats, SPECIES, DRAINS } from '../src/world/flora/plan.js';
import { SITE, plantingViolations } from '../src/data/site.js';

test('every tree passes plantingViolations() and the drain-upwind rule', () => {
  const bad = PLAN.trees.map(t => ({ t, v: allViolations(t) })).filter(o => o.v.length);
  assert.equal(bad.length, 0, bad.slice(0, 5).map(o => `${o.t.species}@${o.t.x},${o.t.z}: ${o.v.join(', ')}`).join('\n'));
});
test('at least 90 hero trees and 300+ trees overall', () => {
  const s = planStats();
  assert.ok(s.hero >= 90, `hero ${s.hero}`);
  assert.ok(s.trees >= 300, `trees ${s.trees}`);
});
test('species are known, sizes sane, positions finite', () => {
  for (const t of PLAN.trees) {
    assert.ok(SPECIES[t.species], t.species);
    assert.ok(Number.isFinite(t.x) && Number.isFinite(t.z));
    assert.ok(t.height > 2 && t.height < 25 && t.crown > 1 && t.crown < 13);
  }
});
test('exactly one banyan, in the park, clear of the lake', () => {
  const b = PLAN.trees.filter(t => t.species === 'banyan');
  assert.equal(b.length, 1);
  const L = SITE.park.lake, t = b[0];
  assert.ok(t.z > SITE.park.z0 && t.z < SITE.park.z1);
  assert.ok(((t.x - L.x) / L.rx) ** 2 + ((t.z - L.z) / L.rz) ** 2 > 1.5);
});
test('cherry only in the park; no tree inside the lake', () => {
  const L = SITE.park.lake;
  for (const t of PLAN.trees) {
    if (t.species === 'cherry') assert.ok(t.z > SITE.parkWall.z, 'cherry outside park');
    assert.ok(((t.x - L.x) / L.rx) ** 2 + ((t.z - L.z) / L.rz) ** 2 > 1.05, `${t.species} in lake`);
  }
});
test('shrubs in gate sight triangles are low (≤ 0.9 m)', () => {
  for (const s of PLAN.shrubs) for (const g of Object.values(SITE.gates))
    if (Math.abs(s.x - g.x) < 14 && s.z < -52) assert.ok(s.h <= 0.9, `${s.species} ${s.h} m at gate`);
});
test('rule functions actually catch violations', () => {
  const d = SITE.dispensers[0];
  assert.ok(plantingViolations({ species: 'neem', x: d.x + 3, z: d.z, crown: 3 }).length > 0);
  const drain = DRAINS[0];
  assert.ok(drainViolations({ species: 'gulmohar', x: drain.x - 6, z: drain.z + 6, crown: 3 }).length > 0, 'SW of a drain must fail');
  assert.equal(drainViolations({ species: 'datePalm', x: drain.x - 6, z: drain.z + 6, crown: 3 }).length, 0);
});
test('plan is deterministic per seed', () => {
  assert.deepEqual(buildPlan('x').trees.slice(0, 5), buildPlan('x').trees.slice(0, 5));
});
