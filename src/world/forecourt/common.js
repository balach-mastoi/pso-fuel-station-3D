/* Shared helpers for the forecourt: geometry utilities, texture atlases,
   trilingual sign art and private materials. */
import * as THREE from 'three';
import { BRAND } from '../../core/config.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _up = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _d = new THREE.Vector3();

/* tapered tube from a to b (open-ended cylinder); r0 at a, r1 at b */
export function tubeBetween(a, b, r0, r1 = r0, seg = 12, caps = false) {
  _d.subVectors(b, a); const len = _d.length();
  const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1, !caps);
  _q.setFromUnitVectors(_up, _d.normalize());
  _m.compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), _q, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(_m);
  return g;
}
/* box aligned from a to b (beam) with cross-section w (horizontal) x h (vertical) */
export function beamBetween(a, b, w, h) {
  const dx = b.x - a.x, dz = b.z - a.z, dy = b.y - a.y, len = Math.hypot(dx, dy, dz);
  const g = new THREE.BoxGeometry(w, h, len);
  const yaw = Math.atan2(dx, dz), pitch = -Math.asin(dy / len);
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}
export function xform(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
  return g;
}
/* plane whose uv covers rect r = {u0,v0,u1,v1} of an atlas */
export function atlasPlane(w, h, r) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, r.u0 + uv.getX(i) * (r.u1 - r.u0), r.v0 + uv.getY(i) * (r.v1 - r.v0));
  return g;
}
/* box with one face (+z) mapped to an atlas rect and the rest to a 1-texel border spot */
export function chamferBox(w, h, d, c) {
  // octagonal-profile prism (chamfered edges along x) — used for kerbs
  const s = new THREE.Shape();
  s.moveTo(-d / 2 + c, 0); s.lineTo(d / 2 - c, 0); s.lineTo(d / 2, c); s.lineTo(d / 2, h - c); s.lineTo(d / 2 - c, h);
  s.lineTo(-d / 2 + c, h); s.lineTo(-d / 2, h - c); s.lineTo(-d / 2, c); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
  g.translate(0, 0, -w / 2); g.rotateY(Math.PI / 2);
  return g;
}

/* Texture atlas: one canvas, many cells → one material, merged geometry. */
export function createAtlas(tex, key, W, H, cols, rows, opt = {}) {
  const cells = new Map();
  const c = tex.canvas(W, H); const x = c.getContext('2d');
  x.fillStyle = opt.bg || '#222'; x.fillRect(0, 0, W, H);
  const cw = W / cols, ch = H / rows;
  const A = {
    canvas: c, ctx: x, W, H,
    texture: null,
    /* draw(x2d, w, h) into the cell span at (col,row) of sx*sy cells; returns uv rect */
    add(name, col, row, sx, sy, draw) {
      const px = col * cw, py = row * ch, pw = sx * cw, ph = sy * ch;
      x.save(); x.beginPath(); x.rect(px, py, pw, ph); x.clip(); x.translate(px, py); draw(x, pw, ph); x.restore();
      const inset = 1.5;
      const r = { u0: (px + inset) / W, u1: (px + pw - inset) / W, v0: 1 - (py + ph - inset) / H, v1: 1 - (py + inset) / H, px, py, pw, ph };
      cells.set(name, r); return r;
    },
    get(name) { return cells.get(name); },
    finish() {
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true;
      A.texture = t; return t;
    },
  };
  return A;
}

