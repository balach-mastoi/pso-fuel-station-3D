/* Solar position — NOAA General Solar Position Calculations (the equations
   behind the NOAA ESRL Solar Calculator, after Meeus "Astronomical
   Algorithms"). Pure: no DOM, no THREE.

   Site: PSO Hyderabad Flagship, Hyderabad, Sindh — 25.39° N, 68.37° E, UTC+5.
   World frame used by the renderer: +X east, +Y up, +Z south (north = −Z).
   Azimuth is measured clockwise from true north (0 = N, 90 = E). */
export const SITE_LAT = 25.39;
export const SITE_LON = 68.37;
export const SITE_TZ = 5;

const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const mod = (a, n) => ((a % n) + n) % n;

/** Julian Day from a JS Date (UTC instant). */
export function julianDay(date) { return date.getTime() / 86400000 + 2440587.5; }
/** Julian centuries since J2000.0 */
export const julianCentury = (jd) => (jd - 2451545.0) / 36525;

/** UTC Date for a local civil time at UTC+tz. dayOfYear 1..366, hour may be fractional. */
export function dateFromDayHour(year, dayOfYear, hour, tz = SITE_TZ) {
  return new Date(Date.UTC(year, 0, 1) + ((dayOfYear - 1) * 24 + hour - tz) * 3600000);
}
export function dateFromLocal(year, month, day, hour, tz = SITE_TZ) {
  return new Date(Date.UTC(year, month - 1, day) + (hour - tz) * 3600000);
}
export function dayOfYear(year, month, day) {
  return Math.round((Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 1)) / 86400000) + 1;
}

/** Sun's apparent ecliptic longitude, declination, equation of time (minutes), RA (deg). */
export function sunEphemeris(jd) {
  const T = julianCentury(jd);
  const L0 = mod(280.46646 + T * (36000.76983 + T * 0.0003032), 360);
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const Mr = M * D2R;
  const C = Math.sin(Mr) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(2 * Mr) * (0.019993 - 0.000101 * T) + Math.sin(3 * Mr) * 0.000289;
  const trueLong = L0 + C;
  const omega = 125.04 - 1934.136 * T;
  const appLong = trueLong - 0.00569 - 0.00478 * Math.sin(omega * D2R);
  const eps0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60;
  const eps = eps0 + 0.00256 * Math.cos(omega * D2R);
  const decl = Math.asin(Math.sin(eps * D2R) * Math.sin(appLong * D2R)) * R2D;
  const ra = mod(Math.atan2(Math.cos(eps * D2R) * Math.sin(appLong * D2R), Math.cos(appLong * D2R)) * R2D, 360);
  const y = Math.tan(eps * D2R / 2) ** 2;
  const L0r = L0 * D2R;
  const eqTime = 4 * R2D * (y * Math.sin(2 * L0r) - 2 * e * Math.sin(Mr) + 4 * e * y * Math.sin(Mr) * Math.cos(2 * L0r)
    - 0.5 * y * y * Math.sin(4 * L0r) - 1.25 * e * e * Math.sin(2 * Mr));
  const dist = 1.000001018 * (1 - e * e) / (1 + e * Math.cos((M + C) * D2R)); // AU
  return { appLong: mod(appLong, 360), decl, eqTime, ra, eps, dist };
}

/** Atmospheric refraction correction (degrees) as used by NOAA, for a true elevation in degrees. */
export function refraction(elev) {
  if (elev > 85) return 0;
  const te = Math.tan(elev * D2R);
  let r;
  if (elev > 5) r = 58.1 / te - 0.07 / te ** 3 + 0.000086 / te ** 5;
  else if (elev > -0.575) r = 1735 + elev * (-518.2 + elev * (103.4 + elev * (-12.79 + elev * 0.711)));
  else r = -20.774 / te;
  return r / 3600;
}

/** Solar position for a UTC instant. Returns degrees.
    elevation = apparent (refraction-corrected, like NOAA), trueElevation = geometric. */
export function solarPosition(date, lat = SITE_LAT, lon = SITE_LON) {
  const jd = julianDay(date);
  const { decl, eqTime, appLong, dist } = sunEphemeris(jd);
  const utcMin = mod(date.getTime() / 60000, 1440);
  const tst = mod(utcMin + eqTime + 4 * lon, 1440);          // true solar time (min)
  let ha = tst / 4 - 180;                                    // hour angle (deg)
  if (ha < -180) ha += 360;
  const latR = lat * D2R, decR = decl * D2R, haR = ha * D2R;
  const cosZ = Math.max(-1, Math.min(1, Math.sin(latR) * Math.sin(decR) + Math.cos(latR) * Math.cos(decR) * Math.cos(haR)));
  const zen = Math.acos(cosZ);
  const trueElevation = 90 - zen * R2D;
  // azimuth clockwise from north
  const az = mod(Math.atan2(Math.sin(haR), Math.cos(haR) * Math.sin(latR) - Math.tan(decR) * Math.cos(latR)) * R2D + 180, 360);
  return { elevation: trueElevation + refraction(trueElevation), trueElevation, azimuth: az, declination: decl, eqTime, hourAngle: ha, eclipticLong: appLong, distanceAU: dist };
}

