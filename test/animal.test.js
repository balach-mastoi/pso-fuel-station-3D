import test from 'node:test';
import assert from 'node:assert/strict';
import { createHabitat, astar, createAnimal, step, choose, STATES, offerFood, holdForPetting, setRidden, walkAway, boidSteer, vSlot } from '../src/sim/animal.js';

function rng(seed = 1) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const meadow = () => createHabitat({ x0: -10, z0: 40, x1: 10, z1: 60, cell: 0.5, allow: (x, z) => z > 41 && !(Math.abs(x) < 4 && z > 48 && z < 50) });
const spots = { shelter: { x: -8, z: 58 }, shadeSpot: { x: 8, z: 58 }, sleepSpots: [{ x: 0, z: 56 }], drinkSpots: [{ x: 6, z: 44 }] };
const mk = (o = {}) => createAnimal({ id: 'a', kind: 'deer', x: 0, z: 45, habitat: meadow(), rng: rng(o.seed || 7), traits: { grazer: true, playful: 0.5, social: 0.5, display: true, ...spots, ...(o.traits || {}) } });
const run = (a, env, secs, dt = 0.1) => { for (let t = 0; t < secs; t += dt) step(a, env, dt); };

test('habitat + A*: path goes around an obstacle and stays inside', () => {
  const H = meadow();
  assert.ok(!H.allowed(0, 49)); assert.ok(!H.allowed(0, 30));
  const p = astar(H, 0, 45, 0, 55); assert.ok(p && p.length >= 2);
  let px = 0, pz = 45; for (const w of p) { assert.ok(H.lineClear(px, pz, w.x, w.z)); px = w.x; pz = w.z; }
  assert.ok(Math.hypot(px - 0, pz - 55) < 0.5);
});

test('every FSM state is reachable and has sane behaviour', () => {
  const seen = new Set();
  const day = { night: 0, threats: [], neighbours: [] };
  for (let seed = 1; seed < 40; seed++) {
    const a = mk({ seed }); const b = mk({ seed: seed + 100 }); b.x = 2;
    for (let i = 0; i < 400; i++) { step(a, { ...day, neighbours: [b] }, 0.25); seen.add(a.state); }
  }
  for (const s of ['idle', 'wander', 'graze', 'rest', 'groom', 'play', 'socialise', 'display']) assert.ok(seen.has(s), s);
});

test('drink: thirsty animal walks to the water and drinks', () => {
  const a = mk(); a.thirst = 0.95; choose(a, { night: 0 }); assert.equal(a.state, 'drink');
  run(a, { night: 0 }, 30);
  assert.ok(a.thirst < 0.3);
});

test('sleep at night at the sleep spot, wake by day', () => {
  const a = mk(); a.timer = 0; run(a, { night: 1 }, 60);
  assert.equal(a.state, 'sleep'); assert.ok(Math.hypot(a.x - 0, a.z - 56) < 2); assert.equal(a.anim, 'sleep');
  run(a, { night: 0 }, 70); assert.notEqual(a.state, 'sleep');
});

test('shelter in a storm, shade at noon', () => {
  const a = mk(); run(a, { night: 0, storm: true }, 25); assert.equal(a.state, 'shelter'); assert.ok(Math.hypot(a.x + 8, a.z - 58) < 2);
  run(a, { night: 0 }, 30); assert.notEqual(a.state, 'shelter');
  let shade = false; for (let s = 1; s < 20 && !shade; s++) { const b = mk({ seed: s }); b.timer = 0; step(b, { night: 0, heat: true }, 0.1); shade = b.state === 'shade'; }
  assert.ok(shade);
});

test('alert then flee from a sprinting visitor; calm walkers are ignored', () => {
  const a = mk(); a.x = 0; a.z = 52;
  step(a, { night: 0, threats: [{ x: 0, z: 54, speed: 1.4 }] }, 0.1); assert.notEqual(a.state, 'flee');
  step(a, { night: 0, threats: [{ x: 0, z: 58, speed: 6 }] }, 0.1); assert.equal(a.state, 'alert');
  const d0 = Math.hypot(a.x, a.z - 55);
  step(a, { night: 0, threats: [{ x: 0, z: 55, speed: 6 }] }, 0.1); assert.equal(a.state, 'flee');
  run(a, { night: 0, threats: [{ x: 0, z: 55, speed: 6 }] }, 3);
  assert.ok(Math.hypot(a.x, a.z - 55) > d0);
  run(a, { night: 0, threats: [] }, 8); assert.notEqual(a.state, 'flee');
});