/* ---- trilingual safety-sign art ---- */
export const SIGN_TEXT = {
  noSmoking: ['NO SMOKING', 'سگریٹ نوشی منع ہے', 'سگريٽ نوشي منع آهي'],
  engineOff: ['SWITCH OFF ENGINE', 'انجن بند کریں', 'انجڻ بند ڪريو'],
  noPhone: ['NO MOBILE PHONE WHILE FUELLING', 'فیولنگ کے دوران موبائل فون منع ہے', 'تيل ڀرڻ وقت موبائل فون منع آهي'],
  noFlame: ['NO OPEN FLAME', 'کھلی آگ منع ہے', 'کليل باهه منع آهي'],
  exit: ['EMERGENCY EXIT', 'ہنگامی راستہ', 'هنگامي رستو'],
  extinguisher: ['FIRE EXTINGUISHER', 'آگ بجھانے کا آلہ', 'باهه وسائڻ جو اوزار'],
  assembly: ['ASSEMBLY POINT', 'اجتماع کا مقام', 'گڏ ٿيڻ جي جاءِ'],
  estop: ['EMERGENCY STOP', 'ہنگامی بٹن', 'هنگامي بٽڻ'],
  eyewash: ['EYE WASH STATION', 'آنکھ دھونے کی جگہ', 'اکيون ڌوئڻ جي جاءِ'],
  spill: ['SPILL KIT', 'رساؤ کٹ', 'رسڻ واري ڪٽ'],
  earth: ['EARTH FIRST — BONDING POINT', 'پہلے ارتھنگ', 'پهريان ارٿنگ'],
  danger: ['DANGER — PETROLEUM, HIGHLY FLAMMABLE', 'خطرہ — انتہائی آتش گیر', 'خطرو — تمام گهڻو ٻرندڙ'],
  tankerBay: ['TANKER BAY — NO PARKING', 'ٹینکر بے — پارکنگ ممنوع', 'ٽينڪر بي — پارڪنگ منع'],
  callPoint: ['FIRE ALARM CALL POINT', 'فائر الارم', 'باهه جو الارم'],
  firstAid: ['FIRST AID', 'ابتدائی طبی امداد', 'شروعاتي طبي امداد'],
  sand: ['FIRE SAND', 'آگ بجھانے کی ریت', 'باهه وسائڻ واري واريءَ'],
};
/* kind: 'prohibit' (red ring+slash), 'safe' (green), 'fire' (red), 'warn' (yellow triangle), 'mandatory' (blue) */
export const SIGN_KIND = { noSmoking: 'prohibit', engineOff: 'mandatory', noPhone: 'prohibit', noFlame: 'prohibit', exit: 'safe', extinguisher: 'fire', assembly: 'safe', estop: 'fire', eyewash: 'safe', spill: 'mandatory', earth: 'mandatory', danger: 'warn', tankerBay: 'warn', callPoint: 'fire', firstAid: 'safe', sand: 'fire' };

export function drawSign(x, w, h, id, TX) {
  const [en, ur, sd] = SIGN_TEXT[id]; const kind = SIGN_KIND[id];
  const bg = { prohibit: '#ffffff', mandatory: '#ffffff', safe: '#0a8a43', fire: '#c8102e', warn: '#ffd21f' }[kind];
  const fg = { prohibit: '#111', mandatory: '#111', safe: '#fff', fire: '#fff', warn: '#111' }[kind];
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  x.strokeStyle = kind === 'warn' ? '#111' : 'rgba(0,0,0,.25)'; x.lineWidth = w * 0.02; x.strokeRect(w * 0.02, h * 0.02, w * 0.96, h * 0.96);
  const cx = w / 2, cy = h * 0.32, R = h * 0.22;
  drawPictogram(x, id, kind, cx, cy, R);
  TX.text(x, en, cx, h * 0.64, h * 0.075, { weight: 800, color: fg, maxW: w * 0.92 });
  TX.text(x, ur, cx, h * 0.77, h * 0.07, { weight: 400, color: fg, maxW: w * 0.9, font: BRAND.URDU });
  TX.text(x, sd, cx, h * 0.9, h * 0.065, { weight: 400, color: fg, maxW: w * 0.9, font: BRAND.URDU });
}

