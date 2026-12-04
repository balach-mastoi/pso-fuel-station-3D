/* Park canvas textures and the shared park materials (all vertexColors so the
   kit can tint per object). Signs live in one atlas (one draw call). */
import * as THREE from 'three';
import { BRAND } from '../../core/config.js';

export function parkMaterials(ctx) {
  const { tex, mats } = ctx; const rng = ctx.rng('parkTex');
  const T = tex.canvasTex;
  const sandstone = T('pkSandstone', 256, 256, (x, w, h) => {
    x.fillStyle = '#c9b291'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) { const v = rng() * 40 - 20; x.fillStyle = `rgba(${150 + v},${125 + v},${95 + v},0.35)`; x.fillRect(rng() * w, rng() * h, 1 + rng() * 2, 1 + rng() * 2); }
    x.strokeStyle = 'rgba(80,60,40,0.35)'; x.lineWidth = 2;
    for (let j = 0; j < 4; j++) { x.beginPath(); x.moveTo(0, j * 64); x.lineTo(w, j * 64); x.stroke(); for (let i = 0; i < 3; i++) { const xx = (i * 96 + (j % 2) * 48) % w; x.beginPath(); x.moveTo(xx, j * 64); x.lineTo(xx, j * 64 + 64); x.stroke(); } }
  }, { repeat: [1, 1] });
  const wood = T('pkWood', 256, 256, (x, w, h) => {
    x.fillStyle = '#8a5f3a'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 140; i++) { const y = rng() * h, v = rng() * 30 - 15; x.strokeStyle = `rgba(${100 + v},${66 + v},${38 + v},0.5)`; x.lineWidth = 1 + rng() * 2; x.beginPath(); x.moveTo(0, y); for (let s = 0; s <= 8; s++) x.lineTo(s * w / 8, y + Math.sin(s + i) * 2); x.stroke(); }
    for (let i = 0; i < 6; i++) { x.fillStyle = 'rgba(60,38,20,0.5)'; x.beginPath(); x.ellipse(rng() * w, rng() * h, 3 + rng() * 4, 2, 0, 0, 6.28); x.fill(); }
  }, { repeat: [1, 1] });
  const flag = T('pkFlagstone', 512, 512, (x, w, h) => {
    x.fillStyle = '#7d766b'; x.fillRect(0, 0, w, h);
    const n = 9;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const cx = (i + 0.5 + (rng() - 0.5) * 0.35) * w / n, cy = (j + 0.5 + (rng() - 0.5) * 0.35) * h / n, r = w / n * 0.47;
      const v = 150 + rng() * 45, t = rng() * 14;
      x.fillStyle = `rgb(${v + t},${v + t * 0.5 - 4},${v - 14})`; x.beginPath();
      for (let k = 0; k < 7; k++) { const a = k / 7 * 6.28 + rng() * 0.4, rr = r * (0.78 + rng() * 0.22); x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
      x.closePath(); x.fill();
      for (let s = 0; s < 40; s++) { x.fillStyle = `rgba(0,0,0,${rng() * 0.08})`; x.fillRect(cx + (rng() - 0.5) * r * 1.4, cy + (rng() - 0.5) * r * 1.4, 2, 2); }
    }
  }, { repeat: [1, 1] });
  const gravel = T('pkGravel', 256, 256, (x, w, h) => {
    x.fillStyle = '#b8a888'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const v = 120 + rng() * 110; x.fillStyle = `rgb(${v},${v * 0.92},${v * 0.78})`; x.beginPath(); x.arc(rng() * w, rng() * h, 0.6 + rng() * 1.6, 0, 6.28); x.fill(); }
  }, { repeat: [1, 1] });
  const rubber = T('pkRubber', 256, 256, (x, w, h) => {
    const cols = ['#2f8a4c', '#2a66b0', '#d4a020', '#c24b3a'];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { x.fillStyle = cols[(i + j * 2) % 4]; x.fillRect(i * 64, j * 64, 64, 64); }
    for (let i = 0; i < 12000; i++) { x.fillStyle = `rgba(0,0,0,${rng() * 0.18})`; x.fillRect(rng() * w, rng() * h, 1.3, 1.3); }
    x.strokeStyle = 'rgba(0,0,0,0.35)'; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, h); x.moveTo(0, i * 64); x.lineTo(w, i * 64); x.stroke(); }
  }, { repeat: [1, 1] });
  const hala = T('pkHala', 256, 256, (x, w, h) => {      // Hala blue-and-white tile: star-and-cross with floral centre
    x.fillStyle = '#f4f1e8'; x.fillRect(0, 0, w, h);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const cx = i * 128 + 64, cy = j * 128 + 64;
      x.fillStyle = BRAND.halaBlue; x.beginPath();
      for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283, r = k % 2 ? 26 : 56; x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } x.closePath(); x.fill();
      x.fillStyle = '#f4f1e8'; x.beginPath(); x.arc(cx, cy, 20, 0, 6.28); x.fill();
      x.fillStyle = '#3aa0c8'; for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; x.beginPath(); x.ellipse(cx + Math.cos(a) * 11, cy + Math.sin(a) * 11, 7, 3.5, a, 0, 6.28); x.fill(); }
      x.fillStyle = '#e0b030'; x.beginPath(); x.arc(cx, cy, 5, 0, 6.28); x.fill();
      x.strokeStyle = '#123f75'; x.lineWidth = 3; x.strokeRect(i * 128 + 2, j * 128 + 2, 124, 124);
    }
    x.fillStyle = '#2a8fb8'; for (const [a, b] of [[0, 0], [128, 0], [0, 128], [128, 128], [256, 0], [0, 256], [256, 256], [256, 128], [128, 256]]) { x.beginPath(); x.moveTo(a, b - 14); x.lineTo(a + 14, b); x.lineTo(a, b + 14); x.lineTo(a - 14, b); x.fill(); }
  }, { repeat: [1, 1] });
  const thatch = T('pkThatch', 256, 256, (x, w, h) => {
    x.fillStyle = '#9a7c45'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { const v = rng() * 60; x.strokeStyle = `rgba(${150 + v},${120 + v},${60 + v * 0.5},0.6)`; x.lineWidth = 1; const X = rng() * w, Y = rng() * h; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + (rng() - 0.5) * 3, Y + 10 + rng() * 14); x.stroke(); }
  }, { repeat: [1, 1] });
  const net = T('pkNet', 128, 128, (x, w, h) => {
    x.clearRect(0, 0, w, h); x.strokeStyle = 'rgba(40,44,40,1)'; x.lineWidth = 2.2;
    for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * 16, 0); x.lineTo(i * 16, h); x.stroke(); x.beginPath(); x.moveTo(0, i * 16); x.lineTo(w, i * 16); x.stroke(); }
  }, { repeat: [1, 1] });
  const rilli = T('pkRilli', 256, 256, (x, w, h) => {      // Sindhi rilli quilt: appliqué squares with triangles
    const cols = ['#b3202a', '#f2efe6', '#1a2a5e', '#e8b72c', '#2a7a3a'];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const X = i * 64, Y = j * 64; x.fillStyle = cols[(i + j) % 5]; x.fillRect(X, Y, 64, 64);
      x.fillStyle = cols[(i + j + 2) % 5];
      for (let k = 0; k < 4; k++) { x.beginPath(); x.moveTo(X + 32, Y + 32); const a = k * Math.PI / 2; x.lineTo(X + 32 + Math.cos(a) * 26, Y + 32 + Math.sin(a) * 26); x.lineTo(X + 32 + Math.cos(a + 0.7) * 18, Y + 32 + Math.sin(a + 0.7) * 18); x.fill(); }
      x.strokeStyle = '#f2efe6'; x.setLineDash([3, 3]); x.strokeRect(X + 4, Y + 4, 56, 56); x.setLineDash([]);
    }
  }, { repeat: [1, 1] });

  const M = {};
  const mk = (name, p, opt = {}) => { const m = mats.make(name, { vertexColors: true, ...p }, { wet: opt.wet ?? 0.8, puddles: opt.puddles }); M[name] = m; return m; };
  mk('pkStone', { map: sandstone, roughness: 0.86 });
  mk('pkWood', { map: wood, roughness: 0.72 });
  mk('pkMetal', { color: 0x2e3236, roughness: 0.45, metalness: 0.75 }, { wet: 0.4 });
  mk('pkPaint', { roughness: 0.48 }, { wet: 0.5 });
  mk('pkTile', { map: hala, roughness: 0.22 }, { wet: 0.4 });
  mk('pkFlag', { map: flag, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }, { wet: 1, puddles: true });
  mk('pkGravel', { map: gravel, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }, { wet: 1 });
  mk('pkRubber', { map: rubber, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }, { wet: 0.7 });
  mk('pkThatch', { map: thatch, roughness: 0.95 });
  mk('pkFabric', { map: rilli, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }, { wet: 0.6 });
  mk('pkDirt', { color: 0x9a7d5a, roughness: 0.97, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }, { wet: 1, puddles: true });
  const leaf = mk('pkLeaf', { roughness: 0.75, side: THREE.DoubleSide }, { wet: 0.4 });
  windSway(leaf, ctx.U);
  const netM = mats.make('pkNet', { map: net, color: 0x3a3f3a, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.3, depthWrite: true });
  netM.transparent = false; M.pkNet = netM; netM.userData.noShadow = true;
  /* warm glow (lamps, string lights, lanterns, mushroom caps) — ramps with night; tinted per vertex */
  const glow = mats.led('pkGlow', 0xffffff, 0.08, 2.4); glow.vertexColors = true; glow.color.set(0x222222);
  glow.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_COLOR\n totalEmissiveRadiance *= vColor;\n#endif'); };
  glow.customProgramCacheKey = () => 'pkGlow'; M.pkGlow = glow;
  M.tex = { sandstone, wood, flag, gravel, rubber, hala, thatch, net, rilli };
  return M;
}

