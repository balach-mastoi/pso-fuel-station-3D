/* ANIMAL BEHAVIOUR (pure: no THREE, no DOM) — habitat grid + A*, the per-animal
   finite state machine, and boids steering for herds and sky flocks.

   Welfare invariants (§1 rule 7), enforced here and covered by tests:
   - an animal only ever stands on a cell of its own habitat (moves that would
     leave it are rejected), so animals never leave their areas nor enter the forecourt;
   - nothing here can hurt an animal: there is no damage, illness or death state;
   - an animal can always walk away (interact/eat states time out by themselves). */

/* ------------------------------------------------------------------ habitat grid */
export function createHabitat({ x0, z0, x1, z1, cell = 0.5, allow, name = 'habitat' }) {
  const nx = Math.max(1, Math.ceil((x1 - x0) / cell)), nz = Math.max(1, Math.ceil((z1 - z0) / cell));
  const ok = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + (i + 0.5) * cell, z = z0 + (j + 0.5) * cell;
    ok[j * nx + i] = allow(x, z) ? 1 : 0;
  }
  const H = {
    name, x0, z0, x1, z1, cell, nx, nz, ok,
    count: ok.reduce((a, b) => a + b, 0),
    idx(x, z) { const i = Math.floor((x - x0) / cell), j = Math.floor((z - z0) / cell); return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : j * nx + i; },
    allowed(x, z) { const k = H.idx(x, z); return k >= 0 && ok[k] === 1; },
    centre(k) { return { x: x0 + (k % nx + 0.5) * cell, z: z0 + (Math.floor(k / nx) + 0.5) * cell }; },
    block(x, z, r) {      // mark a round obstacle (tree trunk, shelter post) as not walkable
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const cx = x0 + (i + 0.5) * cell, cz = z0 + (j + 0.5) * cell;
        if (Math.hypot(cx - x, cz - z) < r) ok[j * nx + i] = 0;
      }
    },
    nearestAllowed(x, z) {
      if (H.allowed(x, z)) return { x, z };
      let best = null, bd = Infinity;
      for (let k = 0; k < ok.length; k++) if (ok[k]) { const c = H.centre(k); const d = (c.x - x) ** 2 + (c.z - z) ** 2; if (d < bd) { bd = d; best = c; } }
      return best;
    },
    randomPoint(rng, nearX, nearZ, radius) {
      for (let tries = 0; tries < 60; tries++) {
        let x, z;
        if (radius != null) { const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * radius; x = nearX + Math.cos(a) * r; z = nearZ + Math.sin(a) * r; }
        else { x = x0 + rng() * (x1 - x0); z = z0 + rng() * (z1 - z0); }
        if (H.allowed(x, z)) return { x, z };
      }
      return H.nearestAllowed(nearX ?? (x0 + x1) / 2, nearZ ?? (z0 + z1) / 2);
    },
    /* every cell along the segment is walkable */
    lineClear(ax, az, bx, bz) {
      const d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(d / (cell * 0.5)));
      for (let s = 0; s <= n; s++) { const t = s / n; if (!H.allowed(ax + (bx - ax) * t, az + (bz - az) * t)) return false; }
      return true;
    },
  };
  return H;
}

