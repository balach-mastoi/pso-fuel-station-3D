/* PEOPLE RIG — procedural skinned humanoid.
   Builds a real THREE.Skeleton (28 bones + prop bones) and a single
   SkinnedMesh per LOD whose geometry is lofted from elliptical rings (body,
   clothing shells, head with a painted face from the shared atlas, hair,
   hijab/topi/cap, shoes, props). Everything for one character is ONE draw call
   per LOD: colours are baked into vertex colours and the face/patterns come
   from one shared atlas texture (looks.js).

   Conventions: the character faces +Z, left hand on +X, feet on y = 0.
   Bind pose: arms hanging down slightly abducted. Bone rotation.x < 0 swings a
   downward-pointing limb forward. */
import * as THREE from 'three';
import { atlasUV, WHITE_UV } from './looks.js';

const TAU = Math.PI * 2;
const col = new THREE.Color();
function rgb(hex, k = 1) { col.set(hex); return [col.r * k, col.g * k, col.b * k]; }
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* ---------- skeleton template ---------- */
export const BONES = ['root', 'hips', 'spine', 'chest', 'neck', 'head', 'lids', 'mouth',
  'clavL', 'armL', 'foreL', 'handL', 'clavR', 'armR', 'foreR', 'handR',
  'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR', 'hemF', 'hemB', 'dupa1', 'dupa2', 'dupa3',
  'pPhone', 'pCup', 'pBag', 'pTablet', 'pUmbrella', 'pStick', 'pBroom', 'pWrench', 'pNozzle', 'pClip', 'pTray'];
export const PROPS = { phone: 'pPhone', cup: 'pCup', bag: 'pBag', tablet: 'pTablet', umbrella: 'pUmbrella', stick: 'pStick', broom: 'pBroom', wrench: 'pWrench', nozzle: 'pNozzle', clipboard: 'pClip', tray: 'pTray' };
const PARENT = { hips: 'root', spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', lids: 'head', mouth: 'head',
  clavL: 'chest', armL: 'clavL', foreL: 'armL', handL: 'foreL', clavR: 'chest', armR: 'clavR', foreR: 'armR', handR: 'foreR',
  thighL: 'hips', shinL: 'thighL', footL: 'shinL', thighR: 'hips', shinR: 'thighR', footR: 'shinR', hemF: 'hips', hemB: 'hips',
  dupa1: 'chest', dupa2: 'dupa1', dupa3: 'dupa2',
  pPhone: 'handR', pCup: 'handR', pBag: 'handL', pTablet: 'handL', pUmbrella: 'handR', pStick: 'handR', pBroom: 'handR', pWrench: 'handR', pNozzle: 'handR', pClip: 'handL', pTray: 'handR' };
export const BI = Object.fromEntries(BONES.map((b, i) => [b, i]));

/* joint positions (world, bind pose) from proportions */
export function proportions(look) {
  const H = look.H || 1.72, child = look.age === 'child', f = look.sex === 'f';
  const b = look.build || 1;
  const s = H / 1.75;
  const head = child ? 0.205 * Math.pow(H / 1.2, 0.35) : 0.232 * s;   // chin → crown
  const P = { H, s, b, child, f, head };
  P.hipY = child ? 0.49 * H : 0.52 * H;
  P.kneeY = child ? 0.27 * H : 0.285 * H;
  P.ankleY = 0.045 * H;
  P.neckY = H - head - (child ? 0.03 : 0.055) * s * (child ? 1.6 : 1);
  P.chinY = H - head;
  P.shoulderY = P.neckY - 0.035 * s * (child ? 0.8 : 1);
  P.chestY = lerp(P.hipY, P.shoulderY, 0.62);
  P.spineY = lerp(P.hipY, P.shoulderY, 0.28);
  const armLen = (P.shoulderY - P.hipY) * 1.0 + (child ? 0.33 : 0.34) * H * 0.62;
  P.elbowY = P.shoulderY - armLen * 0.44;
  P.wristY = P.shoulderY - armLen * 0.83;
  P.handLen = 0.104 * H;
  P.shoulderX = (f ? 0.172 : 0.188) * s * (child ? 0.9 : 1) * Math.sqrt(b);
  P.hipX = (f ? 0.092 : 0.088) * s * Math.sqrt(b);
  P.footLen = 0.15 * s;
  return P;
}

export function makeBones(P) {
  const W = {
    root: [0, 0, 0], hips: [0, P.hipY, 0], spine: [0, P.spineY, 0], chest: [0, P.chestY, 0.005], neck: [0, P.neckY, 0], head: [0, P.chinY + 0.02 * P.s, 0],
    lids: [0, P.chinY + P.head * 0.555, 0], mouth: [0, P.chinY + P.head * 0.29, 0],
    clavL: [0.03, P.shoulderY - 0.01, 0], armL: [P.shoulderX, P.shoulderY, -0.005], foreL: [P.shoulderX + 0.012, P.elbowY, -0.01], handL: [P.shoulderX + 0.018, P.wristY, 0.0],
    clavR: [-0.03, P.shoulderY - 0.01, 0], armR: [-P.shoulderX, P.shoulderY, -0.005], foreR: [-P.shoulderX - 0.012, P.elbowY, -0.01], handR: [-P.shoulderX - 0.018, P.wristY, 0.0],
    thighL: [P.hipX, P.hipY, 0], shinL: [P.hipX * 0.95, P.kneeY, 0.005], footL: [P.hipX * 0.92, P.ankleY, -0.01],
    thighR: [-P.hipX, P.hipY, 0], shinR: [-P.hipX * 0.95, P.kneeY, 0.005], footR: [-P.hipX * 0.92, P.ankleY, -0.01],
    hemF: [0, P.hipY + 0.02, 0.02], hemB: [0, P.hipY + 0.02, -0.02],
    dupa1: [0, P.shoulderY - 0.02, -0.11 * P.s], dupa2: [0, lerp(P.shoulderY, P.hipY, 0.4), -0.13 * P.s], dupa3: [0, lerp(P.shoulderY, P.hipY, 0.85), -0.14 * P.s],
  };
  for (const p of ['pPhone', 'pCup', 'pTray', 'pUmbrella', 'pStick', 'pBroom', 'pWrench', 'pNozzle']) W[p] = [-P.shoulderX - 0.018, P.wristY - P.handLen * 0.55, 0.0];
  for (const p of ['pBag', 'pTablet', 'pClip']) W[p] = [P.shoulderX + 0.018, P.wristY - P.handLen * 0.55, 0.0];
  return W;
}

/* ---------- geometry builder ---------- */
class GB {
  constructor() { this.p = []; this.c = []; this.uv = []; this.si = []; this.sw = []; this.ix = []; this.n = 0; }
  v(x, y, z, c, uv, w) {
    this.p.push(x, y, z); this.c.push(c[0], c[1], c[2]); this.uv.push(uv[0], uv[1]);
    const ws = w.slice(0, 4).sort((a, b) => b[1] - a[1]); let tot = 0; for (const q of ws) tot += q[1];
    for (let k = 0; k < 4; k++) { const q = ws[k]; this.si.push(q ? BI[q[0]] : 0); this.sw.push(q ? q[1] / tot : 0); }
    return this.n++;
  }
  tri(a, b, c) { this.ix.push(a, b, c); }
  quad(a, b, c, d) { this.ix.push(a, b, c, a, c, d); }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    g.setIndex(this.ix);
    g.computeVertexNormals();
    return g;
  }
}

