/* MULTI-PRODUCT DISPENSERS (MPDs): models, decal atlas, live per-side TFT +
   seven-segment displays (one shared live atlas → one draw call), nozzles and
   idle hoses (instanced), static pads, e-stops, boots.

   Dispenser local frame: origin on the island top at the dispenser centre;
   faces point ±X (side -1 = west lane, +1 = east lane); length along Z. */
import * as THREE from 'three';
import { BRAND } from '../../core/config.js';
import { createAtlas, atlasPlane, ledTexMat } from './common.js';
import { reading } from '../../sim/meter.js';

export const STYLE = {
  flag: { len: 1.24, dep: 0.62, cab: 0.98, head: 1.86, top: 2.62, body: 'flag' },
  white: { len: 1.0, dep: 0.52, cab: 0.92, head: 1.62, top: 2.02, body: 'white' },
  pink: { len: 1.0, dep: 0.52, cab: 0.92, head: 1.62, top: 2.02, body: 'pink' },
};
export const GRADE_SETS = { car: ['premier', 'hioctane', 'diesel'], moto: ['premier', 'hioctane'], shaheen: ['premier', 'hioctane'] };
const SLOTS = { 3: [-0.4, 0, 0.4], 2: [-0.24, 0.24] };
export const ISLAND_TOP = 0.15;

/* nozzle geometry: origin where the hose enters the grip; handle up +y, spout toward +x then down */
export function nozzleGeos() {
  const handle = new THREE.BoxGeometry(0.045, 0.17, 0.055); handle.translate(0, 0.085, 0);
  const head = new THREE.BoxGeometry(0.075, 0.075, 0.06); head.translate(0.01, 0.2, 0);
  const guard = new THREE.BoxGeometry(0.012, 0.13, 0.04); guard.translate(0.055, 0.1, 0);
  const handleG = mergeSimple([handle, head, guard]);
  const spout = new THREE.CylinderGeometry(0.011, 0.012, 0.22, 8); spout.rotateZ(-Math.PI / 2 + 0.35); spout.translate(0.13, 0.17, 0);
  const swivel = new THREE.CylinderGeometry(0.02, 0.02, 0.05, 8); swivel.translate(0, -0.02, 0);
  return { handle: handleG, metal: mergeSimple([spout, swivel]) };
}
function mergeSimple(list) {
  const geos = list.map(g => (g.index ? g.toNonIndexed() : g));
  const pos = [], nor = [], uv = [];
  for (const g of geos) { pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array); }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return out;
}
/* the nozzle-in-boot pose in face-local space (x out of face) */
export function bootPose(style) { return { pos: new THREE.Vector3(0.07, style === 'flag' ? 1.02 : 0.98, 0), rotZ: Math.PI * 0.62 }; }
/* idle hose curve in face-local space */
export function idleHoseCurve(style) {
  const by = bootPose(style).pos.y;
  return new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.86, 0.0), new THREE.Vector3(0.06, 0.5, 0.05), new THREE.Vector3(0.16, 0.22, 0.09),
    new THREE.Vector3(0.24, 0.3, 0.1), new THREE.Vector3(0.2, 0.68, 0.06), new THREE.Vector3(0.1, by - 0.1, 0.01), new THREE.Vector3(0.07 + 0.0, by - 0.02, 0)]);
}

