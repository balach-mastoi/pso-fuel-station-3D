/* SCREEN CONTENT (WS9) — channel renderers and playlists. Pure canvas drawing,
   stateless: everything derives from (time, screen offset, env), so any number
   of screens can share it. Called by the screen manager at 4–8 Hz.
   Photo-safe: no flashing; the only full-frame change is a brand-colour wipe
   once per segment (≥ 8 s apart), pulses are smooth sines ≤ 1 Hz. */
import { BRAND } from '../core/config.js';
import { drawIcon } from './icons.js';
import { MENU, fmt } from '../sim/orders.js';

let TX = null;                          // ctx.tex, set by init
export const ENV = { night: 0, weather: null, stats: {}, photoSafe: false, laneStatus: null, t: 0 };
export function initPlaylists(tex) { TX = tex; }

const ease = (k) => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);
const clamp01 = (k) => Math.min(1, Math.max(0, k));
const F = BRAND.FONT;

function T(x, s, cx, cy, size, o = {}) { TX.text(x, s, cx, cy, size, o); }
/* kinetic typography: words rise in staggered, fade out at the end */
function kinetic(x, words, cx, cy, size, lt, dur, o = {}) {
  const st = o.stagger ?? 0.16, color = o.color || '#fff', weight = o.weight || 900, align = o.align || 'center';
  x.save(); x.font = `${weight} ${size}px ${F}`;
  const widths = words.map(w => x.measureText(w + ' ').width); const total = widths.reduce((a, b) => a + b, 0);
  let px = align === 'center' ? cx - total / 2 : cx;
  const out = clamp01((dur - lt) / 0.6);
  for (let i = 0; i < words.length; i++) {
    const k = ease((lt - (o.delay || 0) - i * st) / 0.5);
    x.globalAlpha = k * out; x.fillStyle = color; x.textAlign = 'left'; x.textBaseline = 'middle';
    x.fillText(words[i], px, cy + (1 - k) * size * 0.8);
    px += widths[i];
  }
  x.restore();
}
function bgGrad(x, w, h, a, b, ang = 0) { const g = x.createLinearGradient(0, 0, w * Math.cos(ang) + w * 0.2, h); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, w, h); }
function stripes(x, w, h, lt) {           // slow diagonal brand stripes, moving
  x.save(); x.globalAlpha = 0.12; const cols = [BRAND.psoGreen, BRAND.psoYellow, BRAND.psoBlue];
  const sh = (lt * 18) % (h * 0.6);
  for (let i = -2; i < 8; i++) { x.fillStyle = cols[(i + 30) % 3]; x.beginPath(); const X0 = i * h * 0.3 + sh; x.moveTo(X0, h); x.lineTo(X0 + h * 0.12, h); x.lineTo(X0 + h * 0.62, 0); x.lineTo(X0 + h * 0.5, 0); x.fill(); }
  x.restore();
}
function footer(x, w, h, txt, col = 'rgba(255,255,255,.6)') { T(x, txt, w - h * 0.03, h - h * 0.045, Math.max(9, h * 0.035), { weight: 600, color: col, align: 'right' }); }
const S = (h) => h; // readability