/* Loft of horizontal (or along-axis) elliptical rings.
   rings: [{y, cx, cz, rx, rzF, rzB, c(color), w(fn or list)}]
   opt: n (segments), a0/a1 (angle range; full by default), pow (superellipse),
        cap0/cap1, vfn(out, ring, a, i) to edit a vertex, uv(ring, a, t) */
function loft(G, rings, opt = {}) {
  const n = opt.n || 12, full = opt.a1 == null;
  const a0 = opt.a0 ?? 0, a1 = opt.a1 ?? TAU;
  const cols = full ? n : n + 1;
  const pw = opt.pow || 2;
  const axis = opt.axis || 'y';
  const rows = [];
  const out = { x: 0, y: 0, z: 0, c: null, w: null, uv: null };
  rings.forEach((r, ri) => {
    const row = [];
    for (let i = 0; i < cols; i++) {
      const a = a0 + (a1 - a0) * i / n;
      const sa = Math.sin(a), ca = Math.cos(a);
      const ex = Math.sign(sa) * Math.pow(Math.abs(sa), 2 / pw), ez = Math.sign(ca) * Math.pow(Math.abs(ca), 2 / pw);
      const rz = ca >= 0 ? (r.rzF ?? r.rz) : (r.rzB ?? r.rz);
      if (axis === 'y') { out.x = (r.cx || 0) + r.rx * ex; out.y = r.y; out.z = (r.cz || 0) + rz * ez; }
      else { out.x = (r.cx || 0) + r.rx * ex; out.y = (r.cy || 0) + rz * ez; out.z = r.z; }   // axis z: rings in XY plane, a=0 is up
      out.c = r.c; out.w = typeof r.w === 'function' ? r.w(out.x, out.y, out.z, a) : r.w; out.uv = opt.uv ? opt.uv(r, a, ri / Math.max(1, rings.length - 1)) : WHITE_UV;
      if (opt.vfn) opt.vfn(out, r, a, ri);
      row.push(G.v(out.x, out.y, out.z, out.c, out.uv, out.w));
    }
    rows.push(row);
  });
  for (let j = 0; j + 1 < rows.length; j++) {
    for (let i = 0; i < n; i++) {
      const i2 = full ? (i + 1) % n : i + 1;
      if (axis === 'y') G.quad(rows[j][i], rows[j][i2], rows[j + 1][i2], rows[j + 1][i]);
      else G.quad(rows[j][i], rows[j + 1][i], rows[j + 1][i2], rows[j][i2]);
    }
  }
  const cap = (row, r, up) => {
    const c = axis === 'y' ? G.v(r.cx || 0, r.y, r.cz || 0, r.c, WHITE_UV, typeof r.w === 'function' ? r.w(r.cx || 0, r.y, r.cz || 0, 0) : r.w)
      : G.v(r.cx || 0, r.cy || 0, r.z, r.c, WHITE_UV, typeof r.w === 'function' ? r.w(r.cx || 0, r.cy || 0, r.z, 0) : r.w);
    for (let i = 0; i < n; i++) { const i2 = full ? (i + 1) % n : i + 1; if (up) G.tri(row[i], c, row[i2]); else G.tri(row[i2], c, row[i]); }
  };
  if (opt.cap0) cap(rows[0], rings[0], axis === 'y' ? false : true);
  if (opt.cap1) cap(rows[rows.length - 1], rings[rings.length - 1], axis === 'y' ? true : false);
  return rows;
}

/* small box (for props, glasses frames, buttons) bound to one bone */
function box(G, cx, cy, cz, sx, sy, sz, c, bone, uv = WHITE_UV, ry = 0) {
  const w = [[bone, 1]];
  const hx = sx / 2, hy = sy / 2, hz = sz / 2, cr = Math.cos(ry), sr = Math.sin(ry);
  const P = (x, y, z) => [cx + x * cr + z * sr, cy + y, cz - x * sr + z * cr];
  const faces = [[[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]], [[-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]],
    [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]], [[-1, -1, 1], [-1, -1, -1], [1, -1, -1], [1, -1, 1]],
    [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]];
  for (const f of faces) {
    const ids = f.map(([x, y, z]) => { const p = P(x * hx, y * hy, z * hz); return G.v(p[0], p[1], p[2], c, uv, w); });
    G.quad(ids[0], ids[1], ids[2], ids[3]);
  }
}
/* cylinder along an arbitrary direction (props) */
function cyl(G, x0, y0, z0, x1, y1, z1, r0, r1, c, bone, n = 8, cap = true) {
  const d = new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0); const len = d.length(); d.normalize();
  const u = Math.abs(d.y) < 0.9 ? new THREE.Vector3(0, 1, 0).cross(d).normalize() : new THREE.Vector3(1, 0, 0).cross(d).normalize();
  const v = d.clone().cross(u);
  const w = [[bone, 1]]; const rows = [];
  for (const [t, r] of [[0, r0], [1, r1]]) {
    const row = [];
    for (let i = 0; i < n; i++) { const a = i / n * TAU; const ox = (u.x * Math.cos(a) + v.x * Math.sin(a)) * r, oy = (u.y * Math.cos(a) + v.y * Math.sin(a)) * r, oz = (u.z * Math.cos(a) + v.z * Math.sin(a)) * r; row.push(G.v(x0 + d.x * len * t + ox, y0 + d.y * len * t + oy, z0 + d.z * len * t + oz, c, WHITE_UV, w)); }
    rows.push(row);
  }
  for (let i = 0; i < n; i++) G.quad(rows[0][i], rows[0][(i + 1) % n], rows[1][(i + 1) % n], rows[1][i]);
  if (cap) { const c1 = G.v(x1, y1, z1, c, WHITE_UV, w); for (let i = 0; i < n; i++) G.tri(rows[1][i], rows[1][(i + 1) % n], c1); const c0 = G.v(x0, y0, z0, c, WHITE_UV, w); for (let i = 0; i < n; i++) G.tri(rows[0][(i + 1) % n], rows[0][i], c0); }
}

/* weights along a vertical chain: segs = [[bone, yTop], ...] top→bottom;
   bone k owns y in (yTop_{k+1}, yTop_k]; blend ±bw at each boundary */
function chainW(segs, bw) {
  return (y) => {
    for (let k = 0; k < segs.length; k++) {
      const lo = k + 1 < segs.length ? segs[k + 1][1] : -Infinity;
      if (y > lo + bw || k === segs.length - 1) {
        // inside segment k; blend with k-1 above if near its boundary
        const top = segs[k][1];
        if (k > 0 && y > top - bw) { const t = sstep(top - bw, top + bw, y); return [[segs[k - 1][0], t], [segs[k][0], 1 - t]]; }
        return [[segs[k][0], 1]];
      }
      if (y > lo - bw) { const t = sstep(lo - bw, lo + bw, y); return [[segs[k][0], t], [segs[k + 1][0], 1 - t]]; }
    }
    return [[segs[segs.length - 1][0], 1]];
  };
}