/** Solar position from local clock (UTC+tz) on a given year/day-of-year. */
export function solarAt(year, doy, hour, lat = SITE_LAT, lon = SITE_LON, tz = SITE_TZ) {
  return solarPosition(dateFromDayHour(year, doy, hour, tz), lat, lon);
}

/** Local clock time (hours) of solar noon on a day. */
export function solarNoon(year, doy, lon = SITE_LON, tz = SITE_TZ) {
  const { eqTime } = sunEphemeris(julianDay(dateFromDayHour(year, doy, 12, tz)));
  return (720 - 4 * lon - eqTime + tz * 60) / 60;
}

/** Elevation/azimuth (deg) -> unit vector in the world frame (+X east, +Y up, +Z south). */
export function dirFromElAz(elev, az, out = { x: 0, y: 0, z: 0 }) {
  const e = elev * D2R, a = az * D2R;
  out.x = Math.sin(a) * Math.cos(e);
  out.y = Math.sin(e);
  out.z = -Math.cos(a) * Math.cos(e);
  return out;
}

/* ---------- sidereal time and equatorial -> horizontal ---------- */
/** Greenwich mean sidereal time in degrees for a UTC instant (Meeus 12.4). */
export function gmst(date) {
  const jd = julianDay(date), T = julianCentury(jd);
  return mod(280.46061837 + 360.98564736629 * (jd - 2451545) + T * T * (0.000387933 - T / 38710000), 360);
}
/** Local sidereal time (deg). */
export const lst = (date, lon = SITE_LON) => mod(gmst(date) + lon, 360);

/** RA/Dec (deg) + local sidereal time (deg) -> {alt, az} (deg). */
export function equatorialToHorizontal(ra, dec, lstDeg, lat = SITE_LAT) {
  const H = (lstDeg - ra) * D2R, d = dec * D2R, p = lat * D2R;
  const sinAlt = Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(H);
  const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
  const az = mod(Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(p) - Math.tan(d) * Math.cos(p)) * R2D + 180, 360);
  return { alt: alt * R2D, az };
}

/** Column-major 3x3 rotation taking equatorial unit vectors
    (x → RA 0h on the equator, y → RA 6h, z → north celestial pole)
    to world vectors at local sidereal time lstDeg. Used to rotate the star dome. */
export function equatorialBasis(lstDeg, lat = SITE_LAT) {
  const c = (ra, dec) => { const h = equatorialToHorizontal(ra, dec, lstDeg, lat); const v = dirFromElAz(h.alt, h.az); return [v.x, v.y, v.z]; };
  // the pole is singular for azimuth: build it from the analytic direction (north, altitude = lat)
  const pole = [0, Math.sin(lat * D2R), -Math.cos(lat * D2R)];
  return [...c(0, 0), ...c(90, 0), ...pole];
}

/** Colour temperature (K) of direct sunlight for an apparent elevation (deg): ~1900 K at the horizon, ~3500 K
    around 6–8° (golden hour), ~5000 K at 20°, ~5750 K above 45°. */
export function sunKelvin(elev) {
  if (elev <= 0) return 1900;
  const pts = [[0, 1900], [3, 2700], [7, 3500], [12, 4200], [20, 4950], [30, 5350], [45, 5700], [90, 5800]];
  for (let i = 1; i < pts.length; i++) if (elev <= pts[i][0]) { const [a, ka] = pts[i - 1], [b, kb] = pts[i]; return ka + (kb - ka) * (elev - a) / (b - a); }
  return 5800;
}
/** Kelvin -> linear-ish RGB 0..1 (Tanner Helland fit, normalised so 6500 K ≈ white). */
export function kelvinRGB(k, out = { r: 1, g: 1, b: 1 }) {
  const t = k / 100; let r, g, b;
  if (t <= 66) { r = 255; g = 99.4708025861 * Math.log(t) - 161.1195681661; }
  else { r = 329.698727446 * Math.pow(t - 60, -0.1332047592); g = 288.1221695283 * Math.pow(t - 60, -0.0755148492); }
  if (t >= 66) b = 255; else if (t <= 19) b = 0; else b = 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  const cl = (v) => Math.max(0, Math.min(255, v)) / 255;
  // sRGB -> linear
  const lin = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  out.r = lin(cl(r)); out.g = lin(cl(g)); out.b = lin(cl(b));
  return out;
}