/* A* on the 8-connected grid, octile heuristic; returns smoothed waypoints or null */
export function astar(H, ax, az, bx, bz, maxIter = 6000) {
  const s0 = H.nearestAllowed(ax, az), g0 = H.nearestAllowed(bx, bz);
  if (!s0 || !g0) return null;
  const start = H.idx(s0.x, s0.z), goal = H.idx(g0.x, g0.z);
  if (start === goal) return [{ x: g0.x, z: g0.z }];
  if (H.lineClear(ax, az, g0.x, g0.z)) return [{ x: g0.x, z: g0.z }];
  const N = H.nx * H.nz, g = new Float32Array(N).fill(Infinity), came = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const heap = []; const f = new Float32Array(N);
  const push = (k) => { heap.push(k); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (f[heap[p]] <= f[heap[i]]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && f[heap[l]] < f[heap[m]]) m = l; if (r < heap.length && f[heap[r]] < f[heap[m]]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  const gi = goal % H.nx, gj = Math.floor(goal / H.nx);
  const hfn = (k) => { const dx = Math.abs(k % H.nx - gi), dz = Math.abs(Math.floor(k / H.nx) - gj); return (dx + dz) + (Math.SQRT2 - 2) * Math.min(dx, dz); };
  g[start] = 0; f[start] = hfn(start); push(start);
  let iter = 0, found = false;
  while (heap.length && iter++ < maxIter) {
    const k = pop(); if (closed[k]) continue; closed[k] = 1;
    if (k === goal) { found = true; break; }
    const i = k % H.nx, j = Math.floor(k / H.nx);
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= H.nx || nj >= H.nz) continue;
      const nk = nj * H.nx + ni; if (!H.ok[nk] || closed[nk]) continue;
      if (di && dj && (!H.ok[j * H.nx + ni] || !H.ok[nj * H.nx + i])) continue;   // no corner cutting
      const ng = g[k] + (di && dj ? Math.SQRT2 : 1);
      if (ng < g[nk]) { g[nk] = ng; came[nk] = k; f[nk] = ng + hfn(nk); push(nk); }
    }
  }
  if (!found) return null;
  const cells = []; for (let k = goal; k !== -1; k = came[k]) cells.push(H.centre(k)); cells.reverse();
  /* string-pull smoothing by line of sight */
  const out = []; let cx = ax, cz = az, i = 0;
  while (i < cells.length) {
    let j = cells.length - 1;
    while (j > i && !H.lineClear(cx, cz, cells[j].x, cells[j].z)) j--;
    out.push(cells[j]); cx = cells[j].x; cz = cells[j].z; i = j + 1;
  }
  return out;
}

/* ------------------------------------------------------------------ FSM */
export const STATES = ['idle', 'wander', 'graze', 'rest', 'drink', 'groom', 'play', 'socialise', 'alert', 'flee',
  'approach', 'eat', 'sleep', 'shelter', 'shade', 'interact', 'ridden', 'display'];

export const DEFAULT_TRAITS = {
  walk: 1.0, trot: 2.0, run: 4.0, turn: 3.0, radius: 0.3,
  diurnal: true, nocturnal: false, grazer: false, forager: true, groomer: true, playful: 0.2, social: 0.3,
  display: false, shy: 1.0, alertDist: 7, fleeDist: 5, shelters: true, seeksShade: true,
  thirstPeriod: 900, sleepSpots: null, shelter: null, shadeSpot: null, drinkSpots: null, restRate: 0.6,
};

export function createAnimal(o) {
  const tr = { ...DEFAULT_TRAITS, ...(o.traits || {}) };
  const a = {
    id: o.id, kind: o.kind || 'animal', group: o.group || o.kind, x: o.x, z: o.z, heading: o.heading ?? 0,
    speed: 0, wantSpeed: 0, state: 'idle', timer: 1 + (o.rng ? o.rng() * 2 : 0), stateT: 0,
    target: null, path: null, pathI: 0, thirst: o.rng ? o.rng() * 0.5 : 0.2, traits: tr, habitat: o.habitat,
    stuck: { t: 0, d: Infinity, replans: 0, total: 0 }, lookX: null, lookZ: null, anim: 'stand', ate: 0, history: [],
    rng: o.rng || Math.random, leash: o.leash || null, escaped: 0,
  };
  const p = a.habitat.nearestAllowed(a.x, a.z); a.x = p.x; a.z = p.z;
  return a;
}

function setState(a, s, dur) {
  if (a.state !== s) { a.history.push(s); if (a.history.length > 40) a.history.shift(); }
  a.state = s; a.timer = dur; a.stateT = 0; a.target = null; a.path = null; a.pathI = 0; a.lookX = a.lookZ = null;
}
function goTo(a, x, z) {
  const p = a.habitat.nearestAllowed(x, z); if (!p) return;
  a.target = p; a.path = astar(a.habitat, a.x, a.z, p.x, p.z); a.pathI = 0;
  a.stuck.t = 0; a.stuck.d = Infinity;
  if (!a.path) { a.target = null; }
}
const nearestOf = (a, list) => { let b = null, bd = Infinity; for (const s of list || []) { const d = Math.hypot(s.x - a.x, s.z - a.z); if (d < bd) { bd = d; b = s; } } return b; };

/* the scariest threat (sprinting visitor, low drone) and its distance */
function threatOf(a, env) {
  let best = null, bd = Infinity;
  for (const t of env.threats || []) {
    const scary = t.drone ? (t.height ?? 0) < 14 : (t.speed ?? 0) > 3.6;
    if (!scary) continue;
    const d = Math.hypot(t.x - a.x, t.z - a.z);
    if (d < bd) { bd = d; best = t; }
  }
  return best ? { t: best, d: bd } : null;
}

