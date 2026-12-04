/* Moon position and phase — truncated Meeus ch. 47 series (largest terms,
   accuracy ≈ 0.2° in longitude, plenty for a rendered disc) and the mean
   synodic month (29.530588853 d). Pure: no DOM, no THREE. */
import { julianDay, julianCentury, sunEphemeris, equatorialToHorizontal, lst, SITE_LAT, SITE_LON } from './solar.js';

export const SYNODIC_MONTH = 29.530588853;            // days
export const REF_NEW_MOON_JD = 2451550.25972;         // 2000-01-06 18:14 UTC
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const mod = (a, n) => ((a % n) + n) % n;

/* [D, M, M', F, coefficient (1e-6 deg)] — Meeus table 47.A (Σl, largest terms) */
const LON_TERMS = [
  [0, 0, 1, 0, 6288774], [2, 0, -1, 0, 1274027], [2, 0, 0, 0, 658314], [0, 0, 2, 0, 213618], [0, 1, 0, 0, -185116],
  [0, 0, 0, 2, -114332], [2, 0, -2, 0, 58793], [2, -1, -1, 0, 57066], [2, 0, 1, 0, 53322], [2, -1, 0, 0, 45758],
  [0, 1, -1, 0, -40923], [1, 0, 0, 0, -34720], [0, 1, 1, 0, -30383], [2, 0, 0, -2, 15327], [0, 0, 1, 2, -12528],
  [0, 0, 1, -2, 10980], [4, 0, -1, 0, 10675], [0, 0, 3, 0, 10034], [4, 0, -2, 0, 8548], [2, 1, -1, 0, -7888],
  [2, 1, 0, 0, -6766], [1, 0, -1, 0, -5163], [1, 1, 0, 0, 4987], [2, -1, 1, 0, 4036], [2, 0, 2, 0, 3994],
];
/* table 47.B (Σb, largest terms) */
const LAT_TERMS = [
  [0, 0, 0, 1, 5128122], [0, 0, 1, 1, 280602], [0, 0, 1, -1, 277693], [2, 0, 0, -1, 173237], [2, 0, -1, 1, 55413],
  [2, 0, -1, -1, 46271], [2, 0, 0, 1, 32573], [0, 0, 2, 1, 17198], [2, 0, 1, -1, 9266], [0, 0, 2, -1, 8822],
  [2, -1, 0, -1, 8216], [2, 0, -2, -1, 4324], [2, 0, 1, 1, 4200],
];

/** Geocentric ecliptic longitude/latitude (deg), distance (km), RA/Dec (deg) for a UTC Date. */
export function moonEphemeris(date) {
  const jd = julianDay(date), T = julianCentury(jd);
  const Lp = mod(218.3164477 + 481267.88123421 * T - 0.0015786 * T * T, 360);
  const D = mod(297.8501921 + 445267.1114034 * T - 0.0018819 * T * T, 360);
  const M = mod(357.5291092 + 35999.0502909 * T, 360);
  const Mp = mod(134.9633964 + 477198.8675055 * T + 0.0087414 * T * T, 360);
  const F = mod(93.2720950 + 483202.0175233 * T - 0.0036539 * T * T, 360);
  const E = 1 - 0.002516 * T;
  let sl = 0, sb = 0;
  for (const [d, m, mp, f, c] of LON_TERMS) { const k = Math.abs(m) === 1 ? E : 1; sl += c * k * Math.sin((d * D + m * M + mp * Mp + f * F) * D2R); }
  for (const [d, m, mp, f, c] of LAT_TERMS) { const k = Math.abs(m) === 1 ? E : 1; sb += c * k * Math.sin((d * D + m * M + mp * Mp + f * F) * D2R); }
  const lon = mod(Lp + sl / 1e6, 360), lat = sb / 1e6;
  const dist = 385000.56 - 20905.355 * Math.cos(Mp * D2R) - 3699.111 * Math.cos((2 * D - Mp) * D2R) - 2955.968 * Math.cos(2 * D * D2R);
  const eps = sunEphemeris(jd).eps * D2R;
  const l = lon * D2R, b = lat * D2R;
  const ra = mod(Math.atan2(Math.sin(l) * Math.cos(eps) - Math.tan(b) * Math.sin(eps), Math.cos(l)) * R2D, 360);
  const dec = Math.asin(Math.sin(b) * Math.cos(eps) + Math.cos(b) * Math.sin(eps) * Math.sin(l)) * R2D;
  return { lon, lat, dist, ra, dec };
}

/** Phase from the mean synodic month: age (days since new), fraction 0..1 (0 new, .5 full), illumination 0..1. */
export function moonAge(date) {
  const age = mod(julianDay(date) - REF_NEW_MOON_JD, SYNODIC_MONTH);
  const frac = age / SYNODIC_MONTH;
  return { age, frac, illum: (1 - Math.cos(frac * 2 * Math.PI)) / 2 };
}

/** Phase from true elongation (sun–moon angle). waxing = moon east of the sun. */
export function moonPhase(date) {
  const jd = julianDay(date);
  const m = moonEphemeris(date), s = sunEphemeris(jd);
  const cosE = Math.cos(m.lat * D2R) * Math.cos((m.lon - s.appLong) * D2R);
  const elong = Math.acos(Math.max(-1, Math.min(1, cosE))) * R2D;
  const illum = (1 - Math.cos(elong * D2R)) / 2;          // small-angle phase-angle ≈ 180 − elongation
  const waxing = mod(m.lon - s.appLong, 360) < 180;
  return { elongation: elong, illum, waxing, frac: waxing ? elong / 360 : 1 - elong / 360, name: phaseName(waxing ? elong / 360 : 1 - elong / 360) };
}

export function phaseName(f) {
  const n = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
  return n[Math.floor(mod(f * 8 + 0.5, 8))];
}

/** Topocentric-ish alt/az (deg) for the site (parallax correction on altitude only). */
export function moonPosition(date, lat = SITE_LAT, lon = SITE_LON) {
  const m = moonEphemeris(date);
  const h = equatorialToHorizontal(m.ra, m.dec, lst(date, lon), lat);
  const par = Math.asin(6378.14 / m.dist) * R2D;            // horizontal parallax
  const alt = h.alt - par * Math.cos(h.alt * D2R);
  return { alt, az: h.az, ra: m.ra, dec: m.dec, dist: m.dist, ...moonPhase(date) };
}
