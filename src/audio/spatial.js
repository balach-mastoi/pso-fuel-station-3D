/* Pure spatial-audio helpers (no Web Audio, no THREE) — tested in test/music.test.js.
   Enclosures drive cheap occlusion; zones pick the generated reverb impulse. */
import { SITE } from '../data/site.js';

const B = SITE.building, W = SITE.autowash;
/* the AutoWash tunnel: the wash lane inside the wash rectangle (C5 builds the shell) */
export const TUNNEL = { x0: W.laneX - 4, x1: W.laneX + 4, z0: W.exitZ + 4, z1: W.entryZ - 4, h: 4.6 };
const inR = (o, x, z) => x >= o.x0 && x <= o.x1 && z >= o.z0 && z <= o.z1;

/* 'building' | 'tunnel' | null */
export function enclosureAt(x, z, y = 1.6) {
  if (inR(B, x, z) && y < B.height) return 'building';
  if (inR(TUNNEL, x, z) && y < TUNNEL.h) return 'tunnel';
  return null;
}

const CANOPIES = [
  { ...SITE.canopy, h: SITE.canopy.soffit }, { ...SITE.moto, h: SITE.moto.soffit },
  { ...SITE.shaheen, h: SITE.shaheen.soffit }, { x0: SITE.ev.x0, x1: SITE.ev.x1, z0: SITE.ev.z0, z1: SITE.ev.z1 - 12, h: 4.6 },
];
/* reverb zone ids: canopy cafe store washroom tunnel park open */
export function reverbZoneAt(x, z, y = 1.6) {
  const e = enclosureAt(x, z, y);
  if (e === 'tunnel') return 'tunnel';
  if (e === 'building') {
    const u = B.units;
    if (x >= u.vibe.x0 && x < u.vibe.x1) return 'cafe';
    if (x >= u.washrooms.x0 && x < u.washrooms.x1) return 'washroom';
    return 'store';
  }
  for (const c of CANOPIES) if (inR(c, x, z) && y < c.h) return 'canopy';
  if (z > SITE.parkWall.z) return 'park';
  return 'open';
}

/* low-pass cutoff (Hz) for a source in enclosure `src` heard from `lis` */
export function occlusionCutoff(lis, src) {
  if (lis === src) return 20000;
  if (lis && src) return 420;     // two walls
  return 900;                     // one wall / door
}

/* radial velocity (m/s, + = receding) → pitch factor, clamped to ±25 % */
export function dopplerFactor(vr, c = 343) {
  const f = c / (c + vr);
  return vr === 0 ? 1 : Math.max(0.8, Math.min(1.25, f));
}

/* Web Audio 'inverse' distance model */
export function distanceGain(d, ref = 1, roll = 1) { return ref / (ref + roll * (Math.max(d, ref) - ref)); }

/* static emitter positions derived from the master plan */
export function emitterSpots() {
  const out = [];
  for (const d of SITE.dispensers) out.push({ kind: 'pump', x: d.x, z: d.z, y: 1 });
  out.push({ kind: 'compressor', x: SITE.autocare.x0 + 4, z: SITE.autocare.z1 - 3, y: 1 });
  out.push({ kind: 'autocare', x: (SITE.autocare.x0 + SITE.autocare.x1) / 2, z: (SITE.autocare.z0 + SITE.autocare.z1) / 2, y: 1.2 });
  out.push({ kind: 'wash', x: W.laneX, z: (TUNNEL.z0 + TUNNEL.z1) / 2, y: 1.5 });
  const L = SITE.park.lake;
  out.push({ kind: 'lake', x: L.x - L.rx * 0.6, z: L.z - L.rz * 0.9, y: 0.2 });
  out.push({ kind: 'lake', x: L.x + L.rx * 0.6, z: L.z + L.rz * 0.9, y: 0.2 });
  out.push({ kind: 'waterfall', x: L.x + L.rx + 1.5, z: L.z, y: 1 });
  const u = B.units;
  out.push({ kind: 'cafe', x: (u.vibe.x0 + u.vibe.x1) / 2, z: (B.z0 + B.z1) / 2, y: 1.4 });
  out.push({ kind: 'store', x: (u.shopStop.x0 + u.shopStop.x1) / 2, z: (B.z0 + B.z1) / 2, y: 1.4 });
  out.push({ kind: 'washroom', x: (u.washrooms.x0 + u.washrooms.x1) / 2, z: (B.z0 + B.z1) / 2, y: 1.4 });
  out.push({ kind: 'evhub', x: (SITE.ev.x0 + SITE.ev.x1) / 2, z: SITE.ev.z0 + 6, y: 1 });
  return out;
}