/* ---------- promo spots (10–20 s) ---------- */
export const SPOTS = {
  carient: { dur: 15, draw(x, w, h, lt, dur) {
    bgGrad(x, w, h, '#071a3a', '#0B51A0'); stripes(x, w, h, lt);
    const wide = w / h > 2.2, sz = Math.min(h * 0.9, w * 0.45);
    const bx = wide ? w * 0.78 : w * 0.72, by = h * 0.52;
    x.save(); x.globalAlpha = ease(lt / 0.8); x.translate(bx, by); x.rotate(Math.sin(lt * 0.6) * 0.05); drawIcon(x, 'oil', 0, 0, sz * (0.9 + 0.04 * Math.sin(lt))); x.restore();
    const gl = (lt * 0.35) % 1.4; x.save(); x.globalAlpha = 0.25; const g = x.createLinearGradient(bx - sz / 2 + gl * sz, 0, bx - sz / 2 + gl * sz + sz * 0.12, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(bx - sz / 2, by - sz / 2, sz, sz); x.restore();
    const L = wide ? w * 0.06 : w * 0.06;
    kinetic(x, ['CARIENT'], L, h * 0.3, h * 0.17, lt, dur, { align: 'left', color: BRAND.psoYellow });
    kinetic(x, ['trusted', 'protection'], L, h * 0.48, h * 0.1, lt, dur, { align: 'left', delay: 0.5 });
    kinetic(x, ['for', 'every', 'engine,', 'every', 'season.'], L, h * 0.62, h * 0.06, lt, dur, { align: 'left', delay: 1.1, weight: 600 });
    if (lt > 4) kinetic(x, ['Fuel + Carient bundle at the kiosk'], L, h * 0.8, h * 0.055, lt - 4, dur - 4, { align: 'left', color: BRAND.psoYellow, weight: 700 });
    footer(x, w, h, 'PSO Lubricants · prices at kiosk SIMULATED');
  } },
  grabgo: { dur: 12, draw(x, w, h, lt, dur) {
    bgGrad(x, w, h, '#f7f6ee', '#e9f3df');
    const lw = Math.min(w * 0.5, h * 1.0), lh = lw / 4.2;
    x.save(); x.globalAlpha = ease(lt / 0.6); TX.drawShopStop(x, w / 2 - lw / 2, h * 0.08, lw, lh); x.restore();
    kinetic(x, ['Grab', '&', 'Go'], w / 2, h * 0.08 + lh + h * 0.1, h * 0.13, lt, dur, { color: '#1b5e20' });
    const items = ['sandwich', 'samosa', 'fruit', 'chips', 'water', 'biscuit'];
    const n = Math.max(3, Math.min(6, Math.round(w / h * 2.2))), sz = Math.min(h * 0.32, w / (n + 1));
    const off = (lt * sz * 0.6) % (sz * 1.2);
    x.save(); x.fillStyle = '#cfd8c6'; x.fillRect(0, h * 0.82, w, h * 0.03); x.restore();
    for (let i = -1; i < n + 1; i++) drawIcon(x, items[(i + 6) % 6], i * sz * 1.2 + off + sz * 0.4, h * 0.66, sz);
    kinetic(x, ['Ready', 'in', 'under', 'a', 'minute', '—', 'or', 'at', 'your', 'car', 'window'], w / 2, h * 0.92, h * 0.05, lt, dur, { color: '#1b3a1b', weight: 700, delay: 1.2, stagger: 0.07 });
  } },
  vibe: { dur: 15, draw(x, w, h, lt, dur) {
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    const wide = w / h > 1.9;
    const lw = wide ? w * 0.3 : w * 0.55, lh = h * 0.3;
    TX.drawVibe(x, wide ? w * 0.04 : w / 2 - lw / 2, h * 0.04, lw, lh, '#fff');
    const cx = wide ? w * 0.75 : w * 0.5, cy = wide ? h * 0.55 : h * 0.58, sz = Math.min(h * 0.6, w * 0.45);
    x.save(); x.fillStyle = '#E3141B'; x.globalAlpha = 0.08 + 0.04 * Math.sin(lt * 1.2); x.beginPath(); x.arc(cx, cy, sz * 0.55, 0, 6.28); x.fill(); x.restore();
    drawIcon(x, 'chai', cx, cy + Math.sin(lt * 1.5) * h * 0.01, sz);
    const L = wide ? w * 0.06 : w * 0.5, al = wide ? 'left' : 'center';
    kinetic(x, ['Karak', 'chai.'], L, wide ? h * 0.52 : h * 0.86, h * 0.12, lt, dur, { align: al, color: '#111' });
    kinetic(x, ['Brewed', 'fresh,', 'sugar', 'your', 'way.'], L, wide ? h * 0.66 : h * 0.94, h * 0.055, lt, dur, { align: al, color: '#333', weight: 600, delay: 0.7 });
    if (wide) kinetic(x, ['Order', 'on', 'the', 'kiosk', '·', 'delivered', 'to', 'your', 'window'], L, h * 0.8, h * 0.05, lt, dur, { align: 'left', color: '#E3141B', weight: 800, delay: 1.6, stagger: 0.08 });
  } },
  fuelink: { dur: 14, draw(x, w, h, lt, dur) {
    bgGrad(x, w, h, '#0b1f3f', '#12345f'); stripes(x, w, h, lt);
    const cw = Math.min(w * 0.36, h * 0.95), ch = cw * 0.62, cx = w * 0.7 - cw / 2, cy = h * 0.5 - ch / 2;
    x.save(); x.translate(cx + cw / 2, cy + ch / 2); x.rotate(-0.08 + Math.sin(lt * 0.5) * 0.03); x.translate(-cw / 2, -ch / 2);
    const g = x.createLinearGradient(0, 0, cw, ch); g.addColorStop(0, '#12509E'); g.addColorStop(0.6, '#0a3570'); g.addColorStop(1, '#00A65A');
    TX.fillRR(x, 0, 0, cw, ch, cw * 0.06, g); TX.fillRR(x, cw * 0.08, ch * 0.34, cw * 0.14, ch * 0.2, 6, '#e8c96a');
    TX.drawRoundel(x, cw * 0.84, ch * 0.2, ch * 0.28);
    T(x, 'Fuelink', cw * 0.08, ch * 0.2, ch * 0.14, { align: 'left', weight: 900 });
    T(x, '•••• •••• •••• 4821', cw * 0.08, ch * 0.72, ch * 0.09, { align: 'left', weight: 600 });
    T(x, 'FLEET · SIMULATED', cw * 0.08, ch * 0.86, ch * 0.06, { align: 'left', weight: 600, color: '#cfe3ff' }); x.restore();
    const L = w * 0.06;
    kinetic(x, ['Fuelink'], L, h * 0.22, h * 0.13, lt, dur, { align: 'left', color: BRAND.psoYellow });
    kinetic(x, ['Your', 'fleet', 'fuel,', 'managed', '24/7'], L, h * 0.38, h * 0.065, lt, dur, { align: 'left', delay: 0.4 });
    const bars = [0.5, 0.72, 0.6, 0.85, 0.68, 0.92]; const bw = w * 0.035;
    for (let i = 0; i < 6; i++) { const k = ease((lt - 1 - i * 0.12) / 0.8) * clamp01((dur - lt) / 0.6); TX.fillRR(x, L + i * bw * 1.5, h * 0.84 - bars[i] * h * 0.3 * k, bw, bars[i] * h * 0.3 * k, 3, i % 2 ? BRAND.psoGreen : '#4c8ce0'); }
    kinetic(x, ['Limits', '·', 'alerts', '·', 'reports'], L + bw * 10, h * 0.76, h * 0.05, lt, dur, { align: 'left', delay: 1.6, weight: 700 });
  } },
  shaheen: { dur: 14, draw(x, w, h, lt, dur) {
    bgGrad(x, w, h, '#f0538a', '#b3245d');
    x.save(); x.globalAlpha = 0.18; x.strokeStyle = '#fff'; x.lineWidth = h * 0.012;
    for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(w * 0.8, h * 0.5, h * (0.18 + i * 0.12 + (lt * 0.03) % 0.12), 0, 6.28); x.stroke(); } x.restore();
    // stylised falcon wing
    x.save(); x.translate(w * 0.8, h * 0.5); x.rotate(Math.sin(lt * 0.8) * 0.06); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(-h * 0.25, h * 0.05); x.quadraticCurveTo(0, -h * 0.35, h * 0.28, -h * 0.2); x.quadraticCurveTo(h * 0.05, -h * 0.05, h * 0.1, h * 0.12); x.quadraticCurveTo(-h * 0.05, h * 0.02, -h * 0.25, h * 0.05); x.fill(); x.restore();
    kinetic(x, ['PSO', 'Shaheen'], w * 0.06, h * 0.3, h * 0.14, lt, dur, { align: 'left' });
    kinetic(x, ['Lane', 'S', '·', 'a', 'calm,', 'women-led', 'island'], w * 0.06, h * 0.5, h * 0.065, lt, dur, { align: 'left', delay: 0.5, weight: 700 });
    kinetic(x, ['Reserve', 'a', 'charger', 'or', 'a', 'slot', 'in', 'the', 'PSO', 'app'], w * 0.06, h * 0.66, h * 0.05, lt, dur, { align: 'left', delay: 1.2, weight: 600, stagger: 0.08 });
  } },
  ev: { dur: 14, draw(x, w, h, lt, dur, env) {
    bgGrad(x, w, h, '#03251a', '#00A65A');
    const st = env.stats.evStations; const n = st?.value ?? 9;
    // route line with stations lighting up
    const y0 = h * 0.72, x0 = w * 0.08, x1 = w * 0.92;
    x.save(); x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = h * 0.012; x.beginPath(); x.moveTo(x0, y0); x.bezierCurveTo(w * 0.35, y0 - h * 0.12, w * 0.6, y0 + h * 0.1, x1, y0 - h * 0.08); x.stroke();
    for (let i = 0; i < n; i++) { const k = i / (n - 1), px = x0 + (x1 - x0) * k, py = y0 - Math.sin(k * 3.1) * h * 0.05 - k * h * 0.06; const on = lt > 0.8 + i * 0.35;
      x.fillStyle = on ? BRAND.psoYellow : 'rgba(255,255,255,.3)'; x.beginPath(); x.arc(px, py, h * (on ? 0.022 : 0.015), 0, 6.28); x.fill(); }
    x.restore();
    T(x, 'Karachi', x0, y0 + h * 0.08, h * 0.045, { align: 'left', weight: 700 }); T(x, 'Peshawar', x1, y0 + h * 0.0, h * 0.045, { align: 'right', weight: 700 });
    const cnt = Math.min(n, Math.floor(clamp01((lt - 0.6) / 3) * n + 0.0001));
    kinetic(x, ['PSO', 'EV', 'network'], w * 0.06, h * 0.18, h * 0.1, lt, dur, { align: 'left' });
    T(x, String(cnt), w * 0.06, h * 0.42, h * 0.22, { align: 'left', weight: 900, color: BRAND.psoYellow });
    kinetic(x, ['EV', 'charging', 'stations', 'on', 'the', 'Karachi–Peshawar', 'route'], w * 0.06 + h * 0.2, h * 0.42, h * 0.05, lt, dur, { align: 'left', weight: 700, delay: 0.8, stagger: 0.06 });
    footer(x, w, h, st ? `Source: capstone report §${st.section} (${st.label})` : 'Source: capstone report');
  } },
  helmet: { dur: 12, draw(x, w, h, lt, dur) {
    bgGrad(x, w, h, '#101418', '#22303d');
    const cx = w * 0.72, cy = h * 0.52, sz = Math.min(h * 0.8, w * 0.4);
    drawIcon(x, 'helmet', cx, cy, sz);
    const sw = Math.sin(lt * 1.6);
    x.save(); x.translate(cx + sz * 0.12 + sw * sz * 0.1, cy - sz * 0.02); x.rotate(0.2); TX.fillRR(x, -sz * 0.04, -sz * 0.1, sz * 0.08, sz * 0.2, 4, '#3ac569'); x.restore();
    kinetic(x, ['Helmet', 'care'], w * 0.06, h * 0.3, h * 0.13, lt, dur, { align: 'left', color: '#3ac569' });
    kinetic(x, ['Free', 'visor', 'clean', 'at', 'the', 'motorcycle', 'island'], w * 0.06, h * 0.48, h * 0.055, lt, dur, { align: 'left', delay: 0.6, weight: 700, stagger: 0.08 });
    kinetic(x, ['Helmet', 'on,', 'strap', 'fastened', '—', 'ride', 'safe.'], w * 0.06, h * 0.62, h * 0.05, lt, dur, { align: 'left', delay: 1.3, weight: 600, stagger: 0.08 });
  } },
  quality: { dur: 12, draw(x, w, h, lt, dur) {
    bgGrad(x, w, h, '#ffffff', '#e5f5ec');
    const cx = w * 0.76, cy = h * 0.5, r = Math.min(h * 0.3, w * 0.16);
    x.save(); x.strokeStyle = '#00A65A'; x.lineWidth = r * 0.14; x.beginPath(); x.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + 6.283 * ease((lt - 0.3) / 1.2)); x.stroke();
    const k = ease((lt - 1.4) / 0.6); x.lineCap = 'round'; x.beginPath(); x.moveTo(cx - r * 0.45, cy); x.lineTo(cx - r * 0.45 + r * 0.3 * Math.min(1, k * 2), cy + r * 0.3 * Math.min(1, k * 2));
    if (k > 0.5) x.lineTo(cx - r * 0.15 + r * 0.6 * (k - 0.5) * 2, cy + r * 0.3 - r * 0.7 * (k - 0.5) * 2); x.stroke(); x.restore();
    TX.drawRoundel(x, w * 0.06 + h * 0.09, h * 0.18, h * 0.18);
    kinetic(x, ['Quality', 'tested', 'today'], w * 0.06, h * 0.42, h * 0.11, lt, dur, { align: 'left', color: '#0B51A0' });
    kinetic(x, ['Ask', 'for', 'a', 'density', 'check', 'at', 'any', 'island'], w * 0.06, h * 0.58, h * 0.055, lt, dur, { align: 'left', delay: 0.6, color: '#1b3a2a', weight: 700, stagger: 0.08 });
    kinetic(x, ['Zero', 'check', 'before', 'every', 'fill'], w * 0.06, h * 0.7, h * 0.05, lt, dur, { align: 'left', delay: 1.2, color: '#00A65A', weight: 700 });
  } },
};

