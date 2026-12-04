import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DRONE_MODES, DRONE_LIMITS, createDroneState, startDrone, stepDrone, requestRTH, horizontalSpeed, distanceHome,
  hoverEnduranceMinutes, drainPerSecond, makePath, followPath, STATION_TOUR, ROOF_PAD, orbitCommand, ORBITS,
} from '../src/sim/drone.js';

const DT = 1 / 30;
function airborne(mode = 'normal', home = { x: 0, y: 0, z: 0 }) {
  const s = createDroneState({ home, mode });
  assert.ok(startDrone(s));
  for (let i = 0; i < 200 && s.phase !== 'flying'; i++) stepDrone(s, {}, DT);
  assert.equal(s.phase, 'flying');
  return s;
}

test('take-off climbs to hover height and enters flying', () => {
  const s = airborne();
  assert.ok(s.y > 1.3 && s.y < 2.0, `y=${s.y}`);
});

for (const id of Object.keys(DRONE_MODES)) {
  test(`${id}: speed, acceleration and tilt stay inside the mode envelope`, () => {
    const M = DRONE_MODES[id], s = airborne(id);
    let prevV = 0, maxV = 0, maxA = 0, maxTilt = 0;
    for (let i = 0; i < 30 * 25; i++) {
      stepDrone(s, { fwd: 1, right: i > 400 ? 1 : 0 }, DT);
      const v = horizontalSpeed(s); maxV = Math.max(maxV, v); maxA = Math.max(maxA, Math.abs(v - prevV) / DT); prevV = v;
      maxTilt = Math.max(maxTilt, Math.abs(s.pitch), Math.abs(s.roll));
    }
    assert.ok(maxV <= M.vH + 1e-6, `speed ${maxV} > ${M.vH}`);
    assert.ok(maxV > M.vH * 0.95, 'reaches its top speed');
    assert.ok(maxA <= M.acc + 1e-3, `accel ${maxA} > ${M.acc}`);
    assert.ok(maxTilt <= M.tilt + 1e-6 && maxTilt > 0.05, `tilt ${maxTilt}`);
  });
}

test('inertia: releasing the sticks decelerates gradually, not instantly', () => {
  const s = airborne('normal');
  for (let i = 0; i < 300; i++) stepDrone(s, { fwd: 1 }, DT);
  const v0 = horizontalSpeed(s);
  stepDrone(s, {}, 0.25);
  const v1 = horizontalSpeed(s);
  assert.ok(v1 < v0 && v1 > v0 - DRONE_MODES.normal.acc * 0.25 - 1e-6);
});

test('geofence holds the drone inside ±250 m of the district', () => {
  const s = airborne('sport');
  s.yaw = -Math.PI / 2; // facing +X
  for (let i = 0; i < 30 * 60; i++) stepDrone(s, { fwd: 1, right: 1 }, DT);
  assert.ok(s.x <= DRONE_LIMITS.fence + 1e-6 && s.z <= DRONE_LIMITS.fence + 1e-6, `${s.x},${s.z}`);
  assert.ok(s.x > DRONE_LIMITS.fence - 1, 'reached the fence');
});

test('altitude limit: 120 m ceiling (game rule)', () => {
  const s = airborne('sport');
  for (let i = 0; i < 30 * 40; i++) stepDrone(s, { up: 1 }, DT);
  assert.ok(s.y <= 120 + 1e-6 && s.y > 119, `${s.y}`);
  assert.ok(s.warnings.some(w => /120 m/.test(w)));
});

test('battery: Normal hover endurance is 15–20 min; Sport and wind drain faster', () => {
  const n = hoverEnduranceMinutes('normal', 0);
  assert.ok(n >= 15 && n <= 20, `${n}`);
  assert.ok(drainPerSecond('sport', 19, 0, 0) > drainPerSecond('normal', 12, 0, 0) * 1.3);
  assert.ok(hoverEnduranceMinutes('normal', 10) < n);
  /* simulated hover drains at the same rate as the formula */
  const s = airborne('normal'); const b0 = s.battery;
  for (let i = 0; i < 30 * 60; i++) stepDrone(s, {}, DT);
  const perMin = b0 - s.battery; const mins = 1 / perMin;
  assert.ok(mins > 15 && mins < 20, `${mins}`);
});

