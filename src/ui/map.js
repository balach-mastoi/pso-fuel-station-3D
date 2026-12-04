/* Site map (key M): drawn from src/data/site.js — zones, gates, islands,
   buildings, park and lake, one-way circulation arrows, your position and
   heading, points of interest, fast travel, and a "Site plan" PNG export
   (also used by the HSE pack: services.ui.exportSitePlan()). */
import { fuellingPoints } from '../data/site.js';
import { t } from './i18n.js';
import { esc } from '../exhibit/fmt.js';

const VIEW = { x0: -92, x1: 92, z0: -96, z1: 68 };
const COL = { bg: '#101722', site: '#1b2b22', road: '#2b2e33', path: '#5b5d61', median: '#2f4a30', drive: '#3a3d43', arrow: '#e9eef5', canopy: 'rgba(18,80,158,.55)', island: '#cfd6df',
  moto: 'rgba(0,166,90,.45)', shaheen: 'rgba(240,83,138,.55)', ev: 'rgba(0,166,90,.35)', building: '#c9c3b5', autocare: 'rgba(242,101,34,.55)', wash: 'rgba(29,95,168,.55)', water: '#3a87c9',
  tank: 'rgba(239,68,68,.45)', parking: '#2e3238', park: '#2c5a2f', lake: '#2f78b8', text: '#f2f6fa', label: '#0d1420' };

export const POIS = [
  { name: 'IN gate & entry screen', x: 70, z: -52, look: [74, -60] }, { name: 'Price pylon', x: 60, z: -56, look: [64, -61] },
  { name: 'Main canopy — island 1 (Fast Lane)', x: -17, z: -40, look: [-21, -31] }, { name: 'Main canopy — island 3', x: 3, z: -40, look: [7, -31] },
  { name: 'Motorcycle island & helmet care', x: -42, z: -45, look: [-42, -31] }, { name: 'PSO Shaheen', x: 52, z: -45, look: [52, -30] },
  { name: 'Tanker bay', x: 40, z: -46, look: [35, -32] }, { name: 'EV hub & lounge', x: 57, z: -14, look: [57, 2] },
  { name: 'Shop Stop', x: -21, z: -3, look: [-21, 5] }, { name: 'VIBE Café', x: 1, z: -3, look: [1, 5] }, { name: 'Washrooms', x: 17, z: -3, look: [17, 5] },
  { name: 'Musalla & office', x: 27, z: -3, look: [27, 5] }, { name: 'PSO AutoCare', x: -57, z: -3, look: [-57, 6] }, { name: 'PSO AutoWash', x: -62, z: -26, look: [-75, -26] },
  { name: 'Rainwater & water corner', x: -72, z: 5, look: [-80, 5] }, { name: 'Parking & muster point', x: 50, z: 30, look: [60, 31] }, { name: 'PSO Bagh — lake', x: 10, z: 42, look: [10, 52] },
];