/* ---------- the character mesh ---------- */
export function buildCharacterGeometry(look, P, J, lod = 0) {
  const G = new GB();
  const n = lod ? 7 : 14, s = P.s, b = P.build || look.build || 1, f = P.f;
  const skin = rgb(look.skin), skinD = rgb(look.skin, 0.88);
  const top = rgb(look.top || '#e8e4da'), bottom = rgb(look.bottom || look.top || '#e8e4da');
  const shoes = rgb(look.shoes || '#2a2420'), hair = rgb(look.hairColor || '#151210');
  const accent = rgb(look.accent || '#3a3f4a'), accent2 = rgb(look.accent2 || look.accent || '#a8323c');
  const outfit = look.outfit || 'kameez';
  const longSkirt = outfit === 'abaya' ? 'abaya' : (outfit === 'kameez' || outfit === 'kameezF' || outfit === 'school' && f || outfit === 'frock' || outfit === 'kurti') ? 'kameez' : null;
  const coat = outfit === 'labcoat';
  const sleeve = look.sleeve || (outfit === 'jeans' || outfit === 'polo' || outfit === 'tshirt' ? 'short' : 'long');
  const torsoW = chainW([['neck', P.neckY + 0.02], ['chest', P.chestY], ['spine', P.spineY], ['hips', P.hipY - 0.02]], 0.035);
  const H = P.H;
  const by = (k) => k * s;

  /* ----- torso (clothing surface) ----- */
  const bust = f && !P.child ? 0.018 * s : 0;
  const wb = b, wb2 = b * b;
  const torsoRings = [
    { y: P.hipY - 0.06 * s, rx: 0.14 * s * wb * (f ? 1.06 : 1), rz: 0.095 * s * wb },
    { y: P.hipY, rx: 0.17 * s * wb * (f ? 1.08 : 1), rzF: 0.11 * s * wb, rzB: 0.12 * s * wb },
    { y: lerp(P.hipY, P.chestY, 0.45), rx: 0.152 * s * wb2 * (f ? 0.9 : 1), rzF: 0.105 * s * wb2, rzB: 0.1 * s * wb },
    { y: lerp(P.hipY, P.chestY, 0.75), rx: 0.158 * s * wb2 * (f ? 0.92 : 1), rzF: 0.11 * s * wb2 + bust * 0.5, rzB: 0.1 * s * wb },
    { y: P.chestY, rx: 0.172 * s * wb * (f ? 0.92 : 1), rzF: 0.12 * s * wb + bust, rzB: 0.105 * s * wb, cz: 0.005 },
    { y: lerp(P.chestY, P.shoulderY, 0.55), rx: (P.shoulderX + 0.0) * 1.0, rzF: 0.11 * s * wb, rzB: 0.1 * s * wb, cz: 0.0 },
    { y: P.shoulderY + 0.005, rx: P.shoulderX * 0.98, rzF: 0.085 * s, rzB: 0.085 * s, cz: -0.005 },
    { y: P.shoulderY + 0.03 * s, rx: P.shoulderX * 0.7, rzF: 0.07 * s, rzB: 0.075 * s, cz: -0.01 },
    { y: P.neckY + 0.005, rx: 0.062 * s, rz: 0.058 * s, cz: -0.005 },
  ];
  const isTwo = ['jeans', 'polo', 'tshirt', 'office', 'school', 'uni', 'uniform', 'coverall', 'kurti'].includes(outfit);
  const waistY = lerp(P.hipY, P.chestY, 0.32);
  for (const r of torsoRings) { r.w = (x, y) => torsoW(y); r.c = top; }
  if (isTwo && outfit !== 'kurti') for (const r of torsoRings) if (r.y < waistY + 0.01) r.c = bottom;
  // belt ring for trousers
  if (isTwo && !['coverall', 'kurti'].includes(outfit) && !(outfit === 'school' && f)) {
    const k = 2; const r0 = torsoRings[k];
    torsoRings.splice(k, 0, { ...r0, y: waistY - 0.012, rx: r0.rx * 1.01, c: rgb('#2a2522'), w: r0.w }, { ...r0, y: waistY + 0.012, rx: r0.rx * 1.01, c: top, w: r0.w });
    torsoRings.splice(k, 0, { ...r0, y: waistY - 0.013, c: bottom, w: r0.w });
    torsoRings.splice(k + 3, 0, { ...r0, y: waistY + 0.013, c: top, w: r0.w });
  }
  loft(G, torsoRings, { n, cap0: true, vfn: (o, r, a) => {
    // V-neck / collar opening shows skin at the front neckline
    if (r.y > P.shoulderY - 0.005 && Math.cos(a) > 0.75 && !['coverall', 'abaya'].includes(outfit) && look.head !== 'hijab') o.c = skin;
    if (outfit === 'office' && look.tie && Math.abs(a) < 0.09 && r.y > waistY && r.y < P.shoulderY) o.c = accent;
  } });

  /* ----- neck ----- */
  loft(G, [
    { y: P.shoulderY - 0.01, rx: 0.056 * s, rz: 0.054 * s, cz: -0.008, c: look.head === 'hijab' ? accent : skin },
    { y: P.chinY + 0.035 * s, rx: 0.05 * s, rz: 0.05 * s, cz: -0.005, c: look.head === 'hijab' ? accent : skin },
  ].map(r => ({ ...r, w: (x, y) => y > P.chinY ? [['head', 0.6], ['neck', 0.4]] : [['neck', 1]] })), { n: Math.max(6, n - 4) });

  /* ----- head ----- */
  buildHead(G, look, P, n, skin, skinD, hair, accent, lod);

  /* ----- arms ----- */
  for (const side of [1, -1]) {
    const L = side > 0 ? 'L' : 'R';
    const ax = (j) => side * Math.abs(J[j][0]);
    const sx = ax('arm' + L), ex = ax('fore' + L), wx = ax('hand' + L);
    const w = chainW([['arm' + L, P.shoulderY + 0.1], ['fore' + L, P.elbowY], ['hand' + L, P.wristY]], 0.03);
    const loose = (outfit === 'kameez' || outfit === 'kameezF' || outfit === 'abaya' || outfit === 'frock' || coat) ? 1.22 : 1;
    const sleeveEnd = sleeve === 'short' ? lerp(P.shoulderY, P.elbowY, 0.55) : sleeve === 'elbow' ? P.elbowY - 0.04 : P.wristY + 0.015;
    const armC = (y) => (y >= sleeveEnd ? (coat ? rgb('#f2f2f0') : look.sleeveColor ? rgb(look.sleeveColor) : top) : skin);
    const rr = [
      { y: P.shoulderY + 0.035 * s, cx: sx * 0.97, rx: 0.035 * s, rz: 0.04 * s },
      { y: P.shoulderY + 0.005, cx: sx, rx: 0.056 * s * loose * Math.sqrt(b), rz: 0.058 * s * Math.sqrt(b) },
      { y: lerp(P.shoulderY, P.elbowY, 0.45), cx: lerp(sx, ex, 0.45), rx: 0.05 * s * loose * Math.sqrt(b), rz: 0.052 * s * Math.sqrt(b) },
      ...(sleeve !== 'long' ? [{ y: sleeveEnd + 0.004, cx: lerp(sx, ex, (P.shoulderY - sleeveEnd) / (P.shoulderY - P.elbowY)), rx: 0.047 * s * loose, rz: 0.05 * s, c0: true }, { y: sleeveEnd - 0.004, cx: lerp(sx, ex, (P.shoulderY - sleeveEnd) / (P.shoulderY - P.elbowY)), rx: 0.038 * s, rz: 0.04 * s }] : []),
      { y: P.elbowY + 0.01, cx: ex, rx: 0.04 * s * (sleeve === 'long' ? loose : 1), rz: 0.042 * s },
      { y: lerp(P.elbowY, P.wristY, 0.35), cx: lerp(ex, wx, 0.35), rx: 0.04 * s * (sleeve === 'long' ? loose : 1), rz: 0.044 * s },
      ...(sleeve === 'long' ? [{ y: P.wristY + 0.02, cx: wx, rx: 0.034 * s * loose, rz: 0.036 * s * loose }, { y: P.wristY + 0.012, cx: wx, rx: 0.024 * s, rz: 0.026 * s }] : [{ y: P.wristY + 0.01, cx: wx, rx: 0.026 * s, rz: 0.028 * s }]),
    ].sort((a, c) => c.y - a.y).map(r => ({ ...r, c: r.c0 ? (coat ? rgb('#f2f2f0') : top) : armC(r.y), w: (x, y) => w(y) }));
    loft(G, rr, { n: Math.max(6, n - 4), cap0: true });
    /* hand: mitten + thumb */
    const hw = (x, y) => [['hand' + L, 1]];
    const hl = P.handLen;
    loft(G, [
      { y: P.wristY + 0.01, cx: wx, rx: 0.022 * s, rz: 0.026 * s },
      { y: P.wristY - hl * 0.25, cx: wx - side * 0.002, rx: 0.016 * s, rz: 0.042 * s, cz: 0.004 },
      { y: P.wristY - hl * 0.55, cx: wx - side * 0.004, rx: 0.015 * s, rz: 0.044 * s, cz: 0.006 },
      { y: P.wristY - hl * 0.8, cx: wx - side * 0.006, rx: 0.012 * s, rz: 0.037 * s, cz: 0.008 },
      { y: P.wristY - hl, cx: wx - side * 0.008, rx: 0.007 * s, rz: 0.018 * s, cz: 0.008 },
    ].map(r => ({ ...r, c: skin, w: hw })), { n: Math.max(6, n - 6), cap1: true });
    if (!lod) cyl(G, wx - side * 0.006, P.wristY - hl * 0.2, 0.03 * s, wx - side * 0.022, P.wristY - hl * 0.55, 0.045 * s, 0.011 * s, 0.008 * s, skinD, 'hand' + L, 6);
  }

  /* ----- legs (trousers/shalwar) and shoes ----- */
  const baggy = (outfit === 'kameez' || outfit === 'abaya' || outfit === 'kameezF' || outfit === 'frock' || outfit === 'kurti' || (outfit === 'school' && f)) ? 1.3 : outfit === 'coverall' ? 1.12 : 1;
  const sandals = look.shoes === 'sandal' || (!look.shoes && (outfit === 'kameez' || outfit === 'kameezF'));
  for (const side of [1, -1]) {
    const L = side > 0 ? 'L' : 'R';
    const hx = side * P.hipX, kx = side * P.hipX * 0.95, fx = side * P.hipX * 0.92;
    const w = chainW([['hips', P.hipY + 0.2], ['thigh' + L, P.hipY - 0.04], ['shin' + L, P.kneeY], ['foot' + L, P.ankleY + 0.01]], 0.035);
    const cuff = baggy > 1.2 ? 0.05 * s : 0.044 * s;
    const legC = bottom;
    const rings = [
      { y: P.hipY + 0.02, cx: hx * 0.85, rx: 0.09 * s * baggy * Math.sqrt(b), rz: 0.1 * s * Math.sqrt(b) },
      { y: lerp(P.hipY, P.kneeY, 0.3), cx: lerp(hx, kx, 0.3), rx: 0.085 * s * baggy * Math.sqrt(b), rz: 0.088 * s * baggy * Math.sqrt(b) },
      { y: P.kneeY + 0.02, cx: kx, rx: 0.058 * s * baggy, rz: 0.062 * s * baggy },
      { y: lerp(P.kneeY, P.ankleY, 0.35), cx: lerp(kx, fx, 0.35), rx: 0.058 * s * baggy, rz: 0.064 * s * (baggy > 1.2 ? 1.25 : 1) },
      { y: P.ankleY + 0.07 * s, cx: fx, rx: cuff * 1.05, rz: cuff * 1.1 },
      { y: P.ankleY + 0.035 * s, cx: fx, rx: cuff, rz: cuff },
    ].map(r => ({ ...r, c: legC, w: (x, y) => w(y) }));
    if (outfit === 'coverall' || look.reflective) { // reflective bands below the knee
      const yb = lerp(P.kneeY, P.ankleY, 0.45);
      rings.splice(4, 0, { y: yb + 0.025, cx: fx, rx: 0.056 * s * baggy, rz: 0.06 * s * baggy, c: legC, w: (x, y) => w(y) }, { y: yb + 0.02, cx: fx, rx: 0.057 * s * baggy, rz: 0.061 * s * baggy, c: rgb('#c9cdd0'), w: (x, y) => w(y) }, { y: yb, cx: fx, rx: 0.057 * s * baggy, rz: 0.061 * s * baggy, c: rgb('#c9cdd0'), w: (x, y) => w(y) }, { y: yb - 0.004, cx: fx, rx: 0.056 * s * baggy, rz: 0.06 * s * baggy, c: legC, w: (x, y) => w(y) });
    }
    loft(G, rings, { n: Math.max(6, n - 4), cap1: true });
    /* shoe or sandal (rings along z) */
    const fl = P.footLen, fw = (x, y) => [['foot' + L, 1]];
    const sole = rgb(sandals ? '#5a3c26' : '#1a1715');
    const upper = sandals ? skin : shoes;
    const shoeRings = [
      { z: -0.05 * s, cy: 0.04 * s, rx: 0.03 * s, rz: 0.035 * s },
      { z: -0.035 * s, cy: 0.05 * s, rx: 0.039 * s, rz: 0.05 * s },
      { z: 0.01 * s, cy: 0.048 * s, rx: 0.043 * s, rz: 0.048 * s },
      { z: fl * 0.55, cy: 0.033 * s, rx: 0.045 * s, rz: 0.033 * s },
      { z: fl * 0.85, cy: 0.025 * s, rx: 0.04 * s, rz: 0.024 * s },
      { z: fl, cy: 0.018 * s, rx: 0.025 * s, rz: 0.016 * s },
    ].map(r => ({ ...r, cx: fx, c: upper, w: fw }));
    loft(G, shoeRings, { n: Math.max(6, n - 4), axis: 'z', cap0: true, cap1: true, vfn: (o) => { if (o.y < 0.016 * s) { o.c = sole; o.y = Math.max(o.y, 0.0); } if (sandals && o.y > 0.02 && o.y < 0.03 * s && o.z > 0) o.c = rgb('#6b4630'); } });
  }

  /* ----- kameez / abaya skirt with front & back hem bones ----- */
  if (longSkirt) {
    const hemY = longSkirt === 'abaya' ? 0.035 * H : (look.hem ? look.hem * H : (outfit === 'kurti' ? P.kneeY + 0.12 * s : P.kneeY + 0.03 * s));
    const flare = longSkirt === 'abaya' ? 1.25 : (f ? 1.0 : 1.06);
    const ys = [P.hipY + 0.06 * s, P.hipY - 0.02 * s, lerp(P.hipY, hemY, 0.4), lerp(P.hipY, hemY, 0.75), hemY];
    const rxs = [0.175, 0.2, 0.215, 0.225, 0.232].map((v, i) => v * s * Math.sqrt(b) * (i > 1 ? flare : 1) * (f ? 1.03 : 1));
    const rzs = [0.13, 0.145, 0.15, 0.158, 0.165].map((v, i) => v * s * Math.sqrt(b) * (i > 1 ? flare : 1));
    const skirtCol = longSkirt === 'abaya' ? top : (look.kameezHem ? rgb(look.kameezHem) : top);
    const rings = ys.map((y, i) => ({ y, rx: rxs[i], rz: rzs[i], c: (i === ys.length - 1 && look.kameezHem) ? skirtCol : top,
      w: (x, yy, z, a) => {
        const t = sstep(P.hipY + 0.02, P.hipY - 0.12, yy);       // 0 near hips → 1 lower
        const fr = sstep(-0.5, 0.5, Math.cos(a));                // 1 front, 0 back
        return [['hips', 1 - t + 1e-4], ['hemF', t * fr + 1e-4], ['hemB', t * (1 - fr) + 1e-4]];
      } }));
    loft(G, rings, { n: Math.max(8, n), vfn: (o, r, a) => {
      // side slits of the kameez (men's and women's): pull the side seam open slightly
      if (longSkirt === 'kameez' && r.y < P.hipY - 0.1 && Math.abs(Math.sin(a)) > 0.985) { o.x *= 0.985; }
      if (look.embroider && r.y > hemY + 0.001 && r.y < hemY + 0.05) o.c = rgb(look.embroider);
    } });
    if (look.embroider) { // embroidered hem border band
      loft(G, [{ y: hemY + 0.045, rx: rxs[4] * 0.985 + 0.002, rz: rzs[4] * 0.985 + 0.002, c: rgb(look.embroider) }, { y: hemY + 0.002, rx: rxs[4] + 0.002, rz: rzs[4] + 0.002, c: rgb(look.embroider) }]
        .map(r => ({ ...r, w: (x, y, z, a) => { const fr = sstep(-0.5, 0.5, Math.cos(a)); return [['hemF', fr + 1e-4], ['hemB', 1 - fr + 1e-4]]; } })), { n: Math.max(8, n) });
    }
  }
  if (coat) { // lab coat skirt to knee
    const ys = [P.hipY + 0.02, P.kneeY + 0.02];
    loft(G, ys.map((y, i) => ({ y, rx: (0.19 + i * 0.03) * s, rz: (0.13 + i * 0.03) * s, c: rgb('#f2f2f0'), w: (x, yy, z, a) => { const fr = sstep(-0.5, 0.5, Math.cos(a)); return i ? [['hemF', fr + 1e-4], ['hemB', 1 - fr + 1e-4]] : [['hips', 1]]; } })), { n, a0: 0.25, a1: TAU - 0.25 });
  }

  /* ----- layers ----- */
  const layer = look.layer || 'none';
  const shell = (y0, y1, scale, colr, opt = {}) => {
    const rs = torsoRings.filter(r => r.y >= y0 - 1e-6 && r.y <= y1 + 1e-6);
    return loft(G, rs.map(r => ({ ...r, rx: r.rx * scale + 0.004, rzF: (r.rzF ?? r.rz) * scale + 0.004, rzB: (r.rzB ?? r.rz) * scale + 0.004, c: colr })), { n, ...opt });
  };
  if (layer === 'waistcoat' || layer === 'hivis' || layer === 'blazer' || layer === 'vest') {
    const c = layer === 'hivis' ? rgb('#cfff3d') : accent;
    const y0 = layer === 'blazer' ? P.hipY - 0.03 : lerp(P.hipY, P.chestY, 0.25);
    const gap = layer === 'blazer' ? 0.18 : layer === 'hivis' ? 0.08 : 0.2;
    shell(y0, P.shoulderY + 0.01, 1.05, c, { a0: gap, a1: TAU - gap, vfn: (o, r) => {
      if (layer === 'hivis') { const yb1 = lerp(P.hipY, P.chestY, 0.55), yb2 = lerp(P.chestY, P.shoulderY, 0.3); if (Math.abs(r.y - yb1) < 0.02 || Math.abs(r.y - yb2) < 0.02) o.c = rgb('#d0d4d8'); }
    } });
    if (layer === 'hivis') { // insert reflective band rings properly (dense rings give clean stripes)
      for (const yb of [lerp(P.hipY, P.chestY, 0.55), lerp(P.chestY, P.shoulderY, 0.25)]) {
        const r0 = torsoRings.reduce((a, r) => Math.abs(r.y - yb) < Math.abs(a.y - yb) ? r : a);
        loft(G, [yb + 0.018, yb - 0.018].map(y => ({ y, rx: r0.rx * 1.075 + 0.005, rzF: (r0.rzF ?? r0.rz) * 1.075 + 0.005, rzB: (r0.rzB ?? r0.rz) * 1.075 + 0.005, cz: r0.cz, c: rgb('#d3d7da'), w: (x, yy) => torsoW(yy) })), { n, a0: 0.1, a1: TAU - 0.1 });
      }
    }
  }
  if (layer === 'ajrak' || layer === 'shawl' || layer === 'dupatta' || layer === 'chador') {
    const isAjrak = layer === 'ajrak';
    const c = isAjrak ? [1, 1, 1] : accent2;
    const yTop = P.shoulderY + 0.03 * s, yBot = layer === 'chador' ? P.hipY - 0.05 : lerp(P.chestY, P.shoulderY, layer === 'dupatta' ? -0.2 : 0.1);
    const rs = [
      { y: yTop, rx: P.shoulderX * 0.78, rzF: 0.085 * s, rzB: 0.09 * s, cz: -0.01 },
      { y: P.shoulderY - 0.005, rx: P.shoulderX * 1.18, rzF: 0.11 * s, rzB: 0.115 * s, cz: -0.005 },
      { y: lerp(P.shoulderY, yBot, 0.5), rx: P.shoulderX * 1.2, rzF: 0.135 * s * b, rzB: 0.125 * s * b },
      { y: yBot, rx: P.shoulderX * 1.18, rzF: 0.14 * s * b, rzB: 0.13 * s * b },
    ].map(r => ({ ...r, c, w: (x, y) => torsoW(y) }));
    const open = layer === 'dupatta' ? 0.55 : 0.4;
    loft(G, rs, { n: n + 2, a0: open, a1: TAU - open, uv: isAjrak ? (r, a, t) => atlasUV('ajrak', (a / TAU) * 4 % 1, 1 - t) : null });
    // hanging tail at the back (spring chain) for dupatta / ajrak / chador
    const tailW = (y) => y > lerp(P.shoulderY, P.hipY, 0.2) ? [['dupa1', 1]] : y > lerp(P.shoulderY, P.hipY, 0.6) ? [['dupa2', 1]] : [['dupa3', 1]];
    const tl = layer === 'chador' ? P.kneeY + 0.1 : layer === 'dupatta' ? P.hipY - 0.12 : P.hipY + 0.05;
    const tw = layer === 'chador' ? P.shoulderX * 1.15 : 0.13 * s;
    const ys = [P.shoulderY - 0.02, lerp(P.shoulderY, tl, 0.33), lerp(P.shoulderY, tl, 0.66), tl];
    const zz = [-0.125 * s * b, -0.135 * s * b, -0.14 * s * b, -0.145 * s * b];
    const ids = ys.map((y, k) => [-1, 0, 1].map(u => G.v(u * tw + (layer === 'dupatta' ? 0.04 : 0), y, zz[k] - (Math.abs(u) < 0.1 ? 0.008 : 0), c, isAjrak ? atlasUV('ajrak', (u + 1) / 2, 1 - k / 3) : WHITE_UV, tailW(y))));
    for (let k = 0; k < 3; k++) for (let u = 0; u < 2; u++) G.quad(ids[k][u], ids[k + 1][u], ids[k + 1][u + 1], ids[k][u + 1]);
  }
  if (layer === 'apron') {
    const rs = torsoRings.filter(r => r.y >= waistY - 0.02 && r.y <= lerp(P.chestY, P.shoulderY, 0.4)).map(r => ({ ...r, rx: r.rx * 1.04 + 0.004, rzF: (r.rzF ?? r.rz) * 1.06 + 0.006 }));
    const lower = [{ y: P.hipY - 0.05, rx: 0.2 * s, rzF: 0.16 * s * b, rzB: 0.12 }, { y: P.kneeY + 0.04, rx: 0.21 * s, rzF: 0.17 * s * b, rzB: 0.12 }];
    const all = [...lower, ...rs].sort((a, c) => c.y - a.y);
    const ymin = lower[1].y, ymax = all[0].y;
    loft(G, all.map(r => ({ ...r, c: [1, 1, 1], w: (x, y, z, a) => y < P.hipY - 0.03 ? [['hemF', 1]] : torsoW(y) })), { n, a0: -0.95, a1: 0.95,
      uv: (r, a) => atlasUV(look.apronLogo || 'vibeApron', 0.5 + a / 1.9, 1 - (r.y - ymin) / (ymax - ymin)) });
  }
  /* uniform chest badge (PSO roundel patch) */
  if (look.badge && !lod) {
    const r0 = torsoRings.reduce((a, r) => Math.abs(r.y - lerp(P.chestY, P.shoulderY, 0.25)) < Math.abs(a.y - lerp(P.chestY, P.shoulderY, 0.25)) ? r : a);
    const ang = 0.5, zf = (r0.rzF ?? r0.rz) * (layer === 'hivis' ? 1.08 : 1.0) + 0.008, xf = r0.rx * (layer === 'hivis' ? 1.08 : 1.0) + 0.006;
    const px = Math.sin(ang) * xf * 0.92, pz = Math.cos(ang) * zf + (r0.cz || 0), py = r0.y, h = 0.035 * s;
    const ww = [['chest', 1]]; const nx = Math.sin(ang), nz = Math.cos(ang);
    const c = [1, 1, 1];
    const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => G.v(px + nz * u * h, py + v * h, pz - nx * u * h, c, atlasUV(look.badge, (u + 1) / 2, (v + 1) / 2), ww));
    G.quad(q[0], q[1], q[2], q[3]);
  }

  /* ----- props (hidden by scaling their bone to ~0) ----- */
  if (!lod) buildProps(G, look, P, J);
  return G.build();
}

