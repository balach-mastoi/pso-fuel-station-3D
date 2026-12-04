/* PSO Bagh structures. Each builder adds static geometry to the kit K
   (merged per material) and returns positions of things that glow, collide or
   are interactive. Units: metres. */
import * as THREE from 'three';
import { G } from './kit.js';

const PI = Math.PI;
export const COL = {
  bougain: [0xd4237a, 0xe03590, 0xb81c6a, 0xf04aa0], kachnar: [0xc77bc0, 0xe2a6d8, 0xa75aa8], leaf: [0x3d6b2a, 0x4c7d32, 0x335c24, 0x5a8a3a],
  white: 0xf2efe8, cream: 0xe9dfc8, red: 0xc0392b, yellow: 0xe8b72c, blue: 0x2a66b0, green: 0x2f8a4c, orange: 0xe07a2a, rope: 0xb89a6a,
};

/* foliage clump: a few squashed spheres + flower dots, colours from lists */
export function bush(K, rng, x, y, z, r, flowers = COL.bougain, density = 1) {
  const n = 3 + Math.floor(rng() * 3);
  for (let i = 0; i < n; i++) {
    const a = rng() * PI * 2, d = r * 0.45 * rng();
    K.add(G.sph(r * (0.55 + rng() * 0.3), 8, 6), 'pkLeaf', x + Math.cos(a) * d, y + r * 0.35 + rng() * r * 0.3, z + Math.sin(a) * d, 0, rng() * 6, 0, 1, 0.8, 1, COL.leaf[Math.floor(rng() * 4)]);
  }
  if (flowers) {
    const m = Math.floor(10 * density * r + 4);
    for (let i = 0; i < m; i++) {
      const a = rng() * PI * 2, e = rng() * 1.2;
      K.add(G.sph(0.06 + rng() * 0.06, 4, 3), 'pkLeaf', x + Math.cos(a) * r * 0.8 * Math.cos(e), y + r * 0.45 + Math.sin(e) * r * 0.6, z + Math.sin(a) * r * 0.8 * Math.cos(e), 0, 0, 0, 1, 1, 1, flowers[Math.floor(rng() * flowers.length)]);
    }
  }
}

/* stone arch with bougainvillea: posts + semicircular top, flowers spilling over it */
export function stoneArch(K, rng, x, z, ry, w = 3.0, h = 2.6) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const P = (lx, y, lz) => [x + lx * c + lz * s, y, z - lx * s + lz * c];
  for (const sd of [-1, 1]) {
    const [px, , pz] = P(sd * w / 2, 0, 0);
    K.add(G.boxB(0.5, h, 0.5), 'pkStone', px, 0, pz, 0, ry, 0);
    K.add(G.boxB(0.64, 0.2, 0.64), 'pkStone', px, 0, pz, 0, ry, 0, 1, 1, 1, 0xd8c8a8);
    K.add(G.box(0.62, 0.12, 0.62), 'pkStone', px, h, pz, 0, ry, 0, 1, 1, 1, 0xd8c8a8);
  }
  const arc = G.torus(w / 2, 0.24, 6, 18, PI); arc.scale(1, 0.75, 1.6);
  K.add(arc, 'pkStone', x, h, z, 0, ry, 0);
  for (let i = 0; i <= 12; i++) {
    const a = i / 12 * PI; const [fx, , fz] = P(Math.cos(a) * w / 2, 0, (rng() - 0.5) * 0.3);
    const fy = h + Math.sin(a) * w / 2 * 0.75 + 0.15;
    bush(K, rng, fx, fy - 0.35, fz, 0.38 + rng() * 0.22, COL.bougain, 1.6);
  }
  for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) { const [fx, , fz] = P(sd * (w / 2 + 0.1), 0, 0.35); bush(K, rng, fx, k * 0.6, fz, 0.32, COL.bougain, 1.2); }
}

