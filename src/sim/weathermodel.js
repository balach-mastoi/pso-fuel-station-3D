/* Weather model — presets and cross-fades. Pure: no DOM, no THREE.

   The sky is three independent axes (WS1.1):
     clock     hour 0..24 (circular) + day of year (2026 calendar, Hyderabad UTC+5)
     condition clear / fair cumulus / overcast / mist / dust haze / rain / storm,
               expressed as continuous parameters (cloud cover + type weights, rain,
               fog, haze, dust, lightning rate) so every one of them can be blended
     wind      Beaufort 0..9, direction (deg, meteorological: where it blows FROM), gustiness
   A preset sets all three. A transition cross-fades every numeric parameter with a
   smootherstep over 6–10 s (monotonic per parameter, bounded, never NaN); circular
   parameters (hour, wind direction) take the shortest way round. */
export const YEAR = 2026;
export const BASE_DAY = 34;    // 3 Feb 2026: golden hour at 17:36 is 6.9°, a waning gibbous moon rises east at night

/* numeric parameter keys and their bounds; circular ones wrap */
export const PARAMS = {
  hour: [0, 24, 'circ'], day: [1, 366], cloud: [0, 1], cu: [0, 1], st: [0, 1], cb: [0, 1], ci: [0, 1],
  rain: [0, 1], wetTarget: [0, 1], fog: [0, 1], haze: [0, 1], dust: [0, 1],
  windBft: [0, 9], windDir: [0, 360, 'circ'], gust: [0, 1], lightning: [0, 30], rainbow: [0, 1], temp: [-5, 50],
};