export function buildDispensers(ctx, parent, prices) {
  const { mats, tex: TX, site } = ctx;
  const g = new THREE.Group(); g.name = 'dispensers'; parent.add(g);
  const grades = Object.fromEntries(prices.grades.map(x => [x.id, x]));

  /* ---------- static decal atlas (2048², 8×8 cells of 256) ---------- */
  const A = createAtlas(TX, 'fcDecals', 2048, 2048, 8, 8, { bg: '#1a1d22' });
  A.add('staticPad', 0, 0, 1, 2, (x, w, h) => drawStaticPad(x, w, h, TX));
  A.add('keypad', 1, 0, 1, 2, (x, w, h) => drawKeypad(x, w, h, TX));
  A.add('gradeBtns', 2, 0, 2, 1, (x, w, h) => {
    x.fillStyle = '#0d1420'; x.fillRect(0, 0, w, h);
    const list = prices.grades; const bw = w / 3;
    list.forEach((gr, i) => { x.fillStyle = gr.nozzle; TX.fillRR(x, i * bw + 8, 30, bw - 16, h - 60, 18, gr.nozzle); TX.text(x, gr.short, i * bw + bw / 2, h / 2, 34, { weight: 800, color: '#fff', maxW: bw - 30 }); });
  });
  A.add('cabFlag', 4, 0, 2, 2, (x, w, h) => drawCabinet(x, w, h, 'flag', prices, TX));
  A.add('cabWhite', 6, 0, 2, 2, (x, w, h) => drawCabinet(x, w, h, 'white', prices, TX));
  A.add('cabPink', 0, 2, 2, 2, (x, w, h) => drawCabinet(x, w, h, 'pink', prices, TX));
  A.add('headFlag', 2, 2, 3, 2, (x, w, h) => { // lit roundel screen (image 4)
    const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#062a5e'); gr.addColorStop(1, '#0b4fa5'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
    TX.drawRoundel(x, w * 0.3, h * 0.5, h * 0.8);
    TX.text(x, 'PSO', w * 0.7, h * 0.36, h * 0.26, { weight: 900, color: '#fff' });
    TX.text(x, 'Premier · Hi-Octane · Hi-Cetane', w * 0.7, h * 0.62, h * 0.075, { weight: 600, color: '#cfe3ff', maxW: w * 0.5 });
    TX.text(x, 'Euro 5', w * 0.7, h * 0.76, h * 0.08, { weight: 800, color: BRAND.psoYellow });
  });
  A.add('headWhite', 5, 2, 3, 1, (x, w, h) => {
    x.fillStyle = '#f4f5f3'; x.fillRect(0, 0, w, h); TX.drawRoundel(x, h * 0.55, h * 0.5, h * 0.82);
    TX.text(x, 'Pakistan State Oil', w * 0.6, h * 0.5, h * 0.2, { weight: 800, color: '#0b4d2c', maxW: w * 0.6 });
    x.fillStyle = BRAND.psoGreen; x.fillRect(0, h - 10, w, 10);
  });
  A.add('headPink', 5, 3, 3, 1, (x, w, h) => {
    x.fillStyle = '#fdf2f6'; x.fillRect(0, 0, w, h); TX.drawRoundel(x, h * 0.55, h * 0.5, h * 0.82);
    TX.text(x, 'PSO Shaheen', w * 0.6, h * 0.5, h * 0.24, { weight: 800, color: BRAND.shaheenPink, maxW: w * 0.6 });
    x.fillStyle = BRAND.shaheenPink; x.fillRect(0, h - 12, w, 12);
  });
  A.add('helpline', 0, 4, 1, 1, (x, w, h) => {
    x.fillStyle = '#0a8a43'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff';
    TX.text(x, 'PSO Helpline', w / 2, h * 0.26, 34, { weight: 800, color: '#fff' }); TX.text(x, '0800-03000', w / 2, h * 0.5, 44, { weight: 900, color: '#fff' });
    TX.text(x, 'www.psopk.com', w / 2, h * 0.75, 28, { weight: 600, color: '#e6ffe9' });
  });
  A.add('wmSeal', 1, 4, 1, 1, (x, w, h) => {
    x.fillStyle = '#f6f2e4'; x.fillRect(0, 0, w, h); x.strokeStyle = '#a3171b'; x.lineWidth = 8; x.beginPath(); x.arc(w / 2, h / 2, w * 0.42, 0, 6.28); x.stroke();
    TX.text(x, 'WEIGHTS & MEASURES', w / 2, h * 0.3, 20, { weight: 800, color: '#a3171b', maxW: w * 0.7 });
    TX.text(x, 'VERIFIED', w / 2, h * 0.47, 34, { weight: 900, color: '#a3171b' });
    TX.text(x, 'Hyderabad · 11/2026', w / 2, h * 0.63, 18, { weight: 600, color: '#333' }); TX.text(x, 'SEAL No. SIM-0' + 4471, w / 2, h * 0.74, 16, { weight: 600, color: '#333' });
  });
  A.add('louvre', 2, 4, 1, 1, (x, w, h) => { x.fillStyle = '#1c3f7a'; x.fillRect(0, 0, w, h); for (let i = 8; i < h; i += 18) { x.fillStyle = '#0c2350'; x.fillRect(10, i, w - 20, 8); x.fillStyle = '#4b6ea8'; x.fillRect(10, i + 8, w - 20, 2); } });
  const tags = ['1', '2', '3', '4', 'M', 'S'];
  tags.forEach((t, i) => A.add('isl' + t, 3 + i % 5, 4 + Math.floor(i / 5), 1, 1, (x, w, h) => { x.fillStyle = '#12509E'; x.fillRect(0, 0, w, h); TX.fillRR(x, w * 0.16, h * 0.12, w * 0.68, h * 0.76, 22, BRAND.psoYellow); TX.text(x, t, w / 2, h * 0.53, h * 0.58, { weight: 900, color: '#12509E' }); }));
  for (let n = 1; n <= 12; n++) A.add('pump' + n, (n - 1) % 8, 6 + Math.floor((n - 1) / 8), 1, 1, (x, w, h) => { x.fillStyle = '#fff'; x.beginPath(); x.arc(w / 2, h / 2, w * 0.46, 0, 6.28); x.fill(); x.lineWidth = 10; x.strokeStyle = BRAND.psoGreen; x.stroke(); TX.text(x, String(n), w / 2, h * 0.54, h * 0.56, { weight: 900, color: BRAND.psoGreen }); });
  A.add('swoosh', 4, 7, 2, 1, (x, w, h) => { x.fillStyle = '#f2f3f1'; x.fillRect(0, 0, w, h); x.fillStyle = BRAND.psoGreen; x.beginPath(); x.moveTo(0, h); x.bezierCurveTo(w * 0.3, h * 0.2, w * 0.7, h * 0.9, w, h * 0.1); x.lineTo(w, h); x.fill(); });
  A.finish();
  const decal = mats.make('fcDecalMat', { map: A.texture, roughness: 0.45, metalness: 0.05 });
  const decalLit = ledTexMat(mats, 'fcDecalLit', A.texture, 0.55, 1.7, { roughness: 0.3 });
  decal.polygonOffset = decalLit.polygonOffset = true; decal.polygonOffsetFactor = decalLit.polygonOffsetFactor = -1;

  /* ---------- live display atlas: 8×4 cells of 256² (24 used) ---------- */
  const live = TX.liveTex(2048, 1024);
  const liveMat = new THREE.MeshStandardMaterial({ map: live.tex, emissiveMap: live.tex, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.25, metalness: 0, color: 0x222222, polygonOffset: true, polygonOffsetFactor: -1 });
  liveMat.name = 'fcDisplayLive'; liveMat.userData.led = { dayI: 0.95, nightI: 1.2 }; mats.REG.set('fcDisplayLive', liveMat);
  const cellRect = (i) => { const c = i % 8, r = Math.floor(i / 8); const px = c * 256, py = r * 256; return { u0: (px + 1) / 2048, u1: (px + 255) / 2048, v0: 1 - (py + 255) / 1024, v1: 1 - (py + 1) / 1024, px, py }; };

  /* ---------- materials ---------- */
  const bodyBlue = mats.make('fcDispBlue', { color: 0x0f4aa0, roughness: 0.32, metalness: 0.25 }, { wet: 0.4 });
  const bodyWhite = mats.make('fcDispWhite', { color: 0xf1f2ef, roughness: 0.35, metalness: 0.05 }, { wet: 0.4 });
  const steel = mats.get('steelSatin'), black = mats.get('plasticBlack'), chrome = mats.get('chrome');
  const ledGreen = mats.get('ledGreen'), ledPink = mats.get('ledPink');
  const yellowRing = mats.get('paintYellow'), estopRed = mats.make('fcEstopRed', { color: 0xd0021b, roughness: 0.3, emissive: 0x400000, emissiveIntensity: 0.4 });
  const b = ctx.batcher(g, 'dispensers');

  /* ---------- instanced nozzles + idle hoses ---------- */
  const NZ = nozzleGeos();
  const faces = [];      // every dispenser side: { d, side, style, cell, slots:[{grade, inst}] }
  let nInst = 0;
  const disp = [];
  for (const d of site.dispensers) {
    const style = d.kind === 'car' ? 'flag' : d.kind === 'moto' ? 'white' : 'pink';
    const st = STYLE[style];
    const gset = GRADE_SETS[d.kind];
    const rec = { d, style, st, grades: gset, sides: {} };
    for (const side of [-1, 1]) {
      const slots = SLOTS[gset.length].map((z, i) => ({ grade: gset[i], z, inst: nInst++ }));
      const f = { d, side, style, cell: faces.length, slots, faceX: st.dep / 2 };
      faces.push(f); rec.sides[side] = f;
    }
    disp.push(rec);
  }
  const hoseGeo = { flag: new THREE.TubeGeometry(idleHoseCurve('flag'), 28, 0.017, 7), white: new THREE.TubeGeometry(idleHoseCurve('white'), 28, 0.015, 7) };
  hoseGeo.pink = hoseGeo.white;
  const rubber = mats.get('rubber');
  const hoseIM = { flag: new THREE.InstancedMesh(hoseGeo.flag, rubber, 48), white: new THREE.InstancedMesh(hoseGeo.white, rubber, 48) };
  const handleMat = mats.make('fcNozzleHandle', { color: 0xffffff, roughness: 0.45, metalness: 0.1 });
  const nozH = new THREE.InstancedMesh(NZ.handle, handleMat, nInst);
  const nozM = new THREE.InstancedMesh(NZ.metal, mats.get('aluminium'), nInst);
  const hoseCount = { flag: 0, white: 0 };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), zero = new THREE.Vector3(0, 0, 0), p = new THREE.Vector3();
  const col = new THREE.Color();
  const slotMatrix = {};   // inst -> {nozzle: Matrix4, hose: {im, index, m}}
  /* face-local -> world: translate to face, rotate so local +x = side direction */
  function faceToWorld(f, lx, ly, lz, out = new THREE.Vector3()) {
    const s = f.side; // rotation by 0 (east) or PI (west): x' = s*lx, z' = s*lz
    return out.set(f.d.x + s * (f.faceX + lx), ISLAND_TOP + ly, f.d.z + s * lz);
  }
  for (const f of faces) {
    const hk = f.style === 'flag' ? 'flag' : 'white';
    const bp = bootPose(f.style);
    for (const sl of f.slots) {
      const ry = f.side > 0 ? 0 : Math.PI;
      // hose
      q.setFromEuler(e.set(0, ry, 0)); faceToWorld(f, 0, 0, sl.z, p); p.y = ISLAND_TOP;
      m4.compose(p, q, one); const hi = hoseCount[hk]++; hoseIM[hk].setMatrixAt(hi, m4);
      sl.hose = { im: hoseIM[hk], index: hi, m: m4.clone() };
      // nozzle in boot
      q.setFromEuler(e.set(0, ry, bp.rotZ, 'YXZ'));
      faceToWorld(f, bp.pos.x, bp.pos.y, sl.z, p);
      m4.compose(p, q, one); nozH.setMatrixAt(sl.inst, m4); nozM.setMatrixAt(sl.inst, m4);
      sl.nozzleM = m4.clone();
      col.set(grades[sl.grade].nozzle); if (sl.grade === 'diesel') col.set(0x1d1f22); nozH.setColorAt(sl.inst, col);
      sl.bootWorld = faceToWorld(f, 0.06, bp.pos.y, sl.z);
      sl.outletWorld = faceToWorld(f, 0.0, 0.86, sl.z);
    }
  }
  for (const k of ['flag', 'white']) { hoseIM[k].count = hoseCount[k]; hoseIM[k].castShadow = true; hoseIM[k].instanceMatrix.needsUpdate = true; g.add(hoseIM[k]); }
  nozH.castShadow = nozM.castShadow = true; g.add(nozH, nozM);
  nozH.instanceColor.needsUpdate = true;

  /* ---------- bodies ---------- */
  const plane = (r, w, h) => atlasPlane(w, h, A.get(r));
  for (const R of disp) {
    const { d, st, style } = R; const X = d.x, Z = d.z, Y = ISLAND_TOP;
    const body = style === 'flag' ? bodyBlue : bodyWhite;
    b.add(new THREE.BoxGeometry(st.dep + 0.12, 0.1, st.len + 0.14), steel, X, Y + 0.05, Z);            // stainless plinth
    b.add(new THREE.BoxGeometry(st.dep, st.cab - 0.1, st.len), body, X, Y + 0.1 + (st.cab - 0.1) / 2, Z); // hydraulic cabinet
    b.add(new THREE.BoxGeometry(st.dep - 0.08, st.head - st.cab, st.len - 0.04), style === 'flag' ? bodyBlue : bodyWhite, X, Y + (st.cab + st.head) / 2, Z); // electronics head
    b.add(new THREE.BoxGeometry(st.dep + 0.04, st.top - st.head, st.len + 0.06), style === 'flag' ? mats.get('paintNavy') : bodyWhite, X, Y + (st.head + st.top) / 2, Z); // header
    // end trims (chrome on flagship, green/pink on white)
    for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(st.dep + 0.02, st.top - 0.12, 0.03), style === 'flag' ? chrome : style === 'pink' ? mats.get('paintPink') : mats.get('paintGreen'), X, Y + 0.1 + (st.top - 0.12) / 2, Z + s * (st.len / 2 + 0.03));
    // top cap LED glow (green on PSO, pink on Shaheen)
    b.add(new THREE.BoxGeometry(st.dep + 0.06, 0.05, st.len + 0.08), style === 'pink' ? ledPink : ledGreen, X, Y + st.top + 0.025, Z);
    b.add(new THREE.BoxGeometry(st.dep + 0.08, 0.04, st.len + 0.1), style === 'flag' ? mats.get('paintNavy') : bodyWhite, X, Y + st.top + 0.07, Z);
    // earthing strap at the plinth (green/yellow)
    b.add(new THREE.BoxGeometry(0.02, 0.12, 0.03), mats.get('paintYellow'), X + st.dep / 2 + 0.07, Y + 0.06, Z + st.len / 2 - 0.05);
    // pump number roundels on both ends
    for (const s of [-1, 1]) b.add(plane('pump' + d.id, 0.24, 0.24), decal, X, Y + st.head + 0.02, Z + s * (st.len / 2 + 0.05), 0, s > 0 ? 0 : Math.PI, 0);
    for (const side of [-1, 1]) {
      const f = R.sides[side]; const fx = X + side * (st.dep / 2 + 0.004), ry = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      const hx = X + side * (st.dep / 2 - 0.04 + 0.004);   // head face is recessed 4 cm
      // cabinet door
      b.add(plane(style === 'flag' ? 'cabFlag' : style === 'pink' ? 'cabPink' : 'cabWhite', st.len - 0.04, st.cab - 0.14), decal, fx, Y + 0.12 + (st.cab - 0.14) / 2, Z, 0, ry, 0);
      // header screen / sign
      if (style === 'flag') b.add(plane('headFlag', st.len - 0.06, st.top - st.head - 0.08), decalLit, X + side * (st.dep / 2 + 0.024), Y + (st.head + st.top) / 2, Z, 0, ry, 0);
      else b.add(plane(style === 'pink' ? 'headPink' : 'headWhite', st.len - 0.04, st.top - st.head - 0.06), decalLit, fx, Y + (st.head + st.top) / 2, Z, 0, ry, 0);
      // live TFT + 7-seg backup (centre), static pad (left), keypad/card/receipt (right)
      const dy = style === 'flag' ? 1.3 : 1.18, dh = 0.44;
      const cr = cellRect(f.cell);
      const tft = atlasPlane(0.44, dh, cr);
      b.add(tft, liveMat, hx, Y + dy + dh / 2, Z - side * (-0.02), 0, ry, 0);
      b.add(new THREE.BoxGeometry(0.012, dh + 0.04, 0.48), black, hx, Y + dy + dh / 2, Z + side * 0.02);
      f.tftWorld = new THREE.Vector3(hx, Y + dy + dh / 2, Z + side * 0.02);
      const padZ = -side * (st.len / 2 - 0.15), keyZ = side * (st.len / 2 - 0.15);
      // the static pad sits on the side nearest the boots' left hand
      b.add(plane('staticPad', 0.2, 0.34), decal, hx, Y + dy + 0.2, Z + padZ, 0, ry, 0);
      f.padWorld = new THREE.Vector3(hx + side * 0.01, Y + dy + 0.2, Z + padZ);
      b.add(plane('keypad', 0.2, 0.36), decal, hx, Y + dy + 0.2, Z + keyZ, 0, ry, 0);
      b.add(plane('gradeBtns', 0.44, 0.1), decal, hx, Y + dy - 0.07, Z + side * 0.02, 0, ry, 0);
      // card reader & receipt slot hardware
      b.add(new THREE.BoxGeometry(0.03, 0.06, 0.12), black, hx + side * 0.012, Y + dy + 0.05, Z + keyZ);
      f.receiptWorld = new THREE.Vector3(hx + side * 0.03, Y + dy + 0.02, Z + keyZ);
      // emergency stop: red mushroom on a yellow ring
      const ex = hx + side * 0.01, ey = Y + st.head - 0.08, ez = Z + keyZ;
      b.add(new THREE.CylinderGeometry(0.065, 0.065, 0.012, 20), yellowRing, ex, ey, ez, 0, 0, Math.PI / 2);
      b.add(new THREE.CylinderGeometry(0.035, 0.04, 0.035, 16), estopRed, ex + side * 0.02, ey, ez, 0, 0, Math.PI / 2);
      b.add(new THREE.SphereGeometry(0.042, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), estopRed, ex + side * 0.035, ey, ez, 0, 0, -side * Math.PI / 2);
      f.estopWorld = new THREE.Vector3(ex + side * 0.05, ey, ez);
      // helpline sticker + weights-and-measures seal on the cabinet
      b.add(plane('helpline', 0.16, 0.16), decal, fx + side * 0.002, Y + 0.72, Z - side * 0.28 * (style === 'flag' ? 1.4 : 1), 0, ry, 0);
      b.add(plane('wmSeal', 0.09, 0.09), decal, fx + side * 0.002, Y + 0.48, Z + side * 0.3, 0, ry, 0);
      // nozzle boots
      for (const sl of f.slots) {
        const bp = bootPose(style); const bw = faceToWorld(f, 0.05, bp.pos.y - 0.02, sl.z);
        b.add(new THREE.BoxGeometry(0.1, 0.16, 0.12), black, bw.x, bw.y, bw.z);
        b.add(new THREE.BoxGeometry(0.02, 0.05, 0.1), mats.make('fcGradeTag_' + sl.grade, { color: grades[sl.grade].nozzle, roughness: 0.5 }), bw.x + side * 0.05, bw.y + 0.1, bw.z);
        // hose retractor / breakaway coupling at the outlet
        b.add(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 10), chrome, sl.outletWorld.x + side * 0.02, sl.outletWorld.y, sl.outletWorld.z, 0, 0, Math.PI / 2);
      }
    }
    ctx.physics.addBox(X, Z, st.dep + 0.12, st.len + 0.14, 0, 0, Y + st.top, 'dispenser');
  }
  b.noShadow(decal); b.noShadow(decalLit); b.noShadow(liveMat);
  b.flush();

  /* ---------- live display drawing ---------- */
  const state = faces.map(() => ({ key: '', dirty: true }));
  function drawFace(i, disp2, info) {
    const f = faces[i], c = cellRect(i), x = live.ctx;
    x.save(); x.translate(c.px, c.py); x.beginPath(); x.rect(0, 0, 256, 256); x.clip();
    if (f.style === 'flag') drawTFT(x, 256, 256, disp2, info, TX); else drawLCD(x, 256, 256, disp2, info, TX);
    x.restore();
  }
  let liveDirty = false;
  return {
    group: g, faces, disp, atlas: A, decal, decalLit, live, liveMat, NZ, handleMat, nozH, nozM, faceToWorld, grades,
    hideNozzle(sl, hidden) {
      nozH.setMatrixAt(sl.inst, hidden ? m4.compose(zero, q.identity(), new THREE.Vector3(0, 0, 0)) : sl.nozzleM);
      nozM.setMatrixAt(sl.inst, hidden ? m4 : sl.nozzleM);
      nozH.instanceMatrix.needsUpdate = nozM.instanceMatrix.needsUpdate = true;
      sl.hose.im.setMatrixAt(sl.hose.index, hidden ? m4.compose(zero, q.identity(), new THREE.Vector3(0, 0, 0)) : sl.hose.m);
      sl.hose.im.instanceMatrix.needsUpdate = true;
    },
    /* request a redraw of one side; info = {grade, display, totaliser, estop} */
    setDisplay(i, info) {
      const dsp = info.display;
      const key = [dsp.mode, dsp.text?.amount, dsp.text?.litres, dsp.text?.rate, dsp.prompt, info.grade, info.estop ? 1 : 0, Math.floor(info.totaliser || 0)].join('|');
      if (state[i].key === key) return;
      state[i].key = key; drawFace(i, dsp, info); liveDirty = true;
    },
    flush() { if (liveDirty) { live.tex.needsUpdate = true; liveDirty = false; } },
  };
}