export function createMap(U) {
  const { ctx } = U;
  const S = ctx.site;
  let cv = null, timer = 0;

  function draw(x, W, H, { player = true, legend = false } = {}) {
    const k = Math.min(W / (VIEW.x1 - VIEW.x0), H / (VIEW.z1 - VIEW.z0));
    const ox = (W - (VIEW.x1 - VIEW.x0) * k) / 2, oz = (H - (VIEW.z1 - VIEW.z0) * k) / 2;
    const X = (wx) => ox + (wx - VIEW.x0) * k, Z = (wz) => oz + (wz - VIEW.z0) * k;
    const rect = (o, fill, stroke) => { x.fillStyle = fill; x.fillRect(X(o.x0), Z(o.z0), (o.x1 - o.x0) * k, (o.z1 - o.z0) * k); if (stroke) { x.strokeStyle = stroke; x.lineWidth = Math.max(1, k * 0.25); x.strokeRect(X(o.x0), Z(o.z0), (o.x1 - o.x0) * k, (o.z1 - o.z0) * k); } };
    const label = (s, wx, wz, size = 2.4, col = COL.text, bold = 700) => { x.font = `${bold} ${Math.max(9, size * k)}px "Segoe UI",Arial,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = Math.max(2, k * 0.6); x.strokeStyle = '#000a'; x.strokeText(s, X(wx), Z(wz)); x.fillStyle = col; x.fillText(s, X(wx), Z(wz)); };
    const arrow = (wx, wz, dx, dz, len = 3) => {
      const a = Math.atan2(dz, dx), L = len * k; x.save(); x.translate(X(wx), Z(wz)); x.rotate(a); x.fillStyle = COL.arrow; x.globalAlpha = 0.85;
      x.beginPath(); x.moveTo(L / 2, 0); x.lineTo(-L / 2, -L * 0.32); x.lineTo(-L * 0.25, 0); x.lineTo(-L / 2, L * 0.32); x.closePath(); x.fill(); x.restore();
    };
    x.fillStyle = COL.bg; x.fillRect(0, 0, W, H);
    rect(S.bounds, COL.site);
    /* public road */
    const R0 = { x0: VIEW.x0, x1: VIEW.x1 };
    rect({ ...R0, ...S.road.footpathN }, COL.path); rect({ ...R0, ...S.road.northCarriageway }, COL.road); rect({ ...R0, ...S.road.median }, COL.median);
    rect({ ...R0, ...S.road.southCarriageway }, COL.road); rect({ ...R0, ...S.road.footpathS }, COL.path);
    for (let wx = VIEW.x0 + 6; wx < VIEW.x1; wx += 16) { arrow(wx, (S.road.southCarriageway.z0 + S.road.southCarriageway.z1) / 2, S.road.southCarriageway.dir, 0, 4); arrow(wx + 8, (S.road.northCarriageway.z0 + S.road.northCarriageway.z1) / 2, S.road.northCarriageway.dir, 0, 4); }
    label('Autobahn Road — westbound (left-hand traffic)', 0, (S.road.southCarriageway.z0 + S.road.southCarriageway.z1) / 2 + 2.2, 2.2, '#cfd6df', 600);
    rect({ x0: S.bounds.x0, x1: S.bounds.x1, ...S.frontage }, '#22382a');
    /* drives with one-way arrows */
    const dirv = { west: [-1, 0], east: [1, 0], north: [0, -1], south: [0, 1] };
    for (const d of Object.values(S.drives)) {
      rect(d, COL.drive); const [dx, dz] = dirv[d.dir];
      const horiz = dx !== 0, len = horiz ? d.x1 - d.x0 : d.z1 - d.z0, n = Math.max(1, Math.floor(len / 12));
      for (let i = 0; i < n; i++) { const f = (i + 0.5) / n; arrow(horiz ? d.x0 + f * len : (d.x0 + d.x1) / 2, horiz ? (d.z0 + d.z1) / 2 : d.z0 + f * len, dx, dz); }
    }
    /* fuelling lanes (south-bound under the canopy) */
    rect({ x0: S.canopy.x0, x1: S.canopy.x1, z0: S.canopy.z0, z1: S.canopy.z1 }, '#3b3f45');
    for (const isl of S.islands) for (const sx of [-3.6, 3.6]) arrow(isl.x + sx, -40, 0, 1, 2.6);
    rect(S.canopy, COL.canopy, '#5b9cf0');
    for (const isl of S.islands) { rect({ x0: isl.x - S.island.width / 2, x1: isl.x + S.island.width / 2, z0: isl.z0, z1: isl.z1 }, isl.fastLane ? '#FFD520' : COL.island); label(String(isl.id), isl.x, isl.z0 - 2, 2.2); }
    label('Main canopy', 0, S.canopy.z1 - 2.5, 2.6);
    label('Fast Lane', S.islands[0].x, S.islands[0].z1 + 2, 1.9, '#FFD520');
    rect(S.moto, COL.moto, '#00A65A'); rect({ x0: S.moto.islandX - 1, x1: S.moto.islandX + 1, z0: S.moto.z0i, z1: S.moto.z1i }, COL.island); label('Moto', S.moto.islandX, S.moto.z0 + 2.4, 2.1);
    rect(S.shaheen, COL.shaheen, '#F0538A'); rect({ x0: S.shaheen.islandX - 1.2, x1: S.shaheen.islandX + 1.2, z0: S.shaheen.z0i, z1: S.shaheen.z1i }, COL.island); rect(S.shaheen.lounge, '#f6a5c3'); label('PSO Shaheen', S.shaheen.islandX, S.shaheen.z0 + 3, 2.3);
    rect(S.tankFarm, COL.tank, '#ef4444'); label('Tanks', (S.tankFarm.x0 + S.tankFarm.x1) / 2, S.tankFarm.z0 + 3, 1.8);
    for (const f of S.fillPoints) { x.fillStyle = '#ffb4b4'; x.beginPath(); x.arc(X(f.x), Z(f.z), Math.max(2, k * 0.5), 0, 6.283); x.fill(); }
    rect(S.ev, COL.ev, '#00A65A'); rect(S.ev.lounge, '#9ad6b5'); label('EV hub', (S.ev.x0 + S.ev.x1) / 2 + 4, S.ev.z0 + 4, 2.4); label('Lounge', (S.ev.lounge.x0 + S.ev.lounge.x1) / 2, (S.ev.lounge.z0 + S.ev.lounge.z1) / 2, 1.8, COL.label);
    /* building units */
    const B = S.building, ucol = { shopStop: '#7cc36a', vibe: '#e8e1d2', washrooms: '#a9c6e8', musalla: '#d9cfa8', office: '#b7b7b7' }, uname = { shopStop: 'Shop Stop', vibe: 'VIBE', washrooms: 'WC', musalla: 'Musalla', office: 'Office' };
    for (const [id, u] of Object.entries(B.units)) { rect({ x0: u.x0, x1: u.x1, z0: B.z0, z1: B.z1 }, ucol[id], '#0006'); label(uname[id], (u.x0 + u.x1) / 2, (B.z0 + B.z1) / 2, id === 'office' ? 1.4 : 2.2, COL.label); }
    rect(S.autocare, COL.autocare, '#F26522'); label('AutoCare', (S.autocare.x0 + S.autocare.x1) / 2, (S.autocare.z0 + S.autocare.z1) / 2, 2.4);
    rect(S.autowash, COL.wash, '#5b9cf0'); label('AutoWash', (S.autowash.x0 + S.autowash.x1) / 2, (S.autowash.z0 + S.autowash.z1) / 2, 2.2);
    arrow(S.autowash.laneX, (S.autowash.z0 + S.autowash.z1) / 2 + 6, 0, -1, 3);
    rect(S.rainwater, COL.water); label('Rain', (S.rainwater.x0 + S.rainwater.x1) / 2, (S.rainwater.z0 + S.rainwater.z1) / 2, 1.7);
    rect(S.parking, COL.parking); for (let px = S.parking.x0 + 1; px < S.parking.x1; px += 2.6) { x.strokeStyle = '#ffffff40'; x.lineWidth = 1; x.beginPath(); x.moveTo(X(px), Z(S.parking.z0 + 0.5)); x.lineTo(X(px), Z(S.parking.z0 + 5.5)); x.moveTo(X(px), Z(S.parking.z1 - 5.5)); x.lineTo(X(px), Z(S.parking.z1 - 0.5)); x.stroke(); }
    label('Parking', 10, (S.parking.z0 + S.parking.z1) / 2, 2.2);
    const m = S.parking.musterPoint; x.fillStyle = '#00A65A'; x.fillRect(X(m.x) - k * 1.4, Z(m.z) - k * 1.4, k * 2.8, k * 2.8); label('M', m.x, m.z, 1.8);
    rect(S.park, COL.park); x.fillStyle = '#7a7465'; x.fillRect(X(S.park.x0), Z(S.parkWall.z) - k * 0.3, (S.park.x1 - S.park.x0) * k, k * 0.6);
    x.fillStyle = COL.lake; x.beginPath(); x.ellipse(X(S.park.lake.x), Z(S.park.lake.z), S.park.lake.rx * k, S.park.lake.rz * k, 0, 0, 6.283); x.fill();
    label('PSO Bagh (family park)', -40, (S.park.z0 + S.park.z1) / 2, 2.4); label('Lake', S.park.lake.x, S.park.lake.z, 2);
    /* gates + pylon */
    for (const [id, g] of Object.entries(S.gates)) { x.fillStyle = id === 'in' ? '#00A65A' : '#ef4444'; x.fillRect(X(g.x - g.width / 2), Z(g.z) - k * 0.6, g.width * k, k * 1.2); label(id.toUpperCase(), g.x, g.z - 3.2, 2.4, id === 'in' ? '#7CFFB2' : '#ffb4b4', 800); arrow(g.x, g.z + 3, 0, id === 'in' ? 1 : -1, 3); }
    x.fillStyle = '#FFD520'; x.beginPath(); x.arc(X(S.pylon.x), Z(S.pylon.z), Math.max(3, k * 0.9), 0, 6.283); x.fill();
    /* insight spots */
    for (const s of ctx.insight.spots) { x.fillStyle = '#12509E'; x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.beginPath(); x.arc(X(s.x), Z(s.z), Math.max(3, k * 0.6), 0, 6.283); x.fill(); x.stroke(); }
    /* north arrow + scale bar */
    const na = { x: W - 40, y: 44 }; x.fillStyle = '#fff'; x.beginPath(); x.moveTo(na.x, na.y - 22); x.lineTo(na.x - 9, na.y + 6); x.lineTo(na.x, na.y); x.lineTo(na.x + 9, na.y + 6); x.closePath(); x.fill();
    x.font = '700 13px "Segoe UI",Arial'; x.textAlign = 'center'; x.fillText('N', na.x, na.y + 20);
    const sb = 20 * k, sy = H - 20; x.fillStyle = '#fff'; x.fillRect(16, sy, sb, 4); x.fillRect(16, sy - 5, 2, 14); x.fillRect(16 + sb, sy - 5, 2, 14); x.textAlign = 'left'; x.font = '600 12px "Segoe UI",Arial'; x.fillText('20 m', 22 + sb, sy + 3);
    if (legend) {
      x.textAlign = 'left'; x.font = '800 18px "Segoe UI",Arial'; x.fillText('Site plan — PSO Hyderabad Flagship (student concept)', 16, 24);
      x.font = '500 12px "Segoe UI",Arial'; x.fillStyle = '#cfd6df'; x.fillText('One-way circulation: IN (east) → frontage → fuelling lanes (south) → circulation drive (west) → exit lane → OUT (west). Arrows show direction.', 16, 44);
      x.fillText(ctx.disclaimer, 16, H - 40);
    }
    /* player */
    if (player) {
      const p = ctx.services.player?.position || ctx.camera.position;
      const yaw = ctx.services.player?.yaw ?? ctx.camera.rotation.y;
      x.save(); x.translate(X(p.x), Z(p.z)); x.rotate(-yaw + Math.PI);
      x.fillStyle = '#FFD520'; x.strokeStyle = '#000'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, 11); x.lineTo(-7, -7); x.lineTo(0, -3); x.lineTo(7, -7); x.closePath(); x.fill(); x.stroke(); x.restore();
    }
    return { X, Z, k, ox, oz };
  }

  function travel(wx, wz, lookX, lookZ) {
    const yaw = Math.atan2(-(lookX - wx), -(lookZ - wz));
    const P = ctx.services.player;
    if (P?.teleport) P.teleport(wx, wz, yaw);
    else { ctx.camera.position.set(wx, (ctx.groundAt(wx, wz) || 0) + 1.7, wz); ctx.camera.rotation.set(-0.05, yaw, 0, 'YXZ'); }
    ctx.hud.closePanel(); ctx.hud.toast(`Fast travel: ${esc(ctx.areaAt(wx, wz).name)}`, { kind: 'good' });
    ctx.bus.emit('ui:fasttravel', { x: +wx.toFixed(1), z: +wz.toFixed(1) });
  }

  function exportSitePlan(download = true) {
    const W = 1840, H = 1680; const c = document.createElement('canvas'); c.width = W; c.height = H;
    draw(c.getContext('2d'), W, H, { player: false, legend: true });
    const url = c.toDataURL('image/png');
    if (download) { const a = document.createElement('a'); a.href = url; a.download = 'PSO_Hyderabad_Flagship_Site_Plan.png'; document.body.append(a); a.click(); a.remove(); ctx.hud.toast('Site plan exported (PNG)', { kind: 'good' }); }
    return url;
  }

  function open() {
    ctx.hud.openPanel({ id: 'map', wide: true, title: '🗺 ' + t('map'), render(el) {
      el.innerHTML = `<div class="mapwrap"><canvas width="920" height="820" aria-label="Site map — click to fast travel"></canvas><div><div class="ui-h">${t('fastTravel')}</div><div class="maplist"></div>
        <div class="ui-h">Plan</div><button class="btn" data-x="png">⬇ ${t('exportPlan')}</button><div class="ui-note">Click anywhere on the map to travel there. Yellow arrow: ${t('youAreHere')}.</div></div></div>`;
      cv = el.querySelector('canvas');
      const list = el.querySelector('.maplist');
      for (const p of POIS) { const b = document.createElement('button'); b.className = 'btn'; b.textContent = p.name; b.onclick = () => travel(p.x, p.z, p.look[0], p.look[1]); list.append(b); }
      el.querySelector('[data-x=png]').onclick = () => exportSitePlan(true);
      let geo = draw(cv.getContext('2d'), cv.width, cv.height);
      cv.onclick = (e) => {
        const r = cv.getBoundingClientRect(); const px = (e.clientX - r.left) * cv.width / r.width, py = (e.clientY - r.top) * cv.height / r.height;
        let wx = VIEW.x0 + (px - geo.ox) / geo.k, wz = VIEW.z0 + (py - geo.oz) / geo.k;
        wx = Math.max(S.bounds.x0 + 1, Math.min(S.bounds.x1 - 1, wx)); wz = Math.max(S.bounds.z0 - 2, Math.min(S.bounds.z1 - 1, wz));
        const fix = ctx.physics.collide(wx, wz, 0.4, ctx.groundAt(wx, wz), 1.7);
        travel(fix.x, fix.z, 0, -30);
      };
      clearInterval(timer); timer = setInterval(() => { if (cv?.isConnected) geo = draw(cv.getContext('2d'), cv.width, cv.height); else clearInterval(timer); }, 500);
    }, onClose: () => { clearInterval(timer); cv = null; } });
  }
  return { open, draw, exportSitePlan, travel, POIS, fuellingPoints };
}
