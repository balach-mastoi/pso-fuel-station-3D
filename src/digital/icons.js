/* Procedurally illustrated item icons (canvas). drawIcon(x, kind, cx, cy, s)
   draws into a 2D context; iconURL(kind, size) caches a data URL for DOM tiles. */
const CACHE = new Map();

function cup(x, cx, cy, s, liquid, opt = {}) {
  const w = s * 0.42, h = s * 0.48, top = cy - h * 0.35;
  x.save();
  // glass
  x.beginPath(); x.moveTo(cx - w / 2, top); x.lineTo(cx + w / 2, top); x.lineTo(cx + w * 0.38, top + h); x.lineTo(cx - w * 0.38, top + h); x.closePath();
  x.fillStyle = opt.paper ? '#f4efe6' : 'rgba(230,240,250,.35)'; x.fill();
  x.lineWidth = s * 0.025; x.strokeStyle = opt.paper ? '#c9b89a' : 'rgba(255,255,255,.8)'; x.stroke();
  if (!opt.paper) { x.beginPath(); x.moveTo(cx - w / 2 * 0.92, top + h * 0.15); x.lineTo(cx + w / 2 * 0.92, top + h * 0.15); x.lineTo(cx + w * 0.37, top + h * 0.97); x.lineTo(cx - w * 0.37, top + h * 0.97); x.closePath(); x.fillStyle = liquid; x.fill(); }
  else { x.fillStyle = opt.band || '#12509E'; x.fillRect(cx - w * 0.44, top + h * 0.35, w * 0.86, h * 0.25); }
  if (opt.handle) { x.beginPath(); x.arc(cx + w * 0.5, top + h * 0.45, h * 0.2, -1.3, 1.3); x.lineWidth = s * 0.04; x.strokeStyle = opt.paper ? '#c9b89a' : '#ddd'; x.stroke(); }
  if (opt.steam) { x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = s * 0.022; x.lineCap = 'round';
    for (let i = -1; i <= 1; i++) { x.beginPath(); const sx = cx + i * w * 0.25; x.moveTo(sx, top - s * 0.04); x.bezierCurveTo(sx - s * 0.06, top - s * 0.12, sx + s * 0.06, top - s * 0.17, sx, top - s * 0.26); x.stroke(); } }
  if (opt.ice) { x.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 3; i++) x.fillRect(cx - w * 0.25 + i * w * 0.18, top + h * (0.25 + (i % 2) * 0.12), s * 0.08, s * 0.08); }
  if (opt.straw) { x.strokeStyle = opt.straw; x.lineWidth = s * 0.03; x.beginPath(); x.moveTo(cx + w * 0.1, top + h * 0.6); x.lineTo(cx + w * 0.35, top - s * 0.14); x.stroke(); }
  if (opt.lime) { x.beginPath(); x.arc(cx - w * 0.45, top + s * 0.02, s * 0.1, 0, 6.28); x.fillStyle = '#9bd94a'; x.fill(); x.strokeStyle = '#dff5b5'; x.lineWidth = s * 0.015; x.stroke(); }
  x.restore();
}
function bottle(x, cx, cy, s, body, cap, label, opt = {}) {
  const w = s * (opt.w || 0.36), h = s * 0.56, top = cy - h * 0.42;
  x.save();
  x.fillStyle = cap; x.fillRect(cx - w * 0.16, top - s * 0.12, w * 0.32, s * 0.12);
  x.beginPath(); x.moveTo(cx - w * 0.18, top); x.lineTo(cx + w * 0.18, top); x.lineTo(cx + w / 2, top + h * 0.18); x.lineTo(cx + w / 2, top + h); x.lineTo(cx - w / 2, top + h); x.lineTo(cx - w / 2, top + h * 0.18); x.closePath();
  x.fillStyle = body; x.fill();
  if (opt.handle) { x.lineWidth = s * 0.045; x.strokeStyle = body; x.beginPath(); x.moveTo(cx + w * 0.5, top + h * 0.2); x.lineTo(cx + w * 0.75, top + h * 0.2); x.lineTo(cx + w * 0.75, top + h * 0.5); x.lineTo(cx + w * 0.5, top + h * 0.5); x.stroke(); }
  x.fillStyle = '#fff'; x.fillRect(cx - w * 0.42, top + h * 0.38, w * 0.84, h * 0.34);
  x.fillStyle = opt.ink || '#12509E'; x.font = `900 ${s * 0.085}px Arial`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(label, cx, top + h * 0.55, w * 0.8);
  x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(cx - w * 0.4, top + h * 0.2, w * 0.08, h * 0.75);
  x.restore();
}