/* ---------- news ("PSO Updates") — capstone items only, with section ---------- */
const NEWS_KEYS = ['outlets', 'raastOutlets', 'evStations', 'shopStopsRemodelled', 'solarTarget', 'capexPlan'];
const NOTICES = [
  'Engine off · no smoking · no phone calls at the pump',
  'Helmet on, strap fastened — ride safe',
  'Seat belts on, every seat',
  'Washrooms cleaned on a 30-minute log — rate us in the app',
  'Give way to pedestrians at the exit',
];
export function newsItems(stats) {
  const out = [];
  for (const k of NEWS_KEYS) { const s = stats[k]; if (!s) continue;
    const v = s.unit === 'PKR bn' ? `PKR ${s.value} bn` : s.unit === 'MW' ? `${s.value} MW` : fmt(s.value);
    out.push({ big: v, label: s.label, src: `§${s.section}` }); }
  return out;
}
function drawNews(x, w, h, lt, dur, env) {
  bgGrad(x, w, h, '#06101f', '#0d2547');
  const items = newsItems(env.stats);
  const hb = h * 0.16;
  x.fillStyle = BRAND.psoBlue; x.fillRect(0, 0, w, hb);
  TX.drawRoundel(x, hb * 0.6, hb / 2, hb * 0.8);
  T(x, 'PSO Updates', hb * 1.2, hb / 2, hb * 0.45, { align: 'left', weight: 900 });
  T(x, 'from the capstone report', w - hb * 0.3, hb / 2, hb * 0.26, { align: 'right', weight: 600, color: '#cfe3ff' });
  if (items.length) {
    const per = 4, idx = Math.floor(lt / per) % items.length, it = items[idx], k = ease((lt % per) / 0.6), o = clamp01((per - lt % per) / 0.4);
    x.save(); x.globalAlpha = k * o;
    T(x, it.big, w * 0.06, h * 0.45 + (1 - k) * h * 0.05, h * 0.2, { align: 'left', weight: 900, color: BRAND.psoYellow, maxW: w * 0.4 });
    T(x, it.label, w * 0.06, h * 0.64, h * 0.06, { align: 'left', weight: 700, maxW: w * 0.88 });
    T(x, `Source: capstone report ${it.src}`, w * 0.06, h * 0.73, h * 0.04, { align: 'left', weight: 600, color: '#9fb6d6' });
    x.restore();
  }
  ticker(x, w, h, lt, env);
}
export function ticker(x, w, h, lt, env, y0 = h * 0.84, th = h * 0.16) {
  x.fillStyle = '#000a'; x.fillRect(0, y0, w, th);
  x.fillStyle = BRAND.psoYellow; x.fillRect(0, y0, th * 1.8, th); T(x, 'NEWS', th * 0.9, y0 + th / 2, th * 0.42, { weight: 900, color: '#111' });
  const items = newsItems(env.stats).map(i => `${i.big} — ${i.label} (${i.src})`).concat(NOTICES);
  const str = items.join('   ◆   ') + '   ◆   ';
  x.save(); x.beginPath(); x.rect(th * 1.9, y0, w, th); x.clip();
  x.font = `700 ${th * 0.45}px ${F}`; const tw = x.measureText(str).width;
  const off = (lt * th * 1.6) % tw; x.fillStyle = '#fff'; x.textBaseline = 'middle';
  x.fillText(str, th * 2 - off, y0 + th / 2); x.fillText(str, th * 2 - off + tw, y0 + th / 2); x.restore();
}
function drawNotice(x, w, h, lt, dur, env, i) {
  bgGrad(x, w, h, '#0e1b0f', '#14442a');
  const n = NOTICES[i % NOTICES.length];
  TX.drawRoundel(x, h * 0.16, h * 0.18, h * 0.2);
  T(x, 'Station notice', h * 0.3, h * 0.18, h * 0.07, { align: 'left', weight: 800, color: BRAND.psoYellow });
  kinetic(x, n.split(' '), w / 2, h * 0.55, Math.min(h * 0.1, w * 0.045), lt, dur, { weight: 800, stagger: 0.08 });
  T(x, 'حفاظت پہلے · سلامتي پهريان', w / 2, h * 0.78, h * 0.07, { weight: 400, font: BRAND.URDU, color: '#d0f0dc' });
}

