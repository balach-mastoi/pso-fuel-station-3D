/* DRONE FLIGHT MODEL (pure: no THREE, no DOM) — owner C11.
   A position-hold quadcopter in the style of a consumer camera drone:
   - sticks command a velocity in the body frame (fwd/right/up/yaw); the air
     velocity approaches it under a per-mode acceleration limit (inertia);
   - the airframe tilts into the acceleration and into the airspeed;
   - wind from the shared field drifts it (GPS hold cancels most of it);
   - battery drains with hover power + speed + climb + wind (~18 min hover in
     Normal, much less in Sport and wind);
   - a geofence (±250 m around the district) and a 120 m altitude ceiling
     (a GAME RULE echoing the usual civil limit, not legal advice);
   - automatic return-to-home (climb → return → land) triggers when the
     battery left only just covers the trip home plus a reserve.
   Units: metres, seconds, radians. Heading convention: yaw 0 looks along -Z,
   forward = (-sin yaw, -cos yaw), right = (cos yaw, -sin yaw). */

export const DRONE_MODES = {
  cine:   { id: 'cine',   name: 'Cine',   vH: 5,  vUp: 2.0, vDown: 1.5, acc: 2.5, yawRate: 0.6, tilt: 0.26, drain: 0.92, drift: 0.12 },
  normal: { id: 'normal', name: 'Normal', vH: 12, vUp: 5.0, vDown: 3.5, acc: 6.0, yawRate: 1.6, tilt: 0.44, drain: 1.0,  drift: 0.12 },
  sport:  { id: 'sport',  name: 'Sport',  vH: 19, vUp: 6.0, vDown: 5.0, acc: 11,  yawRate: 2.6, tilt: 0.61, drain: 1.3,  drift: 0.2 },
};
export const MODE_ORDER = ['cine', 'normal', 'sport'];

export const DRONE_LIMITS = {
  maxAlt: 120,             // m above site ground (y = 0) — GAME RULE
  fence: 250,              // ± m around the district centre in x and z
  centre: { x: 0, z: 0 },
  hoverEnduranceS: 18 * 60,// Normal-mode hover, no wind
  rthSpeed: 10,            // m/s horizontal on the way home
  rthClimb: 30,            // climb to home height + this before returning (when far)
  landSpeed: 1.2,          // m/s final descent
  reserve: 0.07,           // battery fraction kept in hand on landing
  lowWarn: 0.3, critical: 0.1,
  windWarn: 9,             // m/s
  g: 9.81,
};

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

export function createDroneState({ home = { x: 0, y: 0, z: 0 }, mode = 'normal', yaw = 0, battery = 1 } = {}) {
  return {
    x: home.x, y: home.y, z: home.z, vx: 0, vy: 0, vz: 0, yaw, yawRate: 0,
    pitch: 0, roll: 0,                 // airframe tilt (pitch + = nose down / accelerating forward)
    home: { ...home }, mode, battery, phase: 'landed', armed: false,
    rth: null,                         // { stage:'climb'|'return'|'land', reason, alt }
    throttle: 0,                       // 0..1 motor effort, for sound and props
    drainRate: 1 / DRONE_LIMITS.hoverEnduranceS, timeLeft: DRONE_LIMITS.hoverEnduranceS,
    flightTime: 0, distance: 0, warnings: [], fenced: false, altLimited: false, events: [],
  };
}

export function horizontalSpeed(s) { return Math.hypot(s.vx, s.vz); }
export function distanceHome(s) { return Math.hypot(s.x - s.home.x, s.z - s.home.z); }
export function altitude(s) { return s.y - s.home.y; }
export function signal(s) { return clamp(1 - distanceHome(s) / 900, 0.2, 1); }

