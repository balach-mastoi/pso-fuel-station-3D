/* INTELLIGENT DRIVER MODEL (Treiber, Hennecke & Helbing 2000, Phys. Rev. E 62, 1805).
   Pure maths, no THREE, no DOM. Used by the road traffic and the on-site
   customer driving in src/traffic/.

     a = a0 · [ 1 − (v/v0)^δ − (s*(v,Δv)/s)² ]
     s*(v,Δv) = s0 + max(0, v·T + v·Δv / (2·√(a0·b)))

   v  own speed, s  bumper-to-bumper gap to the leader, Δv = v − v_leader
   (positive when closing in). A red light / stop line / queue slot is modelled
   as a standing virtual leader (Δv = v). */

export const IDM = {
  /* calibrated for Hyderabad urban traffic (speeds in m/s) */
  car:   { v0: 13.9, T: 1.2, s0: 2.0, a: 1.4, b: 2.0, delta: 4, len: 4.2 },
  moto:  { v0: 12.5, T: 0.9, s0: 1.2, a: 1.8, b: 2.5, delta: 4, len: 1.9 },
  rick:  { v0: 9.5,  T: 1.1, s0: 1.5, a: 1.0, b: 2.0, delta: 4, len: 2.7 },
  bus:   { v0: 11.0, T: 1.6, s0: 2.5, a: 0.9, b: 1.6, delta: 4, len: 10.5 },
  truck: { v0: 10.5, T: 1.7, s0: 2.5, a: 0.7, b: 1.5, delta: 4, len: 9.5 },
  slow:  { v0: 3.0,  T: 1.2, s0: 1.5, a: 0.6, b: 1.5, delta: 4, len: 3.0 },   // donkey cart, bicycle
  site:  { v0: 4.2,  T: 1.3, s0: 1.4, a: 1.0, b: 1.8, delta: 4, len: 4.2 },   // on-site forecourt driving
};

export const B_MAX = 9.0;   // physical braking limit (m/s²)

/* desired dynamic gap */
export function sStar(v, dv, p) {
  return p.s0 + Math.max(0, v * p.T + (v * dv) / (2 * Math.sqrt(p.a * p.b)));
}

/* free-road term only */
export function freeAccel(v, p, v0 = p.v0) {
  if (v0 <= 0) return -p.b;
  return p.a * (1 - Math.pow(Math.max(0, v) / v0, p.delta));
}

/* full IDM acceleration. gap = Infinity for no leader. v0 may be overridden
   (speed limit, approach to a turn). Clamped to [-B_MAX, a]. */
export function idmAccel(v, gap, dv, p, v0 = p.v0) {
  let acc = freeAccel(v, p, v0);
  if (Number.isFinite(gap)) {
    const g = Math.max(gap, 0.01);
    const r = sStar(v, dv, p) / g;
    acc -= p.a * r * r;
  }
  return Math.max(-B_MAX, Math.min(p.a, acc));
}

/* ballistic update (Treiber & Kanagaraj 2015) that never produces negative
   speed: returns {v, ds}. */
export function integrate(v, acc, dt) {
  const vNew = v + acc * dt;
  if (vNew < 0) {                          // stops within this step
    const ds = acc < 0 ? -0.5 * v * v / acc : 0;
    return { v: 0, ds: Math.max(0, ds) };
  }
  return { v: vNew, ds: Math.max(0, v * dt + 0.5 * acc * dt * dt) };
}

/* equilibrium (steady-state) gap for speed v: s_e(v) = s*(v,0) / sqrt(1 - (v/v0)^δ) */
export function equilibriumGap(v, p) {
  const f = 1 - Math.pow(v / p.v0, p.delta);
  if (f <= 0) return Infinity;
  return sStar(v, 0, p) / Math.sqrt(f);
}

/* MOBIL-lite lane-change test (Kesting, Treiber, Helbing 2007).
   accOld/accNew: own acceleration now and after the change; follower deltas:
   newFollowerAcc after change (must be > -bSafe), politeness p.
   Returns true when the change is both safe and worth it. */
export function mobil({ accOld, accNew, newFollowerAccAfter, newFollowerAccBefore = 0, oldFollowerAccAfter = 0, oldFollowerAccBefore = 0,
                        politeness = 0.25, bSafe = 3.0, threshold = 0.2, bias = 0 }) {
  if (newFollowerAccAfter < -bSafe) return false;
  const gain = accNew - accOld + politeness * ((newFollowerAccAfter - newFollowerAccBefore) + (oldFollowerAccAfter - oldFollowerAccBefore));
  return gain + bias > threshold;
}

/* Step a single-lane platoon (array sorted by position descending: leader
   first). Each item {x, v, p, len}. obstacle: optional {x} standing stop
   line. Used by tests and by simple lane updates. Mutates in place. */
export function stepPlatoon(cars, dt, obstacle = null) {
  const acc = new Array(cars.length);
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i];
    let gap = Infinity, dv = 0;
    if (i > 0) { const l = cars[i - 1]; gap = l.x - l.len - c.x; dv = c.v - l.v; }
    if (obstacle && obstacle.x > c.x) {
      const g2 = obstacle.x - c.x;
      if (g2 < gap) { gap = g2; dv = c.v; }
    }
    acc[i] = idmAccel(c.v, gap, dv, c.p, c.v0 ?? c.p.v0);
  }
  for (let i = 0; i < cars.length; i++) {
    const r = integrate(cars[i].v, acc[i], dt);
    cars[i].v = r.v;
    /* hard guarantee: never move into the leader (numerical safety net) */
    let ds = r.ds;
    if (i > 0) { const l = cars[i - 1]; const room = l.x - l.len - cars[i].x - 0.3; if (ds > room) { ds = Math.max(0, room); cars[i].v = Math.min(cars[i].v, l.v); } }
    cars[i].x += ds;
  }
  return cars;
}