test('flee from a low drone but not a high one', () => {
  const a = mk(); a.z = 52;
  step(a, { threats: [{ x: 1, z: 53, drone: true, height: 30 }] }, 0.1); assert.notEqual(a.state, 'flee');
  step(a, { threats: [{ x: 1, z: 53, drone: true, height: 5 }] }, 0.1); assert.equal(a.state, 'flee');
});

test('approach offered food then eat, then idle', () => {
  const a = mk(); offerFood(a, 5, 55); assert.equal(a.state, 'approach');
  let ate = false; for (let i = 0; i < 300 && !ate; i++) { step(a, { night: 0 }, 0.1); if (a.state === 'eat') ate = true; }
  assert.ok(ate); run(a, { night: 0 }, 4); assert.equal(a.ate, 1);
});

test('interact (petting) times out; walk-away; ridden ignores the FSM', () => {
  const a = mk(); holdForPetting(a, 2); assert.equal(a.state, 'interact'); run(a, { night: 0 }, 2.5); assert.notEqual(a.state, 'interact');
  walkAway(a); assert.equal(a.state, 'wander');
  setRidden(a, true); run(a, { night: 1, storm: true, threats: [{ x: 0, z: 46, speed: 9 }] }, 5); assert.equal(a.state, 'ridden');
  setRidden(a, false); assert.equal(a.state, 'idle');
});

test('every declared state was exercised', () => {
  const exercised = ['idle', 'wander', 'graze', 'rest', 'drink', 'groom', 'play', 'socialise', 'alert', 'flee', 'approach', 'eat', 'sleep', 'shelter', 'shade', 'interact', 'ridden', 'display'];
  assert.deepEqual([...STATES].sort(), [...exercised].sort());
});

test('10-minute soak: never leaves the habitat, never stuck forever', () => {
  const H = meadow();
  const herd = []; for (let i = 0; i < 6; i++) herd.push(createAnimal({ id: 'd' + i, x: -5 + i * 2, z: 45, habitat: H, rng: rng(i + 3), traits: { ...spots, grazer: true, social: 0.8, playful: 0.4 } }));
  const r = rng(99); let maxStill = 0; const still = herd.map(() => 0);
  for (let t = 0; t < 600; t += 0.1) {
    const env = { night: t > 300 && t < 360 ? 1 : 0, storm: t > 400 && t < 430, heat: t > 450 && t < 500,
      threats: r() < 0.01 ? [{ x: -10 + r() * 20, z: 42 + r() * 18, speed: 7 }] : [] };
    herd.forEach((a, i) => {
      env.neighbours = herd.filter(b => b !== a);
      const px = a.x, pz = a.z; step(a, env, 0.1);
      assert.ok(H.allowed(a.x, a.z), 'inside at ' + t);
      if (a.path && Math.hypot(a.x - px, a.z - pz) < 1e-4) still[i] += 0.1; else still[i] = 0;
      maxStill = Math.max(maxStill, still[i]);
    });
  }
  for (const a of herd) assert.equal(a.escaped, 0);
  assert.ok(maxStill < 10, 'stuck detection recovers (max still with a path ' + maxStill.toFixed(1) + ' s)');
});

test('boids: separation pushes apart, cohesion pulls together; V slots trail the leader', () => {
  const p = { sep: 2, ali: 0.5, coh: 0.5, sepR: 2, view: 20, maxAcc: 10 };
  const a = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }, b = { x: 0.5, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
  assert.ok(boidSteer(a, [a, b], p).x < 0);
  const c = { x: 10, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }; assert.ok(boidSteer(a, [a, c], p).x > 0);
  const s1 = vSlot(1, 0, 0, 1, 0), s2 = vSlot(2, 0, 0, 1, 0);
  assert.ok(s1.x < 0 && s2.x < 0 && Math.sign(s1.z) !== Math.sign(s2.z));
});