/* the flowering tunnel: hoops along a path axis (x from xa to xb at z), kachnar + bougainvillea */
export function tunnel(K, rng, xa, xb, z, w = 3.4, h = 2.8) {
  const n = Math.round((xb - xa) / 1.6);
  for (let i = 0; i <= n; i++) {
    const x = xa + (xb - xa) * i / n;
    const hoop = G.torus(w / 2, 0.035, 5, 20, PI); hoop.scale(1, h / (w / 2) * 0.6, 1);
    K.add(hoop, 'pkMetal', x, h * 0.4, z, 0, PI / 2, 0);
    for (const sd of [-1, 1]) K.add(G.cylB(0.035, 0.035, h * 0.4, 5), 'pkMetal', x, 0, z + sd * w / 2);
    for (let k = 0; k < 9; k++) {
      const a = k / 8 * PI; const fz = z + Math.cos(a) * w / 2, fy = h * 0.4 + Math.sin(a) * h * 0.6;
      bush(K, rng, x + (rng() - 0.5) * 1.2, fy - 0.3, fz, 0.34 + rng() * 0.18, (i + k) % 3 ? COL.kachnar : COL.bougain, 1.4);
    }
  }
  for (const sd of [-1, 1]) K.add(G.box(xb - xa, 0.05, 0.05), 'pkMetal', (xa + xb) / 2, h, z + sd * w * 0.3);
}

/* Hala-tile bench: tiled seat and back on sandstone ends */
export function bench(K, x, z, ry) {
  const c = Math.cos(ry), s = Math.sin(ry);
  for (const sd of [-0.85, 0.85]) K.add(G.boxB(0.14, 0.44, 0.5), 'pkStone', x + sd * c, 0, z - sd * s, 0, ry, 0);
  K.add(G.box(1.95, 0.08, 0.5), 'pkTile', x, 0.47, z, 0, ry, 0);
  K.add(G.box(1.95, 0.08, 0.06), 'pkStone', x + 0.25 * s, 0.47, z + 0.25 * c, 0, ry, 0, 1, 1, 1, 0xd8c8a8);
  K.add(G.box(1.95, 0.42, 0.07), 'pkTile', x + 0.27 * s, 0.76, z + 0.27 * c, -0.12, ry, 0);
  K.add(G.box(2.0, 0.06, 0.12), 'pkStone', x + 0.29 * s, 0.99, z + 0.29 * c, 0, ry, 0, 1, 1, 1, 0xd8c8a8);
  return { x, y: 0.51, z, ry };
}

/* mushroom lamp: pale stem, glowing spotted cap (a fantasy-garden nightlight) */
export function mushroomLamp(K, rng, x, z, sc = 1) {
  const h = (0.35 + rng() * 0.35) * sc, r = (0.16 + rng() * 0.12) * sc;
  K.add(G.cylB(r * 0.35, r * 0.5, h, 8), 'pkPaint', x, 0, z, 0, 0, 0, 1, 1, 1, 0xeee4d0);
  const cap = new THREE.SphereGeometry(r, 12, 6, 0, PI * 2, 0, PI / 2); cap.scale(1, 0.62, 1);
  const tint = [0xffb060, 0x9ff0d0, 0xffd27a, 0xd9a0ff][Math.floor(rng() * 4)];
  K.add(cap, 'pkGlow', x, h - 0.01, z, 0, 0, 0, 1, 1, 1, tint);
  K.add(new THREE.CircleGeometry(r, 12).rotateX(PI / 2), 'pkGlow', x, h - 0.005, z, 0, 0, 0, 1, 1, 1, tint);
  for (let i = 0; i < 4; i++) { const a = rng() * PI * 2, e = 0.3 + rng() * 0.8; K.add(G.sph(r * 0.13, 5, 4), 'pkPaint', x + Math.cos(a) * Math.cos(e) * r, h + Math.sin(e) * r * 0.6, z + Math.sin(a) * Math.cos(e) * r, 0, 0, 0, 1, 0.5, 1, 0xfff6e8); }
  return { x, y: h, z, tint };
}

/* garden lantern post (gate and paths) */
export function lanternPost(K, x, z, h = 2.6) {
  K.add(G.cylB(0.06, 0.08, h, 8), 'pkMetal', x, 0, z);
  K.add(G.cylB(0.18, 0.22, 0.12, 8), 'pkStone', x, 0, z);
  K.add(G.box(0.26, 0.36, 0.26), 'pkGlow', x, h + 0.2, z, 0, 0, 0, 1, 1, 1, 0xffc070);
  K.add(G.cone(0.26, 0.2, 4), 'pkMetal', x, h + 0.48, z, 0, PI / 4, 0);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.add(G.box(0.025, 0.4, 0.025), 'pkMetal', x + a * 0.13, h + 0.2, z + b * 0.13);
}

