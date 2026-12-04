import test from 'node:test';
import assert from 'node:assert/strict';
import { createWind, flowVector } from '../src/sim/wind.js';

test('north wind flows south (+Z), west wind flows east (+X)', () => {
  const n = flowVector(0); assert.ok(Math.abs(n.z - 1) < 1e-9 && Math.abs(n.x) < 1e-9);
  const w = flowVector(270); assert.ok(Math.abs(w.x - 1) < 1e-9);
});
test('sample is deterministic, finite and bounded', () => {
  const W = createWind(); W.set({ bft: 6, dir: 225, gust: 1 });
  const a = W.sample(12.3, -4, 9.1), b = W.sample(12.3, -4, 9.1);
  assert.deepEqual(a, b);
  for (let i = 0; i < 2000; i++) {
    const s = W.sample(i * 3.7 - 2000, i * -1.3, i * 0.11);
    for (const k of ['x', 'z', 'speed', 'gust']) assert.ok(Number.isFinite(s[k]));
    assert.ok(s.gust >= 0 && s.gust <= 1 && s.speed <= W.speed * 1.7 + 1e-9 && s.speed >= W.speed * 0.8 - 1e-9);
  }
});
test('mean of samples ≈ mean wind in direction, gusts vary', () => {
  const W = createWind(); W.set({ bft: 5, dir: 90, gust: 0.8 });
  let sx = 0, sz = 0, gmin = 1, gmax = 0; const N = 4000;
  for (let i = 0; i < N; i++) { const s = W.sample((i % 63) * 17, Math.floor(i / 63) * 13, 0); sx += s.x; sz += s.z; gmin = Math.min(gmin, s.gust); gmax = Math.max(gmax, s.gust); }
  sx /= N; sz /= N;
  assert.ok(sx < 0 && Math.abs(sz) < Math.abs(sx) * 0.3, `${sx} ${sz}`);   // east wind blows west
  assert.ok(gmax - gmin > 0.3);
});
test('gusts are advected with the mean wind (frozen turbulence)', () => {
  const W = createWind(); W.set({ speed: 8, dir: 270, gust: 1 });
  for (let i = 0; i < 50; i++) {
    const x = i * 7.1, z = i * 3.3, t = i * 0.3, dt = 2.5;
    assert.ok(Math.abs(W.gustAt(x, z, t) - W.gustAt(x + 8 * dt, z, t + dt)) < 1e-9);
  }
});
test('calm air: zero speed, no NaN', () => {
  const W = createWind(); W.set({ bft: 0, gust: 0 });
  const s = W.sample(1, 2, 3); assert.equal(s.speed, 0); assert.ok(Number.isFinite(s.x));
});
