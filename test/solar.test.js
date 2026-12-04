/* Solar position vs reference values for Hyderabad, Sindh (25.39 N, 68.37 E, UTC+5).
   References: an independent Astronomical-Almanac (Michalsky 1988) implementation with Bennett refraction,
   cross-checked against the NOAA solar-calculator equations; plus geometric solstice/equinox noon checks. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../src/sim/solar.js';

const REF = [
  // [y, m, d, local hour, elevation°, azimuth°]
  [2026, 3, 20, 12.5, 64.48, 177.66],
  [2026, 6, 21, 8.0, 29.60, 76.30],
  [2026, 6, 21, 18.5, 9.57, 291.54],
  [2026, 12, 21, 12.4, 41.20, 179.85],
  [2026, 10, 15, 17.0, 12.36, 254.15],
  [2026, 1, 15, 9.0, 20.00, 126.64],
];
test('solar elevation/azimuth within 0.5° of reference for 6 dates/times', () => {
  for (const [y, m, d, h, el, az] of REF) {
    const p = S.solarPosition(S.dateFromLocal(y, m, d, h));
    assert.ok(Math.abs(p.elevation - el) < 0.5, `${y}-${m}-${d} ${h}: elev ${p.elevation} vs ${el}`);
    assert.ok(Math.abs(p.azimuth - az) < 0.5, `${y}-${m}-${d} ${h}: az ${p.azimuth} vs ${az}`);
  }
});
test('noon elevation at solstices/equinox matches 90 − lat ± 23.44', () => {
  const noonEl = (y, m, d) => { const doy = S.dayOfYear(y, m, d); return S.solarAt(y, doy, S.solarNoon(y, doy)).trueElevation; };
  assert.ok(Math.abs(noonEl(2026, 6, 21) - (90 - 25.39 + 23.44)) < 0.3);
  assert.ok(Math.abs(noonEl(2026, 12, 21) - (90 - 25.39 - 23.44)) < 0.3);
  assert.ok(Math.abs(noonEl(2026, 3, 20) - (90 - 25.39)) < 0.6);
});
test('solar noon in Hyderabad is ~12:10–12:45 PKT and the sun is due south then', () => {
  for (const doy of [1, 100, 200, 300]) { const n = S.solarNoon(2026, doy); assert.ok(n > 12.1 && n < 12.75, String(n)); assert.ok(Math.abs(S.solarAt(2026, doy, n).azimuth - 180) < 0.1); }
});
test('direction vector: east at az 90, up at el 90, north = −Z', () => {
  const e = S.dirFromElAz(0, 90); assert.ok(Math.abs(e.x - 1) < 1e-9);
  const n = S.dirFromElAz(0, 0); assert.ok(Math.abs(n.z + 1) < 1e-9);
  assert.ok(Math.abs(S.dirFromElAz(90, 0).y - 1) < 1e-9);
});
test('sidereal: celestial pole altitude = latitude, due north, at any time', () => {
  for (const L of [0, 77, 180, 301]) { const h = S.equatorialToHorizontal(123, 89.9999, L); assert.ok(Math.abs(h.alt - 25.39) < 0.01); }
  const B = S.equatorialBasis(42);
  assert.ok(Math.abs(Math.asin(B[7]) * 180 / Math.PI - 25.39) < 1e-6);
});
test('sidereal: equatorial basis is a proper rotation; stars rise in the east', () => {
  for (const L of [0, 45, 200]) {
    const B = S.equatorialBasis(L); const c = (i) => [B[i * 3], B[i * 3 + 1], B[i * 3 + 2]];
    const [a, b, p] = [c(0), c(1), c(2)];
    const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
    const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (const v of [a, b, p]) assert.ok(Math.abs(dot(v, v) - 1) < 1e-9);
    assert.ok(Math.abs(dot(a, b)) < 1e-9 && Math.abs(dot(a, p)) < 1e-9);
    assert.ok(dot(cross(a, b), p) > 0.999999, 'right-handed');
  }
  // an equatorial star with hour angle −90° (6 h before transit) is on the eastern horizon
  const h = S.equatorialToHorizontal(90, 0, 0); assert.ok(Math.abs(h.alt) < 1e-6 && Math.abs(h.az - 90) < 1e-6);
  // GMST at J2000.0 = 280.46°
  assert.ok(Math.abs(S.gmst(new Date(Date.UTC(2000, 0, 1, 12))) - 280.46061837) < 1e-6);
});
test('sun colour temperature ~3500 K in golden hour, white-ish at noon', () => {
  assert.ok(Math.abs(S.sunKelvin(7) - 3500) < 150);
  assert.ok(S.sunKelvin(60) > 5600);
  const c = S.kelvinRGB(3500); assert.ok(c.r > c.g && c.g > c.b);
});