/* drain per second (battery fraction) for a given state of motion */
export function drainPerSecond(mode, hSpeed, climb, windSpeed) {
  const M = DRONE_MODES[mode] || DRONE_MODES.normal;
  const k = 1 + 0.35 * (hSpeed / 19) ** 2 + 0.22 * Math.max(0, climb) / 6 + 0.035 * windSpeed;
  return (k * M.drain) / DRONE_LIMITS.hoverEnduranceS;
}
export function hoverEnduranceMinutes(mode = 'normal', windSpeed = 0) { return 1 / drainPerSecond(mode, 0, 0, windSpeed) / 60; }

/* battery fraction the trip home needs from here (with margin + reserve) */
export function rthNeeded(s, windSpeed = 0) {
  const L = DRONE_LIMITS, d = distanceHome(s), h = Math.max(0, s.y - s.home.y);
  const climb = d > 20 ? Math.max(0, s.home.y + L.rthClimb - s.y) : 0;
  const tClimb = climb / 4, tRet = d / L.rthSpeed + 4, tLand = (h + climb) / L.landSpeed * 0.75 + 6;
  const rate = drainPerSecond(s.mode, L.rthSpeed, 0, windSpeed);
  return (tClimb + tRet + tLand) * rate * 1.3 + L.reserve;
}

export function startDrone(s) {
  if (s.phase !== 'landed' || s.battery <= DRONE_LIMITS.reserve) return false;
  s.armed = true; s.phase = 'takeoff'; s.rth = null; s.events.push('takeoff');
  return true;
}
export function requestRTH(s, reason = 'user') {
  if (s.phase === 'landed') return false;
  if (s.rth) return true;
  const far = distanceHome(s) > 20;
  s.rth = { stage: far ? 'climb' : 'return', reason, alt: far ? Math.min(DRONE_LIMITS.maxAlt - 2, Math.max(s.y, s.home.y + DRONE_LIMITS.rthClimb)) : s.y };
  s.phase = 'rth'; s.events.push('rth:' + reason);
  return true;
}
export function cancelRTH(s) { if (s.phase === 'rth' && s.rth && s.rth.reason !== 'battery') { s.rth = null; s.phase = 'flying'; return true; } return false; }
export function land(s) { if (s.phase === 'landed') return; s.rth = { stage: 'land', reason: 'user', alt: s.y, x: s.x, z: s.z }; s.phase = 'rth'; }
export function cycleMode(s) { s.mode = MODE_ORDER[(MODE_ORDER.indexOf(s.mode) + 1) % MODE_ORDER.length]; return s.mode; }

/* one integration step. cmd: { fwd, right, up, yaw } sticks in -1..1, or
   { vel:{x,y,z} (ground velocity wanted, world), yawTo } for autopilots.
   env: { wind:{x,z}, ground: number (terrain y under the drone) } */
export function stepDrone(s, cmd = {}, dt = 1 / 60, env = {}) {
  let left = Math.min(dt, 1);
  while (left > 1e-6) { const h = Math.min(left, 0.05); step(s, cmd, h, env); left -= h; }
  return s;
}