/* the entrance gate from the parking: two lantern-topped pillars and a lintel with a carved band */
export function gate(K, rng, x, z) {
  for (const sd of [-1, 1]) {
    K.add(G.boxB(0.8, 3.2, 0.8), 'pkStone', x + sd * 2.3, 0, z);
    K.add(G.box(0.62, 0.62, 0.05), 'pkTile', x + sd * 2.3, 2.0, z - 0.42);
    K.add(G.box(0.62, 0.62, 0.05), 'pkTile', x + sd * 2.3, 2.0, z + 0.42);
    K.add(G.box(0.95, 0.15, 0.95), 'pkStone', x + sd * 2.3, 3.25, z, 0, 0, 0, 1, 1, 1, 0xd8c8a8);
    K.add(G.box(0.34, 0.44, 0.34), 'pkGlow', x + sd * 2.3, 3.56, z, 0, 0, 0, 1, 1, 1, 0xffc070);
    K.add(G.cone(0.34, 0.3, 4), 'pkMetal', x + sd * 2.3, 3.93, z, 0, PI / 4, 0);
    bush(K, rng, x + sd * 3.3, 0, z + 0.9, 0.7, COL.bougain);
  }
  const arc = G.torus(2.3, 0.18, 6, 20, PI); arc.scale(1, 0.4, 2.2);
  K.add(arc, 'pkStone', x, 3.2, z);
}

/* sundial on a plinth, gnomon angle = latitude 25.4° (Hyderabad), pointing true north (−Z) */
export function sundial(K, x, z) {
  K.add(G.cylB(0.9, 1.0, 0.18, 20), 'pkStone', x, 0, z, 0, 0, 0, 1, 1, 1, 0xd8c8a8);
  K.add(G.cylB(0.28, 0.36, 0.85, 12), 'pkStone', x, 0.18, z);
  K.add(G.cylB(0.5, 0.45, 0.06, 24), 'pkTile', x, 1.03, z);
  for (let h = 0; h < 12; h++) { const a = (h - 6) / 12 * PI; K.add(G.box(0.02, 0.012, 0.09), 'pkMetal', x + Math.sin(a) * 0.4, 1.095, z - Math.cos(a) * 0.4, 0, -a, 0, 1, 1, 1, 0xb08a3a); }
  const gn = new THREE.Shape(); gn.moveTo(0, 0); gn.lineTo(0.42, 0); gn.lineTo(0, 0.42 * Math.tan(25.4 * PI / 180)); gn.closePath();
  const g = new THREE.ExtrudeGeometry(gn, { depth: 0.012, bevelEnabled: false }); g.translate(-0.21, 0, -0.006); g.rotateY(PI / 2);
  K.add(g, 'pkMetal', x, 1.09, z, 0, 0, 0, 1, 1, 1, 0xc89a40);
}