const P = (id, name, icon, condition, o) => ({ id, name, icon, condition, ...o });
/* Hours tuned with src/sim/solar.js for the preset's day (sun elevations in comments). */
export const PRESETS = [
  P('morning', 'Morning', '🌤️', 'fair', { hour: 9.0, day: BASE_DAY, cloud: 0.25, cu: 1, st: 0, cb: 0, ci: 0.35, rain: 0, wetTarget: 0.12, fog: 0.12, haze: 0.35, dust: 0.05, windBft: 2, windDir: 20, gust: 0.25, lightning: 0, rainbow: 0, temp: 19 }),      // sun ≈ 21°
  P('dawn', 'Dawn', '🌅', 'clear', { hour: 6.9, day: BASE_DAY, cloud: 0.12, cu: 0.6, st: 0, cb: 0, ci: 0.5, rain: 0, wetTarget: 0.18, fog: 0.3, haze: 0.4, dust: 0.0, windBft: 1, windDir: 0, gust: 0.1, lightning: 0, rainbow: 0, temp: 12 }),      // sun ≈ −2°
  P('sunlight', 'Windy Sunlight', '☀️', 'fair', { hour: 12.3, day: BASE_DAY, cloud: 0.38, cu: 1, st: 0, cb: 0, ci: 0.2, rain: 0, wetTarget: 0, fog: 0.05, haze: 0.18, dust: 0.08, windBft: 5, windDir: 315, gust: 0.75, lightning: 0, rainbow: 0, temp: 26 }),   // sun ≈ 46°
  P('golden', 'Golden Hour', '🌇', 'clear', { hour: 17.6, day: BASE_DAY, cloud: 0.18, cu: 0.8, st: 0, cb: 0, ci: 0.45, rain: 0, wetTarget: 0, fog: 0.1, haze: 0.4, dust: 0.1, windBft: 2, windDir: 250, gust: 0.25, lightning: 0, rainbow: 0, temp: 24 }),   // sun ≈ 6.9°, ~3,500 K
  P('evening', 'Evening', '🌆', 'clear', { hour: 18.5, day: BASE_DAY, cloud: 0.15, cu: 0.6, st: 0, cb: 0, ci: 0.4, rain: 0, wetTarget: 0, fog: 0.12, haze: 0.4, dust: 0.08, windBft: 1, windDir: 240, gust: 0.15, lightning: 0, rainbow: 0, temp: 21 }),   // sun ≈ −4.6° (blue hour)
  P('night', 'Night', '🌙', 'clear', { hour: 22.5, day: BASE_DAY, cloud: 0.08, cu: 0.5, st: 0, cb: 0, ci: 0.2, rain: 0, wetTarget: 0, fog: 0.1, haze: 0.2, dust: 0.02, windBft: 1, windDir: 30, gust: 0.1, lightning: 0, rainbow: 0, temp: 15 }),   // moon 35° E, 96 % lit
  P('windy', 'Windy', '💨', 'dust', { hour: 15.0, day: BASE_DAY, cloud: 0.3, cu: 1, st: 0, cb: 0, ci: 0.5, rain: 0, wetTarget: 0, fog: 0.15, haze: 0.5, dust: 0.45, windBft: 6.5, windDir: 225, gust: 0.9, lightning: 0, rainbow: 0, temp: 27 }),
  P('rainy', 'Rainy', '🌧️', 'rain', { hour: 13.5, day: BASE_DAY, cloud: 0.95, cu: 0.1, st: 1, cb: 0, ci: 0, rain: 0.55, wetTarget: 0.85, fog: 0.45, haze: 0.6, dust: 0, windBft: 3, windDir: 200, gust: 0.35, lightning: 0, rainbow: 0.6, temp: 18 }),
  P('stormy', 'Stormy', '⛈️', 'storm', { hour: 16.0, day: BASE_DAY, cloud: 1, cu: 0.2, st: 0.5, cb: 1, ci: 0, rain: 0.85, wetTarget: 1, fog: 0.55, haze: 0.7, dust: 0, windBft: 7, windDir: 210, gust: 1, lightning: 9, rainbow: 0, temp: 21 }),
  P('monsoon', 'Monsoon Downpour', '🌊', 'rain', { hour: 14.0, day: 212, cloud: 1, cu: 0.1, st: 1, cb: 0.55, ci: 0, rain: 1, wetTarget: 1, fog: 0.75, haze: 0.8, dust: 0, windBft: 5, windDir: 225, gust: 0.7, lightning: 2, rainbow: 0, temp: 29 }),
  P('dust', 'Dust Haze', '🌫️', 'dust', { hour: 15.5, day: 150, cloud: 0.12, cu: 0.6, st: 0, cb: 0, ci: 0.4, rain: 0, wetTarget: 0, fog: 0.5, haze: 1, dust: 1, windBft: 4, windDir: 250, gust: 0.6, lightning: 0, rainbow: 0, temp: 43 }),
  P('mist', 'Misty Winter Morning', '🌁', 'mist', { hour: 7.75, day: 15, cloud: 0.5, cu: 0, st: 1, cb: 0, ci: 0, rain: 0, wetTarget: 0.3, fog: 1, haze: 0.6, dust: 0, windBft: 0.5, windDir: 0, gust: 0.05, lightning: 0, rainbow: 0, temp: 9 }),   // sun ≈ 5°
  P('noon', 'Clear Noon', '🔆', 'clear', { hour: 12.75, day: BASE_DAY, cloud: 0.05, cu: 1, st: 0, cb: 0, ci: 0.15, rain: 0, wetTarget: 0, fog: 0.04, haze: 0.15, dust: 0.03, windBft: 2, windDir: 300, gust: 0.25, lightning: 0, rainbow: 0, temp: 27 }),
];
export const PRESET_IDS = PRESETS.map(p => p.id);
export const presetById = (id) => PRESETS.find(p => p.id === id) || null;

