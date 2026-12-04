/* TEXTURE FACTORY — canvas helpers shared by every module, plus the brand
   marks. Official logo files dropped into assets/brand/ are embedded at build
   time (src/data/brand_assets.js) and used when present; otherwise the
   canvas-path redraws below (ported from V1's drawRoundel) are used. */
import * as THREE from 'three';
import { BRAND } from '../core/config.js';
import BRAND_ASSETS from '../data/brand_assets.js';

const CACHE = new Map();
export const TEXSTATS = { count: 0 };
export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

/* cached canvas texture: draw(ctx, w, h) runs once */
export function canvasTex(key, w, h, draw, opt = {}) {
  if (key && CACHE.has(key)) return CACHE.get(key);
  const c = canvas(w, h); const x = c.getContext('2d');
  draw(x, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = opt.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = opt.aniso ?? 8;
  if (opt.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(opt.repeat[0], opt.repeat[1]); }
  if (opt.nearest) { t.magFilter = THREE.NearestFilter; }
  t.generateMipmaps = opt.mipmaps ?? true;
  if (key) CACHE.set(key, t);
  TEXSTATS.count++;
  return t;
}
/* live canvas texture: you get {canvas, ctx, tex, redraw(fn)} and redraw at low Hz */
export function liveTex(w, h, opt = {}) {
  const c = canvas(w, h); const x = c.getContext('2d');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.generateMipmaps = opt.mipmaps ?? false; t.minFilter = THREE.LinearFilter;
  TEXSTATS.count++;
  return { canvas: c, ctx: x, tex: t, w, h, redraw(fn) { fn(x, w, h); t.needsUpdate = true; } };
}

/* ---------- 2D helpers ---------- */
export function rr(x, X, Y, W, H, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + W, Y, X + W, Y + H, r); x.arcTo(X + W, Y + H, X, Y + H, r); x.arcTo(X, Y + H, X, Y, r); x.arcTo(X, Y, X + W, Y, r); x.closePath(); }
export function fillRR(x, X, Y, W, H, r, fill) { rr(x, X, Y, W, H, r); x.fillStyle = fill; x.fill(); }
export function text(x, str, cx, cy, size, { weight = 700, color = '#fff', align = 'center', font = BRAND.FONT, maxW = 0, base = 'middle', track = 0 } = {}) {
  x.save(); x.font = `${weight} ${size}px ${font}`; x.fillStyle = color; x.textAlign = align; x.textBaseline = base;
  if (track) x.letterSpacing = `${track}px`;
  if (maxW) { const w = x.measureText(str).width; if (w > maxW) { const k = maxW / w; x.font = `${weight} ${size * k}px ${font}`; } }
  x.fillText(str, cx, cy); x.restore();
}
export function urdu(x, str, cx, cy, size, color = '#fff', align = 'center') { text(x, str, cx, cy, size, { weight: 400, color, align, font: BRAND.URDU }); }
export function noise2(x, w, h, n, alpha, size = 1, col = '0,0,0', rng = Math.random) {
  x.save(); for (let i = 0; i < n; i++) { x.fillStyle = `rgba(${col},${alpha * rng()})`; x.fillRect(rng() * w, rng() * h, size, size); } x.restore();
}
/* tileable value noise (Float32Array w*h in 0..1) */
export function valueNoise(w, h, cell, oct = 4, rng = Math.random) {
  const out = new Float32Array(w * h); let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++) {
    const cw = Math.max(1, Math.round(w / cell)), ch = Math.max(1, Math.round(h / cell));
    const g = new Float32Array(cw * ch); for (let i = 0; i < g.length; i++) g[i] = rng();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const fx = x / w * cw, fy = y / h * ch, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const a = g[(y0 % ch) * cw + x0 % cw], b = g[(y0 % ch) * cw + (x0 + 1) % cw], c = g[((y0 + 1) % ch) * cw + x0 % cw], d = g[((y0 + 1) % ch) * cw + (x0 + 1) % cw];
      out[y * w + x] += amp * ((a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy);
    }
    tot += amp; amp *= 0.5; cell /= 2;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}
