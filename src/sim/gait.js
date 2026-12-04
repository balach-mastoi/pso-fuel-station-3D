/* GAIT STATE MACHINE (pure, no THREE/DOM).
   stand → walk → trot → canter → gallop, chosen from ground speed with
   per-species thresholds, hysteresis (upshift above t*(1+h), downshift below
   t*(1-h)) and a minimum dwell so the legs never flicker between gaits.
   Each gait also carries its footfall pattern (phase offsets per leg, duty
   factor = fraction of the cycle a foot is planted) used by the IK rig.
   Leg order everywhere: LF, RF, LH, RH (left fore, right fore, left hind, right hind). */

export const GAITS = ['stand', 'walk', 'trot', 'canter', 'gallop'];

/* footfall patterns (Hildebrand-style): phase offset of each foot's touchdown */
export const PATTERNS = {
  stand:  { offsets: [0, 0, 0, 0], duty: 1.0, lift: 0 },
  walk:   { offsets: [0.25, 0.75, 0.0, 0.5], duty: 0.64, lift: 0.10 },   // lateral-sequence 4-beat
  trot:   { offsets: [0.0, 0.5, 0.5, 0.0], duty: 0.45, lift: 0.16 },     // diagonal pairs
  canter: { offsets: [0.62, 0.3, 0.3, 0.0], duty: 0.38, lift: 0.2 },     // 3-beat, left lead
  gallop: { offsets: [0.62, 0.52, 0.1, 0.0], duty: 0.28, lift: 0.22 },   // transverse 4-beat
  hop:    { offsets: [0.12, 0.18, 0.0, 0.0], duty: 0.3, lift: 0.3 },     // half-bound (rabbits, squirrels)
};

/* per-species speed thresholds (m/s) to ENTER each gait; strideLen in m at walk */
export const PROFILES = {
  horse:   { walk: 0.12, trot: 2.0, canter: 4.2, gallop: 8.0, maxSpeed: 12, stride: 1.7 },
  pony:    { walk: 0.12, trot: 1.6, canter: 3.4, gallop: 6.0, maxSpeed: 9, stride: 1.2 },
  deer:    { walk: 0.1, trot: 1.6, canter: 3.2, gallop: 6.0, maxSpeed: 12, stride: 1.0 },
  dogL:    { walk: 0.1, trot: 1.4, canter: 3.0, gallop: 5.0, maxSpeed: 11, stride: 0.75 },
  dogS:    { walk: 0.08, trot: 0.9, canter: 2.0, gallop: 3.4, maxSpeed: 5, stride: 0.4 },
  cat:     { walk: 0.06, trot: 0.9, canter: 2.0, gallop: 3.5, maxSpeed: 8, stride: 0.42 },
  goat:    { walk: 0.1, trot: 1.3, canter: 2.6, gallop: 4.5, maxSpeed: 7, stride: 0.6 },
  rabbit:  { walk: 0.05, trot: 0.6, canter: 0.6, gallop: 0.6, maxSpeed: 5, stride: 0.25, hop: true },
  small:   { walk: 0.03, trot: 0.5, canter: 0.5, gallop: 0.5, maxSpeed: 2, stride: 0.12, hop: true },
  tortoise:{ walk: 0.005, trot: 99, canter: 99, gallop: 99, maxSpeed: 0.12, stride: 0.12 },
};

export function createGait(profile, opt = {}) {
  const P = typeof profile === 'string' ? PROFILES[profile] : profile;
  if (!P) throw new Error('unknown gait profile ' + profile);
  return { P, gait: 'stand', hyst: opt.hyst ?? 0.15, dwell: opt.dwell ?? 0.35, since: 99, phase: 0, transitions: 0 };
}

export function thresholdOf(P, g) { return g === 'stand' ? 0 : P[g]; }

/* choose the gait for a ground speed; call every tick with dt seconds */
export function updateGait(G, speed, dt = 0.1) {
  const P = G.P; G.since += dt;
  const i = GAITS.indexOf(G.gait);
  let next = G.gait;
  const up = GAITS[i + 1];
  if (up && speed > thresholdOf(P, up) * (1 + G.hyst)) {
    next = up;
    while (GAITS[GAITS.indexOf(next) + 1] && speed > thresholdOf(P, GAITS[GAITS.indexOf(next) + 1]) * (1 + G.hyst)) next = GAITS[GAITS.indexOf(next) + 1];
  } else if (i > 0 && speed < thresholdOf(P, G.gait) * (1 - G.hyst)) {
    next = GAITS[i - 1];
    while (GAITS.indexOf(next) > 0 && speed < thresholdOf(P, next) * (1 - G.hyst)) next = GAITS[GAITS.indexOf(next) - 1];
  }
  if (next !== G.gait && (G.since >= G.dwell || next === 'stand' && speed < 0.01)) { G.gait = next; G.since = 0; G.transitions++; }
  return G.gait;
}

/* footfall pattern actually used (hoppers bound instead of trotting) */
export function patternOf(G) {
  if (G.P.hop && G.gait !== 'stand' && G.gait !== 'walk') return PATTERNS.hop;
  return PATTERNS[G.gait];
}

/* stride frequency (Hz) for a speed: stride length grows with gait */
export function strideFreq(G, speed) {
  const k = { stand: 1, walk: 1, trot: 1.45, canter: 1.9, gallop: 2.6 }[G.gait] || 1;
  const L = G.P.stride * k * (G.P.hop && G.gait !== 'walk' ? 1.6 : 1);
  return speed / Math.max(0.05, L);
}

/* advance the cycle phase; returns per-leg {planted, t} where t is 0..1 within stance or swing */
export function legPhases(G, speed, dt, out = [{}, {}, {}, {}]) {
  const pat = patternOf(G);
  G.phase = (G.phase + strideFreq(G, speed) * dt) % 1;
  for (let i = 0; i < 4; i++) {
    const p = (G.phase - pat.offsets[i] + 1) % 1;
    const o = out[i] || (out[i] = {});
    if (G.gait === 'stand' || p < pat.duty) { o.planted = true; o.t = pat.duty >= 1 ? 0.5 : p / pat.duty; }
    else { o.planted = false; o.t = (p - pat.duty) / (1 - pat.duty); }
    o.lift = pat.lift;
  }
  return out;
}

/* riding control: W/S step the gait up or down; the horse eases to that gait's cruise speed */
export const RIDE_STEPS = ['stand', 'walk', 'trot', 'canter'];   // calm riding never asks for a gallop
export function stepGait(current, dir) {
  const i = Math.max(0, RIDE_STEPS.indexOf(current));
  return RIDE_STEPS[Math.max(0, Math.min(RIDE_STEPS.length - 1, i + Math.sign(dir)))];
}
export function cruiseSpeed(P, g) {
  if (g === 'stand') return 0;
  const i = GAITS.indexOf(g); const lo = thresholdOf(P, g), hi = GAITS[i + 1] ? thresholdOf(P, GAITS[i + 1]) : P.maxSpeed;
  return Math.min(P.maxSpeed, g === 'walk' ? Math.max(lo * 4, hi * 0.6) : (lo + hi) / 2);
}