function step(s, cmd, dt, env) {
  const L = DRONE_LIMITS, M = DRONE_MODES[s.mode] || DRONE_MODES.normal;
  const wind = env.wind || { x: 0, z: 0 }, wS = Math.hypot(wind.x, wind.z);
  const ground = env.ground ?? 0;
  s.warnings.length = 0;
  if (s.phase === 'landed') { s.vx = s.vy = s.vz = 0; s.throttle = 0; s.pitch *= 0.8; s.roll *= 0.8; s.timeLeft = s.battery / s.drainRate; return; }

  /* ---- desired ground velocity ---- */
  let dvx = 0, dvy = 0, dvz = 0, yawCmd = 0, yawTo = null, auto = false, accMul = 1;
  const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw), rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw);
  if (s.phase === 'takeoff') {
    const target = s.home.y + 1.6; dvy = clamp((target - s.y) * 2, 0.4, 2.5); auto = true;
    if (s.y >= target - 0.05) { s.phase = 'flying'; s.events.push('airborne'); }
  } else if (s.phase === 'rth') {
    auto = true; const r = s.rth; const tx = r.x ?? s.home.x, tz = r.z ?? s.home.z;
    const ex = tx - s.x, ez = tz - s.z, d = Math.hypot(ex, ez);
    if (r.stage === 'climb') {
      dvy = clamp((r.alt - s.y) * 1.2, -3, 4); if (s.y >= r.alt - 0.6) r.stage = 'return';
    } else if (r.stage === 'return') {
      const v = Math.min(L.rthSpeed, Math.sqrt(2 * 3.5 * d), d * 1.4);
      if (d > 1e-3) { dvx = ex / d * v; dvz = ez / d * v; }
      dvy = clamp((r.alt - s.y) * 1.0, -3, 3);
      if (d > 3) yawTo = Math.atan2(-ex, -ez);
      if (d < 0.6 && horizontalSpeed(s) < 0.6) { r.stage = 'land'; s.events.push('landing'); }
    } else { // land
      dvx = ex * 1.5; dvz = ez * 1.5;
      const h = s.y - Math.max(ground, r.x != null ? ground : s.home.y);
      dvy = -(h > 3 ? Math.min(L.landSpeed * 2.2, 3) : Math.max(0.35, Math.min(L.landSpeed, h * 0.8)));
    }
    accMul = 1;
  } else if (cmd.vel) {
    auto = true; dvx = cmd.vel.x; dvy = cmd.vel.y; dvz = cmd.vel.z; yawTo = cmd.yawTo ?? null;
  } else {
    const f = clamp(cmd.fwd || 0, -1, 1), r = clamp(cmd.right || 0, -1, 1), u = clamp(cmd.up || 0, -1, 1);
    dvx = (fx * f + rx * r) * M.vH; dvz = (fz * f + rz * r) * M.vH;
    const m = Math.hypot(dvx, dvz); if (m > M.vH) { dvx *= M.vH / m; dvz *= M.vH / m; }
    dvy = u >= 0 ? u * M.vUp : u * M.vDown;
    yawCmd = clamp(cmd.yaw || 0, -1, 1) * M.yawRate;
  }
  /* autopilots are clipped to the mode envelope too (RTH may use rthSpeed) */
  const vCap = s.phase === 'rth' ? Math.max(M.vH, L.rthSpeed) : M.vH;
  { const m = Math.hypot(dvx, dvz); if (m > vCap) { dvx *= vCap / m; dvz *= vCap / m; } }
  dvy = clamp(dvy, -(s.phase === 'rth' ? 3 : M.vDown), s.phase === 'rth' ? 4 : M.vUp);

  /* soft limits: brake in time for the geofence and the ceiling */
  {
    const F = L.fence, a = M.acc * 0.45, cx = L.centre.x, cz = L.centre.z, vm = (d) => Math.sqrt(2 * a * Math.max(0, d - 0.5));
    dvx = clamp(dvx, -vm(s.x - (cx - F)), vm(cx + F - s.x)); dvz = clamp(dvz, -vm(s.z - (cz - F)), vm(cz + F - s.z));
    const wantUp = dvy > 0.05;
    dvy = Math.min(dvy, Math.sqrt(2 * M.acc * 0.6 * Math.max(0, L.maxAlt - 0.3 - s.y)));
    s.nearCeiling = wantUp && s.y > L.maxAlt - 1.5;
    s.nearFence = Math.abs(s.x - cx) > F - 1.5 || Math.abs(s.z - cz) > F - 1.5;
  }
  /* wind drift: GPS hold cancels most; autopilots also compensate for it */
  const drift = M.drift + (s.phase === 'rth' ? 0.1 : 0);
  const wdx = wind.x * drift, wdz = wind.z * drift;
  let avx = dvx, avz = dvz;
  if (auto) { avx -= wdx; avz -= wdz; }

  /* ---- inertia: air velocity approaches the command under the accel limit ---- */
  const acc = M.acc * accMul * (s.phase === 'rth' ? 1.2 : 1);
  let ex = avx - (s.vx - wdx), ez = avz - (s.vz - wdz);
  let e = Math.hypot(ex, ez); const maxDv = acc * dt;
  if (e > maxDv) { ex *= maxDv / e; ez *= maxDv / e; }
  const airX = s.vx - wdx + ex, airZ = s.vz - wdz + ez;
  s.vx = airX + wdx; s.vz = airZ + wdz;
  const ey = dvy - s.vy; s.vy += clamp(ey, -acc * 0.8 * dt, acc * 0.8 * dt);

  /* yaw */
  if (yawTo != null) { const d = wrap(yawTo - s.yaw); yawCmd = clamp(d * 2.2, -M.yawRate, M.yawRate); }
  s.yawRate += clamp(yawCmd - s.yawRate, -M.yawRate * 4 * dt, M.yawRate * 4 * dt);
  s.yaw = wrap(s.yaw + s.yawRate * dt);

  /* ---- integrate + limits ---- */
  s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
  s.distance += Math.hypot(s.vx, s.vz) * dt;
  s.fenced = false; s.altLimited = false;
  const F = L.fence, cx = L.centre.x, cz = L.centre.z;
  if (s.x > cx + F) { s.x = cx + F; if (s.vx > 0) s.vx = 0; s.fenced = true; }
  if (s.x < cx - F) { s.x = cx - F; if (s.vx < 0) s.vx = 0; s.fenced = true; }
  if (s.z > cz + F) { s.z = cz + F; if (s.vz > 0) s.vz = 0; s.fenced = true; }
  if (s.z < cz - F) { s.z = cz - F; if (s.vz < 0) s.vz = 0; s.fenced = true; }
  if (s.y > L.maxAlt) { s.y = L.maxAlt; if (s.vy > 0) s.vy = 0; s.altLimited = true; }
  let floor = Math.max(ground, 0);
  if (Math.hypot(s.x - s.home.x, s.z - s.home.z) < 1.5) floor = Math.max(floor, s.home.y);   // the pad
  if (s.y < floor) {
    s.y = floor; if (s.vy < 0) s.vy = 0;
    const landing = s.phase === 'rth' && s.rth && s.rth.stage === 'land';
    if (landing || (!auto && (cmd.up || 0) < -0.5 && horizontalSpeed(s) < 1.0)) {
      s.phase = 'landed'; s.armed = false; s.rth = null; s.vx = s.vz = 0; s.events.push('landed');
    }
  }

  /* ---- attitude: tilt into the acceleration and the airspeed ---- */
  const aF = ((ex * fx + ez * fz) / dt) / L.g, aR = ((ex * rx + ez * rz) / dt) / L.g;
  const vF = (airX * fx + airZ * fz) / Math.max(1, M.vH), vR = (airX * rx + airZ * rz) / Math.max(1, M.vH);
  const tp = clamp(Math.atan(aF) * 0.8 + vF * M.tilt * 0.55, -M.tilt, M.tilt);
  const tr = clamp(Math.atan(aR) * 0.8 + vR * M.tilt * 0.55, -M.tilt, M.tilt);
  const k = Math.min(1, dt * 6); s.pitch += (tp - s.pitch) * k; s.roll += (tr - s.roll) * k;
  s.pitch = clamp(s.pitch, -M.tilt, M.tilt); s.roll = clamp(s.roll, -M.tilt, M.tilt);

  /* ---- battery ---- */
  const hS = Math.hypot(airX, airZ);
  const rate = drainPerSecond(s.mode, hS, s.vy, wS);
  s.drainRate += (rate - s.drainRate) * Math.min(1, dt * 0.5);
  s.battery = Math.max(0, s.battery - rate * dt);
  s.timeLeft = s.battery / Math.max(1e-6, s.drainRate);
  s.throttle = clamp(0.48 + 0.25 * hS / 19 + 0.2 * s.vy / 6 + 0.02 * wS + Math.abs(s.pitch) * 0.3, 0.15, 1);
  s.flightTime += dt;

  /* ---- automatic return-to-home / forced landing ---- */
  if (s.phase === 'flying' && s.battery <= rthNeeded(s, wS)) requestRTH(s, 'battery');
  if (s.battery <= 0.02 && s.phase !== 'landed' && !(s.rth && s.rth.stage === 'land')) { s.rth = { stage: 'land', reason: 'critical', alt: s.y, x: s.x, z: s.z }; s.phase = 'rth'; }

  /* ---- warnings ---- */
  if (s.battery < L.critical) s.warnings.push('CRITICAL BATTERY');
  else if (s.battery < L.lowWarn) s.warnings.push('LOW BATTERY');
  if (s.fenced || s.nearFence) s.warnings.push('GEOFENCE — district boundary');
  if (s.altLimited || s.nearCeiling) s.warnings.push('ALTITUDE LIMIT 120 m (game rule)');
  if (wS > L.windWarn) s.warnings.push('STRONG WIND');
  if (s.phase === 'rth') s.warnings.push(s.rth?.stage === 'land' ? 'LANDING' : 'RETURNING HOME');
}