export function drawPictogram(x, id, kind, cx, cy, R) {
  x.save(); x.lineCap = 'round'; x.lineJoin = 'round';
  const ink = kind === 'safe' || kind === 'fire' ? '#fff' : '#111';
  if (kind === 'mandatory') { x.fillStyle = '#12509E'; x.beginPath(); x.arc(cx, cy, R, 0, 6.283); x.fill(); }
  if (kind === 'warn') { x.fillStyle = '#ffd21f'; x.strokeStyle = '#111'; x.lineWidth = R * 0.14; x.beginPath(); x.moveTo(cx, cy - R); x.lineTo(cx + R * 1.1, cy + R * 0.85); x.lineTo(cx - R * 1.1, cy + R * 0.85); x.closePath(); x.fill(); x.stroke(); }
  const icon = kind === 'mandatory' ? '#fff' : ink;
  x.fillStyle = icon; x.strokeStyle = icon; x.lineWidth = R * 0.12;
  const s = R / 100;
  switch (id) {
    case 'noSmoking':
      x.fillRect(cx - 60 * s, cy - 6 * s, 95 * s, 18 * s); x.fillStyle = '#c8102e'; x.fillRect(cx + 38 * s, cy - 6 * s, 16 * s, 18 * s);
      x.strokeStyle = '#555'; x.lineWidth = 5 * s; x.beginPath(); x.moveTo(cx + 50 * s, cy - 14 * s); x.bezierCurveTo(cx + 40 * s, cy - 40 * s, cx + 70 * s, cy - 45 * s, cx + 55 * s, cy - 70 * s); x.stroke(); break;
    case 'noPhone':
      x.fillRect(cx - 24 * s, cy - 55 * s, 48 * s, 110 * s); x.fillStyle = '#fff'; x.fillRect(cx - 17 * s, cy - 42 * s, 34 * s, 72 * s); break;
    case 'noFlame':
      x.beginPath(); x.moveTo(cx, cy - 60 * s); x.bezierCurveTo(cx + 50 * s, cy - 10 * s, cx + 40 * s, cy + 50 * s, cx, cy + 55 * s); x.bezierCurveTo(cx - 40 * s, cy + 50 * s, cx - 50 * s, cy - 5 * s, cx, cy - 60 * s); x.fill(); break;
    case 'engineOff':
      x.lineWidth = 12 * s; x.beginPath(); x.arc(cx, cy + 6 * s, 48 * s, -1.1, 4.25); x.stroke(); x.beginPath(); x.moveTo(cx, cy - 55 * s); x.lineTo(cx, cy + 5 * s); x.stroke(); break;
    case 'exit': case 'assembly': {
      if (id === 'exit') { // running figure + arrow
        x.beginPath(); x.arc(cx - 20 * s, cy - 55 * s, 13 * s, 0, 6.28); x.fill(); x.lineWidth = 14 * s;
        x.beginPath(); x.moveTo(cx - 25 * s, cy - 35 * s); x.lineTo(cx - 35 * s, cy + 10 * s); x.lineTo(cx - 5 * s, cy + 55 * s); x.moveTo(cx - 35 * s, cy + 10 * s); x.lineTo(cx - 70 * s, cy + 50 * s); x.moveTo(cx - 28 * s, cy - 25 * s); x.lineTo(cx + 5 * s, cy - 5 * s); x.stroke();
        x.beginPath(); x.moveTo(cx + 20 * s, cy - 15 * s); x.lineTo(cx + 85 * s, cy - 15 * s); x.lineTo(cx + 85 * s, cy - 40 * s); x.lineTo(cx + 115 * s, cy); x.lineTo(cx + 85 * s, cy + 40 * s); x.lineTo(cx + 85 * s, cy + 15 * s); x.lineTo(cx + 20 * s, cy + 15 * s); x.fill();
      } else { // four figures around a centre arrow set
        for (const [dx, dy] of [[-55, -45], [55, -45], [-55, 45], [55, 45]]) { x.beginPath(); x.arc(cx + dx * s, cy + dy * s - 18 * s, 10 * s, 0, 6.28); x.fill(); x.fillRect(cx + dx * s - 9 * s, cy + dy * s - 6 * s, 18 * s, 34 * s); }
        for (let a = 0; a < 4; a++) { x.save(); x.translate(cx, cy); x.rotate(a * Math.PI / 2 + Math.PI / 4); x.beginPath(); x.moveTo(0, -8 * s); x.lineTo(28 * s, -8 * s); x.lineTo(28 * s, -18 * s); x.lineTo(5 * s, 0); x.lineTo(28 * s, 18 * s); x.lineTo(28 * s, 8 * s); x.lineTo(0, 8 * s); x.fill(); x.restore(); }
      }
      break; }
    case 'extinguisher': case 'sand':
      x.beginPath(); x.roundRect?.(cx - 25 * s, cy - 40 * s, 50 * s, 100 * s, 18 * s); if (!x.roundRect) x.rect(cx - 25 * s, cy - 40 * s, 50 * s, 100 * s); x.fill();
      x.fillRect(cx - 10 * s, cy - 62 * s, 20 * s, 22 * s); x.lineWidth = 9 * s; x.beginPath(); x.moveTo(cx + 8 * s, cy - 56 * s); x.quadraticCurveTo(cx + 60 * s, cy - 60 * s, cx + 55 * s, cy - 10 * s); x.stroke(); break;
    case 'estop': case 'callPoint':
      x.beginPath(); x.arc(cx, cy, 70 * s, 0, 6.28); x.fillStyle = '#ffd21f'; x.fill(); x.beginPath(); x.arc(cx, cy, 45 * s, 0, 6.28); x.fillStyle = '#d0021b'; x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 6 * s; x.stroke(); break;
    case 'eyewash':
      x.beginPath(); x.ellipse(cx, cy + 10 * s, 60 * s, 32 * s, 0, 0, 6.28); x.lineWidth = 10 * s; x.stroke(); x.beginPath(); x.arc(cx, cy + 10 * s, 15 * s, 0, 6.28); x.fill();
      for (const dx of [-30, 0, 30]) { x.beginPath(); x.moveTo(cx + dx * s, cy - 70 * s); x.lineTo(cx + dx * s * 0.6, cy - 35 * s); x.stroke(); } break;
    case 'spill':
      x.beginPath(); x.moveTo(cx - 70 * s, cy + 30 * s); x.bezierCurveTo(cx - 60 * s, cy - 10 * s, cx - 10 * s, cy + 10 * s, cx, cy - 20 * s); x.bezierCurveTo(cx + 30 * s, cy + 15 * s, cx + 80 * s, cy - 5 * s, cx + 70 * s, cy + 40 * s); x.closePath(); x.fill();
      x.fillRect(cx - 18 * s, cy - 70 * s, 36 * s, 40 * s); break;
    case 'earth':
      x.lineWidth = 11 * s; x.beginPath(); x.moveTo(cx, cy - 60 * s); x.lineTo(cx, cy); x.stroke();
      for (const [w2, y2] of [[60, 0], [40, 22], [20, 44]]) { x.beginPath(); x.moveTo(cx - w2 * s, cy + y2 * s); x.lineTo(cx + w2 * s, cy + y2 * s); x.stroke(); } break;
    case 'danger': case 'tankerBay':
      x.fillStyle = '#111'; x.fillRect(cx - 7 * s, cy - 40 * s, 14 * s, 55 * s); x.beginPath(); x.arc(cx, cy + 32 * s, 9 * s, 0, 6.28); x.fill(); break;
    case 'firstAid':
      x.fillRect(cx - 18 * s, cy - 60 * s, 36 * s, 120 * s); x.fillRect(cx - 60 * s, cy - 18 * s, 120 * s, 36 * s); break;
    default: break;
  }
  if (kind === 'prohibit') { x.strokeStyle = '#c8102e'; x.lineWidth = R * 0.16; x.beginPath(); x.arc(cx, cy, R, 0, 6.283); x.stroke(); x.beginPath(); x.moveTo(cx - R * 0.7, cy - R * 0.7); x.lineTo(cx + R * 0.7, cy + R * 0.7); x.stroke(); }
  x.restore();
}