function buildHead(G, look, P, n, skin, skinD, hair, accent, lod) {
  const s = P.child ? P.head / 0.232 : P.s, y0 = P.chinY;
  const hd = P.head;
  const faceSlot = look.faceSlot ?? 0;
  const prof = [   // t (0 chin..1 crown), rx, rzF, rzB, cz
    [0.0, 0.03, 0.03, 0.02, 0.055], [0.06, 0.05, 0.045, 0.05, 0.045], [0.17, 0.064, 0.062, 0.075, 0.025], [0.33, 0.071, 0.085, 0.088, 0.016],
    [0.5, 0.075, 0.094, 0.098, 0.011], [0.63, 0.077, 0.096, 0.104, 0.006], [0.75, 0.075, 0.088, 0.102, 0.0], [0.86, 0.065, 0.07, 0.088, -0.004],
    [0.94, 0.045, 0.045, 0.06, -0.006], [1.0, 0.012, 0.012, 0.015, -0.006],
  ];
  const k = hd / 0.235;
  const rings = prof.map(([t, rx, rzF, rzB, cz]) => ({ y: y0 + t * hd, t, rx: rx * k * (look.sex === 'f' ? 0.96 : 1), rzF: rzF * k, rzB: rzB * k, cz: cz * k, c: [1, 1, 1], w: [['head', 1]] }));
  const faceUV = (r, a) => atlasUV({ face: faceSlot }, 0.5 + Math.max(-0.48, Math.min(0.48, a / (Math.PI * 0.95))), r.t);
  loft(G, rings, { n: n + 2, a0: -Math.PI, a1: Math.PI, cap0: false, cap1: true, uv: faceUV });
  if (lod) return;
  /* nose */
  const surfZ = (t, a = 0) => { const r = rings.reduce((A, R) => Math.abs(R.t - t) < Math.abs(A.t - t) ? R : A); return r.cz + r.rzF * Math.cos(a); };
  const nz = surfZ(0.36), ny = y0 + 0.36 * hd;
  const nw = [['head', 1]];
  const na = G.v(0, ny + 0.055 * k, surfZ(0.58) - 0.004, skin, faceUV({ t: 0.58 }, 0), nw), nb = G.v(0, ny + 0.002, nz + 0.024 * k, skinD, faceUV({ t: 0.36 }, 0), nw);
  const nl = G.v(0.016 * k, ny - 0.002, nz + 0.002, skinD, faceUV({ t: 0.36 }, 0.2), nw), nr = G.v(-0.016 * k, ny - 0.002, nz + 0.002, skinD, faceUV({ t: 0.36 }, -0.2), nw);
  const nbot = G.v(0, ny - 0.006, nz + 0.012 * k, rgb('#000', 0).map((v, i) => skinD[i] * 0.8), faceUV({ t: 0.33 }, 0), nw);
  G.tri(na, nl, nb); G.tri(na, nb, nr); G.tri(nb, nl, nbot); G.tri(nb, nbot, nr);
  /* ears */
  for (const sd of [1, -1]) cyl(G, sd * rings[4].rx * 0.96, y0 + 0.5 * hd, -0.01 * k, sd * rings[4].rx * 1.12, y0 + 0.5 * hd, -0.016 * k, 0.022 * k, 0.016 * k, skinD, 'head', 6);
  /* eyelids (blink): skin-coloured flaps that hang from the lids bone */
  for (const sd of [1, -1]) {
    const ex = sd * 0.033 * k, ey = y0 + 0.555 * hd, ez = surfZ(0.555, sd * 0.33) + 0.003;
    const lw = [['lids', 1]];
    const q = [[-0.016, 0.006], [0.016, 0.006], [0.016, -0.02], [-0.016, -0.02]].map(([u, v]) => G.v(ex + u * k, ey + v * k, ez + (v < 0 ? 0.002 : 0), skinD, WHITE_UV, lw));
    G.quad(q[3], q[2], q[1], q[0]);
  }
  /* mouth interior (opens for visemes) */
  {
    const my = y0 + 0.29 * hd, mz = surfZ(0.29) + 0.002, mw = [['mouth', 1]], c = [0.18, 0.06, 0.06];
    const q = [[-0.016, 0.004], [0.016, 0.004], [0.016, -0.004], [-0.016, -0.004]].map(([u, v]) => G.v(u * k, my + v * k, mz, c, WHITE_UV, mw));
    G.quad(q[3], q[2], q[1], q[0]);
  }
  /* hair / headwear shells (scaled copies of the skull with collapsed regions) */
  const shellOf = (scale, keep, colr, uvf, extraN = 2) => loft(G, rings.slice(1).map(r => ({ ...r, c: colr })), { n: n + extraN, a0: -Math.PI, a1: Math.PI, cap1: true, uv: uvf,
    vfn: (o, r, a) => {
      const kp = keep(r.t, a);
      const sc = kp ? scale : 0.92;
      o.x *= sc; o.z = r.cz + (o.z - r.cz) * sc; if (kp && r.t > 0.85) o.y += (scale - 1) * hd * 0.5;
    } });
  const hairStyle = look.hair || 'short';
  const head = look.head || 'none';
  const hairline = (t, a) => {           // keep hair above this line
    const ca = Math.cos(a);
    const front = hairStyle === 'long' || hairStyle === 'ponytail' || hairStyle === 'bun' ? 0.72 : 0.75;
    const lim = ca > 0 ? lerp(0.45, front, Math.pow(ca, 0.7)) : lerp(0.45, 0.12, Math.pow(-ca, 1.2));
    return t > lim;
  };
  if (hairStyle !== 'bald' && head !== 'hijab' && head !== 'scarf') {
    shellOf(hairStyle === 'curly' ? 1.09 : 1.055, (t, a) => hairline(t, a) && !(head === 'topi' || head === 'cap' || head === 'hardhat' || head === 'beret' ? t > 0.97 : false), hair);
    if (hairStyle === 'long' || hairStyle === 'ponytail') {
      const yTop = y0 + 0.8 * hd, len = hairStyle === 'long' ? 0.34 * P.s : 0.22 * P.s, w = hairStyle === 'long' ? 0.09 * k : 0.03 * k;
      const ys = [yTop, y0 + 0.3 * hd, y0 - len * 0.5, y0 - len];
      const zb = [-0.105 * k, -0.1 * k, -0.11 * P.s, -0.115 * P.s];
      const wfn = (y) => y > y0 ? [['head', 1]] : y > y0 - len * 0.6 ? [['neck', 0.6], ['chest', 0.4]] : [['chest', 1]];
      const ids = ys.map((y, i) => [-1, -0.5, 0, 0.5, 1].map(u => G.v(u * w * (i ? 1.1 : 0.9), y, zb[i] + (1 - u * u) * -0.012, hair, WHITE_UV, wfn(y))));
      for (let i = 0; i < 3; i++) for (let u = 0; u < 4; u++) G.quad(ids[i][u], ids[i + 1][u], ids[i + 1][u + 1], ids[i][u + 1]);
    }
    if (hairStyle === 'bun') cyl(G, 0, y0 + 0.78 * hd, -0.1 * k, 0, y0 + 0.86 * hd, -0.135 * k, 0.035 * k, 0.03 * k, hair, 'head', 8);
  }
  if (look.beard && look.beard !== 'none') {
    const full = look.beard === 'full', stub = look.beard === 'stubble';
    const bc = look.beardColor ? rgb(look.beardColor) : hair;
    loft(G, rings.slice(0, 6).map(r => ({ ...r, c: stub ? skinD.map((v, i) => lerp(v, bc[i], 0.35)) : bc })), { n: n + 2, a0: -Math.PI * 0.62, a1: Math.PI * 0.62, uv: null,
      vfn: (o, r, a) => {
        const lim = full ? 0.46 : stub ? 0.4 : 0.36;
        const mouthHole = Math.abs(a) < 0.32 && r.t > 0.22 && r.t < 0.33;
        const moust = look.beard === 'moustache' ? (Math.abs(a) < 0.45 && r.t > 0.3 && r.t < 0.38) : true;
        const keep = r.t <= lim && !mouthHole && moust && (look.beard === 'moustache' || Math.abs(a) < 1.75);
        const sc = keep ? (stub ? 1.01 : 1.04) : 0.9; o.x *= sc; o.z = r.cz + (o.z - r.cz) * sc;
      } });
  }
  if (look.glasses) {
    const gy = y0 + 0.555 * hd, gz = surfZ(0.555) + 0.012, c = rgb(look.glassesColor || '#1a1a1a');
    for (const sd of [1, -1]) {
      const gx = sd * 0.033 * k;
      box(G, gx, gy + 0.014 * k, gz, 0.032 * k, 0.004, 0.004, c, 'head'); box(G, gx, gy - 0.014 * k, gz, 0.032 * k, 0.004, 0.004, c, 'head');
      box(G, gx + 0.016 * k, gy, gz, 0.004, 0.028 * k, 0.004, c, 'head'); box(G, gx - 0.016 * k, gy, gz, 0.004, 0.028 * k, 0.004, c, 'head');
      box(G, sd * 0.075 * k, gy + 0.01 * k, gz - 0.045 * k, 0.003, 0.003, 0.09 * k, c, 'head');
    }
    box(G, 0, gy + 0.008 * k, gz, 0.012 * k, 0.003, 0.003, c, 'head');
  }
  if (head === 'topi') {   // Sindhi topi: embroidered mirror-work cylinder with the front arch cut-out
    const ty0 = y0 + 0.74 * hd, ty1 = y0 + 0.97 * hd, R = rings[6].rx * 1.1, RZ = rings[6].rzB * 1.06;
    const rs = [{ y: ty0, rx: R, rzF: R * 1.12, rzB: RZ, cz: rings[6].cz }, { y: ty1, rx: R * 1.0, rzF: R * 1.1, rzB: RZ, cz: rings[6].cz }].map(r => ({ ...r, c: [1, 1, 1], w: [['head', 1]] }));
    loft(G, rs, { n: n + 4, a0: -Math.PI, a1: Math.PI, cap1: true, uv: (r, a, t) => atlasUV('topi', (a / TAU + 0.5) * 3 % 1, t),
      vfn: (o, r, a) => { if (Math.abs(a) < 0.42 && r.y < ty1 - 0.001) { o.y = ty0 + (ty1 - ty0) * 0.62 * (1 - Math.abs(a) / 0.42) + (r.y - ty0) * Math.abs(a) / 0.42; } } });
  } else if (head === 'cap' || head === 'hardhat' || head === 'beret') {
    const c = rgb(look.headColor || '#12509E');
    const sc = head === 'hardhat' ? 1.13 : 1.085;
    shellOf(sc, (t) => t > (head === 'beret' ? 0.8 : 0.66), c, null, 0);
    if (head === 'cap') {   // brim
      const by_ = y0 + 0.7 * hd, bz = surfZ(0.7) - 0.01;
      const ids = []; for (let i = 0; i <= 6; i++) { const a = -0.9 + 1.8 * i / 6; ids.push([G.v(Math.sin(a) * 0.075 * k, by_, bz + Math.cos(a) * 0.012, c, WHITE_UV, [['head', 1]]), G.v(Math.sin(a) * 0.085 * k, by_ - 0.012, bz + 0.065 * k * Math.cos(a), c, WHITE_UV, [['head', 1]])]); }
      for (let i = 0; i < 6; i++) G.quad(ids[i][0], ids[i][1], ids[i + 1][1], ids[i + 1][0]);
      for (let i = 0; i < 6; i++) G.quad(ids[i + 1][0], ids[i + 1][1], ids[i][1], ids[i][0]);
    }
    if (head === 'hardhat') { const ry = y0 + 0.68 * hd; loft(G, [{ y: ry + 0.006, rx: rings[6].rx * 1.3, rzF: rings[6].rzF * 1.35, rzB: rings[6].rzB * 1.25, cz: rings[6].cz }, { y: ry, rx: rings[6].rx * 1.32, rzF: rings[6].rzF * 1.4, rzB: rings[6].rzB * 1.27, cz: rings[6].cz }].map(r => ({ ...r, c, w: [['head', 1]] })), { n: n + 2, cap0: true, cap1: true }); }
  } else if (head === 'hijab' || head === 'scarf') {
    const c = rgb(look.accent || '#2a3550');
    const loose = head === 'scarf' ? 1.07 : 1.1;
    loft(G, rings.map(r => ({ ...r, c })), { n: n + 4, a0: -Math.PI, a1: Math.PI, cap1: true,
      vfn: (o, r, a) => {
        const face = Math.abs(a) < (head === 'scarf' ? 0.95 : 0.78) && r.t > 0.05 && r.t < (head === 'scarf' ? 0.74 : 0.79);
        const sc = face ? 0.9 : loose; o.x *= sc; o.z = r.cz + (o.z - r.cz) * sc + (face ? 0 : -0.004); if (r.t > 0.85 && !face) o.y += 0.008;
      } });
    // drape over neck and shoulders
    const yN = P.chinY - 0.0, yS = P.shoulderY - 0.02, yC = lerp(P.chestY, P.shoulderY, 0.2);
    loft(G, [
      { y: yN + 0.03, rx: rings[1].rx * 1.15, rzF: rings[1].rzF * 1.2, rzB: rings[2].rzB * 1.15, cz: rings[1].cz * 0.5 },
      { y: yS + 0.02, rx: 0.11 * P.s, rzF: 0.1 * P.s, rzB: 0.1 * P.s },
      { y: yC, rx: P.shoulderX * 0.95, rzF: 0.125 * P.s, rzB: 0.115 * P.s },
    ].map(r => ({ ...r, c, w: (x, y) => y > P.chinY ? [['head', 0.7], ['neck', 0.3]] : y > yS ? [['neck', 0.6], ['chest', 0.4]] : [['chest', 1]] })), { n: n + 2 });
  }
}