/* playground on soft rubber flooring */
export function playground(K, rng, Z) {
  const cx = (Z.x0 + Z.x1) / 2, cz = (Z.z0 + Z.z1) / 2, w = Z.x1 - Z.x0, d = Z.z1 - Z.z0;
  const floor = new THREE.PlaneGeometry(w, d).rotateX(-PI / 2); { const uv = floor.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 4, uv.getY(i) * d / 4); }
  K.add(floor, 'pkRubber', cx, 0.035, cz);
  for (const [ax, az, bx, bz] of [[Z.x0, Z.z0, Z.x1, Z.z0], [Z.x0, Z.z1, Z.x1, Z.z1], [Z.x0, Z.z0, Z.x0, Z.z1], [Z.x1, Z.z0, Z.x1, Z.z1]])
    K.add(G.box(Math.abs(bx - ax) + 0.2, 0.12, Math.abs(bz - az) + 0.2), 'pkPaint', (ax + bx) / 2, 0.06, (az + bz) / 2, 0, 0, 0, Math.abs(bx - ax) > 0 ? 1 : 0.0001 + 0.15 / (0.2), 1, Math.abs(bz - az) > 0 ? 1 : 0.75, 0x3a6a2a);
  /* swings: A-frame with two seats */
  const sx = Z.x0 + 3.2, sz = Z.z0 + 2.2;
  for (const sd of [-1, 1]) for (const lean of [-1, 1]) K.add(G.cyl(0.05, 0.05, 2.5, 6), 'pkPaint', sx + sd * 1.6, 1.18, sz + lean * 0.45, lean * 0.36, 0, 0, 1, 1, 1, COL.blue);
  K.add(G.cyl(0.055, 0.055, 3.3, 8), 'pkPaint', sx, 2.35, sz, 0, 0, PI / 2, 1, 1, 1, COL.yellow);
  const swings = [];
  for (const o of [-0.7, 0.7]) swings.push({ x: sx + o, y: 2.33, z: sz });
  /* slide with ladder and platform */
  const px = Z.x1 - 3.2, pz = Z.z0 + 2.4;
  for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) K.add(G.cylB(0.05, 0.05, 2.4, 6), 'pkPaint', px + a, 0, pz + b, 0, 0, 0, 1, 1, 1, COL.red);
  K.add(G.box(1.1, 0.08, 1.1), 'pkWood', px, 1.4, pz);
  const roof = G.cone(0.85, 0.7, 4); K.add(roof, 'pkPaint', px, 2.75, pz, 0, PI / 4, 0, 1, 1, 1, COL.yellow);
  for (let i = 0; i < 5; i++) K.add(G.box(0.6, 0.04, 0.08), 'pkPaint', px - 0.9, 0.25 + i * 0.27, pz, 0, 0, 0, 1, 1, 1, COL.white);
  for (const sd of [-0.3, 0.3]) K.add(G.box(0.05, 1.6, 0.05), 'pkPaint', px - 0.9, 0.7, pz + sd, 0, 0, 0.22, 1, 1, 1, COL.green);
  const slideLen = 3.0, ang = Math.atan2(1.4, 2.6);
  K.add(G.box(0.62, 0.04, slideLen), 'pkPaint', px, 0.72, pz + 0.55 + 1.3, ang, 0, 0, 1, 1, 1, COL.orange);
  for (const sd of [-0.31, 0.31]) K.add(G.box(0.04, 0.18, slideLen), 'pkPaint', px + sd, 0.8, pz + 0.55 + 1.3, ang, 0, 0, 1, 1, 1, COL.orange);
  /* see-saw */
  const qx = cx + 0.5, qz = Z.z1 - 1.6;
  K.add(G.boxB(0.3, 0.45, 0.3), 'pkPaint', qx, 0, qz, 0, 0, 0, 1, 1, 1, COL.green);
  K.add(G.box(3.2, 0.07, 0.3), 'pkWood', qx, 0.5, qz, 0, 0, 0.14);
  for (const sd of [-1.4, 1.4]) { K.add(G.box(0.05, 0.25, 0.32), 'pkPaint', qx + sd, 0.62 + sd * 0.14, qz, 0, 0, 0.14, 1, 1, 1, COL.red); }
  /* springy rider + sandpit */
  K.add(G.cylB(0.08, 0.08, 0.4, 8), 'pkMetal', cx - 1.8, 0, Z.z1 - 2);
  K.add(G.sph(0.32, 10, 8), 'pkPaint', cx - 1.8, 0.65, Z.z1 - 2, 0, 0, 0, 1.4, 0.8, 0.7, COL.yellow);
  K.add(G.cylB(1.2, 1.2, 0.2, 18), 'pkWood', cx - 1.0, 0, cz + 0.3);
  K.add(G.cylB(1.1, 1.1, 0.21, 18), 'pkDirt', cx - 1.0, 0, cz + 0.3, 0, 0, 0, 1, 1, 1, 0xe8d5a0);
  return { swings, slide: { x: px, z: pz }, seesaw: { x: qx, z: qz } };
}