/* sway foliage with the shared wind (world-space, height-weighted) */
export function windSway(m, U) {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    prev && prev.call(m, sh, r);
    sh.uniforms.uTime = U.uTime; sh.uniforms.uWind = U.uWind; sh.uniforms.uGust = U.uGust;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform vec2 uWind; uniform float uGust;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec4 wp0 = modelMatrix * vec4(transformed, 1.0); float k = clamp(wp0.y * 0.12, 0.0, 0.6);
        float s = sin(uTime * 1.7 + wp0.x * 0.7 + wp0.z * 0.5) + 0.5 * sin(uTime * 3.1 + wp0.z * 1.3);
        transformed.xz += uWind * (0.012 + uGust * 0.02) * s * k; }`);
  };
  m.customProgramCacheKey = () => 'sway' + (m.userData.wet ? 'w' : '');
  return m;
}

/* ---------- sign atlas: 2 columns x 5 rows of 1024 x 400 ---------- */
export const SIGNS = [
  { id: 'welcome', en: 'PSO Bagh · Family Park', ur: 'پی ایس او باغ · فیملی پارک', sd: 'پي ايس او باغ · خانداني پارڪ', body: 'Welcome · خوش آمدید · ڀلي ڪري آيا', accent: BRAND.psoGreen },
  { id: 'idea', en: 'The PSO family stop', ur: 'پی ایس او فیملی اسٹاپ', sd: 'پي ايس او فيملي اسٽاپ', body: 'Refuel the car, rest the driver, let the children play. A green break on the highway.', accent: BRAND.psoBlue },
  { id: 'welfare', en: 'Be gentle with the animals', ur: 'جانوروں سے نرمی سے پیش آئیں', sd: 'جانورن سان نرميءَ سان پيش اچو', body: 'Feed only the foods offered here · Never bread for ducks · Let animals walk away', accent: BRAND.psoGreen },
  { id: 'dogs', en: 'Dog Garden', ur: 'کتوں کا باغ', sd: 'ڪتن جو باغ', body: 'Off-lead play inside · Please clean up after your dog · Fresh water at the fountain', accent: '#c26a1d' },
  { id: 'deer', en: 'Chital Meadow', ur: 'چیتل ہرنوں کا میدان', sd: 'چيتل هرڻن جو ميدان', body: 'Spotted deer are shy · Walk slowly · Deer pellets only, from the keeper', accent: '#7a5a2a' },
  { id: 'aviary', en: 'Walk-through Aviary', ur: 'پرندوں کا گھر', sd: 'پکين جو گهر', body: 'Close both doors behind you · Birds-of-paradise are watch-only · Seed mix for parrots', accent: '#1d7a6a' },
  { id: 'petting', en: 'Petting Corner', ur: 'پالتو جانوروں کا کونا', sd: 'پالتو جانورن جو ڪنڊ', body: 'Rabbits, guinea pigs, goats and tortoises · Hay and carrots only · Wash hands after', accent: '#a0442a' },
  { id: 'play', en: "Children's Playground", ur: 'بچوں کا کھیل کا میدان', sd: 'ٻارن جي راند جو ميدان', body: 'Ages 2–12 · Soft safety flooring · Adults please supervise', accent: '#d4a020' },
  { id: 'ponies', en: 'Pony & Horse Rides', ur: 'گھڑ سواری', sd: 'گهوڙي سواري', body: 'Gentle walks around the lake with a groom · Helmets provided · No whips, ever', accent: '#5a3a8a' },
  { id: 'lake', en: 'Lotus Lake', ur: 'کنول جھیل', sd: 'ڪنول ڍنڍ', body: 'Koi, ducks and swans live here · Please stay behind the rail · Duck grain at the kiosk', accent: '#1d5fa8' },
];
export function signAtlas(ctx) {
  const { tex } = ctx;
  const W = 2048, H = 2000, sw = 1024, sh = 400;
  const t = tex.canvasTex('pkSignAtlas', W, H, (x) => {
    SIGNS.forEach((s, i) => {
      const X = (i % 2) * sw, Y = Math.floor(i / 2) * sh;
      x.fillStyle = '#123f75'; x.fillRect(X, Y, sw, sh);
      tex.fillRR(x, X + 12, Y + 12, sw - 24, sh - 24, 18, '#f6f2e7');
      x.fillStyle = s.accent; x.fillRect(X + 12, Y + 12, 22, sh - 24);
      for (let k = 0; k < 14; k++) { x.fillStyle = k % 2 ? '#1d5fa8' : '#3aa0c8'; x.beginPath(); const cx = X + 80 + k * 64, cy = Y + 30; x.moveTo(cx, cy - 10); x.lineTo(cx + 10, cy); x.lineTo(cx, cy + 10); x.lineTo(cx - 10, cy); x.fill(); }
      tex.drawRoundel(x, X + sw - 92, Y + 112, 120);
      tex.text(x, s.en, X + 60, Y + 100, 62, { align: 'left', color: '#14243f', maxW: sw - 220 });
      tex.text(x, s.ur, X + sw - 170, Y + 185, 48, { align: 'right', weight: 400, color: '#1d3a6a', font: BRAND.URDU, maxW: sw - 240 });
      tex.text(x, s.sd, X + sw - 170, Y + 255, 44, { align: 'right', weight: 400, color: '#1d3a6a', font: BRAND.URDU, maxW: sw - 240 });
      tex.text(x, s.body, X + 60, Y + 335, 30, { align: 'left', weight: 500, color: '#333', maxW: sw - 110 });
      x.fillStyle = '#123f75'; x.font = '600 18px sans-serif'; x.textAlign = 'right'; x.fillText('PSO family-stop concept · student capstone', X + sw - 30, Y + sh - 22);
    });
  }, { aniso: 8 });
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.05 });
  m.name = 'pkSigns'; m.userData.led = { dayI: 0.04, nightI: 0.5 };
  ctx.mats.REG.set('pkSigns', m);
  /* returns a plane geometry with UVs for sign i */
  const geo = (i, w = 2.0) => {
    const g = new THREE.PlaneGeometry(w, w * sh / sw); const uv = g.attributes.uv;
    const u0 = (i % 2) * sw / W, v1 = 1 - Math.floor(i / 2) * sh / H, v0 = v1 - sh / H, u1 = u0 + sw / W;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) ? u1 : u0, uv.getY(k) ? v1 : v0);
    return g;
  };
  return { material: m, geo, index: (id) => SIGNS.findIndex(s => s.id === id) };
}