export function sleepTime(a, env) {
  const n = env.night ?? 0;
  if (a.traits.nocturnal) return n < 0.25;
  if (a.traits.diurnal) return n > 0.65;
  return false;
}

/* choose a new activity when the current one ends */
export function choose(a, env) {
  const r = a.rng, T = a.traits;
  if (env.storm && T.shelters && T.shelter) return setState(a, 'shelter', 20), goTo(a, T.shelter.x, T.shelter.z);
  if (sleepTime(a, env)) { setState(a, 'sleep', 30 + r() * 30); const s = nearestOf(a, T.sleepSpots); if (s) goTo(a, s.x + (r() - 0.5), s.z + (r() - 0.5)); return; }
  if (env.heat && T.seeksShade && T.shadeSpot && r() < 0.6) { setState(a, 'shade', 25 + r() * 20); goTo(a, T.shadeSpot.x + (r() - 0.5) * 2, T.shadeSpot.z + (r() - 0.5) * 2); return; }
  if (a.thirst > 0.7 && T.drinkSpots && T.drinkSpots.length) { setState(a, 'drink', 8 + r() * 4); const s = nearestOf(a, T.drinkSpots); goTo(a, s.x, s.z); return; }
  const n = (env.neighbours || []).length;
  const w = {
    wander: 1.0, graze: T.grazer ? 2.2 : 0, rest: T.restRate, groom: T.groomer ? 0.5 : 0,
    play: T.playful, socialise: n ? T.social * 1.5 : 0, display: T.display && !(env.night > 0.5) ? 0.35 : 0, idle: 0.4,
  };
  if (!T.grazer && T.forager) w.graze = 0.6;      // forage = peck / sniff the ground
  let sum = 0; for (const k in w) sum += w[k];
  let x = r() * sum, pick = 'wander';
  for (const k in w) { x -= w[k]; if (x <= 0) { pick = k; break; } }
  switch (pick) {
    case 'wander': { setState(a, 'wander', 10 + r() * 12); const p = a.habitat.randomPoint(r, a.x, a.z, 9); goTo(a, p.x, p.z); break; }
    case 'graze': setState(a, 'graze', 8 + r() * 14); break;
    case 'rest': setState(a, 'rest', 10 + r() * 20); break;
    case 'groom': setState(a, 'groom', 4 + r() * 5); break;
    case 'play': { setState(a, 'play', 6 + r() * 6); const p = a.habitat.randomPoint(r, a.x, a.z, 6); goTo(a, p.x, p.z); break; }
    case 'socialise': setState(a, 'socialise', 8 + r() * 10); break;
    case 'display': setState(a, 'display', 10 + r() * 8); break;
    default: setState(a, 'idle', 2 + r() * 4);
  }
}

/* external commands (from interaction / riding) */
export function offerFood(a, x, z) { setState(a, 'approach', 15); a.offer = { x, z }; goTo(a, x, z); }
export function holdForPetting(a, dur = 4) { if (a.state === 'ridden') return; setState(a, 'interact', dur); }
export function walkAway(a) { setState(a, 'wander', 8); const p = a.habitat.randomPoint(a.rng, a.x, a.z, 6); goTo(a, p.x, p.z); }
export function setRidden(a, on) { if (on) setState(a, 'ridden', Infinity); else setState(a, 'idle', 2); }

const SPEED = { idle: 0, wander: 'walk', graze: 0, rest: 0, drink: 'walk', groom: 0, play: 'trot', socialise: 'walk', alert: 0,
  flee: 'run', approach: 'walk', eat: 0, sleep: 'walk', shelter: 'trot', shade: 'walk', interact: 0, ridden: 0, display: 0 };
const ANIM = { idle: 'stand', wander: 'stand', graze: 'graze', rest: 'lie', drink: 'drink', groom: 'groom', play: 'stand', socialise: 'stand',
  alert: 'alert', flee: 'stand', approach: 'stand', eat: 'eat', sleep: 'sleep', shelter: 'stand', shade: 'lie', interact: 'stand', ridden: 'stand', display: 'display' };