/* ---------------- paths (Catmull-Rom with an arc-length table) ---------------- */
export function catmull(p0, p1, p2, p3, t, out = [0, 0, 0]) {
  const t2 = t * t, t3 = t2 * t;
  for (let i = 0; i < 3; i++) {
    out[i] = 0.5 * ((2 * p1[i]) + (-p0[i] + p2[i]) * t + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2 + (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3);
  }
  return out;
}
export function makePath(points, samplesPerSeg = 24) {
  const n = points.length, P = (i) => points[Math.max(0, Math.min(n - 1, i))];
  const table = [{ s: 0, seg: 0, t: 0, p: P(0).slice() }];
  let len = 0, prev = P(0).slice();
  for (let i = 0; i < n - 1; i++) {
    for (let k = 1; k <= samplesPerSeg; k++) {
      const t = k / samplesPerSeg, p = catmull(P(i - 1), P(i), P(i + 1), P(i + 2), t, [0, 0, 0]);
      len += Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]);
      table.push({ s: len, seg: i, t, p }); prev = p;
    }
  }
  const at = (s, out = [0, 0, 0]) => {
    s = clamp(s, 0, len);
    let lo = 0, hi = table.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (table[m].s < s) lo = m; else hi = m; }
    const a = table[lo], b = table[hi], f = b.s > a.s ? (s - a.s) / (b.s - a.s) : 0;
    for (let i = 0; i < 3; i++) out[i] = a.p[i] + (b.p[i] - a.p[i]) * f;
    return out;
  };
  /* waypoint index whose neighbourhood contains distance s */
  const segAt = (s) => { s = clamp(s, 0, len); let lo = 0, hi = table.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (table[m].s < s) lo = m; else hi = m; } return table[hi].seg + (table[hi].t > 0.5 ? 1 : 0); };
  return { length: len, at, segAt, points };
}