/* timber deck over the lake edge with rails and a covered seat */
export function deck(K, Z) {
  const cx = (Z.x0 + Z.x1) / 2, w = Z.x1 - Z.x0, d = Z.z1 - Z.z0, cz = (Z.z0 + Z.z1) / 2;
  for (let i = 0; i < Math.round(w / 0.16); i++) K.add(G.box(0.15, 0.06, d), 'pkWood', Z.x0 + 0.08 + i * 0.16, Z.top - 0.03, cz, 0, 0, 0, 1, 1, 1, i % 3 ? 0xffffff : 0xe8d8c8);
  for (let i = 0; i <= 5; i++) for (const zz of [Z.z0 + 0.3, Z.z1 - 0.15]) K.add(G.cylB(0.09, 0.09, 1.7, 8), 'pkWood', Z.x0 + i * w / 5, -1.2, zz, 0, 0, 0, 1, 1, 1, 0x8a7a6a);
  for (const zz of [Z.z1 - 0.05]) { K.add(G.box(w, 0.07, 0.08), 'pkWood', cx, Z.top + 0.95, zz); K.add(G.box(w, 0.05, 0.05), 'pkWood', cx, Z.top + 0.5, zz); for (let i = 0; i <= 10; i++) K.add(G.boxB(0.07, 0.95, 0.07), 'pkWood', Z.x0 + i * w / 10, Z.top, zz); }
  for (const xx of [Z.x0 + 0.05, Z.x1 - 0.05]) { K.add(G.box(0.08, 0.07, d), 'pkWood', xx, Z.top + 0.95, cz); for (let i = 0; i <= 3; i++) K.add(G.boxB(0.07, 0.95, 0.07), 'pkWood', xx, Z.top, Z.z0 + i * d / 3); }
  /* a little roofed bay at the east end */
  const rx = Z.x1 - 1.6;
  for (const [a, b] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) K.add(G.cylB(0.07, 0.07, 2.4, 8), 'pkWood', rx + a * 0.9, Z.top, cz + b * 0.9);
  K.add(G.cone(1.75, 0.9, 4), 'pkThatch', rx, Z.top + 2.85, cz, 0, PI / 4, 0);
  return { cx, cz };
}

/* stone arch bridge across the stream */
export function bridge(K, B) {
  const c = Math.cos(B.ang), s = Math.sin(B.ang);   // along-bridge direction (sin, cos) in (x,z)
  const n = 14;
  for (let i = 0; i < n; i++) {
    const t0 = i / n - 0.5, t1 = (i + 1) / n - 0.5, tm = (t0 + t1) / 2;
    const y = (u) => 0.55 * Math.cos(u * PI) + 0.05;
    const l = tm * B.len, yy = y(tm), slope = Math.atan2(y(t1) - y(t0), (t1 - t0) * B.len);
    const x = B.x + s * l, z = B.z + c * l;
    K.add(G.box(B.w, 0.22, B.len / n + 0.03), 'pkStone', x, yy - 0.08, z, -slope, B.ang, 0, 1, 1, 1, 0xd0bfa0);
    for (const sd of [-1, 1]) K.add(G.box(0.22, 0.45, B.len / n + 0.03), 'pkStone', x + c * sd * (B.w / 2 + 0.05), yy + 0.18, z - s * sd * (B.w / 2 + 0.05), -slope, B.ang, 0);
  }
  /* the arch ring underneath */
  const ring = G.torus(1.3, 0.2, 6, 16, PI); ring.rotateY(PI / 2); ring.scale(1, 0.55, 1);
  for (const sd of [-1, 1]) K.add(ring.clone(), 'pkStone', B.x + c * sd * (B.w / 2), -0.15, B.z - s * sd * (B.w / 2), 0, B.ang, 0);
  for (const e of [-0.5, 0.5]) for (const sd of [-1, 1]) {
    const x = B.x + s * e * B.len + c * sd * (B.w / 2 + 0.05), z = B.z + c * e * B.len - s * sd * (B.w / 2 + 0.05);
    K.add(G.boxB(0.34, 0.85, 0.34), 'pkStone', x, 0, z, 0, B.ang, 0, 1, 1, 1, 0xd8c8a8);
    K.add(G.sph(0.17, 8, 6), 'pkStone', x, 0.95, z);
  }
  return { y: (u) => 0.55 * Math.cos(u * PI) + 0.12 };
}

