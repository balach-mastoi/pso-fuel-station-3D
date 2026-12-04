import test from 'node:test';
import assert from 'node:assert/strict';
import * as WM from '../src/sim/weathermodel.js';
import * as S from '../src/sim/solar.js';

const IDS = ['morning', 'dawn', 'sunlight', 'golden', 'evening', 'night', 'windy', 'rainy', 'stormy', 'monsoon', 'dust', 'mist', 'noon'];
test('all 13 presets exist with every parameter set and in bounds', () => {
  assert.deepEqual([...WM.PRESET_IDS].sort(), [...IDS].sort());
  for (const p of WM.PRESETS) for (const [k, [lo, hi]] of Object.entries(WM.PARAMS)) {
    assert.ok(Number.isFinite(p[k]) && p[k] >= lo && p[k] <= hi, `${p.id}.${k}`);
  }
});
test('preset sun elevations follow the spec', () => {
  const el = (id) => { const p = WM.presetById(id); return S.solarAt(WM.YEAR, p.day, p.hour).elevation; };
  assert.ok(el('golden') >= 3 && el('golden') <= 10, 'golden ' + el('golden'));
  assert.ok(el('morning') >= 15 && el('morning') <= 25, 'morning');
  assert.ok(el('dawn') >= -6 && el('dawn') <= 2, 'dawn');
  assert.ok(el('evening') < 0 && el('evening') > -8, 'evening');
  assert.ok(el('night') < -18, 'night');
  assert.ok(el('noon') > 40, 'noon');
  assert.equal(WM.presetById('golden').hour, 17.6);   // 17:36 spawn
});
test('cross-fade: every parameter monotonic, bounded, no NaN, for every pair', () => {
  for (const a of IDS) for (const b of IDS) {
    const M = WM.createWeatherModel({ initial: a });
    M.set(b, { duration: 8 });
    const prev = { ...M.state }; const from = { ...M.state };
    const to = WM.lerpState(WM.presetById(b), WM.presetById(b), 0);
    let steps = 0;
    while (M.transitioning && steps < 1000) {
      M.update(1 / 30); steps++;
      for (const [k, [lo, hi, kind]] of Object.entries(WM.PARAMS)) {
        const v = M.state[k];
        assert.ok(Number.isFinite(v) && v >= lo && v <= hi, `${a}->${b} ${k}=${v}`);
        if (kind === 'circ') {
          const n = hi - lo, total = WM.circDelta(from[k], to[k], n), d = WM.circDelta(prev[k], v, n);
          assert.ok(d * Math.sign(total) >= -1e-9, `${a}->${b} circ ${k}`);
          assert.ok(Math.abs(d) <= Math.abs(total) * 0.1 + 1e-9, `${a}->${b} jump ${k}`);  // no pop
        } else {
          const dir = Math.sign(to[k] - from[k]);
          assert.ok((v - prev[k]) * dir >= -1e-9, `${a}->${b} ${k} not monotonic`);
          assert.ok(Math.abs(v - prev[k]) <= Math.abs(to[k] - from[k]) * 0.1 + 1e-9, `${a}->${b} ${k} pop`);
        }
      }
      Object.assign(prev, M.state);
    }
    assert.ok(steps >= 6 * 30 && steps <= 10 * 30 + 2, 'duration 6–10 s');
    for (const k in WM.PARAMS) assert.ok(Math.abs(WM.circDelta(M.state[k], to[k], 1e9)) < 1e-6 || WM.PARAMS[k][2] === 'circ' && Math.abs(WM.circDelta(M.state[k], to[k], 24 + (k === 'windDir') * 336)) < 1e-6, k);
  }
});
test('lerpState survives garbage input', () => {
  const o = WM.lerpState({ hour: NaN, rain: undefined }, { hour: 30, rain: 'x' }, 0.5);
  for (const k in WM.PARAMS) assert.ok(Number.isFinite(o[k]), k);
});
test('wetness rises in rain and dries slowly afterwards', () => {
  const M = WM.createWeatherModel({ initial: 'noon' });
  assert.equal(M.wet, 0);
  M.set('rainy');
  for (let i = 0; i < 30 * 30; i++) M.update(1 / 30);
  assert.ok(M.wet > 0.7, 'wet ' + M.wet);
  M.set('noon');
  for (let i = 0; i < 30 * 30; i++) M.update(1 / 30);
  const after30 = M.wet; assert.ok(after30 < 0.85 && after30 > 0.5, 'drying slowly ' + after30);
  for (let i = 0; i < 400 * 30; i++) M.update(1 / 30);
  assert.ok(M.wet < 0.01);
});
test('night factor: 0 at golden hour, 1 in nautical twilight, monotonic', () => {
  assert.equal(WM.nightFactor(7), 0); assert.equal(WM.nightFactor(-12), 1);
  let p = 0; for (let e = 10; e >= -15; e -= 0.25) { const n = WM.nightFactor(e); assert.ok(n >= p); p = n; }
});
test('thunder delay = distance / 343 m/s', () => {
  assert.equal(WM.SPEED_OF_SOUND, 343);
  assert.ok(Math.abs(WM.thunderDelay(3430) - 10) < 1e-9);
  assert.equal(WM.thunderDelay(-5), 0);
});
test('flash limiter caps at 3 flashes per second', () => {
  const F = WM.createFlashLimiter(3);
  let n = 0; for (let t = 0; t < 10; t += 0.01) if (F.tryFlash(t)) n++;
  assert.ok(n <= 30, String(n));
  // any 1 s window has ≤ 3 onsets
  const F2 = WM.createFlashLimiter(3); const on = [];
  for (let t = 0; t < 5; t += 0.05) if (F2.tryFlash(t)) on.push(t);
  for (const t of on) assert.ok(on.filter(u => u >= t && u < t + 1).length <= 3);
});
test('setClock, auto-cycle, wind and rain overrides', () => {
  const M = WM.createWeatherModel({ initial: 'golden' });
  M.setClock(23.5); M.autoCycle(1); M.update(1); assert.ok(Math.abs(M.state.hour - 0.5) < 1e-9);
  M.autoCycle(0); M.setRain(1); for (let i = 0; i < 90; i++) M.update(1 / 30);
  assert.ok(M.state.rain > 0.9);
  M.setWind(8); for (let i = 0; i < 90; i++) M.update(1 / 30); assert.ok(M.state.windBft > 7.5);
  assert.ok(WM.beaufortToMs(7) > 13.9 && WM.beaufortToMs(7) < 17.1);
});
