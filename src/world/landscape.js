/* LANDSCAPE — every ground surface of the site and the public road network,
   kerbs, markings, decals, walls, the park terrain + lake basin, and the
   road furniture (median lamps, junction signals, the chowk monument).
   Owner C3. Order 12 (before every builder, so groundAt() is ready).

   Ground is a non-overlapping partition: surfaceAt(x,z) classifies every
   0.5 m cell of the site and every 1 m cell of the district; cells are
   greedy-merged into rectangles per material (no z-fighting, a handful of
   draw calls). Raised classes (footpaths, medians, planted islands) are
   0.15 m high with kerb faces generated wherever the height steps down. */
import * as THREE from 'three';
import { SITE, fuellingPoints } from '../data/site.js';
import { DRAINS, DISTRICT } from './flora/plan.js';

/* ---------------- surface classes ---------------- */
const K = { NONE: 0, ASPH: 1, PAVD: 2, PAVL: 3, FOOT: 4, CONC: 5, GRASS: 6, GRASSR: 7, DUST: 8, PARK: 9, MEDIAN: 10 };
const KH = [0, 0, 0, 0, 0.15, 0, 0, 0.15, 0, 0, 0.15];
const KNAME = ['none', 'asphalt', 'paverDark', 'paver', 'footpath', 'concrete', 'grass', 'grass', 'dust', 'park', 'median'];
const S = SITE, D = DISTRICT, RD = S.road;
const inR = (r, x, z, p = 0) => x >= r.x0 - p && x < r.x1 + p && z >= r.z0 - p && z < r.z1 + p;
const box = (x0, x1, z0, z1) => ({ x0, x1, z0, z1 });

/* parking design (rows of bays either side of a neem island) */
export const PARKING = { rowA: { z0: 24, z1: 29 }, island: { z0: 29, z1: 31.2 }, aisle: { z0: 31.2, z1: 34.4 }, rowB: { z0: 34.4, z1: 39.3 }, x0: -30, x1: 66, walk: 1.5 };
const MOTO_PAD = box(-53, -41, 21, 25.5);
const PED_ENTRIES = [box(-44, -40, -65, -57.6), box(28, 32, -65, -57.6)];

function siteSurface(x, z) {
  if (z >= S.parkWall.z) return K.PARK;
  for (const g of Object.values(S.gates)) if (Math.abs(x - g.x) < g.width / 2 + 1 && z < -55) return K.ASPH;
  if (z < -55) {
    if (z >= -57.6) return K.FOOT;
    for (const p of PED_ENTRIES) if (inR(p, x, z)) return K.FOOT;
    return K.GRASS;
  }
  const dr = S.drives;
  if (inR(dr.frontage, x, z) || inR(box(-63, -50, -55, -47), x, z)) return K.ASPH;
  if (inR(dr.eastDrive, x, z) || inR(dr.circulation, x, z) || inR(dr.exitLane, x, z) || inR(dr.parkingLoop, x, z) || inR(dr.parkingExit, x, z)) return K.ASPH;
  if (inR(S.autowash, x, z)) return K.CONC;
  if (inR(box(-84, -63, -50, -44), x, z)) return K.ASPH;
  if (x < -84 && z < 20) return K.GRASS;
  if (x >= 82 && z < 24) return K.GRASS;
  if (z < -44 && x < -63) return K.GRASS;
  if (inR(box(31.5, 38.5, -44.5, -19.5), x, z)) return K.CONC;
  if (inR(box(-50, 74, -47, -14), x, z) || inR(box(40, 74, -14, -12), x, z) || inR(S.ev, x, z)) return K.PAVD;
  if (inR(box(72, 74, -12, 20), x, z)) return K.GRASSR;
  if (inR(box(32, 40, -4, 20.5), x, z)) return K.ASPH;                 // drive-thru lane (southbound)
  if (inR(S.building, x, z)) return K.CONC;
  if (inR(box(-35, 32, -4, 0), x, z)) return K.FOOT;
  if (inR(S.autocare, x, z) || inR(box(-72, -42, -4, -2), x, z)) return K.CONC;
  if (inR(box(-42, -39, -4, 20.5), x, z)) return K.FOOT;
  if (inR(box(-84, -72, -4, 20), x, z)) return K.CONC;
  if (z < 20.5) return z >= 20 && x > -35 && x < 32 ? K.FOOT : K.PAVL;
  /* parking band z 20.5..39.5 (loop handled above) */
  const P = PARKING;
  if (x >= -34 && x < 70) {
    if (z >= P.rowB.z1) return K.FOOT;
    if (x >= 66 || x < P.x0) return K.ASPH;
    if (Math.abs(x) < P.walk && !(z >= P.aisle.z0 && z < P.aisle.z1)) return K.FOOT;
    if (z >= P.island.z0 && z < P.island.z1) return K.GRASSR;
    return K.ASPH;
  }
  if (inR(MOTO_PAD, x, z)) return K.CONC;
  if (x < -34 && x >= -39) return K.PAVL;
  return K.GRASS;
}

function districtSurface(x, z) {
  const k = D.chowk, cr = D.crossRoad;
  const ck = Math.hypot(x - k.x, z - k.z);
  if (ck < k.ring) return K.ASPH;
  const dcr = Math.abs(x - cr.x), dck = Math.abs(x - k.x);
  if (z >= RD.footpathS.z0 && z < RD.footpathS.z1) return (dcr < cr.half || dck < k.street.half) ? K.ASPH : K.FOOT;
  if (z >= RD.southCarriageway.z0 && z < RD.southCarriageway.z1) return K.ASPH;
  if (z >= RD.median.z0 && z < RD.median.z1) {
    if (dcr < cr.half + cr.foot + 6 || ck < k.ring + 2) return K.ASPH;
    if (Math.abs(x - 10) < 2) return K.FOOT;                  // pedestrian refuge at the mid-block zebra
    return K.MEDIAN;
  }
  if (z >= RD.northCarriageway.z0 && z < RD.northCarriageway.z1) return K.ASPH;
  if (dcr < cr.half) return K.ASPH;
  if (dck < k.street.half) return K.ASPH;
  if (dcr < cr.half + cr.foot || dck < k.street.half + k.street.foot) return K.FOOT;
  if (z >= RD.footpathN.z0 && z < RD.footpathN.z1) return K.FOOT;
  if (z >= D.serviceLaneN.z0 && z < D.serviceLaneN.z1) return K.ASPH;
  if (z >= D.arcadeN.z0 && z < D.arcadeN.z1) return K.FOOT;
  for (const b of [D.backN, D.backS]) if (z >= b.z0 && z < b.z1) return (z < b.z0 + b.foot || z >= b.z1 - b.foot) ? K.FOOT : K.ASPH;
  if (z >= D.arcadeS.z0 && z < D.arcadeS.z1 && Math.abs(x) >= 87) return K.FOOT;
  for (const L of D.sideLanes) if (x >= L.x0 && x < L.x1 && z > -62 && z < D.backS.z0) return K.ASPH;
  return K.DUST;
}
export function surfaceAt(x, z) {
  if (x >= S.bounds.x0 && x < S.bounds.x1 && z >= S.bounds.z0 && z < S.bounds.z1) return siteSurface(x, z);
  return districtSurface(x, z);
}

/* ---------------- park terrain + lake basin ---------------- */
const LAKE = S.park.lake;
export function lakeDepth(x, z) {
  const e = ((x - LAKE.x) / LAKE.rx) ** 2 + ((z - LAKE.z) / LAKE.rz) ** 2;
  if (e >= 1) return 0;
  const t = Math.min(1, (1 - e) / 0.3);              // flat bottom inside e < 0.7
  return 0.8 * t * t * (3 - 2 * t);
}
export function parkHeight(x, z) {
  if (z < S.parkWall.z || x < S.bounds.x0 || x > S.bounds.x1 || z > S.bounds.z1) return 0;
  const e = ((x - LAKE.x) / LAKE.rx) ** 2 + ((z - LAKE.z) / LAKE.rz) ** 2;
  const fadeEdge = Math.min(1, Math.max(0, (z - 41) / 4)) * Math.min(1, Math.max(0, (64 - z) / 3)) * Math.min(1, Math.max(0, (84 - Math.abs(x)) / 6));
  const fadeLake = Math.min(1, Math.max(0, (e - 1.25) / 1.2));
  const gateFade = Math.min(1, Math.hypot(x - S.parkWall.gateX, z - S.parkWall.z) / 9);
  const und = 0.22 * (Math.sin(x * 0.11 + 1.3) * Math.sin(z * 0.23 + 0.4) + 1) + 0.12 * (Math.sin(x * 0.29 - z * 0.17) + 1) * 0.5;
  return und * fadeEdge * fadeLake * gateFade - lakeDepth(x, z);
}

/* ---------------- geometry accumulators ---------------- */
class Acc {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = null; }
  quad(a, b, c, d, nx, ny, nz, ua, ub, uc, ud) {          // a b c d counter-clockwise seen from the normal side
    this.p.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let i = 0; i < 6; i++) this.n.push(nx, ny, nz);
    this.u.push(...ua, ...ub, ...uc, ...ua, ...uc, ...ud);
  }
  /* flat rectangle at height y, uv from world coords / scale (optionally an atlas sub-rect) */
  flat(x0, z0, x1, z1, y, s = 4) {
    this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], 0, 1, 0, [x0 / s, -z1 / s], [x1 / s, -z1 / s], [x1 / s, -z0 / s], [x0 / s, -z0 / s]);
  }
  /* oriented flat quad (decals, markings): centre, size, rotation about y, atlas cell uv rect */
  card(cx, y, cz, w, l, ry, uv = [0, 0, 1, 1]) {
    const c = Math.cos(ry), s = Math.sin(ry), hw = w / 2, hl = l / 2;
    const P = (lx, lz) => [cx + lx * c + lz * s, y, cz - lx * s + lz * c];
    this.quad(P(-hw, hl), P(hw, hl), P(hw, -hl), P(-hw, -hl), 0, 1, 0, [uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]);
  }
  tri(a, b, c) { this.p.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) this.n.push(0, 1, 0); this.u.push(0, 0, 1, 0, 0, 1); }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
  get empty() { return this.p.length === 0; }
}

