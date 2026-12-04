/* Reusable furniture & fixtures, all batched through a kit (K). */
import * as THREE from 'three';

export function plant(K, M, x, y, z, s = 1, kind = 0) {
  K.cyl(M.pot, x, y + 0.22 * s, z, 0.2 * s, 0.44 * s, 12, 0, 0, 0, 1.15);
  K.cyl(M.soil, x, y + 0.43 * s, z, 0.21 * s, 0.02, 10);
  if (kind === 0) { // leafy (ficus)
    K.cyl(M.woodDark, x, y + 0.8 * s, z, 0.025 * s, 0.8 * s, 6);
    for (let i = 0; i < 6; i++) { const a = i * 1.05, r = 0.18 * s; K.sph(M.leaf, x + Math.cos(a) * r, y + (1.05 + (i % 3) * 0.18) * s, z + Math.sin(a) * r, 0.24 * s, 0.85); }
    K.sph(M.leaf, x, y + 1.45 * s, z, 0.26 * s);
  } else { // snake plant / palm blades
    for (let i = 0; i < 9; i++) { const a = i * 0.7; K.box(M.leaf, x + Math.cos(a) * 0.06 * s, y + 0.75 * s, z + Math.sin(a) * 0.06 * s, 0.07 * s, 0.7 * s, 0.01, a, Math.cos(a) * 0.18, Math.sin(a) * 0.18); }
  }
}
export function chair(K, M, x, y, z, ry = 0, seat = M.fabric, frame = M.gun) {
  const c = Math.cos(ry), s = Math.sin(ry), at = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c];
  for (const [dx, dz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) { const [px, pz] = at(dx, dz); K.box(frame, px, y + 0.23, pz, 0.03, 0.46, 0.03); }
  K.box(seat, x, y + 0.48, z, 0.46, 0.06, 0.46, ry);
  const [bx, bz] = at(0, 0.21); K.box(seat, bx, y + 0.78, bz, 0.44, 0.5, 0.05, ry);
}
export function stool(K, M, x, y, z, h = 0.75, top = M.woodDark) {
  K.post(M.gun, x, y, z, 0.025, h); K.cyl(M.gun, x, y + 0.01, z, 0.2, 0.02, 14); K.cyl(top, x, y + h, z, 0.18, 0.05, 14); K.torus(M.gun, x, y + h * 0.35, z, 0.15, 0.012, Math.PI / 2);
}
export function table(K, M, x, y, z, w = 0.8, d = 0.8, h = 0.75, top = M.wood, round = false) {
  if (round) K.cyl(top, x, y + h, z, w / 2, 0.04, 20); else K.box(top, x, y + h, z, w, 0.04, d);
  K.post(M.gun, x, y, z, 0.04, h - 0.02); K.cyl(M.gun, x, y + 0.01, z, 0.25, 0.02, 14);
}
export function sofa(K, M, x, y, z, w = 1.8, ry = 0, fab = M.fabric) {
  const c = Math.cos(ry), s = Math.sin(ry), at = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c];
  K.box(fab, x, y + 0.22, z, w, 0.3, 0.8, ry);
  let [px, pz] = at(0, 0.32); K.box(fab, px, y + 0.6, pz, w, 0.55, 0.18, ry);
  for (const sx of [-1, 1]) { [px, pz] = at(sx * (w / 2 - 0.08), 0); K.box(fab, px, y + 0.42, pz, 0.16, 0.42, 0.8, ry); }
  for (let i = 0; i < Math.round(w / 0.7); i++) { [px, pz] = at(-w / 2 + 0.35 + i * 0.7 + (w - Math.round(w / 0.7) * 0.7) / 2, -0.05); K.box(fab, px, y + 0.42, pz, 0.62, 0.12, 0.6, ry); }
  K.box(M.gun, x, y + 0.04, z, w - 0.1, 0.08, 0.7, ry);
}
/* emissive ceiling panel grid */
export function ceilingPanels(K, M, x0, x1, z0, z1, y = 3.49, pitchX = 2.4, pitchZ = 2.4, w = 0.6, d = 1.2, mat = M.ledPanel) {
  for (let x = x0 + pitchX / 2; x < x1; x += pitchX) for (let z = z0 + pitchZ / 2; z < z1; z += pitchZ) { K.box(mat, x, y, z, w, 0.02, d); K.box(M.alu, x, y + 0.005, z, w + 0.05, 0.02, d + 0.05); }
}
export function cctv(K, M, x, y, z) { K.cyl(M.plasticW, x, y - 0.02, z, 0.09, 0.04, 14); K.sph(M.glassDark || M.plasticB, x, y - 0.05, z, 0.07, 0.8); }
export function pendant(K, M, x, y, z, drop = 1.2, mat = M.ledWarm) {
  K.cyl(M.plasticB, x, y - drop / 2, z, 0.006, drop, 4);
  K.cone(M.black, x, y - drop - 0.08, z, 0.17, 0.2, 16);
  K.cyl(mat, x, y - drop - 0.18, z, 0.12, 0.012, 14);
}
export function bin(K, M, x, y, z) { K.cyl(M.steel, x, y + 0.35, z, 0.18, 0.7, 14); K.cyl(M.plasticB, x, y + 0.71, z, 0.19, 0.03, 14); }
export function fireExt(K, M, x, y, z, ry = 0) {
  K.cyl(M.redPaint, x, y + 0.35, z, 0.08, 0.5, 12); K.sph(M.redPaint, x, y + 0.6, z, 0.08, 0.6); K.box(M.plasticB, x, y + 0.7, z, 0.04, 0.08, 0.12, ry); K.box(M.gun, x, y + 0.3, z, 0.22, 0.02, 0.05, ry);
}
/* bench-mounted tools so nothing floats */
export function toolBench(K, M, x, y, z, ry = 0, w = 2.0) {
  const c = Math.cos(ry), s = Math.sin(ry), at = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c];
  K.box(M.woodDark, x, y + 0.9, z, w, 0.05, 0.7, ry);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const [px, pz] = at(sx * (w / 2 - 0.05), sz * 0.3); K.box(M.orange, px, y + 0.44, pz, 0.05, 0.88, 0.05, ry); }
  let [px, pz] = at(0, 0); K.box(M.orange, px, y + 0.25, pz, w - 0.1, 0.03, 0.6, ry);
  [px, pz] = at(0, 0.33); K.box(M.gun, px, y + 1.5, pz, w, 1.1, 0.03, ry); // pegboard
  for (let i = 0; i < 9; i++) { [px, pz] = at(-w / 2 + 0.2 + i * (w - 0.4) / 8, 0.31); K.box(i % 3 ? M.steel : M.redPaint, px, y + 1.35 + (i % 2) * 0.35, pz, 0.04, 0.24, 0.02, ry); }
  /* vice, toolbox, wrench set resting on the top */
  [px, pz] = at(-w / 2 + 0.25, -0.1); K.box(M.blue, px, y + 1.0, pz, 0.18, 0.14, 0.12, ry);
  [px, pz] = at(0.3, 0.05); K.box(M.redPaint, px, y + 1.03, pz, 0.5, 0.2, 0.25, ry); K.box(M.gun, px, y + 1.14, pz, 0.3, 0.02, 0.03, ry);
  for (let i = 0; i < 5; i++) { [px, pz] = at(-0.3 + i * 0.07, -0.15); K.box(M.chrome, px, y + 0.935, pz, 0.025, 0.012, 0.2, ry); }
}
/* invented-brand package label */
const BRANDS = [
  ['Thar Nimko', '#c2410c', 'Masala mix'], ['Mehran Munch', '#15803d', 'Potato chips'], ['Indus Biscuits', '#1d4ed8', 'Tea biscuits'], ['Sabz Chips', '#4d7c0f', 'Salted'],
  ['Shahi Rusk', '#b45309', 'Cake rusk'], ['Fizzo', '#dc2626', 'Cola 345ml'], ['Zest', '#f59e0b', 'Orange drink'], ['Kooler', '#0891b2', 'Lemon soda'],
  ['Paani Pure', '#0ea5e9', 'Water 1.5L'], ['Ajrak Chai', '#7f1d1d', 'Tea leaves'], ['Barfi Bites', '#db2777', 'Sweets'], ['Chamak', '#2563eb', 'Glass cleaner'],
  ['Sitara', '#9333ea', 'Chocolate'], ['Desi Crunch', '#ca8a04', 'Peanuts'], ['Kinara', '#0f766e', 'Dates'], ['Mausam', '#16a34a', 'Mango juice'],
  ['Lehar', '#0284c7', 'Energy drink'], ['Nukta', '#e11d48', 'Gum'], ['Saheli', '#c026d3', 'Tissues'], ['Raunaq', '#ea580c', 'Wafer'],
  ['Pakwan', '#a16207', 'Instant noodles'], ['Doodh Pak', '#e5e7eb', 'Milk 1L'], ['Haryali', '#65a30d', 'Green tea'], ['Kashish', '#be123c', 'Candy'],
];
export function drawLabel(T, x, w, h, i, r) {
  const [name, col, sub] = BRANDS[i % BRANDS.length]; const v = Math.floor(i / BRANDS.length);
  x.fillStyle = col; x.fillRect(0, 0, w, h);
  x.fillStyle = v % 2 ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.18)';
  if (v % 3 === 0) { x.beginPath(); x.arc(w * 0.7, h * 0.7, w * 0.45, 0, 6.283); x.fill(); } else if (v % 3 === 1) x.fillRect(0, h * 0.55, w, h * 0.18); else { x.beginPath(); x.moveTo(0, h); x.lineTo(w, h * 0.45); x.lineTo(w, h); x.fill(); }
  x.fillStyle = col === '#e5e7eb' ? '#1e3a8a' : '#fff';
  T.text(x, name, w / 2, h * 0.3, w * 0.17, { weight: 900, color: x.fillStyle, maxW: w * 0.9 });
  T.text(x, sub, w / 2, h * 0.48, w * 0.1, { weight: 600, color: x.fillStyle, maxW: w * 0.9 });
  x.fillStyle = '#fff'; x.fillRect(w * 0.12, h * 0.8, w * 0.4, h * 0.12); x.fillStyle = '#111'; for (let k = 0; k < 14; k++) if ((k * 7 + i) % 3) x.fillRect(w * 0.13 + k * w * 0.027, h * 0.81, 1.5, h * 0.1);
  void r;
}
export function drawLube(T, x, w, h, kind) {
  const S = { carient: ['#0b4ea2', '#16a34a', 'Carient', 'Engine oil 20W-50'], blaze: ['#111827', '#f97316', 'Blaze 4T', 'Motorcycle oil'], deo: ['#14532d', '#facc15', 'DEO', 'Diesel engine oil'], carient2: ['#0b4ea2', '#facc15', 'Carient', 'Ultra 5W-30'] }[kind];
  x.fillStyle = S[0]; x.fillRect(0, 0, w, h); x.fillStyle = S[1]; x.fillRect(0, h * 0.62, w, h * 0.1);
  T.drawRoundel(x, w / 2, h * 0.18, w * 0.26);
  T.text(x, S[2], w / 2, h * 0.42, w * 0.22, { weight: 900, color: '#fff', maxW: w * 0.9 });
  T.text(x, S[3], w / 2, h * 0.54, w * 0.09, { weight: 600, color: '#fff', maxW: w * 0.9 });
  T.text(x, 'PSO', w / 2, h * 0.85, w * 0.12, { weight: 900, color: S[1] });
}