/* one tick. env: { night, storm, heat, threats:[{x,z,speed,drone,height}], neighbours:[animals], dt } */
export function step(a, env, dt) {
  const T = a.traits;
  a.stateT += dt; a.timer -= dt;
  a.thirst = Math.min(1, a.thirst + dt / T.thirstPeriod);
  if (a.state === 'ridden') return a;                      // the rider controls speed and heading

  /* interrupts, in priority order */
  const th = threatOf(a, env);
  if (th && a.state !== 'flee' && th.d < T.fleeDist * T.shy) {
    setState(a, 'flee', 4); a.fleeFrom = { x: th.t.x, z: th.t.z };
    let best = null, bd = -1;
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2, cx = a.x + Math.cos(ang) * 8, cz = a.z + Math.sin(ang) * 8;
      const p = a.habitat.nearestAllowed(cx, cz); if (!p) continue;
      const d = Math.hypot(p.x - th.t.x, p.z - th.t.z); if (d > bd) { bd = d; best = p; }
    }
    if (best) goTo(a, best.x, best.z);
  } else if (th && th.d < T.alertDist * T.shy && !['flee', 'alert', 'interact', 'eat'].includes(a.state)) {
    setState(a, 'alert', 2 + a.rng() * 2); a.lookX = th.t.x; a.lookZ = th.t.z;
  } else if (env.storm && T.shelters && T.shelter && !['shelter', 'flee', 'interact'].includes(a.state)) {
    setState(a, 'shelter', 20); goTo(a, T.shelter.x, T.shelter.z);
  }

  /* per-state behaviour */
  switch (a.state) {
    case 'flee':
      if (a.timer <= 0) { if (th && th.d < T.fleeDist * T.shy * 1.5) a.timer = 2; else { setState(a, 'alert', 2.5); if (th) { a.lookX = th.t.x; a.lookZ = th.t.z; } } }
      break;
    case 'shelter':
      if (!env.storm && a.timer <= 0) choose(a, env); else if (a.timer <= 0) a.timer = 10;
      break;
    case 'sleep':
      if (!sleepTime(a, env) && a.timer <= 0) choose(a, env); else if (a.timer <= 0) a.timer = 20;
      break;
    case 'shade':
      if (!env.heat && a.timer > 6) a.timer = 6;
      if (a.timer <= 0) choose(a, env);
      break;
    case 'drink':
      if (a.path && a.pathI < a.path.length) a.timer = Math.max(a.timer, 4);   // still walking to the water
      else if (a.stateT > 0.5) a.thirst = Math.max(0, a.thirst - dt * 0.2);
      if (a.timer <= 0) { a.thirst = 0; choose(a, env); }
      break;
    case 'approach':
      if (a.offer && Math.hypot(a.offer.x - a.x, a.offer.z - a.z) < 1.0 + T.radius) { setState(a, 'eat', 3.2); a.lookX = a.offer.x; a.lookZ = a.offer.z; }
      else if (a.timer <= 0) { a.offer = null; choose(a, env); }
      break;
    case 'eat':
      if (a.timer <= 0) { a.ate++; a.offer = null; setState(a, 'idle', 2); }
      break;
    case 'socialise': {
      const nb = env.neighbours || [];
      if (nb.length) {
        let cx = 0, cz = 0; for (const o of nb) { cx += o.x; cz += o.z; } cx /= nb.length; cz /= nb.length;
        const d = Math.hypot(cx - a.x, cz - a.z);
        if (d > 2.5 && !a.target) goTo(a, cx + (a.rng() - 0.5) * 2, cz + (a.rng() - 0.5) * 2);
      }
      if (a.timer <= 0) choose(a, env);
      break;
    }
    case 'play':
      if (!a.target && a.timer > 1) { const p = a.habitat.randomPoint(a.rng, a.x, a.z, 5); goTo(a, p.x, p.z); }
      if (a.timer <= 0) choose(a, env);
      break;
    case 'interact':
      if (a.timer <= 0) setState(a, 'idle', 1.5);
      break;
    default:
      if (a.timer <= 0) choose(a, env);
  }

  /* locomotion */
  const sp = SPEED[a.state];
  const want = typeof sp === 'string' ? T[sp] : 0;
  move(a, want, dt);
  a.anim = a.speed > 0.05 ? 'move' : ANIM[a.state];
  return a;
}