/* ---------------- raster → merged rectangles ---------------- */
async function rasterise(ctx, R, accFor, kerbAcc) {
  const { x0, z0, cell, W, H } = R;
  const g = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) {
    const z = z0 + (j + 0.5) * cell;
    for (let i = 0; i < W; i++) g[j * W + i] = surfaceAt(x0 + (i + 0.5) * cell, z);
    if ((j & 15) === 0) await ctx.slice();
  }
  R.grid = g;
  /* greedy merge */
  const used = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const id = j * W + i; if (used[id]) continue;
      const c = g[id]; if (c === K.PARK || c === K.NONE) { used[id] = 1; continue; }
      let w = 1; while (i + w < W && !used[id + w] && g[id + w] === c) w++;
      let h = 1;
      outer: while (j + h < H) { const r = (j + h) * W + i; for (let k = 0; k < w; k++) if (used[r + k] || g[r + k] !== c) break outer; h++; }
      for (let jj = 0; jj < h; jj++) used.fill(1, (j + jj) * W + i, (j + jj) * W + i + w);
      accFor(c).flat(x0 + i * cell, z0 + j * cell, x0 + (i + w) * cell, z0 + (j + h) * cell, KH[c], c === K.ASPH ? 9 : c === K.DUST ? 12 : c === K.GRASS || c === K.GRASSR || c === K.MEDIAN ? 6 : 4);
    }
    if ((j & 31) === 0) await ctx.slice();
  }
  /* kerb faces where the height steps down (emitted by the higher cell) */
  const hAt = (i, j) => (i >= 0 && j >= 0 && i < W && j < H) ? KH[g[j * W + i]] : KH[surfaceAt(x0 + (i + 0.5) * cell, z0 + (j + 0.5) * cell)];
  const face = (ax, az, bx, bz, hTop, hLow, nx, nz) => {
    const L = Math.hypot(bx - ax, bz - az);
    kerbAcc.quad([ax, hLow, az], [bx, hLow, bz], [bx, hTop, bz], [ax, hTop, az], nx, 0, nz, [0, 0], [L, 0], [L, 0.3], [0, 0.3]);
  };
  for (let j = 0; j < H; j++) {                // north (-z) and south (+z) faces
    for (const dj of [-1, 1]) {
      let run = -1, rh = 0, rl = 0;
      for (let i = 0; i <= W; i++) {
        const hh = i < W ? KH[g[j * W + i]] : 0, hn = i < W ? hAt(i, j + dj) : 0;
        const ok = i < W && hh > hn + 0.01;
        if (run >= 0 && (!ok || hh !== rh || hn !== rl)) {
          const zE = z0 + (dj < 0 ? j : j + 1) * cell, xa = x0 + run * cell, xb = x0 + i * cell;
          if (dj < 0) face(xb, zE, xa, zE, rh, rl, 0, -1); else face(xa, zE, xb, zE, rh, rl, 0, 1);
          run = -1;
        }
        if (ok && run < 0) { run = i; rh = hh; rl = hn; }
      }
    }
    if ((j & 31) === 0) await ctx.slice();
  }
  for (let i = 0; i < W; i++) {                // west (-x) and east (+x) faces
    for (const di of [-1, 1]) {
      let run = -1, rh = 0, rl = 0;
      for (let j = 0; j <= H; j++) {
        const hh = j < H ? KH[g[j * W + i]] : 0, hn = j < H ? hAt(i + di, j) : 0;
        const ok = j < H && hh > hn + 0.01;
        if (run >= 0 && (!ok || hh !== rh || hn !== rl)) {
          const xE = x0 + (di < 0 ? i : i + 1) * cell, za = z0 + run * cell, zb = z0 + j * cell;
          if (di < 0) face(xE, za, xE, zb, rh, rl, -1, 0); else face(xE, zb, xE, za, rh, rl, 1, 0);
          run = -1;
        }
        if (ok && run < 0) { run = j; rh = hh; rl = hn; }
      }
    }
    if ((i & 31) === 0) await ctx.slice();
  }
  return R;
}

/* ---------------- textures ---------------- */
function decalAtlas(T, rng) {
  /* 8 x 4 cells of 256 px */
  return T.canvasTex('c3decals', 2048, 1024, (x) => {
    x.clearRect(0, 0, 2048, 1024);
    const C = (i) => [(i % 8) * 256, Math.floor(i / 8) * 256];
    const blob = (cx, cy, r, col, n = 40) => { for (let k = 0; k < n; k++) { const a = rng() * 6.28, d = rng() * r; x.fillStyle = col; x.beginPath(); x.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7, r * (0.2 + rng() * 0.35), r * (0.15 + rng() * 0.25), rng() * 3, 0, 6.28); x.fill(); } };
    // 0,1 oil stains
    for (const i of [0, 1]) { const [X, Y] = C(i); blob(X + 128, Y + 128, 70 + i * 15, 'rgba(12,10,8,0.07)', 60); blob(X + 128, Y + 128, 35, 'rgba(8,6,4,0.12)', 20); x.strokeStyle = 'rgba(90,60,120,0.06)'; x.lineWidth = 3; x.beginPath(); x.arc(X + 120, Y + 130, 40, 0, 6.28); x.stroke(); }
    // 2 tyre marks (curved pair)
    { const [X, Y] = C(2); for (const off of [-40, 40]) { for (let k = 0; k < 6; k++) { x.strokeStyle = `rgba(10,10,10,${0.05 + rng() * 0.05})`; x.lineWidth = 16 + rng() * 6; x.beginPath(); x.arc(X + 256 + off, Y + 250, 200 + rng() * 6, Math.PI * 1.02, Math.PI * 1.45); x.stroke(); } } }
    // 3 skid marks (straight pair)
    { const [X, Y] = C(3); for (const off of [70, 186]) for (let k = 0; k < 8; k++) { x.fillStyle = `rgba(8,8,8,${0.04 + rng() * 0.06})`; x.fillRect(X + off - 12 + rng() * 6, Y + 10 + rng() * 30, 20, 200 + rng() * 40); } }
    // 4,5 cracks
    for (const i of [4, 5]) { const [X, Y] = C(i); x.strokeStyle = 'rgba(15,15,15,0.55)'; for (let b = 0; b < 3; b++) { let px = X + 20 + rng() * 40, py = Y + 30 + rng() * 190; x.lineWidth = 2.5 - b * 0.6; x.beginPath(); x.moveTo(px, py); for (let s = 0; s < 14; s++) { px += 12 + rng() * 10; py += (rng() - 0.5) * 26; x.lineTo(px, py); } x.stroke(); } }
    // 6 gum spots
    { const [X, Y] = C(6); for (let k = 0; k < 26; k++) { x.fillStyle = `rgba(${30 + rng() * 30},${30 + rng() * 25},${30 + rng() * 25},${0.35 + rng() * 0.4})`; x.beginPath(); x.arc(X + 20 + rng() * 216, Y + 20 + rng() * 216, 3 + rng() * 6, 0, 6.28); x.fill(); } }
    // 7 manhole cover
    { const [X, Y] = C(7); x.fillStyle = '#3a3936'; x.beginPath(); x.arc(X + 128, Y + 128, 120, 0, 6.28); x.fill(); x.fillStyle = '#56544f'; x.beginPath(); x.arc(X + 128, Y + 128, 108, 0, 6.28); x.fill(); x.strokeStyle = '#3e3c38'; x.lineWidth = 6; for (let r = 25; r < 105; r += 20) { x.beginPath(); x.arc(X + 128, Y + 128, r, 0, 6.28); x.stroke(); } for (let a = 0; a < 12; a++) { x.beginPath(); x.moveTo(X + 128, Y + 128); x.lineTo(X + 128 + Math.cos(a / 12 * 6.28) * 105, Y + 128 + Math.sin(a / 12 * 6.28) * 105); x.stroke(); } T.text(x, 'HMC SEWER', X + 128, Y + 128, 22, { color: '#2d2c29' }); }
    // 8 gully grate
    { const [X, Y] = C(8); x.fillStyle = '#2b2b2a'; x.fillRect(X + 16, Y + 16, 224, 224); x.fillStyle = '#5b5a56'; x.fillRect(X + 26, Y + 26, 204, 204); x.fillStyle = '#101010'; for (let k = 0; k < 9; k++) x.fillRect(X + 36 + k * 22, Y + 36, 11, 184); }
    // 9 slot drain segment (long axis = u)
    { const [X, Y] = C(9); x.fillStyle = '#6c6b67'; x.fillRect(X, Y + 96, 256, 64); x.fillStyle = '#0e0e0e'; for (let k = 0; k < 16; k++) x.fillRect(X + 4 + k * 16, Y + 106, 9, 44); }
    // 10 wheelchair symbol
    { const [X, Y] = C(10); x.fillStyle = '#1f5fb0'; x.fillRect(X + 8, Y + 8, 240, 240); x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.lineWidth = 16; x.beginPath(); x.arc(X + 110, Y + 168, 52, 0.2, 5.9); x.stroke(); x.beginPath(); x.arc(X + 120, Y + 52, 17, 0, 6.28); x.fill(); x.lineWidth = 18; x.lineCap = 'round'; x.beginPath(); x.moveTo(X + 118, Y + 78); x.lineTo(X + 122, Y + 150); x.lineTo(X + 178, Y + 150); x.lineTo(X + 196, Y + 206); x.stroke(); x.beginPath(); x.moveTo(X + 120, Y + 108); x.lineTo(X + 168, Y + 108); x.stroke(); }
    // 11 family bay symbol (adult + child + pram) on green
    { const [X, Y] = C(11); x.fillStyle = '#2f8f5b'; x.fillRect(X + 8, Y + 8, 240, 240); x.fillStyle = '#fff'; x.beginPath(); x.arc(X + 80, Y + 60, 18, 0, 6.28); x.fill(); x.fillRect(X + 66, Y + 82, 28, 70); x.fillRect(X + 66, Y + 150, 11, 60); x.fillRect(X + 83, Y + 150, 11, 60); x.beginPath(); x.arc(X + 128, Y + 112, 12, 0, 6.28); x.fill(); x.fillRect(X + 119, Y + 128, 18, 44); x.fillRect(X + 119, Y + 170, 7, 38); x.fillRect(X + 130, Y + 170, 7, 38); x.beginPath(); x.arc(X + 192, Y + 150, 30, Math.PI, 0); x.fill(); x.fillRect(X + 162, Y + 150, 60, 14); x.beginPath(); x.arc(X + 172, Y + 196, 10, 0, 6.28); x.arc(X + 212, Y + 196, 10, 0, 6.28); x.fill(); x.lineWidth = 6; x.strokeStyle = '#fff'; x.beginPath(); x.moveTo(X + 222, Y + 150); x.lineTo(X + 236, Y + 120); x.stroke(); }
    // 12 motorcycle symbol (white on transparent)
    { const [X, Y] = C(12); x.strokeStyle = '#f4f4f0'; x.lineWidth = 12; x.beginPath(); x.arc(X + 64, Y + 170, 38, 0, 6.28); x.stroke(); x.beginPath(); x.arc(X + 192, Y + 170, 38, 0, 6.28); x.stroke(); x.beginPath(); x.moveTo(X + 64, Y + 170); x.lineTo(X + 110, Y + 110); x.lineTo(X + 160, Y + 110); x.lineTo(X + 192, Y + 170); x.moveTo(X + 160, Y + 110); x.lineTo(X + 150, Y + 72); x.lineTo(X + 176, Y + 66); x.stroke(); }
    // 13 tactile blister pad (yellow)
    { const [X, Y] = C(13); x.fillStyle = '#e8b912'; x.fillRect(X, Y, 256, 256); for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) { const g = x.createRadialGradient(X + 16 + a * 32 - 4, Y + 16 + b * 32 - 4, 1, X + 16 + a * 32, Y + 16 + b * 32, 11); g.addColorStop(0, '#fff1a8'); g.addColorStop(1, '#b98d06'); x.fillStyle = g; x.beginPath(); x.arc(X + 16 + a * 32, Y + 16 + b * 32, 10, 0, 6.28); x.fill(); } }
    // 14 interceptor cover
    { const [X, Y] = C(14); x.fillStyle = '#4a4946'; x.fillRect(X + 4, Y + 40, 248, 176); x.fillStyle = '#62605b'; x.fillRect(X + 14, Y + 50, 228, 156); x.strokeStyle = '#4a4946'; x.lineWidth = 3; for (let k = 0; k < 14; k++) { x.beginPath(); x.moveTo(X + 14 + k * 17, Y + 50); x.lineTo(X + 14 + k * 17, Y + 206); x.stroke(); } T.text(x, 'OIL INTERCEPTOR', X + 128, Y + 112, 22, { color: '#ffd520' }); T.text(x, 'NO ENTRY · CONFINED SPACE', X + 128, Y + 144, 14, { color: '#eee' }); }
    // 15 dust / sand in corners
    { const [X, Y] = C(15); for (let k = 0; k < 400; k++) { x.fillStyle = `rgba(150,125,90,${rng() * 0.18})`; const a = rng() * 6.28, d = Math.pow(rng(), 0.6) * 120; x.fillRect(X + 128 + Math.cos(a) * d, Y + 128 + Math.sin(a) * d * 0.5, 2 + rng() * 4, 2 + rng() * 3); } }
    // 16.. road words
    const words = [['SLOW', 0], ['آہستہ', 1], ['IN', 0], ['OUT', 0], ['GIVE WAY', 0], ['BUS', 0], ['KEEP CLEAR', 0], ['STOP', 0], ['ONE WAY', 0], ['ENTRY', 0], ['EXIT', 0], ['PARKING', 0]];
    words.forEach(([w, ur], k) => { const [X, Y] = C(16 + k); if (ur) T.urdu(x, w, X + 128, Y + 128, 120, '#f4f4f0'); else T.text(x, w, X + 128, Y + 128, 130, { color: '#f4f4f0', weight: 800, maxW: 240, font: 'Arial Narrow, Arial, sans-serif' }); });
    // 28 hatching (white diagonal stripes)
    { const [X, Y] = C(28); x.save(); x.beginPath(); x.rect(X, Y, 256, 256); x.clip(); x.strokeStyle = '#f4f4f0'; x.lineWidth = 22; for (let k = -6; k < 10; k++) { x.beginPath(); x.moveTo(X + k * 48, Y + 256); x.lineTo(X + k * 48 + 256, Y); x.stroke(); } x.restore(); x.strokeStyle = '#f4f4f0'; x.lineWidth = 14; x.strokeRect(X + 7, Y + 7, 242, 242); }
    // 29 give-way tooth (white triangle)
    { const [X, Y] = C(29); x.fillStyle = '#f4f4f0'; x.beginPath(); x.moveTo(X + 30, Y + 30); x.lineTo(X + 226, Y + 30); x.lineTo(X + 128, Y + 230); x.closePath(); x.fill(); }
    // 30 petal-free leaf litter (dry neem leaves)
    { const [X, Y] = C(30); for (let k = 0; k < 120; k++) { x.fillStyle = `rgba(${120 + rng() * 60},${100 + rng() * 40},${40 + rng() * 30},${0.5 + rng() * 0.4})`; x.save(); x.translate(X + 20 + rng() * 216, Y + 20 + rng() * 216); x.rotate(rng() * 6.28); x.beginPath(); x.ellipse(0, 0, 7, 2.5, 0, 0, 6.28); x.fill(); x.restore(); } }
    // 31 stain ring (water / tea spill)
    { const [X, Y] = C(31); x.strokeStyle = 'rgba(60,45,30,0.18)'; x.lineWidth = 6; x.beginPath(); x.ellipse(X + 128, Y + 128, 90, 70, 0.4, 0, 6.28); x.stroke(); blob(X + 128, Y + 128, 60, 'rgba(60,45,30,0.04)', 30); }
  }, { aniso: 8 });
}
const cellUV = (i, inset = 0.004) => { const cx = i % 8, cy = Math.floor(i / 8); return [cx / 8 + inset, 1 - (cy + 1) / 4 + inset, (cx + 1) / 8 - inset, 1 - cy / 4 - inset]; };
/* card() maps uv[0..1] → (u0,v1)…: flip so the texture reads upright looking along -z */
const cellUVr = (i) => { const u = cellUV(i); return [u[0], u[3], u[2], u[1]]; };

