/* Wind field — mean wind plus advected gusts. Pure: no DOM, no THREE.
   Direction is meteorological (degrees the wind blows FROM, clockwise from
   north). World frame: +X east, +Z south, so a north wind (0°) flows toward +Z.
   Gusts are a smooth value-noise field frozen into the air and carried along by
   the mean wind ("Taylor's frozen turbulence"), so a gust is seen rolling across
   the grass at the wind's speed. sample(x,z,t) → {x, z, speed, gust} in m/s. */
import { beaufortToMs, clamp } from './weathermodel.js';

const D2R = Math.PI / 180;
/* integer hash -> 0..1 */
function hash2(ix, iz, seed) {
  let h = (ix * 374761393 + iz * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const fade = (t) => t * t * (3 - 2 * t);
function vnoise(x, z, seed) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = fade(x - ix), fz = fade(z - iz);
  const a = hash2(ix, iz, seed), b = hash2(ix + 1, iz, seed), c = hash2(ix, iz + 1, seed), d = hash2(ix + 1, iz + 1, seed);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

/** Flow unit vector (where the air goes) for a meteorological direction. */
export function flowVector(dirDeg, out = { x: 0, z: 0 }) { out.x = -Math.sin(dirDeg * D2R); out.z = Math.cos(dirDeg * D2R); return out; }

export function createWind({ seed = 7 } = {}) {
  const W = {
    speed: 2, dir: 250, gustiness: 0.3,           // mean m/s, from-direction, 0..1
    fx: 0, fz: 1,
    /** set from Beaufort or m/s */
    set({ bft, speed, dir, gust } = {}) {
      if (bft != null) W.speed = beaufortToMs(bft);
      if (speed != null) W.speed = Math.max(0, +speed || 0);
      if (dir != null) W.dir = +dir || 0;
      if (gust != null) W.gustiness = clamp(+gust || 0, 0, 1);
      const f = flowVector(W.dir); W.fx = f.x; W.fz = f.z;
    },
    /** gust 0..1 at a world point and time (advected with the mean flow) */
    gustAt(x, z, t) {
      const u = W.speed * t;
      const px = x - W.fx * u, pz = z - W.fz * u;    // frozen field moving with the wind
      // two octaves, elongated along the flow (gust fronts are wider across the wind)
      const along = px * W.fx + pz * W.fz, across = -px * W.fz + pz * W.fx;
      const n = 0.65 * vnoise(along / 38, across / 90, seed) + 0.35 * vnoise(along / 14, across / 30, seed + 11);
      const g = clamp((n - 0.42) / 0.4, 0, 1);
      return g * g * (3 - 2 * g) * W.gustiness;
    },
    /** {x, z, speed, gust} — velocity in m/s at (x, z) and time t (s) */
    sample(x, z, t, out = { x: 0, z: 0, speed: 0, gust: 0 }) {
      x = +x || 0; z = +z || 0; t = +t || 0;
      const g = W.gustAt(x, z, t);
      const sp = W.speed * (0.8 + 0.9 * g);
      // gusts veer the direction a little
      const veer = (vnoise(x / 60 + t * 0.05, z / 60, seed + 5) - 0.5) * 0.5 * W.gustiness;
      const c = Math.cos(veer), s = Math.sin(veer);
      out.x = (W.fx * c - W.fz * s) * sp; out.z = (W.fx * s + W.fz * c) * sp;
      out.speed = sp; out.gust = g;
      return out;
    },
  };
  W.set({});
  return W;
}