for (const wind of [0, 7]) {
  test(`automatic RTH triggers on low battery and lands at home with charge left (wind ${wind} m/s)`, () => {
    const home = { x: ROOF_PAD.x, y: ROOF_PAD.y, z: ROOF_PAD.z };
    const s = airborne('sport', home);
    /* fly to a far corner and climb, then hover there until the battery decides */
    const tgt = { x: -230, z: 235, y: 90 };
    let rthAt = null;
    for (let i = 0; i < 30 * 60 * 25 && s.phase !== 'landed'; i++) {
      if (s.phase === 'flying') {
        const ex = tgt.x - s.x, ey = tgt.y - s.y, ez = tgt.z - s.z, d = Math.hypot(ex, ey, ez) || 1, v = Math.min(19, d);
        stepDrone(s, { vel: { x: ex / d * v, y: ey / d * Math.min(v, 6), z: ez / d * v } }, DT, { wind: { x: wind, z: -wind * 0.4 } });
      } else {
        if (rthAt == null && s.phase === 'rth') rthAt = { battery: s.battery, dist: distanceHome(s) };
        stepDrone(s, {}, DT, { wind: { x: wind, z: -wind * 0.4 }, ground: 0 });
      }
    }
    assert.ok(rthAt, 'RTH triggered');
    assert.ok(rthAt.dist > 200, 'it was far away when RTH started');
    assert.equal(s.phase, 'landed');
    assert.ok(s.battery > 0.03, `battery at landing ${s.battery}`);
    assert.ok(distanceHome(s) < 1.0, `landed ${distanceHome(s)} m from home`);
    assert.ok(Math.abs(s.y - home.y) < 0.05, 'on the pad');
  });
}

test('manual RTH from anywhere returns and lands', () => {
  const s = airborne('normal', { x: 5, y: 5.6, z: 5 });
  for (let i = 0; i < 30 * 20; i++) stepDrone(s, { fwd: 1, up: 0.5 }, DT);
  assert.ok(requestRTH(s));
  for (let i = 0; i < 30 * 200 && s.phase !== 'landed'; i++) stepDrone(s, {}, DT);
  assert.equal(s.phase, 'landed');
  assert.ok(distanceHome(s) < 1);
});

test('Station Tour: flies the whole path inside the fence and ceiling, then lands on the roof pad with charge left', () => {
  const path = makePath(STATION_TOUR.map(w => w.p));
  assert.ok(path.length > 700, `tour length ${path.length}`);
  const s = airborne('normal', { ...ROOF_PAD });
  let sp = 0, done = false, minY = Infinity, t = 0;
  while (!done && t < 600) {
    const c = followPath(s, path, sp, 8, DT); sp = c.s; done = c.done;
    stepDrone(s, { vel: c.vel }, DT, { wind: { x: 2, z: 1 } });
    if (sp > 20 && sp < path.length - 20) minY = Math.min(minY, s.y);
    assert.ok(Math.abs(s.x) <= 250 && Math.abs(s.z) <= 250 && s.y <= 120);
    t += DT;
  }
  assert.ok(done, `tour finished (s=${sp}/${path.length})`);
  assert.ok(minY > 8.5, `stays above the canopy: min ${minY}`);
  requestRTH(s);
  for (let i = 0; i < 30 * 120 && s.phase !== 'landed'; i++) stepDrone(s, {}, DT);
  assert.equal(s.phase, 'landed');
  assert.ok(s.battery > 0.5, `battery ${s.battery}`);
});

test('orbit autopilot converges onto the circle', () => {
  const s = airborne('normal', { x: 0, y: 0, z: 0 });
  let a = 0; let on = 0;
  for (let i = 0; i < 30 * 90; i++) { const c = orbitCommand(s, ORBITS.canopy, a); if (c.onCircle) { a += 0.12 * DT; on++; } stepDrone(s, c, DT); }
  const r = Math.hypot(s.x - ORBITS.canopy.x, s.z - ORBITS.canopy.z);
  assert.ok(Math.abs(r - ORBITS.canopy.r) < 4, `r=${r}`);
  assert.ok(on > 30 * 30);
});