const DRAW = {
  chai: (x, c, y, s) => cup(x, c, y, s, '#b8773e', { steam: true, handle: false }),
  pinktea: (x, c, y, s) => cup(x, c, y, s, '#e79bb0', { steam: true }),
  coffee: (x, c, y, s) => cup(x, c, y, s, '#6b3f22', { paper: true, steam: true, band: '#111' }),
  kahwa: (x, c, y, s) => cup(x, c, y, s, '#c9b44a', { steam: true, handle: true }),
  lassi: (x, c, y, s) => cup(x, c, y, s, '#f5f1e4', { straw: '#00A65A' }),
  iced: (x, c, y, s) => cup(x, c, y, s, '#a8703d', { ice: true, straw: '#FFD520' }),
  lime: (x, c, y, s) => cup(x, c, y, s, 'rgba(190,240,130,.8)', { ice: true, lime: true }),
  cold: (x, c, y, s) => cup(x, c, y, s, '#c0392b', { ice: true, straw: '#fff' }),
  water: (x, c, y, s) => bottle(x, c, y, s, 'rgba(150,200,240,.85)', '#12509E', 'AQUA', { w: 0.3 }),
  roll: (x, c, y, s) => { x.save(); x.translate(c, y); x.rotate(-0.5); x.fillStyle = '#e0b46a'; x.beginPath(); x.ellipse(0, 0, s * 0.36, s * 0.13, 0, 0, 6.28); x.fill();
    x.fillStyle = '#c98c3a'; for (let i = -2; i <= 2; i++) { x.beginPath(); x.arc(i * s * 0.12, s * 0.02, s * 0.02, 0, 6.28); x.fill(); }
    x.fillStyle = '#7a3e1d'; x.beginPath(); x.ellipse(s * 0.33, 0, s * 0.05, s * 0.11, 0, 0, 6.28); x.fill(); x.fillStyle = '#4caf50'; x.fillRect(s * 0.3, -s * 0.06, s * 0.05, s * 0.04);
    x.fillStyle = '#fff'; x.fillRect(-s * 0.1, -s * 0.14, s * 0.2, s * 0.28); x.fillStyle = '#00A65A'; x.fillRect(-s * 0.1, -s * 0.02, s * 0.2, s * 0.04); x.restore(); },
  paratha: (x, c, y, s) => { x.save(); x.fillStyle = '#dcae62'; x.beginPath(); x.ellipse(c, y + s * 0.05, s * 0.38, s * 0.24, 0, 0, 6.28); x.fill();
    x.strokeStyle = '#b5823b'; x.lineWidth = s * 0.015; for (let i = 1; i < 4; i++) { x.beginPath(); x.ellipse(c, y + s * 0.05, s * 0.09 * i, s * 0.06 * i, 0, 0, 6.28); x.stroke(); }
    x.fillStyle = '#fff'; x.beginPath(); x.ellipse(c + s * 0.12, y - s * 0.02, s * 0.12, s * 0.08, 0.2, 0, 6.28); x.fill(); x.fillStyle = '#f5b301'; x.beginPath(); x.arc(c + s * 0.12, y - s * 0.02, s * 0.045, 0, 6.28); x.fill(); x.restore(); },
  burger: (x, c, y, s) => { x.save(); x.fillStyle = '#d89a45'; x.beginPath(); x.ellipse(c, y - s * 0.08, s * 0.3, s * 0.16, 0, Math.PI, 0); x.fill();
    x.fillStyle = '#5b2e14'; x.fillRect(c - s * 0.3, y - s * 0.06, s * 0.6, s * 0.08); x.fillStyle = '#6aa84f'; x.fillRect(c - s * 0.31, y - s * 0.08, s * 0.62, s * 0.03);
    x.fillStyle = '#f2c14e'; x.fillRect(c - s * 0.3, y + s * 0.02, s * 0.6, s * 0.03); x.fillStyle = '#d89a45'; x.beginPath(); x.ellipse(c, y + s * 0.06, s * 0.3, s * 0.08, 0, 0, Math.PI); x.fill();
    x.fillStyle = '#fff8'; for (let i = 0; i < 6; i++) { x.beginPath(); x.ellipse(c - s * 0.15 + i * s * 0.06, y - s * 0.17 + (i % 2) * s * 0.03, s * 0.012, s * 0.006, 0.4, 0, 6.28); x.fill(); } x.restore(); },
  sandwich: (x, c, y, s) => { x.save(); const t = (dy, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(c - s * 0.32, y + s * 0.15 + dy); x.lineTo(c + s * 0.32, y + s * 0.15 + dy); x.lineTo(c, y - s * 0.22 + dy); x.closePath(); x.fill(); };
    t(0.04 * s, '#e9cfa0'); t(0.0, '#6aa84f'); t(-0.02 * s, '#f6d365'); t(-0.05 * s, '#f1e3c6');
    x.strokeStyle = '#c9a36a'; x.lineWidth = s * 0.02; x.stroke(); x.fillStyle = '#12509E'; x.fillRect(c - s * 0.32, y + s * 0.19, s * 0.64, s * 0.06); x.restore(); },
  samosa: (x, c, y, s) => { x.save(); for (const [dx, dy, r] of [[-0.17, 0.08, -0.2], [0.17, 0.08, 0.2], [0, -0.06, 0]]) { x.save(); x.translate(c + dx * s, y + dy * s); x.rotate(r);
      x.fillStyle = '#d8953b'; x.beginPath(); x.moveTo(-s * 0.16, s * 0.1); x.lineTo(s * 0.16, s * 0.1); x.lineTo(0, -s * 0.17); x.closePath(); x.fill(); x.strokeStyle = '#a7661c'; x.lineWidth = s * 0.015; x.stroke(); x.restore(); }
    x.fillStyle = '#2e7d32'; x.beginPath(); x.ellipse(c + s * 0.3, y + s * 0.2, s * 0.07, s * 0.04, 0, 0, 6.28); x.fill(); x.restore(); },
  fruit: (x, c, y, s) => { x.save(); x.fillStyle = 'rgba(240,240,250,.5)'; x.beginPath(); x.moveTo(c - s * 0.28, y - s * 0.1); x.lineTo(c + s * 0.28, y - s * 0.1); x.lineTo(c + s * 0.2, y + s * 0.25); x.lineTo(c - s * 0.2, y + s * 0.25); x.fill();
    const col = ['#e53935', '#fdd835', '#43a047', '#fb8c00', '#8e24aa', '#f06292'];
    for (let i = 0; i < 9; i++) { x.fillStyle = col[i % 6]; x.beginPath(); x.arc(c - s * 0.2 + (i % 4) * s * 0.13, y - s * 0.12 + Math.floor(i / 4) * s * 0.09, s * 0.06, 0, 6.28); x.fill(); } x.restore(); },
  chips: (x, c, y, s) => { x.save(); x.fillStyle = '#FFD520'; x.beginPath(); x.moveTo(c - s * 0.24, y - s * 0.3); x.lineTo(c + s * 0.24, y - s * 0.3); x.lineTo(c + s * 0.28, y + s * 0.3); x.lineTo(c - s * 0.28, y + s * 0.3); x.closePath(); x.fill();
    x.fillStyle = '#d32f2f'; x.fillRect(c - s * 0.26, y - s * 0.06, s * 0.52, s * 0.14); x.fillStyle = '#fff'; x.font = `900 ${s * 0.09}px Arial`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('NIMKO', c, y + s * 0.01);
    x.fillStyle = '#c58b2a'; for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(c - s * 0.15 + (i % 3) * s * 0.15, y + s * 0.17 + Math.floor(i / 3) * s * 0.06, s * 0.03, 0, 6.28); x.fill(); } x.restore(); },
  biscuit: (x, c, y, s) => { x.save(); for (let i = 0; i < 3; i++) { x.fillStyle = ['#d9a55b', '#e3b56d', '#cf9a4e'][i]; x.beginPath(); x.arc(c - s * 0.12 + i * s * 0.12, y + s * 0.05 - i * s * 0.05, s * 0.17, 0, 6.28); x.fill();
      x.fillStyle = '#a8742f'; for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(c - s * 0.12 + i * s * 0.12 + Math.cos(k * 1.3) * s * 0.08, y + s * 0.05 - i * s * 0.05 + Math.sin(k * 1.3) * s * 0.08, s * 0.012, 0, 6.28); x.fill(); } } x.restore(); },
  bar: (x, c, y, s) => { x.save(); x.translate(c, y); x.rotate(-0.25); x.fillStyle = '#c98c3a'; x.fillRect(-s * 0.34, -s * 0.12, s * 0.68, s * 0.24);
    x.fillStyle = '#e8c27a'; for (let i = 0; i < 14; i++) { x.beginPath(); x.ellipse(-s * 0.3 + (i % 7) * s * 0.1, -s * 0.05 + Math.floor(i / 7) * s * 0.1, s * 0.035, s * 0.025, 0, 0, 6.28); x.fill(); } x.restore(); },
  bottle: (x, c, y, s) => bottle(x, c, y, s, '#3fa9f5', '#0d47a1', 'WASH', { handle: true }),
  wiper: (x, c, y, s) => { x.save(); x.lineCap = 'round'; x.strokeStyle = '#222'; x.lineWidth = s * 0.06; x.beginPath(); x.moveTo(c - s * 0.32, y + s * 0.2); x.lineTo(c + s * 0.3, y - s * 0.22); x.stroke();
    x.strokeStyle = '#555'; x.lineWidth = s * 0.03; x.beginPath(); x.moveTo(c - s * 0.25, y + s * 0.25); x.lineTo(c + s * 0.35, y - s * 0.17); x.stroke();
    x.strokeStyle = '#9aa0a6'; x.lineWidth = s * 0.035; x.beginPath(); x.moveTo(c, y); x.lineTo(c + s * 0.05, y + s * 0.3); x.stroke(); x.restore(); },
  gauge: (x, c, y, s) => { x.save(); x.fillStyle = '#263238'; x.beginPath(); x.arc(c, y - s * 0.05, s * 0.22, 0, 6.28); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(c, y - s * 0.05, s * 0.18, 0, 6.28); x.fill();
    x.strokeStyle = '#d32f2f'; x.lineWidth = s * 0.025; x.beginPath(); x.moveTo(c, y - s * 0.05); x.lineTo(c + s * 0.11, y - s * 0.13); x.stroke(); x.fillStyle = '#9aa0a6'; x.fillRect(c - s * 0.03, y + s * 0.15, s * 0.06, s * 0.2);
    x.strokeStyle = '#333'; x.lineWidth = s * 0.012; for (let i = 0; i < 9; i++) { const a = Math.PI * (0.8 + i * 0.175); x.beginPath(); x.moveTo(c + Math.cos(a) * s * 0.15, y - s * 0.05 + Math.sin(a) * s * 0.15); x.lineTo(c + Math.cos(a) * s * 0.17, y - s * 0.05 + Math.sin(a) * s * 0.17); x.stroke(); } x.restore(); },
  helmet: (x, c, y, s) => { x.save(); x.fillStyle = '#111'; x.beginPath(); x.arc(c, y + s * 0.02, s * 0.3, Math.PI, 0); x.lineTo(c + s * 0.3, y + s * 0.2); x.lineTo(c - s * 0.3, y + s * 0.2); x.closePath(); x.fill();
    x.fillStyle = 'rgba(120,180,240,.75)'; x.beginPath(); x.moveTo(c - s * 0.05, y - s * 0.08); x.lineTo(c + s * 0.3, y - s * 0.08); x.lineTo(c + s * 0.3, y + s * 0.08); x.lineTo(c - s * 0.02, y + s * 0.08); x.closePath(); x.fill();
    x.fillStyle = '#00A65A'; x.fillRect(c - s * 0.28, y + s * 0.0, s * 0.18, s * 0.04); x.restore(); },
  spray: (x, c, y, s) => bottle(x, c, y, s, '#ef6c00', '#212121', 'CHAIN', { w: 0.28, ink: '#ef6c00' }),
  cape: (x, c, y, s) => { x.save(); x.fillStyle = '#1565c0'; x.beginPath(); x.moveTo(c, y - s * 0.3); x.lineTo(c + s * 0.3, y + s * 0.28); x.lineTo(c - s * 0.3, y + s * 0.28); x.closePath(); x.fill();
    x.fillStyle = '#90caf9'; for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(c - s * 0.2 + i * s * 0.1, y - s * 0.32); x.quadraticCurveTo(c - s * 0.17 + i * s * 0.1, y - s * 0.25, c - s * 0.2 + i * s * 0.1, y - s * 0.22); x.quadraticCurveTo(c - s * 0.23 + i * s * 0.1, y - s * 0.25, c - s * 0.2 + i * s * 0.1, y - s * 0.32); x.fill(); } x.restore(); },
  oil: (x, c, y, s) => bottle(x, c, y, s, '#0B51A0', '#FFD520', 'CARIENT', { handle: true, ink: '#0B51A0' }),
  oilMoto: (x, c, y, s) => bottle(x, c, y, s, '#d32f2f', '#111', 'BLAZE 4T', { w: 0.3, ink: '#d32f2f' }),
  oilDiesel: (x, c, y, s) => bottle(x, c, y, s, '#00A65A', '#111', 'DEO', { handle: true, ink: '#007a43' }),
  fuel: (x, c, y, s) => { x.save(); x.fillStyle = '#12509E'; x.fillRect(c - s * 0.2, y - s * 0.3, s * 0.32, s * 0.6); x.fillStyle = '#cfe3ff'; x.fillRect(c - s * 0.15, y - s * 0.24, s * 0.22, s * 0.16);
    x.strokeStyle = '#111'; x.lineWidth = s * 0.04; x.beginPath(); x.moveTo(c + s * 0.12, y - s * 0.1); x.lineTo(c + s * 0.26, y - s * 0.1); x.lineTo(c + s * 0.26, y + s * 0.18); x.stroke();
    x.fillStyle = '#00A65A'; x.fillRect(c - s * 0.2, y + s * 0.12, s * 0.32, s * 0.06); x.restore(); },
};

export const ICON_KINDS = Object.keys(DRAW);
export function drawIcon(x, kind, cx, cy, s) {
  const f = DRAW[kind] || DRAW.chai;
  x.save();
  const g = x.createRadialGradient(cx, cy, s * 0.05, cx, cy, s * 0.5); g.addColorStop(0, 'rgba(255,213,32,.18)'); g.addColorStop(1, 'rgba(255,213,32,0)');
  x.fillStyle = g; x.fillRect(cx - s / 2, cy - s / 2, s, s);
  x.fillStyle = 'rgba(0,0,0,.25)'; x.beginPath(); x.ellipse(cx, cy + s * 0.34, s * 0.3, s * 0.05, 0, 0, 6.28); x.fill();
  f(x, cx, cy, s); x.restore();
}
export function iconURL(kind, size = 128) {
  const k = kind + size; if (CACHE.has(k)) return CACHE.get(k);
  const c = document.createElement('canvas'); c.width = c.height = size;
  drawIcon(c.getContext('2d'), kind, size / 2, size / 2, size);
  const u = c.toDataURL('image/png'); CACHE.set(k, u); return u;
}