/* height field → tangent-space normal map canvas texture */
export function normalFromHeight(key, hgt, w, h, strength = 2) {
  return canvasTex(key, w, h, (x) => {
    const img = x.createImageData(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const l = hgt[j * w + (i - 1 + w) % w], r = hgt[j * w + (i + 1) % w], u = hgt[((j - 1 + h) % h) * w + i], d = hgt[((j + 1) % h) * w + i];
      let nx = (l - r) * strength, ny = (u - d) * strength, nz = 1; const len = Math.hypot(nx, ny, nz);
      const k = (j * w + i) * 4; img.data[k] = (nx / len * 0.5 + 0.5) * 255; img.data[k + 1] = (ny / len * 0.5 + 0.5) * 255; img.data[k + 2] = (nz / len * 0.5 + 0.5) * 255; img.data[k + 3] = 255;
    }
    x.putImageData(img, 0, 0);
  }, { linear: true, repeat: [1, 1] });
}

/* ---------- QR-like code (deterministic, decorative; never encodes real URLs) ---------- */
export function drawQR(x, X, Y, S, seed = 1) {
  const n = 25, c = S / n; let s = seed >>> 0 || 1;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  x.fillStyle = '#fff'; x.fillRect(X - c, Y - c, S + 2 * c, S + 2 * c); x.fillStyle = '#111';
  const finder = (fx, fy) => { x.fillRect(X + fx * c, Y + fy * c, 7 * c, 7 * c); x.fillStyle = '#fff'; x.fillRect(X + (fx + 1) * c, Y + (fy + 1) * c, 5 * c, 5 * c); x.fillStyle = '#111'; x.fillRect(X + (fx + 2) * c, Y + (fy + 2) * c, 3 * c, 3 * c); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const inF = (i < 8 && j < 8) || (i > n - 9 && j < 8) || (i < 8 && j > n - 9); if (inF) continue;
    if (rnd() < 0.48) x.fillRect(X + i * c, Y + j * c, c + 0.5, c + 0.5);
  }
  finder(0, 0); finder(n - 7, 0); finder(0, n - 7);
}

/* ---------- BRAND MARKS ---------- */
/* PSO roundel, traced from the official mark (1600-unit design space):
   blue disc with a white keyline, a large green crescent on the left with a
   white edge, a yellow flame-sun in the upper right, and the heavy green
   "PSO" letters with a white outline across the middle. */
const SUN = [[1118,85],[1140,190],[1185,262],[1100,255],[1065,237],[990,200],[900,192],[840,230],[905,225],[950,265],[1000,330],[1050,365],[1092,385],[1060,420],[960,432],[860,460],[790,525],[1100,560],[1095,1015],[1130,1015],[1160,940],[1340,950],[1370,1010],[1440,1068],[1415,980],[1465,860],[1468,760],[1530,820],[1590,910],[1640,700],[1600,380],[1420,180]];
export function drawRoundel(x, cxp, cyp, S) {
  if (IMG.pso) { x.drawImage(IMG.pso, cxp - S / 2, cyp - S / 2, S, S); return; }
  x.save(); x.translate(cxp - S / 2, cyp - S / 2); x.scale(S / 1620, S / 1620);
  const C = [810, 810], R = 790;
  x.beginPath(); x.arc(C[0], C[1], R, 0, 6.2832); x.fillStyle = '#fff'; x.fill();
  x.beginPath(); x.arc(C[0], C[1], R - 6, 0, 6.2832); x.fillStyle = '#0B51A0'; x.fill();
  x.save(); x.beginPath(); x.arc(C[0], C[1], R - 10, 0, 6.2832); x.clip();
  x.beginPath(); x.moveTo(SUN[0][0], SUN[0][1]); for (const [px, py] of SUN) x.lineTo(px, py); x.closePath(); x.fillStyle = '#FEDC00'; x.fill();
  /* crescent: outer circle minus offset inner circle */
  const cres = (grow) => { x.beginPath(); x.arc(815, 812, 746 + grow, 0, 6.2832); x.arc(979, 669, 674 - grow, 0, 6.2832, true); };
  x.beginPath(); x.moveTo(495, -133); x.lineTo(1815, 1531); x.lineTo(1815, 1900); x.lineTo(-200, 1900); x.lineTo(-200, -133); x.closePath(); x.clip();
  cres(18); x.fillStyle = '#fff'; x.fill('evenodd');
  cres(0); x.fillStyle = '#05A34E'; x.fill('evenodd');
  x.restore();
  x.font = `italic 900 600px "Arial Black","Segoe UI Black","Helvetica Neue",Arial,sans-serif`;
  const tw = x.measureText('PSO').width, k = 1040 / tw;
  x.save(); x.translate(937, 965); x.scale(k, 1);
  x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.lineJoin = 'round';
  x.lineWidth = 36 / k; x.strokeStyle = '#fff'; x.strokeText('PSO', 0, 0);
  x.fillStyle = '#05A34E'; x.fillText('PSO', 0, 0); x.restore();
  x.restore();
}
/* Shop Stop: white "SHOP" on a green block, white "STOP" on a yellow block */
export function drawShopStop(x, X, Y, W, H) {
  if (IMG.shopStop) { fitImage(x, IMG.shopStop, X, Y, W, H); return; }
  const h = Math.min(H, W / 4.2), w = h * 4.2, ox = X + (W - w) / 2, oy = Y + (H - h) / 2;
  const g = x.createLinearGradient(ox, oy, ox + w * 0.5, oy + h); g.addColorStop(0, '#2E8F1E'); g.addColorStop(1, '#6DBE2B');
  x.fillStyle = g; x.fillRect(ox, oy, w * 0.5, h);
  x.fillStyle = '#F3E600'; x.fillRect(ox + w * 0.5, oy + h * 0.04, w * 0.5, h * 0.96);
  text(x, 'SHOP', ox + w * 0.25, oy + h * 0.54, h * 0.72, { weight: 900, color: '#fff', maxW: w * 0.44 });
  text(x, 'STOP', ox + w * 0.75, oy + h * 0.54, h * 0.72, { weight: 900, color: '#fff', maxW: w * 0.44 });
}
/* VIBE: lowercase heavy black "vibe"; the i's dot is a red disc in a black
   ring with a trail of pixel squares to the upper left */