/* ---------- weather ---------- */
export function tempAt(hour) { return Math.round(20.5 + 7.5 * Math.sin((hour - 9) / 24 * Math.PI * 2)); }   // SIMULATED Hyderabad December curve
export function condOf(w) {
  if (!w) return { id: 'clear', en: 'Clear', ur: 'صاف' };
  if (w.rain > 0.5) return { id: 'storm', en: 'Heavy rain', ur: 'تیز بارش' };
  if (w.rain > 0.08) return { id: 'rain', en: 'Rain', ur: 'بارش' };
  if (/dust/.test(w.id || '')) return { id: 'dust', en: 'Dusty', ur: 'گرد' };
  if (/mist/.test(w.id || '')) return { id: 'mist', en: 'Mist', ur: 'دھند' };
  if ((w.cloud ?? 0) > 0.55) return { id: 'cloud', en: 'Cloudy', ur: 'ابر آلود' };
  return { id: 'clear', en: (w.night ?? 0) > 0.5 ? 'Clear night' : 'Sunny', ur: 'صاف' };
}
export function forecast(w) {
  const h0 = w?.hour ?? 12; const c = condOf(w); const out = [];
  for (let i = 1; i <= 6; i++) {
    const hr = (h0 + i) % 24; let id = c.id;
    if (id === 'storm' && i > 2) id = 'rain'; else if (id === 'rain' && i > 4) id = 'cloud';
    const night = hr < 6 || hr >= 18.5;
    out.push({ hour: Math.floor(hr), id, night, temp: tempAt(hr) - (id === 'rain' || id === 'storm' ? 3 : 0) });
  }
  return out;
}
export function rainOutlook(w) {
  const f = forecast(w); const r = f.find(x => x.id === 'rain' || x.id === 'storm');
  if (r) return `Rain expected near Qasimabad around ${fmtHour(r.hour)}.`;
  return (w?.night ?? 0) > 0.5 ? 'Clear skies over Hyderabad tonight.' : 'Dry and clear over Hyderabad for the next six hours.';
}
export const fmtHour = (h) => { const hh = Math.floor(h) % 24; return `${hh % 12 || 12} ${hh < 12 ? 'am' : 'pm'}`; };
export const fmtClock = (h) => { const hh = Math.floor(h) % 24, mm = Math.floor((h % 1) * 60); return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`; };
export function weatherIcon(x, id, cx, cy, s, night = false) {
  x.save();
  if (id === 'clear' || id === 'cloud' || id === 'dust') {
    if (night) { x.fillStyle = '#f3f0d8'; x.beginPath(); x.arc(cx - s * 0.08, cy - s * 0.05, s * 0.26, 0, 6.28); x.fill(); x.fillStyle = '#0d2547'; x.beginPath(); x.arc(cx + s * 0.04, cy - s * 0.12, s * 0.22, 0, 6.28); x.globalCompositeOperation = 'destination-out'; x.fill(); }
    else { x.fillStyle = '#FFD520'; x.beginPath(); x.arc(cx - s * 0.08, cy - s * 0.08, s * 0.22, 0, 6.28); x.fill(); x.strokeStyle = '#FFD520'; x.lineWidth = s * 0.05;
      for (let i = 0; i < 8; i++) { const a = i * 0.785; x.beginPath(); x.moveTo(cx - s * 0.08 + Math.cos(a) * s * 0.3, cy - s * 0.08 + Math.sin(a) * s * 0.3); x.lineTo(cx - s * 0.08 + Math.cos(a) * s * 0.38, cy - s * 0.08 + Math.sin(a) * s * 0.38); x.stroke(); } }
  }
  x.globalCompositeOperation = 'source-over';
  if (id !== 'clear') {
    x.fillStyle = id === 'dust' ? '#d8b27a' : id === 'mist' ? '#cfd6dd' : '#e8edf3';
    for (const [dx, dy, r] of [[-0.12, 0.08, 0.17], [0.06, 0.0, 0.22], [0.22, 0.1, 0.15]]) { x.beginPath(); x.arc(cx + dx * s, cy + dy * s, r * s, 0, 6.28); x.fill(); }
    x.fillRect(cx - s * 0.28, cy + s * 0.08, s * 0.64, s * 0.17);
  }
  if (id === 'rain' || id === 'storm') { x.strokeStyle = '#6fb3ff'; x.lineWidth = s * 0.04; x.lineCap = 'round'; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(cx - s * 0.2 + i * s * 0.14, cy + s * 0.32); x.lineTo(cx - s * 0.25 + i * s * 0.14, cy + s * 0.45); x.stroke(); } }
  if (id === 'storm') { x.fillStyle = '#FFD520'; x.beginPath(); x.moveTo(cx, cy + s * 0.25); x.lineTo(cx - s * 0.07, cy + s * 0.4); x.lineTo(cx, cy + s * 0.4); x.lineTo(cx - s * 0.05, cy + s * 0.52); x.lineTo(cx + s * 0.08, cy + s * 0.35); x.lineTo(cx + s * 0.01, cy + s * 0.35); x.fill(); }
  x.restore();
}
function drawWeather(x, w, h, lt, dur, env) {
  const wx = env.weather; const night = (wx?.night ?? env.night) > 0.5;
  bgGrad(x, w, h, night ? '#050b1a' : '#2a7fd4', night ? '#132a4f' : '#8ec5f0');
  const c = condOf(wx); const hour = wx?.hour ?? 12;
  T(x, 'Hyderabad, Sindh', w * 0.05, h * 0.12, h * 0.07, { align: 'left', weight: 800 });
  T(x, `${fmtClock(hour)} · ${c.en}`, w * 0.05, h * 0.22, h * 0.055, { align: 'left', weight: 600 });
  T(x, 'حیدرآباد', w * 0.95, h * 0.13, h * 0.08, { align: 'right', weight: 400, font: BRAND.URDU });
  const k = ease(lt / 0.8);
  weatherIcon(x, c.id, w * 0.16, h * 0.5, Math.min(h * 0.38, w * 0.2), night);
  T(x, `${tempAt(hour)}°`, w * 0.3, h * 0.5, h * 0.26, { align: 'left', weight: 300 });
  if (wx?.wind) T(x, `Wind ${Math.round(wx.wind.speed * 3.6)} km/h`, w * 0.3, h * 0.68, h * 0.045, { align: 'left', weight: 600 });
  const f = forecast(wx); const fx0 = w * 0.5, fw = (w * 0.46) / 6;
  for (let i = 0; i < 6; i++) { const it = f[i]; const a = ease((lt - 0.3 - i * 0.1) / 0.5);
    x.save(); x.globalAlpha = a * k; const cx = fx0 + fw * (i + 0.5);
    TX.fillRR(x, cx - fw * 0.44, h * 0.3, fw * 0.88, h * 0.48, 10, 'rgba(255,255,255,.12)');
    T(x, fmtHour(it.hour), cx, h * 0.36, h * 0.045, { weight: 700 });
    weatherIcon(x, it.id, cx, h * 0.52, Math.min(fw * 0.7, h * 0.18), it.night);
    T(x, `${it.temp}°`, cx, h * 0.7, h * 0.055, { weight: 700 }); x.restore(); }
  T(x, '6-hour outlook · in-game forecast · temperatures SIMULATED', w * 0.5, h * 0.9, h * 0.04, { weight: 600, color: 'rgba(255,255,255,.75)' });
}

/* ---------- menu board ---------- */
export function drawMenuBoard(x, w, h, lt, cats = ['hot', 'fresh', 'grab', 'cold']) {
  bgGrad(x, w, h, '#0e0e10', '#1c1c22');
  TX.drawVibe(x, w * 0.02, h * 0.02, w * 0.22, h * 0.14, null);
  T(x, 'Menu · مینو', w * 0.98, h * 0.09, h * 0.07, { align: 'right', weight: 800, color: BRAND.psoYellow });
  const cols = Math.min(cats.length, w / h > 1.4 ? 2 : 1); const rows = Math.ceil(cats.length / cols);
  const cw = w / cols, chh = (h * 0.78) / rows;
  cats.forEach((cat, ci) => {
    const X = (ci % cols) * cw, Y = h * 0.18 + Math.floor(ci / cols) * chh;
    const items = MENU.filter(m => m.cat === cat).slice(0, 4);
    T(x, { hot: 'Hot Beverages', cold: 'Cold Drinks', fresh: 'Fresh Bites', grab: 'Grab & Go', snacks: 'Snacks' }[cat] || cat, X + cw * 0.05, Y + chh * 0.08, chh * 0.11, { align: 'left', weight: 800, color: BRAND.psoGreen });
    items.forEach((it, i) => { const yy = Y + chh * (0.24 + i * 0.19);
      drawIcon(x, it.icon, X + cw * 0.1, yy, chh * 0.2);
      T(x, it.en, X + cw * 0.18, yy, chh * 0.085, { align: 'left', weight: 700, maxW: cw * 0.55 });
      T(x, `Rs ${fmt(it.price)}`, X + cw * 0.95, yy, chh * 0.085, { align: 'right', weight: 800, color: BRAND.psoYellow }); });
  });
  T(x, 'Prices SIMULATED · order from your car with the PSO app', w / 2, h * 0.975, h * 0.032, { weight: 600, color: 'rgba(255,255,255,.6)' });
}

/* ---------- playlists ---------- */
const SEG = (kind, dur, arg) => ({ kind, dur, arg });
export const PLAYLISTS = {
  mixed: [SEG('spot', 0, 'vibe'), SEG('weather', 9), SEG('spot', 0, 'carient'), SEG('news', 12), SEG('spot', 0, 'grabgo'), SEG('spot', 0, 'fuelink'), SEG('notice', 8, 0),
    SEG('spot', 0, 'shaheen'), SEG('spot', 0, 'ev'), SEG('weather', 9), SEG('spot', 0, 'helmet'), SEG('spot', 0, 'quality'), SEG('news', 12), SEG('notice', 8, 1)],
  promo: ['vibe', 'carient', 'grabgo', 'fuelink', 'shaheen', 'ev', 'helmet', 'quality'].map(s => SEG('spot', 0, s)),
  news: [SEG('news', 24), SEG('notice', 8, 2), SEG('news', 24), SEG('notice', 8, 3)],
  weather: [SEG('weather', 30)],
  menu: [SEG('menu', 20)],
};
function segDur(s, night) { const d = s.kind === 'spot' ? SPOTS[s.arg].dur : s.dur; return night ? d * 1.3 : d; }
function drawSeg(x, w, h, s, lt, dur, env) {
  if (s.kind === 'spot') return SPOTS[s.arg].draw(x, w, h, lt, dur, env);
  if (s.kind === 'news') return drawNews(x, w, h, lt, dur, env);
  if (s.kind === 'weather') return drawWeather(x, w, h, lt, dur, env);
  if (s.kind === 'notice') return drawNotice(x, w, h, lt, dur, env, s.arg);
  if (s.kind === 'menu') return drawMenuBoard(x, w, h, lt);
}
export function segmentAt(channel, t, night) {
  const pl = PLAYLISTS[channel] || PLAYLISTS.mixed;
  const total = pl.reduce((a, s) => a + segDur(s, night), 0);
  let tt = ((t % total) + total) % total, i = 0;
  while (tt >= segDur(pl[i], night)) { tt -= segDur(pl[i], night); i++; }
  return { pl, i, seg: pl[i], lt: tt, dur: segDur(pl[i], night) };
}
/* main entry: draw a channel at time t (seconds, include the screen's offset) */
export function drawChannel(x, w, h, t, channel = 'mixed', env = ENV) {
  const night = env.night > 0.5;
  const { pl, i, seg, lt, dur } = segmentAt(channel, t, night);
  x.save();
  const WIPE = night ? 1.0 : 0.7;
  if (lt < WIPE && pl.length > 1) {
    const prev = pl[(i - 1 + pl.length) % pl.length]; const pd = segDur(prev, night);
    const p = ease(lt / WIPE), edge = p * (w + h * 0.6);
    x.save(); drawSeg(x, w, h, prev, pd - 0.001, pd, env); x.restore();
    x.save(); x.beginPath(); x.moveTo(0, 0); x.lineTo(edge, 0); x.lineTo(edge - h * 0.6, h); x.lineTo(0, h); x.closePath(); x.clip(); drawSeg(x, w, h, seg, lt, dur, env); x.restore();
    const cols = [BRAND.psoBlue, BRAND.psoGreen, BRAND.psoYellow]; const bw = h * 0.07;
    for (let k = 0; k < 3; k++) { x.fillStyle = cols[k]; x.beginPath(); const e = edge + k * bw; x.moveTo(e, 0); x.lineTo(e + bw, 0); x.lineTo(e + bw - h * 0.6, h); x.lineTo(e - h * 0.6, h); x.fill(); }
  } else drawSeg(x, w, h, seg, lt, dur, env);
  x.restore();
  // night: calmer and dimmer (the material is dimmed too)
  if (env.night > 0.05) { x.fillStyle = `rgba(0,0,0,${0.18 * env.night})`; x.fillRect(0, 0, w, h); }
  return seg;
}