/* ---------- helpers ---------- */
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smootherstep = (t) => { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
const wrap = (v, n) => ((v % n) + n) % n;
/** shortest signed difference b − a on a circle of size n */
export const circDelta = (a, b, n) => { let d = wrap(b - a, n); if (d > n / 2) d -= n; return d; };
/** Beaufort -> mean wind speed m/s (WMO: v = 0.836 B^1.5) */
export const beaufortToMs = (b) => 0.836 * Math.pow(Math.max(0, b), 1.5);

/** Interpolate every parameter from a to b at progress t (0..1, already eased). */
export function lerpState(a, b, t, out = {}) {
  for (const k in PARAMS) {
    const [lo, hi, kind] = PARAMS[k];
    let va = +a[k], vb = +b[k];
    if (!Number.isFinite(va)) va = Number.isFinite(vb) ? vb : lo;
    if (!Number.isFinite(vb)) vb = va;
    if (kind === 'circ') { const n = hi - lo; out[k] = wrap(va + circDelta(va, vb, n) * t, n); }
    else out[k] = clamp(va + (vb - va) * t, lo, hi);
  }
  return out;
}

/** Wetness dynamics: rises quickly in rain toward max(target, rain), dries slowly (≈ 3–4 min). */
export function stepWetness(wet, rain, target, dt) {
  const goal = rain > 0.02 ? Math.max(target, rain) : target;
  if (wet < goal) wet = Math.min(goal, wet + dt * (0.015 + 0.12 * rain));
  else wet = Math.max(goal, wet - dt * (rain > 0.02 ? 0.02 : 0.0045));
  return clamp(wet, 0, 1);
}

/** Night factor 0 day .. 1 night from the sun's apparent elevation (deg).
    Starts at +6° (golden hour stays ≈ 0), 0.5 near −3° (blue hour: LEDs come up), 1 at −10° (nautical). */
export function nightFactor(elev) { const t = clamp((6 - elev) / 16, 0, 1); return t * t * (3 - 2 * t); }

/** Thunder arrives distance / speed of sound (343 m/s). */
export const SPEED_OF_SOUND = 343;
export const thunderDelay = (distM) => Math.max(0, distM) / SPEED_OF_SOUND;

/** Photosensitivity cap (WCAG 2.3.1): at most `max` flash onsets in any 1 s window. */
export function createFlashLimiter(max = 3, window = 1) {
  const times = [];
  return {
    /** returns true (and records it) if a flash may start at time t (s) */
    tryFlash(t) {
      while (times.length && t - times[0] >= window) times.shift();
      if (times.length >= max) return false;
      times.push(t); return true;
    },
    count(t) { while (times.length && t - times[0] >= window) times.shift(); return times.length; },
    reset() { times.length = 0; },
  };
}

/** The model: owns the current blended state and the transition. */
export function createWeatherModel({ initial = 'golden', duration = 8 } = {}) {
  const p0 = presetById(initial) || PRESETS[3];
  const cur = lerpState(p0, p0, 0);
  const M = {
    id: p0.id, preset: p0, condition: p0.condition,
    state: cur, from: { ...cur }, to: { ...cur }, t: 1, dur: duration,
    wet: p0.wetTarget, auto: 0,
    overrides: { windBft: null, rain: null },
    get transitioning() { return M.t < 1; },
    set(id, { duration: d = duration, instant = false } = {}) {
      const p = presetById(id); if (!p) return false;
      M.from = { ...M.state }; M.to = lerpState(p, p, 0);
      M.overrides.windBft = M.overrides.rain = null;
      M.id = p.id; M.preset = p;
      M.dur = clamp(+d || duration, 0.001, 60);
      if (instant) { M.t = 1; lerpState(M.to, M.to, 0, M.state); M.condition = p.condition; M.wet = p.rain > 0.02 ? Math.max(p.wetTarget, p.rain) : p.wetTarget; }
      else M.t = 0;
      return true;
    },
    setClock(h) { h = wrap(+h || 0, 24); M.state.hour = h; M.to.hour = h; M.from.hour = h; },
    setWind(bft) { M.overrides.windBft = bft == null ? null : clamp(+bft, 0, 9); },
    setRain(r) { M.overrides.rain = r == null ? null : clamp(+r, 0, 1); },
    autoCycle(speed) { M.auto = Math.max(0, +speed || 0); },
    update(dt) {
      dt = Math.max(0, Math.min(+dt || 0, 1));
      if (M.t < 1) {
        M.t = Math.min(1, M.t + dt / M.dur);
        lerpState(M.from, M.to, smootherstep(M.t), M.state);
        if (M.t >= 0.5) M.condition = M.preset.condition;
      }
      if (M.auto > 0) { const dh = M.auto * dt; M.state.hour = wrap(M.state.hour + dh, 24); M.to.hour = wrap(M.to.hour + dh, 24); M.from.hour = wrap(M.from.hour + dh, 24); }
      if (M.overrides.windBft != null) M.state.windBft += (M.overrides.windBft - M.state.windBft) * Math.min(1, dt * 1.5);
      if (M.overrides.rain != null) M.state.rain += (M.overrides.rain - M.state.rain) * Math.min(1, dt * 1.5);
      const wetT = M.overrides.rain != null ? Math.max(M.state.wetTarget * (M.overrides.rain > 0.02 ? 1 : 0), M.overrides.rain) : M.state.wetTarget;
      M.wet = stepWetness(M.wet, M.state.rain, wetT, dt);
      return M.state;
    },
  };
  return M;
}