/* Pure-pursuit autopilot along a path: returns a velocity command and the new
   path parameter. The carrot never runs more than `lead` metres ahead. */
export function followPath(s, path, sParam, speed, dt, lead = 7) {
  const p = path.at(sParam);
  const ex = p[0] - s.x, ey = p[1] - s.y, ez = p[2] - s.z, d = Math.hypot(ex, ey, ez);
  if (d < lead) sParam = Math.min(path.length, sParam + speed * dt * (1 - d / (lead * 1.5)) + speed * dt * 0.2);
  const q = path.at(sParam);
  const qx = q[0] - s.x, qy = q[1] - s.y, qz = q[2] - s.z, qd = Math.hypot(qx, qy, qz) || 1;
  const v = Math.min(speed, qd * 1.2 + 0.3);
  return { vel: { x: qx / qd * v, y: qy / qd * v, z: qz / qd * v }, s: sParam, done: sParam >= path.length - 0.5 && qd < 2.5 };
}

/* The authored Station Tour: [x, y, z] waypoints, look targets and captions.
   Heights clear the canopy (top ~8 m), the pylon (14 m) and park trees. */
export const ROOF_PAD = { x: 27, y: 5.6, z: 14 };
export const STATION_TOUR = [
  { p: [27, 9, 14],    look: [0, 3, -30],   caption: 'Lift-off from the roof pad of the PSO Hyderabad Flagship' },
  { p: [40, 24, -20],  look: [0, 4, -30],   caption: 'The main canopy — tree-canopy roofline, four car islands' },
  { p: [62, 30, -74],  look: [64, 8, -61],  caption: 'Frontage and the price pylon on the main road' },
  { p: [84, 16, -62],  look: [74, 3, -58],  caption: 'IN gate: left-hand traffic enters from the east; opt-in plate welcome' },
  { p: [72, 17, -36],  look: [52, 2, -30],  caption: 'PSO Shaheen — the women-friendly island with its pink canopy' },
  { p: [42, 18, -50],  look: [35, 1, -32],  caption: 'Tanker bay and tank farm — drive-through, never reversing' },
  { p: [18, 12, -56],  look: [0, 4, -30],   caption: 'Under the canopy: zero-check, Quality tested today, density check' },
  { p: [-12, 12, -54], look: [-21, 2, -31], caption: 'Island 1 — the prepaid Fast Lane' },
  { p: [-42, 11, -52], look: [-42, 2, -31], caption: 'Motorcycle island and Helmet Care — riders first' },
  { p: [-76, 17, -54], look: [-75, 3, -26], caption: 'PSO AutoWash with water recycling' },
  { p: [-90, 19, -6],  look: [-57, 2, 9],   caption: 'PSO AutoCare bays and the rainwater corner' },
  { p: [-28, 13, -12], look: [-20, 3, 10],  caption: 'Shop Stop and VIBE Café — the store comes to the car' },
  { p: [12, 14, -12],  look: [17, 2, 10],   caption: 'Clean washrooms, a quiet musalla and the back office' },
  { p: [62, 17, -18],  look: [57, 2, 2],    caption: 'EV Hub — solar carport, Electro chargers and a lounge' },
  { p: [62, 22, 30],   look: [10, 0, 52],   caption: 'Parking, the muster point and the PSO Bagh family park' },
  { p: [10, 20, 34],   look: [10, 0, 52],   caption: 'The park lake' },
  { p: [-52, 22, 54],  look: [10, 0, 52],   caption: 'PSO Bagh — a stop for the whole family' },
  { p: [-75, 48, 70],  look: [0, 0, -20],   caption: 'The whole flagship, from the park end' },
  { p: [5, 34, 34],    look: [27, 5, 14],   caption: 'Returning to the roof pad' },
  { p: [27, 14, 16],   look: [27, 5, 10],   caption: '' },
];

export const ORBITS = {
  canopy:  { x: 0,  z: -30, r: 46, alt: 24, name: 'Main canopy' },
  shaheen: { x: 52, z: -30, r: 22, alt: 15, name: 'PSO Shaheen' },
  park:    { x: 10, z: 52,  r: 36, alt: 22, name: 'PSO Bagh' },
};
/* orbit autopilot: velocity command toward the circle, advancing the angle */
export function orbitCommand(s, o, angle, speed = 6) {
  const tx = o.x + Math.cos(angle) * o.r, tz = o.z + Math.sin(angle) * o.r;
  const ex = tx - s.x, ey = o.alt - s.y, ez = tz - s.z, d = Math.hypot(ex, ey, ez) || 1;
  const v = Math.min(speed * 1.6, d * 0.9 + 0.2);
  return { vel: { x: ex / d * v, y: ey / d * v, z: ez / d * v }, yawTo: Math.atan2(-(o.x - s.x), -(o.z - s.z)), onCircle: d < 4 };
}