/* ---------------- the module ---------------- */
export default {
  id: 'landscape', label: 'Ground, roads & paving', order: 12,
  async build(ctx) {
    const T = ctx.tex, mats = ctx.mats, rng = ctx.rng('landscape');
    const root = new THREE.Group(); root.name = 'landscape'; ctx.scene.add(root);

    /* extra materials */
    const dustTex = T.canvasTex('c3dust', 512, 512, (x, w, h) => {
      x.fillStyle = '#9a8a70'; x.fillRect(0, 0, w, h);
      const n = T.valueNoise(128, 128, 32, 4, rng); const img = x.getImageData(0, 0, w, h);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = n[(j >> 2) * 128 + (i >> 2)]; const k = (j * w + i) * 4; const d = (v - 0.5) * 50 + (rng() - 0.5) * 16; img.data[k] += d; img.data[k + 1] += d * 0.9; img.data[k + 2] += d * 0.8; }
      x.putImageData(img, 0, 0);
      for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(${60 + rng() * 60},${55 + rng() * 50},${45 + rng() * 40},${0.3 + rng() * 0.4})`; x.beginPath(); x.arc(rng() * w, rng() * h, 0.8 + rng() * 2.2, 0, 6.28); x.fill(); }
    }, { repeat: [1, 1] });
    const mDust = mats.make('c3groundDust', { map: dustTex, roughness: 0.97 }, { wet: 0.9, puddles: true });
    const kerbTex = T.canvasTex('c3kerb', 256, 64, (x, w, h) => {
      x.fillStyle = '#bdbab2'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 1500; i++) { const v = 150 + rng() * 70; x.fillStyle = `rgba(${v},${v},${v - 6},0.4)`; x.fillRect(rng() * w, rng() * h, 1.5, 1.5); }
      x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(0, 0, w, 8);            // worn chamfer arris catches the light
      x.fillStyle = 'rgba(40,35,30,0.25)'; x.fillRect(0, h - 10, w, 10);           // road grime at the foot
      for (let i = 0; i < w; i += 64) { x.fillStyle = 'rgba(40,40,40,0.5)'; x.fillRect(i, 0, 2, h); }      // joints every 1 m
      for (let i = 0; i < 14; i++) { x.fillStyle = `rgba(60,55,50,${0.2 + rng() * 0.3})`; x.fillRect(rng() * w, 0, 3 + rng() * 9, 2 + rng() * 4); }   // edge chips
    }, { repeat: [1, 1] });
    const mKerb = mats.make('c3kerbFace', { map: kerbTex, roughness: 0.85, color: 0xffffff }, { wet: 0.9 });
    const mParkGround = mats.make('c3parkGround', { map: mats.tex.grassAlb, roughness: 0.95, vertexColors: true }, { wet: 0.7 });
    const decalTex = decalAtlas(T, rng);
    const mDecal = mats.make('c3decals', { map: decalTex, transparent: true, depthWrite: false, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }, { wet: 0.8 });
    const mMarkW = mats.get('markWhite'), mMarkY = mats.get('markYellow');

    const mapC = { [K.ASPH]: mats.get('asphalt'), [K.PAVD]: mats.get('paverDark'), [K.PAVL]: mats.get('paver'), [K.FOOT]: mats.get('paver'), [K.CONC]: mats.get('concrete'), [K.GRASS]: mats.get('groundGrass'), [K.GRASSR]: mats.get('groundGrass'), [K.MEDIAN]: mats.get('groundGrass'), [K.DUST]: mDust };
    const accs = new Map();
    const accFor = (c) => { const m = mapC[c]; if (!accs.has(m)) accs.set(m, new Acc()); return accs.get(m); };
    const kerbAcc = new Acc();

    /* rasters: site 0.5 m, district 1 m (the site rectangle is classified by the site raster only) */
    const RS = { x0: S.bounds.x0, z0: S.bounds.z0, cell: 0.5, W: (S.bounds.x1 - S.bounds.x0) / 0.5, H: (S.parkWall.z - S.bounds.z0) / 0.5 };
    await rasterise(ctx, RS, accFor, kerbAcc);
    /* district raster in 4 bands around the site */
    const bands = [
      { x0: D.x0, z0: D.z0, cell: 1, W: D.x1 - D.x0, H: S.bounds.z0 - D.z0 },                 // north of the site (road + district)
      { x0: D.x0, z0: S.bounds.z1, cell: 1, W: D.x1 - D.x0, H: D.z1 - S.bounds.z1 },          // south
      { x0: D.x0, z0: S.bounds.z0, cell: 1, W: S.bounds.x0 - D.x0, H: S.bounds.z1 - S.bounds.z0 },   // west
      { x0: S.bounds.x1, z0: S.bounds.z0, cell: 1, W: D.x1 - S.bounds.x1, H: S.bounds.z1 - S.bounds.z0 }, // east
    ];
    for (const b of bands) await rasterise(ctx, b, accFor, kerbAcc);
    /* outer apron to the horizon */
    { const a = accFor(K.DUST), F = 2200; a.flat(-F, -F, F, D.z0, 0, 12); a.flat(-F, D.z1, F, F, 0, 12); a.flat(-F, D.z0, D.x0, D.z1, 0, 12); a.flat(D.x1, D.z0, F, D.z1, 0, 12); }

    /* park terrain (vertex-coloured: lush lawn → muddy shore → silt bottom) */
    {
      const x0 = S.bounds.x0, x1 = S.bounds.x1, z0 = S.parkWall.z, z1 = S.bounds.z1, st = 1;
      const nx = Math.round((x1 - x0) / st), nz = Math.round((z1 - z0) / st) + 1;
      const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
      const p = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i), h = parkHeight(x, z); p.setY(i, h); uv.setXY(i, x / 6, -z / 6);
        const e = ((x - LAKE.x) / LAKE.rx) ** 2 + ((z - LAKE.z) / LAKE.rz) ** 2;
        const mud = Math.max(0, Math.min(1, (1.18 - e) / 0.25)), n = 0.9 + 0.2 * Math.sin(x * 0.7) * Math.sin(z * 0.9);
        col[i * 3] = (1 - mud * 0.25) * n * (1 + mud * 0.2); col[i * 3 + 1] = (1 - mud * 0.45) * n; col[i * 3 + 2] = (1 - mud * 0.5) * n;
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
      const m = new THREE.Mesh(g, mParkGround); m.name = 'parkTerrain'; m.receiveShadow = true; root.add(m);
    }

    /* ---------- markings (white / yellow) and decals ---------- */
    const W = new Acc(), Y = new Acc(), DC = new Acc();
    const y0 = 0.012;
    const line = (acc, ax, az, bx, bz, w, y = y0) => { const L = Math.hypot(bx - ax, bz - az); acc.card((ax + bx) / 2, y, (az + bz) / 2, w, L, Math.atan2(bx - ax, bz - az)); };
    const dashed = (acc, ax, az, bx, bz, w, on, off, skip) => { const L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L; for (let s = 0; s < L; s += on + off) { const e = Math.min(L, s + on); const mx = ax + dx * (s + e) / 2, mz = az + dz * (s + e) / 2; if (skip && skip(mx, mz)) continue; line(acc, ax + dx * s, az + dz * s, ax + dx * e, az + dz * e, w); } };
    /* arrow pointing along heading (dx,dz) */
    const arrow = (acc, cx, cz, dx, dz, len = 5, y = y0, kind = 'straight') => {
      const L = Math.hypot(dx, dz); dx /= L; dz /= L; const px = -dz, pz = dx;
      const P = (a, b) => [cx + dx * a + px * b, y, cz + dz * a + pz * b];
      const sh = 0.16, hw = 0.55, hl = len * 0.36, t = -len / 2;
      acc.quad(P(t, -sh), P(t, sh), P(len / 2 - hl, sh), P(len / 2 - hl, -sh), 0, 1, 0, [0, 0], [1, 0], [1, 1], [0, 1]);
      fixWinding(acc);
      acc.tri(P(len / 2 - hl, -hw), P(len / 2 - hl, hw), P(len / 2, 0)); fixWinding(acc, 3);
      if (kind === 'left' || kind === 'right') { const s = kind === 'left' ? 1 : -1; const b = P(len / 2 - hl - 0.6, 0); acc.quad(P(-0.2, s * sh), P(0.6, s * sh), [b[0] + px * s * 1.2, y, b[2] + pz * s * 1.2], [b[0] + px * s * 1.2 - dx * 0.4, y, b[2] + pz * s * 1.2 - dz * 0.4], 0, 1, 0, [0, 0], [1, 0], [1, 1], [0, 1]); fixWinding(acc); }
    };
    /* make the last n vertices face +y whatever order they were built in */
    function fixWinding(acc, n = 6) {
      const p = acc.p, b = p.length - n * 3;
      for (let t = b; t < p.length; t += 9) {
        const ax = p[t], az = p[t + 2], bx = p[t + 3], bz = p[t + 5], cx = p[t + 6], cz = p[t + 8];
        const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
        if (ny < 0) { for (let k = 0; k < 3; k++) { const tmp = p[t + 3 + k]; p[t + 3 + k] = p[t + 6 + k]; p[t + 6 + k] = tmp; } }
      }
    }
    const decal = (cell, cx, cz, w, l, ry, y = y0 + 0.003) => DC.card(cx, y, cz, w, l, ry, cellUVr(cell));
    const zebra = (cx, cz, alongX, len, width = 3.2) => {           // stripes across the travel direction
      const n = Math.floor(len / 1.0);
      for (let i = 0; i < n; i++) { const o = -len / 2 + 0.25 + i * 1.0; if (alongX) W.card(cx + o, y0, cz, 0.5, width, 0); else W.card(cx, y0, cz + o, width, 0.5, 0); }
    };

    const KR = D.chowk, CR = D.crossRoad;
    const skipRoad = (x) => Math.abs(x - CR.x) < CR.half + CR.foot + 7 || Math.hypot(x - KR.x, 0) < KR.ring + 2 || Math.abs(x - 10) < 3;
    /* main road lane lines */
    for (const cw of [RD.southCarriageway, RD.northCarriageway]) {
      const lw = (cw.z1 - cw.z0) / cw.lanes;
      for (let l = 1; l < cw.lanes; l++) dashed(W, D.x0, cw.z0 + l * lw, D.x1, cw.z0 + l * lw, 0.12, 3, 6, (x) => skipRoad(x));
      dashed(W, D.x0, cw.z0 + 0.35, D.x1, cw.z0 + 0.35, 0.15, 10, 0.0001, (x) => skipRoad(x));
      dashed(W, D.x0, cw.z1 - 0.35, D.x1, cw.z1 - 0.35, 0.15, 10, 0.0001, (x) => skipRoad(x));
    }
    for (const z of [RD.median.z0 - 0.3, RD.median.z1 + 0.3]) dashed(Y, D.x0, z, D.x1, z, 0.12, 10, 0.0001, (x) => skipRoad(x));
    /* direction arrows on the carriageways */
    for (let x = -290; x <= 290; x += 55) { if (skipRoad(x) || Math.abs(x - 10) < 12) continue; for (let l = 0; l < 3; l++) { arrow(W, x, -69.7 - l * 3.33, -1, 0, 5); arrow(W, x + 20, -82.7 - l * 3.33, 1, 0, 5); } }
    /* zebra crossings: mid-block at x 10, both sides of the junction and of the chowk */
    for (const [cz, len] of [[(RD.southCarriageway.z0 + RD.southCarriageway.z1) / 2, 10], [(RD.northCarriageway.z0 + RD.northCarriageway.z1) / 2, 10]]) {
      zebra(10, cz, false, len); zebra(CR.x - CR.half - 6, cz, false, len); zebra(CR.x + CR.half + 6, cz, false, len);
      W.card(10 + (cz < -80 ? -2.3 : 2.3), y0, cz, 0.3, 10, 0);   // stop lines
    }
    zebra(CR.x, RD.footpathN.z0 - 4, true, CR.half * 2, 3.2); zebra(CR.x, RD.footpathS.z1 + 4, true, CR.half * 2, 3.2);
    zebra(KR.x, KR.z - KR.ring - 6, true, KR.street.half * 2, 3); zebra(KR.x, KR.z + KR.ring + 6, true, KR.street.half * 2, 3);
    /* junction stop lines and box */
    W.card(CR.x + CR.half + 2.5, y0, (RD.southCarriageway.z0 + RD.southCarriageway.z1) / 2, 0.4, 10, 0);
    W.card(CR.x - CR.half - 2.5, y0, (RD.northCarriageway.z0 + RD.northCarriageway.z1) / 2, 0.4, 10, 0);
    for (let i = 0; i < 9; i++) { line(Y, CR.x - CR.half + 1, -90 + i * 2.6, CR.x + CR.half - 1, -90 + i * 2.6 + 2.6 * 0.6, 0.15); }  // yellow box junction hatch
    /* cross-road and chowk-street centre lines */
    for (const [cx] of [[CR.x], [KR.x]]) { dashed(W, cx, D.z0, cx, RD.footpathN.z0 - 8, 0.14, 4, 5); dashed(W, cx, RD.footpathS.z1 + 8, cx, D.z1, 0.14, 4, 5); }
    /* chowk give-way dashes and circulation arrows (clockwise for left-hand traffic) */
    for (let a = 0; a < 24; a++) { const t = a / 24 * Math.PI * 2; const r = KR.ring - 0.6; if (a % 2) continue; line(W, KR.x + Math.cos(t) * r, KR.z + Math.sin(t) * r, KR.x + Math.cos(t + 0.09) * r, KR.z + Math.sin(t + 0.09) * r, 0.3); }
    for (let a = 0; a < 4; a++) { const t = a / 4 * Math.PI * 2 + Math.PI / 4, r = 14.5; arrow(W, KR.x + Math.cos(t) * r, KR.z + Math.sin(t) * r, Math.sin(t), -Math.cos(t), 4); }
    /* back streets centre lines */
    for (const b of [D.backN, D.backS]) dashed(W, D.x0, (b.z0 + b.z1) / 2, D.x1, (b.z0 + b.z1) / 2, 0.12, 3, 5, (x) => onXStreet(x));
    function onXStreet(x) { return Math.abs(x - CR.x) < CR.half + 1 || Math.abs(x - KR.x) < KR.street.half + 1; }
    /* bus stop box on the south footpath kerb lane (west of the site) */
    for (const x of [-118, 118]) { decal(21, x, -69.6, 2.4, 2.4, Math.PI / 2); line(Y, x - 7, -68.2, x + 7, -68.2, 0.15); line(Y, x - 7, -70.8, x + 7, -70.8, 0.15); line(Y, x - 7, -68.2, x - 7, -70.8, 0.15); line(Y, x + 7, -68.2, x + 7, -70.8, 0.15); }

    /* ---- on-site markings ---- */
    const dr = S.drives;
    /* frontage drive: edge lines + westbound arrows */
    line(W, dr.frontage.x0, dr.frontage.z0 + 0.3, dr.frontage.x1, dr.frontage.z0 + 0.3, 0.12);
    for (let x = -40; x <= 66; x += 16) arrow(W, x, -51, -1, 0, 5);
    /* fuelling lane arrows (southbound) under the canopy */
    for (const lx of [-28, -14, 0, 14, 28]) { arrow(W, lx, -42.5, 0, 1, 4); arrow(W, lx, -18.5, 0, 1, 4); }
    for (const lx of [-46, -38, 46, 58]) arrow(W, lx, -44, 0, 1, 3.5);
    /* east drive, exit lane, parking exit arrows */
    for (let z = -44; z <= 12; z += 14) arrow(W, 78, z, 0, 1, 5);
    for (let z = -50; z <= -10; z += 12) arrow(W, -59, z, 0, -1, 5);
    for (let z = 0; z <= 18; z += 9) arrow(W, -37.25, z, 0, -1, 3.5);
    for (let x = 70; x >= -30; x -= 18) arrow(W, x, -9, -1, 0, 5);
    for (let x = 75; x >= -32; x -= 18) arrow(W, x, 22.25, -1, 0, 4);
    for (let z = 2; z <= 17; z += 7.5) arrow(W, 36, z, 0, 1, 3.5);
    /* gate words + give-way at OUT, slow at IN */
    decal(18, S.gates.in.x, -62.5, 3.4, 3.4, Math.PI); decal(16, S.gates.in.x, -57, 3.6, 3.6, Math.PI); decal(17, S.gates.in.x + 2.6, -57, 2.4, 2.4, Math.PI);
    decal(19, S.gates.out.x, -58.5, 3.4, 3.4, 0); decal(20, S.gates.out.x, -61.5, 3.6, 3.6, 0);
    for (let x = S.gates.out.x - 3.8; x <= S.gates.out.x + 3.8; x += 0.95) decal(29, x, -64.4, 0.6, 0.75, Math.PI);
    W.card(S.gates.out.x, y0, -64.0, 8, 0.12, 0);
    decal(26, -59, -30, 3.2, 3.2, 0); decal(27, -59, -40, 3.2, 3.2, 0);
    /* zebras on site */
    zebra(-30, -51, false, 8, 3); zebra(42, -51, false, 8, 3);                         // promenade ↔ forecourt
    zebra(-14, -9, false, 10, 3); zebra(6, -9, false, 10, 3);                         // forecourt ↔ building
    zebra(0, 22.25, false, 3.5, 3); zebra(0, (PARKING.aisle.z0 + PARKING.aisle.z1) / 2, false, 3.2, 3);   // building ↔ park gate
    /* parking bays */
    const bays = [];
    const P = PARKING;
    const bayLines = (z0, z1, x0, x1, w) => { for (let x = x0; x <= x1 + 1e-6; x += w) W.card(x, y0, (z0 + z1) / 2, 0.1, z1 - z0 - 0.2, 0); };
    /* row A: motorcycles (west), cars, two accessible bays next to the walkway */
    bayLines(P.rowA.z0, P.rowA.z1, -30, -22, 1.0);
    for (let x = -29.5; x < -22; x += 1) { bays.push({ kind: 'moto', x, z: 26.8, ry: Math.PI }); decal(12, x, 27, 0.9, 0.9, Math.PI); }
    bayLines(P.rowA.z0, P.rowA.z1, -22, -1.5 - ((-1.5 + 22) % 2.5), 2.5);
    for (let x = -20.75; x < -1.6; x += 2.5) bays.push({ kind: 'car', x, z: 26.5, ry: Math.PI });
    { const x0 = 1.5; for (let k = 0; k < 2; k++) { const bx = x0 + k * 4.8; W.card(bx, y0, 26.5, 0.1, 4.8, 0); decal(28, bx + 0.6, 26.5, 1.2, 4.6, 0); decal(10, bx + 2.95, 26.8, 1.6, 1.6, Math.PI); bays.push({ kind: 'accessible', x: bx + 2.95, z: 26.5, ry: Math.PI }); } W.card(x0 + 9.6, y0, 26.5, 0.1, 4.8, 0); }
    bayLines(P.rowA.z0, P.rowA.z1, 11.1, 66, 2.5);
    for (let x = 12.35; x < 66; x += 2.5) bays.push({ kind: 'car', x, z: 26.5, ry: Math.PI });
    /* row B: family bays flanking the park-gate walkway, then cars */
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const bx = s * (1.5 + 1.6 + k * 3.2); decal(11, bx, 37.5, 1.5, 1.5, 0); bays.push({ kind: 'family', x: bx, z: 36.8, ry: 0 }); W.card(s * (1.5 + (k + 1) * 3.2), y0, 36.85, 0.1, 4.7, 0); }
    bayLines(P.rowB.z0, P.rowB.z1, 11.1, 66, 2.5); bayLines(P.rowB.z0, P.rowB.z1, -30, -11.1, 2.5);
    for (let x = 12.35; x < 66; x += 2.5) bays.push({ kind: 'car', x, z: 36.8, ry: 0 });
    for (let x = -28.75; x < -11.1; x += 2.5) bays.push({ kind: 'car', x, z: 36.8, ry: 0 });
    line(W, P.x0, P.aisle.z0 + 0.15, P.x1, P.aisle.z0 + 0.15, 0.1); for (let x = 60; x >= -26; x -= 20) arrow(W, x, (P.aisle.z0 + P.aisle.z1) / 2, -1, 0, 3.5);
    decal(27, 68, 28, 2.6, 2.6, Math.PI);
    /* oil stains & tyre marks at the pumps, skid marks at the entry, gum on paths, cracks, manholes */
    for (const fp of fuellingPoints()) { if (rng() < 0.85) decal(rng() < 0.5 ? 0 : 1, fp.x + (rng() - 0.5) * 0.8, fp.z + (rng() - 0.5) * 2.4, 1.2 + rng() * 1.4, 1.2 + rng() * 1.4, rng() * 6.28); if (rng() < 0.5) decal(2, fp.x, fp.z - 4.5, 2.4, 2.4, rng() < 0.5 ? 0 : Math.PI); }
    for (const b of bays) if (b.kind === 'car' && rng() < 0.45) decal(rng() < 0.5 ? 0 : 1, b.x + (rng() - 0.5), b.z + (rng() - 0.5) * 1.5, 0.9 + rng(), 0.9 + rng(), rng() * 6.28);
    for (let k = 0; k < 5; k++) decal(3, S.gates.in.x + (rng() - 0.5) * 5, -56 + rng() * 4, 2.2, 3.5 + rng() * 2, (rng() - 0.5) * 0.3);
    for (let k = 0; k < 8; k++) decal(2, -45 + rng() * 110, -50 - rng() * 3, 3, 3, rng() < 0.5 ? Math.PI / 2 : -Math.PI / 2);
    for (let k = 0; k < 60; k++) { const x = -80 + rng() * 160; decal(6, x, -56.8 + (rng() - 0.5) * 1.2, 1.4, 1.4, rng() * 6.28); }
    for (let k = 0; k < 30; k++) decal(6, -34 + rng() * 65, -2 + (rng() - 0.5) * 3, 1.3, 1.3, rng() * 6.28);
    for (let k = 0; k < 140; k++) { const x = D.x0 + rng() * (D.x1 - D.x0); decal(6, x, rng() < 0.5 ? -66.5 + rng() * 2 : -92.5 + rng() * 2, 1.4, 1.4, rng() * 6.28, 0.165); }
    for (let k = 0; k < 120; k++) { const x = D.x0 + rng() * (D.x1 - D.x0); if (skipRoad(x)) continue; decal(4 + (k & 1), x, -90 + rng() * 21, 2 + rng() * 2.5, 1.2 + rng(), rng() * 6.28); }
    for (let k = 0; k < 40; k++) decal(4 + (k & 1), -60 + rng() * 140, -54 + rng() * 6, 1.6 + rng(), 1, rng() * 6.28);
    for (let k = 0; k < 50; k++) { const x = D.x0 + rng() * (D.x1 - D.x0); if (onXStreet(x)) continue; decal(4 + (k & 1), x, (rng() < 0.5 ? D.backN : D.backS).z0 + 4 + rng() * 4, 2, 1.2, rng() * 6.28); }
    for (let x = -300; x <= 300; x += 37) { decal(7, x + 9, -73, 0.75, 0.75, 0); decal(7, x - 5, -86, 0.75, 0.75, 0); decal(7, x + 3, -97.5, 0.7, 0.7, 0); }
    for (const [x, z] of [[-20, -51], [60, -51], [-59, -25], [78, 0], [20, -9], [-50, 22.2], [40, 22.2]]) decal(7, x, z, 0.75, 0.75, 0);
    for (const d of DRAINS) {
      if (d.kind === 'slot') decal(9, d.x, d.z, d.len, 0.9, d.rot + Math.PI / 2);
      else if (d.kind === 'gully') decal(8, d.x, d.z, 0.6, 0.6, d.rot);
      else decal(14, d.x, d.z, 2.2, 2.2, 0);
    }
    for (let x = D.x0 + 6; x < D.x1; x += 24) { if (skipRoad(x)) continue; decal(8, x, -68.3, 0.55, 0.55, 0); decal(8, x + 12, -90.7, 0.55, 0.55, 0); }
    /* tactile paving: guidance strip on the public footpaths + blister pads at every crossing */
    for (const zz of [RD.footpathS.z0 + 0.6, RD.footpathN.z1 - 0.6]) for (let x = D.x0 + 2; x < D.x1 - 2; x += 0.8) { if (onXStreet(x) || Math.hypot(x - KR.x, zz - KR.z) < KR.ring + 1) continue; if (zz > -70 && Math.abs(x - S.gates.in.x) < 6.5) continue; if (zz > -70 && Math.abs(x - S.gates.out.x) < 5.5) continue; decal(13, x, zz, 0.4, 0.8, 0, 0.162); }
    for (const [x, z] of [[10, RD.footpathS.z0 + 0.6], [10, RD.footpathN.z1 - 0.6], [CR.x - CR.half - 6, RD.footpathS.z0 + 0.6], [CR.x + CR.half + 6, RD.footpathS.z0 + 0.6], [CR.x - CR.half - 6, RD.footpathN.z1 - 0.6], [CR.x + CR.half + 6, RD.footpathN.z1 - 0.6], [-30, -55.6], [42, -55.6], [-14, -3.6], [6, -3.6], [0, 23.6], [0, 20.25]]) decal(13, x, z, 3.2, 0.8, 0, 0.162);
    /* leaf litter and dust in corners */
    for (let k = 0; k < 40; k++) decal(15, -84 + rng() * 168, rng() < 0.5 ? -64.8 + rng() * 0.6 : -55.3, 2.5, 1.2, 0);
    for (let k = 0; k < 24; k++) decal(30, -30 + rng() * 95, 24.5 + rng() * 14, 1.8, 1.8, rng() * 6.28);
    for (let k = 0; k < 12; k++) decal(31, -32 + rng() * 60, -2.5 + rng() * 2, 1.2, 1.2, rng() * 6.28, 0.165);

    /* ---------- build ground meshes ---------- */
    const addMesh = (acc, mat, name, shadow = false) => { if (acc.empty) return null; const m = new THREE.Mesh(acc.geo(), mat); m.name = name; m.receiveShadow = true; m.castShadow = shadow; m.matrixAutoUpdate = false; root.add(m); return m; };
    for (const [m, a] of accs) addMesh(a, m, 'ground:' + m.name);
    addMesh(kerbAcc, mKerb, 'kerbs', true);
    addMesh(W, mMarkW, 'marksWhite'); addMesh(Y, mMarkY, 'marksYellow');
    const dm = addMesh(DC, mDecal, 'decals'); if (dm) dm.renderOrder = 1;
    await ctx.slice();

    /* ---------- props: walls, railings, gate, lamps, signals, chowk ---------- */
    const B = ctx.batcher(root, 'landscapeProps');
    const masonryTex = T.canvasTex('c3masonry', 512, 256, (x, w, h) => {
      x.fillStyle = '#d9c7a2'; x.fillRect(0, 0, w, h);
      const bh = 21, bw = 64;
      for (let j = 0; j * bh < h; j++) for (let i = -1; i * bw < w; i++) { const off = (j % 2) * bw / 2, v = rng() * 22; x.fillStyle = `rgb(${200 + v},${180 + v},${140 + v * 0.8})`; x.fillRect(i * bw + off + 2, j * bh + 2, bw - 4, bh - 4); }
      for (let i = 0; i < 2500; i++) { x.fillStyle = `rgba(90,70,50,${rng() * 0.1})`; x.fillRect(rng() * w, rng() * h, 2, 2); }
      const g = x.createLinearGradient(0, h * 0.7, 0, h); g.addColorStop(0, 'rgba(110,90,60,0)'); g.addColorStop(1, 'rgba(110,90,60,0.35)'); x.fillStyle = g; x.fillRect(0, 0, w, h);   // splash dirt at the foot
    }, { repeat: [1, 1] });
    const mMasonry = mats.make('c3masonry', { map: masonryTex, roughness: 0.9 }, { wet: 1 });
    const mCoping = mats.make('c3coping', { color: 0xcfc6b4, roughness: 0.7 }, { wet: 0.8 });
    const railTex = T.canvasTex('c3rail', 256, 128, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#26292e'; x.fillRect(0, 6, w, 8); x.fillRect(0, h - 22, w, 8); for (let i = 4; i < w; i += 16) x.fillRect(i, 6, 4, h - 14); for (let i = 12; i < w; i += 32) { x.beginPath(); x.moveTo(i - 5, 8); x.lineTo(i + 2, 0); x.lineTo(i + 9, 8); x.fill(); } }, { repeat: [1, 1] });
    const mRail = mats.make('c3railing', { map: railTex, alphaTest: 0.5, side: THREE.DoubleSide, metalness: 0.7, roughness: 0.45 });
    const boxG = new THREE.BoxGeometry(1, 1, 1), cylG = new THREE.CylinderGeometry(1, 1, 1, 10), cyl6 = new THREE.CylinderGeometry(1, 1, 1, 6);
    /* box with world-scaled uv (masonry texture 4 m × 2 m) */
    const wallBox = (x0, x1, z0, z1, h, mat = mMasonry, y = 0) => {
      const g = new THREE.BoxGeometry(x1 - x0, h, z1 - z0); const uv = g.attributes.uv, p = g.attributes.position, n = g.attributes.normal;
      for (let i = 0; i < uv.count; i++) { const ax = Math.abs(n.getX(i)) > 0.5; const u = ax ? p.getZ(i) + (z0 + z1) / 2 : p.getX(i) + (x0 + x1) / 2; uv.setXY(i, u / 4, (p.getY(i) + h / 2 + y) / 2); }
      B.add(g, mat, (x0 + x1) / 2, y + h / 2, (z0 + z1) / 2);
    };
    const wallRun = (x0, z0, x1, z1, h = S.parkWall.h, gaps = []) => {    // axis-aligned wall with pilasters and coping
      const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0), t = 0.36;
      const a0 = alongX ? x0 : z0, a1 = alongX ? x1 : z1, c = alongX ? z0 : x0;
      const segs = []; let s = a0;
      for (const [g0, g1] of gaps.sort((p, q) => p[0] - q[0])) { if (g0 > s) segs.push([s, g0]); s = Math.max(s, g1); }
      if (s < a1) segs.push([s, a1]);
      for (const [p0, p1] of segs) {
        if (alongX) { wallBox(p0, p1, c - t / 2, c + t / 2, h); B.add(boxG, mCoping, (p0 + p1) / 2, h + 0.05, c, 0, 0, 0, p1 - p0 + 0.08, 0.1, t + 0.12); ctx.physics.addBox((p0 + p1) / 2, c, p1 - p0, t, 0, 0, h, 'wall'); }
        else { wallBox(c - t / 2, c + t / 2, p0, p1, h); B.add(boxG, mCoping, c, h + 0.05, (p0 + p1) / 2, 0, 0, 0, t + 0.12, 0.1, p1 - p0 + 0.08); ctx.physics.addBox(c, (p0 + p1) / 2, t, p1 - p0, 0, 0, h, 'wall'); }
        for (let q = p0; q <= p1 + 0.01; q += 4) { const px = alongX ? q : c, pz = alongX ? c : q; B.add(boxG, mMasonry, px, h / 2 + 0.1, pz, 0, 0, 0, 0.55, h + 0.2, 0.55); B.add(boxG, mCoping, px, h + 0.25, pz, 0, 0, 0, 0.66, 0.1, 0.66); }
      }
    };
    const gx = S.parkWall.gateX, wz = S.parkWall.z;
    wallRun(S.bounds.x0, wz, S.bounds.x1, wz, S.parkWall.h, [[gx - 2.4, gx + 2.4]]);
    wallRun(S.bounds.x0, S.bounds.z1, S.bounds.x1, S.bounds.z1);
    wallRun(S.bounds.x0, -55, S.bounds.x0, S.bounds.z1);
    wallRun(S.bounds.x1, -55, S.bounds.x1, S.bounds.z1);
    /* frontage: plinth + railing, gaps at gates and pedestrian entries */
    {
      const gaps = [[S.gates.in.x - 6, S.gates.in.x + 6], [S.gates.out.x - 5, S.gates.out.x + 5], [-44, -40], [28, 32]];
      let s = S.bounds.x0; const segs = [];
      for (const [a, b] of gaps.sort((p, q) => p[0] - q[0])) { segs.push([s, a]); s = b; } segs.push([s, S.bounds.x1]);
      for (const [a, b] of segs) {
        wallBox(a, b, -65.2, -64.8, 0.55, mMasonry, 0); B.add(boxG, mCoping, (a + b) / 2, 0.58, -65, 0, 0, 0, b - a, 0.06, 0.5);
        const g = new THREE.PlaneGeometry(b - a, 1.1); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (b - a) / 2);
        B.add(g, mRail, (a + b) / 2, 0.61 + 0.55, -65, 0, 0, 0); ctx.physics.addBox((a + b) / 2, -65, b - a, 0.4, 0, 0, 1.7, 'railing');
        for (let q = a; q <= b + 0.01; q += 2.5) B.add(boxG, mats.get('gunmetal'), q, 1.15, -65, 0, 0, 0, 0.09, 1.2, 0.09);
        for (const e of [a, b]) { B.add(boxG, mMasonry, e, 0.6, -65, 0, 0, 0, 0.5, 1.2, 0.5); B.add(boxG, mCoping, e, 1.25, -65, 0, 0, 0, 0.6, 0.1, 0.6); }
      }
    }
    /* park gate: lantern-topped pillars, a shallow arch with a trilingual name board, open iron leaves */
    {
      const mL = mats.led('c3lantern', 0xffc477, 0.15, 3.2);
      for (const s of [-1, 1]) {
        const px = gx + s * 2.75;
        B.add(boxG, mMasonry, px, 1.7, wz, 0, 0, 0, 0.9, 3.4, 0.9); B.add(boxG, mCoping, px, 3.47, wz, 0, 0, 0, 1.05, 0.14, 1.05);
        B.add(boxG, mats.get('halaTile'), px, 2.3, wz - 0.46, 0, 0, 0, 0.6, 0.6, 0.02); B.add(boxG, mats.get('halaTile'), px, 2.3, wz + 0.46, 0, 0, 0, 0.6, 0.6, 0.02);
        // lantern: gunmetal frame, glowing body, cap
        B.add(boxG, mats.get('gunmetal'), px, 3.6, wz, 0, 0, 0, 0.42, 0.06, 0.42); B.add(boxG, mL, px, 3.88, wz, 0, 0, 0, 0.3, 0.48, 0.3);
        for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.add(boxG, mats.get('gunmetal'), px + dx * 0.17, 3.88, wz + dz * 0.17, 0, 0, 0, 0.04, 0.52, 0.04);
        B.add(new THREE.ConeGeometry(0.3, 0.3, 4), mats.get('gunmetal'), px, 4.28, wz, 0, Math.PI / 4, 0);
        ctx.physics.addBox(px, wz, 0.9, 0.9, 0, 0, 3.4, 'gate');
        // open gate leaf (swung into the park)
        const leaf = new THREE.PlaneGeometry(2.1, 1.9); const uv = leaf.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 2);
        B.add(leaf, mRail, px - s * 0.3 + s * 0.0, 1.05, wz + 1.15, 0, s * Math.PI / 2 * 0.92, 0);
      }
      const arch = new THREE.TorusGeometry(2.75, 0.16, 6, 20, Math.PI); B.add(arch, mats.get('gunmetal'), gx, 3.4, wz);
      const signTex = T.canvasTex('c3parksign', 512, 128, (x, w, h) => { x.fillStyle = '#12509E'; x.fillRect(0, 0, w, h); x.strokeStyle = '#FFD520'; x.lineWidth = 6; x.strokeRect(5, 5, w - 10, h - 10); T.text(x, 'PSO BAGH · FAMILY PARK', w / 2, 36, 34, { color: '#fff' }); T.urdu(x, 'پی ایس او باغ', w * 0.28, 88, 34, '#fff'); T.urdu(x, 'پي ايس او باغ', w * 0.72, 88, 34, '#FFD520'); });
      const mSign = mats.make('c3parkSign', { map: signTex, roughness: 0.5, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.25 });
      B.add(boxG, mSign, gx, 5.1, wz, 0, 0, 0, 3.4, 0.85, 0.08); B.add(boxG, mats.get('gunmetal'), gx, 5.1, wz, 0, 0, 0, 3.5, 0.95, 0.04);
      B.add(boxG, mats.get('gunmetal'), gx - 1.2, 4.3, wz, 0, 0, 0, 0.06, 0.8, 0.06); B.add(boxG, mats.get('gunmetal'), gx + 1.2, 4.3, wz, 0, 0, 0, 0.06, 0.8, 0.06);
    }
    /* median: planter kerbs with lamp posts every 30 m (offset from the palms) */
    const lampHeads = [];
    const mLamp = mats.led('c3streetLamp', 0xffd9a0, 0.05, 3.0);
    const lampPost = (x, z, arms, h = 9) => {
      B.add(cylG, mats.get('gunmetal'), x, h / 2, z, 0, 0, 0, 0.1, h, 0.1); B.add(cylG, mats.get('gunmetal'), x, 0.5, z, 0, 0, 0, 0.18, 1, 0.18);
      for (const a of arms) { const dx = Math.cos(a), dz = Math.sin(a); B.add(boxG, mats.get('gunmetal'), x + dx * 0.9, h - 0.1, z + dz * 0.9, 0, -a, 0.12, 1.8, 0.07, 0.07); B.add(boxG, mats.get('gunmetal'), x + dx * 1.85, h - 0.08, z + dz * 1.85, 0, -a, 0, 0.75, 0.12, 0.3); B.add(boxG, mLamp, x + dx * 1.85, h - 0.15, z + dz * 1.85, 0, -a, 0, 0.62, 0.03, 0.22); lampHeads.push({ x: x + dx * 1.85, y: h - 0.15, z: z + dz * 1.85 }); }
      ctx.physics.addCircle(x, z, 0.2, 0, h, 'lamp');
    };
    const mz = (RD.median.z0 + RD.median.z1) / 2;
    for (let x = -285; x <= 300; x += 30) { if (Math.abs(x - CR.x) < 22 || Math.abs(x - KR.x) < 26 || Math.abs(x - 10) < 4) continue; lampPost(x, mz, [Math.PI / 2, -Math.PI / 2]); }
    /* site footpath lamp posts along the frontage */
    for (let x = -78; x <= 82; x += 26) { if (Math.abs(x - S.gates.in.x) < 7 || Math.abs(x - S.gates.out.x) < 6 || Math.abs(x - 64) < 3) continue; lampPost(x, -65.6, [-Math.PI / 2], 8); }
    /* bollards at crossings and the promenade ends, benches + bins along the promenade */
    const mBench = mats.get('wood');
    for (const [x, z] of [[-31.8, -55.3], [-28.2, -55.3], [40.2, -55.3], [43.8, -55.3], [-15.8, -3.7], [-12.2, -3.7], [4.2, -3.7], [7.8, -3.7], [-1.5, 20.6], [1.5, 20.6]]) { B.add(cylG, mats.get('steelSatin'), x, 0.15 + 0.45, z, 0, 0, 0, 0.08, 0.9, 0.08); B.add(cylG, mats.led('ledWhite'), x, 0.15 + 0.86, z, 0, 0, 0, 0.082, 0.04, 0.082); ctx.physics.addCircle(x, z, 0.1, 0, 1, 'bollard'); }
    for (let x = -36; x <= 54; x += 18) {
      if (Math.abs(x - 30) < 3) continue;
      const z = -56.9; B.add(boxG, mBench, x, 0.15 + 0.45, z, 0, 0, 0, 1.8, 0.06, 0.45); B.add(boxG, mBench, x, 0.15 + 0.75, z - 0.22, -0.2, 0, 0, 1.8, 0.35, 0.05);
      for (const s of [-0.75, 0.75]) B.add(boxG, mats.get('gunmetal'), x + s, 0.15 + 0.3, z, 0, 0, 0, 0.06, 0.6, 0.45);
      B.add(cylG, mats.get('paintGreen'), x + 2, 0.15 + 0.45, z, 0, 0, 0, 0.25, 0.9, 0.25); B.add(cylG, mats.get('plasticBlack'), x + 2, 0.15 + 0.92, z, 0, 0, 0, 0.27, 0.05, 0.27);
      ctx.physics.addBox(x, z, 1.8, 0.5, 0, 0, 0.9, 'bench');
    }
    /* wheel stops in the parking */
    for (const b of bays) if (b.kind !== 'moto') B.add(boxG, mats.get('concrete'), b.x, 0.06, b.z + (b.ry === 0 ? 2.1 : -2.0), 0, 0, 0, 1.6, 0.12, 0.18);
    /* motorcycle racks (row A west end + green-area pad) */
    for (let x = -29.5; x < -22; x += 1) B.add(new THREE.TorusGeometry(0.35, 0.025, 4, 10, Math.PI), mats.get('steelSatin'), x, 0, 28.6, 0, 0, 0);
    for (let x = MOTO_PAD.x0 + 0.8; x < MOTO_PAD.x1; x += 1) B.add(new THREE.TorusGeometry(0.35, 0.025, 4, 10, Math.PI), mats.get('steelSatin'), x, 0, MOTO_PAD.z1 - 0.4, 0, 0, 0);
    /* assembly point sign at the muster point */
    {
      const mp = S.parking.musterPoint;
      const t = T.canvasTex('c3muster', 256, 320, (x, w, h) => { x.fillStyle = '#0a8a43'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.fillRect(10, 10, w - 20, 130); x.fillStyle = '#0a8a43'; for (let i = 0; i < 4; i++) { const a = i / 4 * 6.28; x.beginPath(); x.arc(w / 2 + Math.cos(a) * 34, 75 + Math.sin(a) * 34, 12, 0, 6.28); x.fill(); x.fillRect(w / 2 + Math.cos(a) * 34 - 9, 75 + Math.sin(a) * 34 + 8, 18, 26); } T.text(x, 'ASSEMBLY POINT', w / 2, 170, 26, { color: '#fff' }); T.urdu(x, 'جمع ہونے کی جگہ', w / 2, 218, 28, '#fff'); T.urdu(x, 'گڏ ٿيڻ جي جاءِ', w / 2, 270, 28, '#fff'); });
      const m = mats.make('c3musterSign', { map: t, roughness: 0.5, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.15 });
      B.add(cylG, mats.get('steelSatin'), mp.x + 0.0, 1.3, mp.z - 0.3, 0, 0, 0, 0.04, 2.6, 0.04); B.add(boxG, m, mp.x, 2.1, mp.z - 0.3, 0, Math.PI, 0, 0.8, 1.0, 0.02);
    }
    /* median planter boxes (low brick with soil) */
    for (let x = -296; x <= 296; x += 15) { if (skipRoad(x) || Math.abs(x - CR.x) < 24 || Math.abs(x - KR.x) < 26) continue; B.add(boxG, mats.get('brick'), x + 7.5, 0.35, mz, 0, 0, 0, 5, 0.4, 1.8); B.add(boxG, mats.get('soil'), x + 7.5, 0.56, mz, 0, 0, 0, 4.8, 0.02, 1.6); }

    /* signalised junction: four poles with heads that cycle (≤ 1 change / s) */
    const sig = { ewR: mats.led('c3sigEWr', 0xff2a20, 0.15, 0.15), ewA: mats.led('c3sigEWa', 0xffa800, 0.15, 0.15), ewG: mats.led('c3sigEWg', 0x22ff88, 0.15, 0.15), nsR: mats.led('c3sigNSr', 0xff2a20, 0.15, 0.15), nsA: mats.led('c3sigNSa', 0xffa800, 0.15, 0.15), nsG: mats.led('c3sigNSg', 0x22ff88, 0.15, 0.15) };
    const sigPole = (x, z, faceRy, grp) => {
      B.add(cylG, mats.get('paintBlack'), x, 2.2, z, 0, 0, 0, 0.08, 4.4, 0.08);
      const c = Math.cos(faceRy), s = Math.sin(faceRy);
      B.add(boxG, mats.get('paintBlack'), x, 3.5, z, 0, faceRy, 0, 0.36, 1.1, 0.25);
      ['R', 'A', 'G'].forEach((k, i) => B.add(cylG, sig[grp + k], x + s * 0.14, 3.85 - i * 0.34, z + c * 0.14, Math.PI / 2, faceRy, 0, 0.11, 0.04, 0.11));
      B.add(boxG, mats.get('paintYellow'), x, 1.2, z, 0, faceRy, 0, 0.2, 0.3, 0.12);
      ctx.physics.addCircle(x, z, 0.15, 0, 4.4, 'signal');
    };
    sigPole(CR.x + CR.half + 1.5, RD.southCarriageway.z0 - 0.5, Math.PI / 2, 'ew'); sigPole(CR.x - CR.half - 1.5, RD.northCarriageway.z1 + 0.5, -Math.PI / 2, 'ew');
    sigPole(CR.x - CR.half - 1.5, RD.footpathS.z1 + 1.5, Math.PI, 'ns'); sigPole(CR.x + CR.half + 1.5, RD.footpathN.z0 - 1.5, 0, 'ns');
    const CYCLE = [['ew', 'G', 24], ['ew', 'A', 3], ['all', 'R', 2], ['ns', 'G', 18], ['ns', 'A', 3], ['all', 'R', 2]];
    const CT = CYCLE.reduce((a, c) => a + c[2], 0);
    const signalState = (t = ctx.time.t) => {
      let u = t % CT; let i = 0; while (u > CYCLE[i][2]) { u -= CYCLE[i][2]; i++; }
      const [who, col] = CYCLE[i];
      return { ew: who === 'ew' ? (col === 'G' ? 'green' : 'amber') : 'red', ns: who === 'ns' ? (col === 'G' ? 'green' : 'amber') : 'red', remaining: CYCLE[i][2] - u };
    };
    ctx.addUpdate('c3signals', () => {
      const st = signalState(); const on = 2.8, off = 0.06;
      sig.ewR.emissiveIntensity = st.ew === 'red' ? on : off; sig.ewA.emissiveIntensity = st.ew === 'amber' ? on : off; sig.ewG.emissiveIntensity = st.ew === 'green' ? on : off;
      sig.nsR.emissiveIntensity = st.ns === 'red' ? on : off; sig.nsA.emissiveIntensity = st.ns === 'amber' ? on : off; sig.nsG.emissiveIntensity = st.ns === 'green' ? on : off;
    }, 4);
    for (const m of Object.values(sig)) delete m.userData.led;          // driven by the signal cycle, not by uNight

    /* chowk: raised island with kerb ring, lawn, and the fictional "Hawa Minar" monument —
       a tribute to Hyderabad's mang wind-catchers: a tapering white shaft with Hala-blue tile bands
       and four angled catcher hoods facing the south-west sea breeze. */
    {
      const cx = KR.x, cz = KR.z, r = KR.island;
      const ring = new THREE.CylinderGeometry(r, r + 0.05, 0.25, 48, 1, true); B.add(ring, mKerb, cx, 0.125, cz);
      const top = new THREE.CircleGeometry(r, 48); top.rotateX(-Math.PI / 2); B.add(top, mats.get('groundGrass'), cx, 0.25, cz);
      const plinth = new THREE.CylinderGeometry(3.2, 3.6, 0.8, 8); B.add(plinth, mCoping, cx, 0.65, cz);
      const shaft = new THREE.CylinderGeometry(0.9, 1.5, 9, 8); B.add(shaft, mats.get('plaster'), cx, 5.55, cz);
      for (const yy of [2.2, 4.6, 7.0, 9.4]) B.add(new THREE.CylinderGeometry(1.5 - (yy - 1) * 0.067 + 0.04, 1.5 - (yy - 1) * 0.067 + 0.06, 0.45, 8), mats.get('halaTile'), cx, yy, cz);
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; B.add(boxG, mats.get('plaster'), cx + Math.cos(a) * 0.8, 10.6, cz + Math.sin(a) * 0.8, 0.35, -a + Math.PI / 2, 0, 1.0, 1.4, 0.2); }
      B.add(new THREE.ConeGeometry(1.1, 1.6, 8), mats.get('halaTile'), cx, 11.6, cz);
      B.add(new THREE.SphereGeometry(0.22, 8, 6), mats.get('gold'), cx, 12.55, cz);
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; B.add(boxG, mats.led('c3uplight', 0xfff0d8, 0.0, 2.6), cx + Math.cos(a) * 3.5, 0.32, cz + Math.sin(a) * 3.5, 0, a, 0, 0.3, 0.1, 0.3); }
      ctx.physics.addCircle(cx, cz, r, 0, 0.25, 'chowk'); ctx.physics.addCircle(cx, cz, 3.6, 0, 13, 'monument');
      const plq = T.canvasTex('c3plaque', 512, 192, (x, w, h) => { x.fillStyle = '#efe6d2'; x.fillRect(0, 0, w, h); T.text(x, 'HAWA MINAR CHOWK', w / 2, 42, 40, { color: '#1D5FA8' }); T.urdu(x, 'ہوا مینار چوک', w / 2, 100, 38, '#1D5FA8'); T.urdu(x, 'هوا مينار چوڪ', w / 2, 156, 36, '#8E1B1B'); });
      const mp = mats.make('c3plaqueMat', { map: plq, roughness: 0.4 });
      for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) B.add(boxG, mp, cx + Math.sin(a) * 3.42, 0.65, cz + Math.cos(a) * 3.42, 0, a, 0, 1.8, 0.62, 0.02);
    }
    B.flush();

    /* ---------- physics: one O(1) height lookup for kerbs, footpaths, medians, park ---------- */
    const rasters = [RS, ...bands];
    const rasterH = (x, z) => {
      for (const r of rasters) { const i = Math.floor((x - r.x0) / r.cell), j = Math.floor((z - r.z0) / r.cell); if (i >= 0 && j >= 0 && i < r.W && j < r.H) return KH[r.grid[j * r.W + i]]; }
      return 0;
    };
    const heightAt = (x, z) => (z >= S.parkWall.z && z <= S.bounds.z1 && x >= S.bounds.x0 && x <= S.bounds.x1) ? parkHeight(x, z) : rasterH(x, z);
    ctx.physics.addHeightFn((x, z) => { const h = heightAt(x, z); return h > 0 ? h : null; });

    /* ---------- grass mask for flora: R density, G height, B lushness, A wildflowers ---------- */
    const GM = { x0: -90, z0: -70, x1: 90, z1: 66, cell: 0.5 };
    GM.W = (GM.x1 - GM.x0) / GM.cell; GM.H = (GM.z1 - GM.z0) / GM.cell;
    const gdata = new Uint8Array(GM.W * GM.H * 4);
    const isGrass = (x, z) => {
      if (x < S.bounds.x0 + 0.4 || x > S.bounds.x1 - 0.4 || z > S.bounds.z1 - 0.4) return 0;
      if (z >= S.parkWall.z + 0.3) { const e = ((x - LAKE.x) / LAKE.rx) ** 2 + ((z - LAKE.z) / LAKE.rz) ** 2; return e > 1.12 ? 1 : 0; }
      if (z >= S.parkWall.z - 0.3) return 0;
      const c = surfaceAt(x, z); return (c === K.GRASS || c === K.GRASSR) ? 1 : 0;
    };
    const nz = T.valueNoise(128, 128, 24, 4, rng);
    for (let j = 0; j < GM.H; j++) {
      const z = GM.z0 + (j + 0.5) * GM.cell;
      for (let i = 0; i < GM.W; i++) {
        const x = GM.x0 + (i + 0.5) * GM.cell, k = (j * GM.W + i) * 4;
        const g = isGrass(x, z);
        const n = nz[((j & 127) * 128) + (i & 127)];
        gdata[k] = g ? 255 : 0;
        gdata[k + 1] = Math.max(0, Math.min(255, Math.round((heightAt(x, z) + 1) / 2.5 * 255)));
        gdata[k + 2] = Math.round(255 * Math.max(0, Math.min(1, 0.35 + n * 0.8)));
        gdata[k + 3] = g && z > S.parkWall.z + 1 && n > 0.55 ? Math.round(255 * Math.min(1, (n - 0.55) * 4)) : 0;
      }
      if ((j & 31) === 0) await ctx.slice();
    }
    /* lushness drops toward the edge of each lawn (straw edges, green sprinkler centres) */
    {
      const dist = new Float32Array(GM.W * GM.H).fill(0);
      for (let j = 0; j < GM.H; j++) for (let i = 0; i < GM.W; i++) dist[j * GM.W + i] = gdata[(j * GM.W + i) * 4] ? 99 : 0;
      for (let pass = 0; pass < 2; pass++) {
        for (let j = 1; j < GM.H - 1; j++) for (let i = 1; i < GM.W - 1; i++) { const id = j * GM.W + i; dist[id] = Math.min(dist[id], dist[id - 1] + 1, dist[id - GM.W] + 1); }
        for (let j = GM.H - 2; j > 0; j--) for (let i = GM.W - 2; i > 0; i--) { const id = j * GM.W + i; dist[id] = Math.min(dist[id], dist[id + 1] + 1, dist[id + GM.W] + 1); }
      }
      for (let id = 0; id < dist.length; id++) { const e = Math.min(1, dist[id] / 6); gdata[id * 4 + 2] = Math.round(gdata[id * 4 + 2] * (0.35 + 0.65 * e)); }
    }
    const gtex = new THREE.DataTexture(gdata, GM.W, GM.H, THREE.RGBAFormat); gtex.magFilter = THREE.LinearFilter; gtex.minFilter = THREE.LinearFilter; gtex.needsUpdate = true;
    const sampleMask = (x, z) => { const i = Math.floor((x - GM.x0) / GM.cell), j = Math.floor((z - GM.z0) / GM.cell); if (i < 0 || j < 0 || i >= GM.W || j >= GM.H) return 0; return gdata[(j * GM.W + i) * 4] / 255; };

    ctx.services.landscape = {
      surfaceAt: (x, z) => KNAME[surfaceAt(x, z)], heightAt, lakeDepth, parkHeight,
      lakeWaterY: -0.15, lake: LAKE,
      grass: { tex: gtex, ...GM, density: sampleMask, heightRange: [-1, 1.5] },
      parkingBays: bays, drains: DRAINS, lampHeads,
      signalState, crossRoadX: CR.x, chowk: { x: KR.x, z: KR.z, island: KR.island, ring: KR.ring },
    };
    ctx.bus.emit('landscape:ready', { bays: bays.length });
  },
};