/* follow the path with a limited turn rate; reject any step that would leave the habitat */
export function move(a, want, dt) {
  const T = a.traits;
  let wp = a.path && a.path[a.pathI];
  while (wp && Math.hypot(wp.x - a.x, wp.z - a.z) < Math.max(0.25, T.radius)) { a.pathI++; wp = a.path[a.pathI]; }
  if (!wp) { a.target = a.path ? null : a.target; a.path = null; want = 0; }
  const accel = want > a.speed ? 2.5 : 4;
  a.speed += Math.max(-accel * dt, Math.min(accel * dt, want - a.speed));
  if (wp) {
    const desired = Math.atan2(wp.x - a.x, wp.z - a.z);
    let d = desired - a.heading; d = Math.atan2(Math.sin(d), Math.cos(d));
    const tr = T.turn * dt * (a.speed > T.trot ? 0.7 : 1);
    a.heading += Math.max(-tr, Math.min(tr, d));
    if (Math.abs(d) > 1.2) a.speed *= 0.9;                 // slow to turn sharply
    /* stuck detection: no progress toward the waypoint for 2 s → replan, then give up */
    const dist = Math.hypot(wp.x - a.x, wp.z - a.z);
    if (dist < a.stuck.d - 0.05) { a.stuck.d = dist; a.stuck.t = 0; } else a.stuck.t += dt;
    if (a.stuck.t > 2) {
      a.stuck.replans++; a.stuck.total++; a.stuck.t = 0; a.stuck.d = Infinity;
      if (a.stuck.replans > 2 || !a.target) { a.path = null; a.target = null; a.stuck.replans = 0; }
      else { const t = a.target; goTo(a, t.x, t.z); }
    }
  } else if (a.lookX != null) {
    const desired = Math.atan2(a.lookX - a.x, a.lookZ - a.z);
    let d = desired - a.heading; d = Math.atan2(Math.sin(d), Math.cos(d));
    a.heading += Math.max(-T.turn * dt, Math.min(T.turn * dt, d));
  }
  if (a.speed > 0.001) {
    const nx = a.x + Math.sin(a.heading) * a.speed * dt, nz = a.z + Math.cos(a.heading) * a.speed * dt;
    const H = a.habitat;
    if (H.allowed(nx, nz)) { a.x = nx; a.z = nz; }
    else if (H.allowed(nx, a.z)) a.x = nx;
    else if (H.allowed(a.x, nz)) a.z = nz;
    else a.speed *= 0.3;
  }
  if (!a.habitat.allowed(a.x, a.z)) { a.escaped++; const p = a.habitat.nearestAllowed(a.x, a.z); a.x = p.x; a.z = p.z; }
}

/* ------------------------------------------------------------------ boids */
/* 3D boids steering (also used in 2D with y = 0). self/others: {x,y,z,vx,vy,vz}.
   p: {sep, ali, coh, sepR, view, maxAcc}. Returns acceleration in out. */
export function boidSteer(self, others, p, out = { x: 0, y: 0, z: 0 }) {
  let sx = 0, sy = 0, sz = 0, ax = 0, ay = 0, az = 0, cx = 0, cy = 0, cz = 0, n = 0;
  for (const o of others) {
    if (o === self) continue;
    const dx = o.x - self.x, dy = (o.y || 0) - (self.y || 0), dz = o.z - self.z, d = Math.hypot(dx, dy, dz);
    if (d > p.view || d < 1e-6) continue;
    n++;
    ax += o.vx; ay += o.vy || 0; az += o.vz;
    cx += dx; cy += dy; cz += dz;
    if (d < p.sepR) { const k = (p.sepR - d) / (d * p.sepR); sx -= dx * k; sy -= dy * k; sz -= dz * k; }
  }
  out.x = out.y = out.z = 0;
  if (n) {
    out.x = sx * p.sep + (ax / n - self.vx) * p.ali + (cx / n) * p.coh;
    out.y = sy * p.sep + (ay / n - (self.vy || 0)) * p.ali + (cy / n) * p.coh;
    out.z = sz * p.sep + (az / n - self.vz) * p.ali + (cz / n) * p.coh;
  }
  const m = Math.hypot(out.x, out.y, out.z);
  if (m > p.maxAcc) { out.x *= p.maxAcc / m; out.y *= p.maxAcc / m; out.z *= p.maxAcc / m; }
  return out;
}

/* V-formation slot for follower i behind a leader heading (hx,hz): alternating wings */
export function vSlot(i, lx, lz, hx, hz, spacing = 1.6) {
  if (i === 0) return { x: lx, z: lz };
  const side = i % 2 ? 1 : -1, k = Math.ceil(i / 2);
  const bx = -hx, bz = -hz, px = -hz * side, pz = hx * side;      // back and sideways
  return { x: lx + (bx * 0.85 + px * 0.6) * k * spacing, z: lz + (bz * 0.85 + pz * 0.6) * k * spacing };
}