/* ---------- 2D art ---------- */
const SEG = { '0': 0x3F, '1': 0x06, '2': 0x5B, '3': 0x4F, '4': 0x66, '5': 0x6D, '6': 0x7D, '7': 0x07, '8': 0x7F, '9': 0x6F, '-': 0x40, ' ': 0, 'S': 0x6D, 'T': 0x78, 'O': 0x3F, 'P': 0x73 };
export function seg7(x, str, rightX, topY, hgt, col, off = 'rgba(255,255,255,.05)') {
  const w = hgt * 0.54, t = hgt * 0.12, gap = hgt * 0.16; let px = rightX;
  for (let i = str.length - 1; i >= 0; i--) {
    const ch = str[i];
    if (ch === '.') { x.fillStyle = col; x.fillRect(px - t, topY + hgt - t, t, t); px -= t * 1.8; continue; }
    if (ch === ',') continue;
    const m = SEG[ch] ?? 0, X = px - w, Y = topY;
    const bar = (bx, by, bw, bh, on) => { x.fillStyle = on ? col : off; x.fillRect(X + bx, Y + by, bw, bh); };
    bar(t * 0.7, 0, w - t * 1.4, t, m & 1); bar(w - t, t * 0.7, t, hgt / 2 - t * 1.2, m & 2); bar(w - t, hgt / 2 + t * 0.5, t, hgt / 2 - t * 1.2, m & 4);
    bar(t * 0.7, hgt - t, w - t * 1.4, t, m & 8); bar(0, hgt / 2 + t * 0.5, t, hgt / 2 - t * 1.2, m & 16); bar(0, t * 0.7, t, hgt / 2 - t * 1.2, m & 32);
    bar(t * 0.7, hgt / 2 - t / 2, w - t * 1.4, t, m & 64);
    px -= w + gap;
  }
}
function drawTFT(x, w, h, d, info, TX) {
  const stop = d.mode === 'stop';
  const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, stop ? '#3a0508' : '#061a3a'); gr.addColorStop(1, stop ? '#170203' : '#02091a');
  x.fillStyle = gr; x.fillRect(0, 0, w, h);
  x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(0, 0, w, 30);
  TX.text(x, 'PSO', 22, 15, 16, { weight: 900, color: '#16d27a' });
  TX.text(x, (info.gradeName || 'Select grade').toUpperCase(), 150, 15, 13, { weight: 700, color: '#fff', maxW: 190 });
  if (stop) {
    TX.text(x, 'STOP', w / 2, 100, 70, { weight: 900, color: '#ff3b3b' });
    TX.text(x, 'EMERGENCY STOP ACTIVE', w / 2, 150, 15, { weight: 700, color: '#ffd5d5' });
    TX.text(x, 'ہنگامی بٹن دبایا گیا', w / 2, 176, 18, { weight: 400, color: '#ffd5d5', font: BRAND.URDU });
  } else {
    TX.text(x, 'PKR', 12, 50, 13, { weight: 700, color: '#8fb6ff', align: 'left' });
    TX.text(x, d.text.amount, w - 12, 64, 40, { weight: 800, color: '#ffffff', align: 'right', font: '"DejaVu Sans Mono","Consolas",monospace', maxW: 200 });
    TX.text(x, 'LITRES', 12, 98, 12, { weight: 700, color: '#8fb6ff', align: 'left' });
    TX.text(x, d.text.litres, w - 12, 108, 28, { weight: 800, color: '#7dffb5', align: 'right', font: '"DejaVu Sans Mono","Consolas",monospace' });
    TX.text(x, 'Rs/L', 12, 136, 12, { weight: 700, color: '#8fb6ff', align: 'left' });
    TX.text(x, d.text.rate, w - 12, 138, 20, { weight: 700, color: '#ffd520', align: 'right' });
    const msg = d.mode === 'zero' ? '▶ CHECK ZERO  ·  صفر چیک کریں' : d.mode === 'flowing' ? 'FUELLING…' : d.mode === 'presetReached' ? 'PRESET REACHED' : d.mode === 'autoShutoff' ? 'TANK FULL · AUTO STOP' : d.mode === 'idle' ? 'Welcome · خوش آمدید' : d.mode === 'grade' || d.mode === 'preset' ? 'Select grade / preset' : 'Thank you · شکریہ';
    x.fillStyle = d.mode === 'zero' ? '#ffd520' : 'rgba(255,255,255,.1)'; x.fillRect(0, 154, w, 24);
    TX.text(x, msg, w / 2, 166, 14, { weight: 800, color: d.mode === 'zero' ? '#111' : '#e8f0ff', maxW: w - 10 });
  }
  // seven-segment backup strip + totaliser window
  x.fillStyle = '#050505'; x.fillRect(6, 186, w - 12, 44);
  seg7(x, stop ? 'STOP' : d.text.amount.replace(/,/g, ''), w - 14, 192, 32, stop ? '#ff3030' : '#ff5a36');
  x.fillStyle = '#1b1f24'; x.fillRect(6, 234, w - 12, 18);
  TX.text(x, 'TOTALISER ' + (info.totaliser || 0).toFixed(1) + ' L', w / 2, 243, 11, { weight: 600, color: '#9aa4ad', font: '"DejaVu Sans Mono",monospace' });
}
function drawLCD(x, w, h, d, info, TX) {   // image 5 classic: RUPEES / LITRES / Rs/LITRE
  const stop = d.mode === 'stop';
  x.fillStyle = '#e9ece6'; x.fillRect(0, 0, w, h);
  x.fillStyle = stop ? '#3a0a0a' : '#0d1a12'; x.fillRect(8, 8, w - 16, h - 16);
  const lbl = (t, y) => { x.fillStyle = '#0a8a43'; x.fillRect(12, y, 70, 18); TX.text(x, t, 47, y + 9, 11, { weight: 800, color: '#fff' }); };
  const ink = stop ? '#ff4040' : '#c9ff3b';
  lbl('RUPEES', 18); seg7(x, stop ? 'STOP' : d.text.amount.replace(/,/g, ''), w - 16, 40, 42, ink, 'rgba(200,255,60,.06)');
  lbl('LITRES', 96); seg7(x, stop ? '' : d.text.litres, w - 16, 118, 34, ink, 'rgba(200,255,60,.06)');
  lbl('Rs/LITRE', 164); seg7(x, d.text.rate, w - 16, 186, 26, '#ffd520', 'rgba(255,210,30,.06)');
  if (d.mode === 'zero') { x.fillStyle = '#ffd520'; x.fillRect(12, 220, w - 24, 22); TX.text(x, 'CHECK ZERO', w / 2, 231, 14, { weight: 900, color: '#111' }); }
  else TX.text(x, (info.gradeName || '').toUpperCase(), w / 2, 231, 12, { weight: 700, color: '#9bd8a8', maxW: w - 30 });
}
export function drawStaticPad(x, w, h, TX) {
  x.fillStyle = '#12509E'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#ffd21f'; x.fillRect(10, 10, w - 20, h - 20);
  TX.text(x, 'FOR YOUR SAFETY', w / 2, 34, 26, { weight: 900, color: '#12509E', maxW: w - 30 });
  TX.text(x, 'Place your hand here', w / 2, 62, 17, { weight: 700, color: '#12509E', maxW: w - 30 });
  TX.text(x, 'before touching the nozzle', w / 2, 82, 15, { weight: 600, color: '#12509E', maxW: w - 30 });
  // big blue hand with spark marks
  x.save(); x.translate(w / 2, h * 0.5); x.fillStyle = '#12509E';
  x.beginPath(); x.ellipse(0, 40, 52, 58, 0, 0, 6.28); x.fill();
  for (const [dx, len, a] of [[-38, 70, -0.25], [-14, 92, -0.07], [10, 96, 0.04], [33, 82, 0.16]]) { x.save(); x.translate(dx, 0); x.rotate(a); TX.fillRR(x, -10, -len + 10, 20, len, 10, '#12509E'); x.restore(); }
  x.save(); x.translate(-50, 52); x.rotate(-0.9); TX.fillRR(x, -10, -55, 20, 60, 10, '#12509E'); x.restore();
  x.strokeStyle = '#12509E'; x.lineWidth = 4;
  for (const [sx, sy] of [[-80, -60], [72, -70], [86, 10], [-90, 20]]) { x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + 8, sy + 10); x.lineTo(sx + 2, sy + 12); x.lineTo(sx + 12, sy + 24); x.stroke(); }
  x.restore();
  TX.text(x, 'اپنی حفاظت کے لیے نوزل چھونے سے پہلے', w / 2, h - 92, 17, { weight: 400, color: '#12509E', font: BRAND.URDU, maxW: w - 24 });
  TX.text(x, 'یہاں ہاتھ رکھیں', w / 2, h - 68, 17, { weight: 400, color: '#12509E', font: BRAND.URDU });
  TX.text(x, 'پنهنجي حفاظت لاءِ نوزل ڇهڻ کان اڳ', w / 2, h - 42, 16, { weight: 400, color: '#12509E', font: BRAND.URDU, maxW: w - 24 });
  TX.text(x, 'هتي هٿ رکو', w / 2, h - 20, 16, { weight: 400, color: '#12509E', font: BRAND.URDU });
}
function drawKeypad(x, w, h, TX) {
  x.fillStyle = '#b5121b'; x.fillRect(0, 0, w, h);                 // red card terminal (image 6)
  x.fillStyle = '#0c1a10'; x.fillRect(16, 16, w - 32, 70);
  TX.text(x, 'WELCOME TO STATION', w / 2, 40, 15, { weight: 700, color: '#7dffb5', maxW: w - 40 });
  TX.text(x, 'Card · Fuelink · Raast QR', w / 2, 64, 12, { weight: 600, color: '#bfe', maxW: w - 40 });
  const keys = ['F1', 'F2', 'F3', 'F4']; keys.forEach((k, i) => { TX.fillRR(x, 18 + i * 56, 96, 50, 26, 6, '#eee'); TX.text(x, k, 43 + i * 56, 109, 13, { weight: 800, color: '#333' }); });
  const pad = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
  pad.forEach((k, i) => { const cx = 46 + (i % 3) * 82, cy = 150 + Math.floor(i / 3) * 52; TX.fillRR(x, cx - 32, cy - 20, 64, 40, 8, '#f4f4f4'); TX.text(x, k, cx, cy, 20, { weight: 800, color: '#222' }); });
  TX.fillRR(x, 20, 360, w - 40, 30, 6, '#2b2b2b'); TX.text(x, 'INSERT / TAP CARD', w / 2, 375, 13, { weight: 700, color: '#ddd' });
  x.fillStyle = '#111'; x.fillRect(40, 410, w - 80, 10); TX.text(x, 'RECEIPT', w / 2, 440, 13, { weight: 700, color: '#fdd' });
  x.fillStyle = '#777'; TX.fillRR(x, 60, 460, w - 120, 40, 8, '#6b6f74'); TX.text(x, 'PRESET  Rs · L', w / 2, 480, 13, { weight: 700, color: '#fff' });
}
function drawCabinet(x, w, h, style, prices, TX) {
  if (style === 'flag') {
    const gr = x.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#0c3f8c'); gr.addColorStop(0.5, '#1257b3'); gr.addColorStop(1, '#0c3f8c');
    x.fillStyle = gr; x.fillRect(0, 0, w, h);
    for (let i = h * 0.55; i < h - 14; i += 14) { x.fillStyle = '#082e66'; x.fillRect(24, i, w - 48, 7); x.fillStyle = '#3d6fb8'; x.fillRect(24, i + 7, w - 48, 2); }
    const gs = prices.grades; const bw = (w - 40) / gs.length;
    gs.forEach((g, i) => { TX.fillRR(x, 20 + i * bw + 4, 26, bw - 8, 90, 10, g.id === 'diesel' ? '#1d1f22' : g.nozzle); TX.text(x, g.short, 20 + i * bw + bw / 2, 56, 26, { weight: 900, color: '#fff', maxW: bw - 20 }); TX.text(x, 'Euro 5', 20 + i * bw + bw / 2, 92, 20, { weight: 700, color: BRAND.psoYellow }); });
    x.fillStyle = BRAND.psoGreen; x.fillRect(0, h * 0.44, w, 10); x.fillStyle = BRAND.psoYellow; x.fillRect(0, h * 0.44 + 10, w, 6);
  } else {
    x.fillStyle = '#f2f3f1'; x.fillRect(0, 0, w, h);
    const c = style === 'pink' ? BRAND.shaheenPink : BRAND.psoGreen;
    x.fillStyle = c; x.beginPath(); x.moveTo(0, h); x.lineTo(0, h * 0.62); x.bezierCurveTo(w * 0.35, h * 0.38, w * 0.65, h * 0.85, w, h * 0.45); x.lineTo(w, h); x.fill();
    x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.moveTo(0, h * 0.7); x.bezierCurveTo(w * 0.35, h * 0.48, w * 0.65, h * 0.9, w, h * 0.55); x.lineTo(w, h * 0.58); x.bezierCurveTo(w * 0.65, h * 0.95, w * 0.35, h * 0.52, 0, h * 0.74); x.fill();
    const gs = prices.grades.slice(0, 2); gs.forEach((g, i) => TX.text(x, g.name, w / 2, 50 + i * 40, 26, { weight: 800, color: i ? '#12509E' : '#0a8a43', maxW: w - 40 }));
  }
}