/* treehouse platform around a banyan trunk */
export function treehouse(K, rng, x, z, trunkR = 1.1, hasTree = true) {
  const y = 3.2;
  if (!hasTree) {   // our own sturdy trunk + aerial roots if no banyan has been planted here
    K.add(G.cylB(trunkR * 0.9, trunkR * 1.2, y + 2.4, 12), 'pkWood', x, 0, z, 0, 0, 0, 1, 1, 1, 0x6a5040);
    for (let i = 0; i < 10; i++) { const a = rng() * PI * 2, r = trunkR + 1.2 + rng() * 3; K.add(G.cylB(0.06 + rng() * 0.05, 0.08, y + 1.6 + rng() * 1.2, 5), 'pkWood', x + Math.cos(a) * r, 0, z + Math.sin(a) * r, 0, 0, 0, 1, 1, 1, 0x7a6050); }
    for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; bush(K, rng, x + Math.cos(a) * 4.2, y + 2.2 + rng(), z + Math.sin(a) * 4.2, 2.0 + rng() * 0.8, null); }
    bush(K, rng, x, y + 3.6, z, 3.0, null);
  }
  const R = trunkR + 1.9;
  const plat = G.cyl(R, R, 0.16, 16); plat.translate(0, y, 0);
  K.add(plat, 'pkWood', x, 0, z);
  for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; K.add(G.boxB(0.07, 0.9, 0.07), 'pkWood', x + Math.cos(a) * (R - 0.05), y + 0.08, z + Math.sin(a) * (R - 0.05)); }
  const rail = G.torus(R - 0.05, 0.04, 4, 32); rail.rotateX(PI / 2); K.add(rail, 'pkWood', x, y + 0.98, z);
  for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2 + 0.4; K.add(G.cyl(0.09, 0.09, 3.9, 6), 'pkWood', x + Math.cos(a) * (R - 0.4), y / 2 - 0.2, z + Math.sin(a) * (R - 0.4), Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12); }
  /* little hut on the platform */
  const hx = x + R * 0.45, hz = z - R * 0.3;
  K.add(G.boxB(1.6, 1.5, 1.4), 'pkWood', hx, y + 0.08, hz, 0, 0.4, 0, 1, 1, 1, 0xd8b890);
  K.add(G.cone(1.35, 0.9, 4), 'pkThatch', hx, y + 2.05, hz, 0, 0.4 + PI / 4, 0);
  K.add(G.box(0.5, 0.5, 0.04), 'pkGlow', hx + Math.sin(0.4) * 0.72, y + 0.95, hz + Math.cos(0.4) * 0.72, 0, 0.4, 0, 1, 1, 1, 0xffb060);
  /* ladder down to the path */
  const lx = x - R - 0.2, lz = z;
  for (const sd of [-0.25, 0.25]) K.add(G.cyl(0.04, 0.04, y + 0.5, 6), 'pkWood', lx - 0.25, y / 2, lz + sd, 0, 0, -0.15);
  for (let i = 0; i < 10; i++) K.add(G.cyl(0.025, 0.025, 0.5, 5), 'pkWood', lx - 0.25 + (i / 10 - 0.5) * (y + 0.5) * 0.15 * -1, 0.2 + i * 0.33, lz, PI / 2, 0, 0);
  return { y, R };
}

/* stable shelter + trough + mounting block + hay */
export function stable(K, rng, x, z) {
  for (const [a, b] of [[-2.4, -1.2], [2.4, -1.2], [-2.4, 1.2], [2.4, 1.2]]) K.add(G.boxB(0.18, 2.7, 0.18), 'pkWood', x + a, 0, z + b);
  K.add(G.box(5.4, 0.12, 3.2), 'pkThatch', x, 2.75, z, 0.08, 0, 0);
  K.add(G.boxB(4.8, 1.3, 0.08), 'pkWood', x, 0, z + 1.2, 0, 0, 0, 1, 1, 1, 0xc8a070);
  K.add(G.boxB(1.4, 0.42, 0.5), 'pkStone', x + 3.4, 0, z - 0.6);
  K.add(G.boxB(0.9, 0.22, 0.5), 'pkStone', x + 3.4, 0.42, z - 0.6);
  K.add(G.boxB(1.6, 0.5, 0.5), 'pkMetal', x - 1.0, 0, z - 1.6, 0, 0, 0, 1, 1, 1, 0x7a8288);
  for (let i = 0; i < 3; i++) K.add(G.boxB(1.0, 0.45, 0.5), 'pkThatch', x + 1.2 - i * 0.2, i * 0.45, z + 0.6, 0, i * 0.3, 0, 1, 1, 1, 0xe8d090);
}