function buildProps(G, look, P, J) {
  const R = J.handR, Lh = J.handL, s = P.s;
  const yH = P.wristY - P.handLen * 0.55;
  const rx = R[0] + 0.012, lx = Lh[0] - 0.012;
  // phone (right hand, screen facing the palm side)
  box(G, rx, yH, 0.025, 0.012, 0.14 * s, 0.07 * s, rgb('#111317'), 'pPhone');
  // cup (VIBE takeaway cup) held upright
  cyl(G, rx + 0.0, yH - 0.06, 0.035, rx + 0.0, yH + 0.06, 0.035, 0.03, 0.04, rgb('#f2efe9'), 'pCup', 8);
  cyl(G, rx, yH + 0.06, 0.035, rx, yH + 0.072, 0.035, 0.041, 0.038, rgb('#1b1b1d'), 'pCup', 8);
  // tray (runner): flat on the palm
  box(G, rx, yH - 0.03, 0.08, 0.3, 0.012, 0.22, rgb('#202022'), 'pTray');
  // paper bag (left hand), kraft with dark band
  box(G, lx, yH - 0.17, 0.0, 0.11, 0.24, 0.2, rgb('#b48a5a'), 'pBag');
  box(G, lx, yH - 0.07, 0.0, 0.112, 0.04, 0.202, rgb('#0e0e10'), 'pBag');
  // tablet (left hand)
  box(G, lx + 0.01, yH - 0.06, 0.06, 0.012, 0.26 * s, 0.19 * s, rgb('#16181c'), 'pTablet');
  // clipboard
  box(G, lx + 0.01, yH - 0.08, 0.05, 0.01, 0.3, 0.22, rgb('#8a6a3f'), 'pClip');
  box(G, lx + 0.016, yH - 0.09, 0.05, 0.004, 0.26, 0.2, rgb('#f4f4f0'), 'pClip');
  // walking stick to the ground
  cyl(G, rx, yH + 0.03, 0.02, rx - 0.02, 0.0, 0.07, 0.012, 0.011, rgb('#6b4a2c'), 'pStick', 6);
  // broom / mop: shaft along the hand, head on the floor ahead
  cyl(G, rx, yH + 0.25, 0.0, rx - 0.02, 0.02, 0.32, 0.013, 0.013, rgb('#2a6fb0'), 'pBroom', 6);
  box(G, rx - 0.02, 0.03, 0.34, 0.34, 0.05, 0.08, rgb('#e0b030'), 'pBroom');
  // wrench
  box(G, rx, yH - 0.07, 0.03, 0.012, 0.2, 0.025, rgb('#a9afb5'), 'pWrench');
  box(G, rx, yH - 0.18, 0.03, 0.014, 0.035, 0.05, rgb('#a9afb5'), 'pWrench');
  // nozzle (only used when the forecourt module provides none)
  box(G, rx, yH - 0.02, 0.03, 0.04, 0.12, 0.05, rgb('#00A65A'), 'pNozzle');
  cyl(G, rx, yH - 0.06, 0.06, rx, yH - 0.2, 0.17, 0.012, 0.01, rgb('#c0c4c8'), 'pNozzle', 6);
  // umbrella: shaft continues the hand, canopy at the end (opens "up" when the forearm is raised)
  const ul = 0.8, uy = yH - ul;
  cyl(G, rx, yH + 0.05, 0.02, rx, uy, 0.02, 0.008, 0.008, rgb('#2b2b2b'), 'pUmbrella', 5);
  const uc = rgb(look.umbrella || '#1b2a44');
  const ribs = 10, rr = 0.52;
  const tip = G.v(rx, uy - 0.03, 0.02, uc, WHITE_UV, [['pUmbrella', 1]]);
  const rim = []; for (let i = 0; i < ribs; i++) { const a = i / ribs * TAU; rim.push(G.v(rx + Math.cos(a) * rr, uy + 0.2, 0.02 + Math.sin(a) * rr, i % 2 ? uc : uc.map(v => v * 0.8), WHITE_UV, [['pUmbrella', 1]])); }
  for (let i = 0; i < ribs; i++) { G.tri(tip, rim[i], rim[(i + 1) % ribs]); G.tri(tip, rim[(i + 1) % ribs], rim[i]); }
}

/* bones for one character */
export function createSkeleton(J) {
  const bones = {}; const list = [];
  for (const name of BONES) {
    const b = new THREE.Bone(); b.name = name; bones[name] = b; list.push(b);
  }
  for (const name of BONES) {
    const b = bones[name], w = J[name] || [0, 0, 0];
    const pn = PARENT[name];
    if (pn) { const pw = J[pn] || [0, 0, 0]; b.position.set(w[0] - pw[0], w[1] - pw[1], w[2] - pw[2]); bones[pn].add(b); }
    else b.position.set(w[0], w[1], w[2]);
  }
  return { bones, list, root: bones.root };
}