/* a private LED-capable material registered with the shared library so
   mats.updateLeds() ramps it with uNight */
export function ledTexMat(mats, name, map, dayI = 0.4, nightI = 2.2, params = {}) {
  if (mats.has(name)) return mats.get(name);
  const m = mats.make(name, { map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: dayI, roughness: 0.45, metalness: 0, ...params });
  m.userData.led = { dayI, nightI };
  return m;
}

/* radial gradient light-pool texture (for additive pools on the ground) */
export function poolTex(TX) {
  return TX.canvasTex('fcPool', 128, 128, (x, w) => {
    const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.55)'); g.addColorStop(0.7, 'rgba(255,255,255,.15)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, w);
  });
}
/* simple promise timer driven by game time (registered by index.js) */
export function createClock(ctx) {
  const waits = [];
  ctx.addUpdate('forecourt:clock', () => {
    const t = ctx.time.t;
    for (let i = waits.length - 1; i >= 0; i--) { const w = waits[i]; if ((w.until != null && t >= w.until) || (w.pred && w.pred())) { waits.splice(i, 1); w.res(); } }
  });
  return {
    wait: (s) => new Promise(res => waits.push({ until: ctx.time.t + s, res })),
    until: (pred, maxS = 120) => new Promise(res => { const until = ctx.time.t + maxS; waits.push({ pred: () => pred() || ctx.time.t >= until, res }); }),
  };
}