/* fence between two points: posts + rails (kind: 'rail' | 'mesh' | 'picket' | 'white') */
export function fence(K, ax, az, bx, bz, kind = 'rail', h = 1.2, gaps = []) {
  const L = Math.hypot(bx - ax, bz - az), ry = Math.atan2(bx - ax, bz - az), n = Math.max(1, Math.round(L / 2.2));
  const mat = kind === 'white' ? 'pkPaint' : 'pkWood', col = kind === 'white' ? 0xf4f2ec : 0xffffff;
  const inGap = (t) => gaps.some(([g0, g1]) => t >= g0 && t <= g1);
  for (let i = 0; i <= n; i++) { const t = i / n; if (inGap(t) && i > 0 && i < n) continue; K.add(G.boxB(0.1, h + 0.1, 0.1), mat, ax + (bx - ax) * t, 0, az + (bz - az) * t, 0, ry, 0, 1, 1, 1, col); }
  const seg = (t0, t1) => {
    const mx = ax + (bx - ax) * (t0 + t1) / 2, mz = az + (bz - az) * (t0 + t1) / 2, l = L * (t1 - t0);
    if (kind === 'mesh') { const p = new THREE.PlaneGeometry(l, h); const uv = p.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * l / 0.8, uv.getY(i) * h / 0.8); K.add(p, 'pkNet', mx, h / 2, mz, 0, ry + PI / 2, 0); }
    if (kind === 'picket') for (let k = 0; k < l / 0.16; k++) { const tt = t0 + (t1 - t0) * k / (l / 0.16); K.add(G.boxB(0.07, h * 0.85, 0.025), 'pkPaint', ax + (bx - ax) * tt, 0, az + (bz - az) * tt, 0, ry, 0, 1, 1, 1, 0xf0ead8); }
    for (const yy of kind === 'picket' ? [h * 0.3, h * 0.7] : kind === 'mesh' ? [h] : [h * 0.45, h * 0.95]) K.add(G.box(0.06, 0.08, l), mat, mx, yy, mz, 0, ry, 0, 1, 1, 1, col);
  };
  let t0 = 0; const sorted = gaps.slice().sort((a, b) => a[0] - b[0]);
  for (const [g0, g1] of sorted) { if (g0 > t0) seg(t0, g0); t0 = g1; }
  if (t0 < 1) seg(t0, 1);
}

/* thatched open shelter on four posts */
export function shelter(K, x, z, w = 4, d = 3, h = 2.4) {
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.add(G.boxB(0.16, h, 0.16), 'pkWood', x + a * w / 2, 0, z + b * d / 2);
  const roof = G.cone(Math.hypot(w, d) / 2 + 0.5, 1.2, 4); roof.rotateY(PI / 4); roof.scale(w / Math.hypot(w, d) * 1.414, 1, d / Math.hypot(w, d) * 1.414);
  K.add(roof, 'pkThatch', x, h + 0.6, z);
}

export function bin(K, x, z) {
  K.add(G.cylB(0.24, 0.21, 0.85, 12), 'pkPaint', x, 0, z, 0, 0, 0, 1, 1, 1, 0x1d6a3a);
  K.add(G.cylB(0.26, 0.26, 0.05, 12), 'pkMetal', x, 0.85, z);
}

export function infoSign(K, signs, id, x, z, ry, w = 1.6) {
  const i = signs.index(id); if (i < 0) return;
  const c = Math.cos(ry), s = Math.sin(ry), hgt = w * 400 / 1024;
  for (const sd of [-1, 1]) K.add(G.boxB(0.08, 1.0 + hgt, 0.08), 'pkWood', x + sd * (w / 2 + 0.06) * c, 0, z - sd * (w / 2 + 0.06) * s);
  K.add(G.box(w + 0.1, hgt + 0.1, 0.05), 'pkWood', x, 1.0 + hgt / 2, z, 0, ry, 0, 1, 1, 1, 0x6a4a2a);
  K.add(G.cone((w + 0.4) * 0.72, 0.3, 4), 'pkThatch', x, 1.2 + hgt + 0.05, z, 0, ry + PI / 4, 0, 1, 1, 0.3);
  K.add(signs.geo(i, w), signs.material, x + s * 0.03, 1.0 + hgt / 2, z + c * 0.03, 0, ry, 0);
  K.add(signs.geo(i, w), signs.material, x - s * 0.03, 1.0 + hgt / 2, z - c * 0.03, 0, ry + PI, 0);
}