export function drawVibe(x, X, Y, W, H, bg = '#fff') {
  if (IMG.vibe) { fitImage(x, IMG.vibe, X, Y, W, H); return; }
  if (bg) { x.fillStyle = bg; x.fillRect(X, Y, W, H); }
  const h = Math.min(H * 0.62, W / 2.6), cx = X + W / 2, base = Y + H / 2 + h * 0.42;
  x.save(); x.font = `900 ${h}px "Arial Black","Segoe UI Black",Arial,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.fillStyle = '#111'; x.fillText('vıbe', cx, base);               // dotless i, the dot is drawn below
  const tw = x.measureText('vıbe').width, iw = x.measureText('v').width + x.measureText('ı').width / 2;
  const dx = cx - tw / 2 + iw, dy = base - h * 0.86, r = h * 0.16;
  x.beginPath(); x.arc(dx, dy, r * 1.25, 0, 6.2832); x.fillStyle = '#111'; x.fill();
  x.beginPath(); x.arc(dx + r * 0.08, dy + r * 0.05, r * 0.8, 0, 6.2832); x.fillStyle = '#E3141B'; x.fill();
  const q = r * 0.32; x.fillStyle = '#111';
  for (const [a, b] of [[-1.5, -1.6], [-2.1, -1.2], [-1.9, -2.2], [-2.6, -1.8], [-2.4, -2.7], [-3.0, -2.3], [-1.3, -2.6], [-3.2, -1.4]]) x.fillRect(dx + a * r, dy + b * r, q, q);
  x.restore();
}
function fitImage(x, img, X, Y, W, H) { const k = Math.min(W / img.width, H / img.height); const w = img.width * k, h = img.height * k; x.drawImage(img, X + (W - w) / 2, Y + (H - h) / 2, w, h); }

/* decode embedded official logos (if any) before the world builds */
const IMG = { pso: null, shopStop: null, vibe: null };
export async function loadBrandImages() {
  for (const k of Object.keys(IMG)) {
    const src = BRAND_ASSETS[k]; if (!src) continue;
    try { const im = new Image(); im.src = src; await im.decode(); IMG[k] = im; } catch { /* fall back to redraw */ }
  }
  return { official: Object.keys(IMG).filter(k => IMG[k]) };
}
export function roundelTex(size = 512) { return canvasTex('roundel' + size, size, size, (x, w) => drawRoundel(x, w / 2, w / 2, w)); }
