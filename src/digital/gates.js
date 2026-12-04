/* ENTRY / EXIT RECOGNITION SCREENS (WS4). services.recognition.read(vehicle, gate)
   runs the full pipeline: one simulated plate read (0.4–0.9 s scanning animation
   with a sweeping bounding box and a confidence bar) → one personalised (opted-in)
   or generic message, English + Urdu with the Sindhi station name, a live
   lane-status strip, weather, one capstone-driven offer and the privacy notice.
   Listens to bus gate:entry / gate:exit; emits plate:read. */
import * as THREE from 'three';
import { BRAND } from '../core/config.js';
import { createRegistry, readPlate, entryMessage, exitMessage, createReadGate, STATION, PRIVACY, seeded } from '../sim/recognition.js';
import { makePanel } from './screens.js';
import { ENV, weatherIcon, condOf, tempAt, fmtClock, rainOutlook, ticker } from './playlists.js';
import { fmt } from '../sim/orders.js';

export function buildGates(ctx, D) {
  const { SITE } = { SITE: ctx.site };
  const TX = ctx.tex, rr = ctx.rng('recognition');
  const registry = createRegistry({ rng: () => rr(), count: 80, optInRate: 0.45 });
  // a few well-known demo customers (all invented)
  registry.addProfile({ plate: 'HRA-4821', type: 'sedan', colour: 'white', optedIn: true, name: 'Sana', nameUr: 'ثنا', visits: 23, points: 1240, favourite: 'karak', lastServiceDays: 34, complaint: null });
  registry.addProfile({ plate: 'BHR-2217', type: 'hatchback', colour: 'silver', optedIn: true, name: 'Ahmed', nameUr: 'احمد', visits: 9, points: 610, favourite: 'parathaRoll', lastServiceDays: 140, complaint: { id: 'C-2231', status: 'open', openedHrsAgo: 3.5 }, pso_oil: false });
  registry.addProfile({ plate: 'QSM-5530', type: 'suv', colour: 'black', optedIn: false });
  const readGate = createReadGate(25);
  const visits = new Map();          // plate|vehicleId → last fuelling
  const log = [];
  const PLAYER_PLATE = 'HRK-2026';

  /* ---- gate screens ---- */
  const gates = {};
  for (const id of ['in', 'out']) {
    const g = SITE.gates[id]; const sc = g.screen;
    const live = TX.liveTex(1024, 580);
    const p = makePanel(ctx, live, sc.w, sc.h, { bezel: 0.07, depth: 0.16 });
    p.group.position.set(sc.x, sc.y, sc.z);
    p.group.rotation.y = Math.atan2(sc.face[0], sc.face[1]);
    p.group.name = 'gateScreen:' + id;
    // slim roundel cap and LED keyline on the bezel top
    const cap = new THREE.Mesh(new THREE.BoxGeometry(sc.w + 0.14, 0.05, 0.18), ctx.mats.get('ledBlue')); cap.position.set(0, sc.h / 2 + 0.095, -0.08);
    p.group.add(cap);
    ctx.scene.add(p.group); p.group.updateMatrixWorld(true);
    D.screenMats.push(p.mat);
    const st = { id, live, mode: 'idle', t0: 0, read: null, msg: null, visit: null };
    gates[id] = st;
    ctx.services.screens.register({ id: 'gate-' + id, live, channel: 'custom', hz: 8, mesh: p.face, draw: (x, w, h, t) => drawGate(x, w, h, t, st) });
  }

  function laneStatus() {
    const ls = ctx.services.forecourt?.laneStatus?.();
    if (ls) return ls;
    // SIMULATED fallback: slow deterministic rotation of busy lanes
    const k = Math.floor(ctx.time.t / 40);
    return { 1: k % 3 === 0 ? 'busy' : 'free', 2: k % 2 ? 'busy' : 'free', 3: 'free', 4: k % 4 === 1 ? 'busy' : 'free', M: k % 5 === 2 ? 'busy' : 'free', S: 'free', simulated: true };
  }

  function isPlayerVehicle(v) { const pv = ctx.services.player?.vehicle; return !!(v && (v.isPlayer || v.id === 'player' || v.vehicleId === 'player' || (pv && (v === pv || v.vehicle === pv)))); }
  function normalise(v = {}, gate) {
    const veh = v.vehicle || v; const player = isPlayerVehicle(v);
    return { id: v.vehicleId ?? veh.id ?? veh.uuid ?? veh.group?.uuid ?? null, plate: v.plate || veh.plate || (player ? PLAYER_PLATE : undefined),
      type: v.type || veh.type, colour: v.colour || v.color || veh.colour, isPlayer: player, optedIn: v.optedIn, name: v.name, gate };
  }

  function read(vehicle, gate = 'in') {
    gate = gate === 'out' || gate === 'exit' ? 'out' : 'in';
    const v = normalise(vehicle, gate);
    const key = v.id ?? v.plate ?? ('anon' + log.length);
    if (!readGate.shouldRead(String(key), gate, ctx.time.t)) return log.findLast?.(l => l.key === String(key) && l.gate === gate)?.read || null;
    if (!v.plate && !v.isPlayer) {           // NPC without a plate: assign one of the simulated customers (≈45 % opted in)
      const prof = registry.sample(rr() < 0.45) || null; if (prof) v.plate = prof.plate;
    }
    const rd = readPlate(registry, v, gate, { rng: () => rr(), playerName: ctx.settings.playerName || 'Guest' });
    if (rd.isPlayer) rd.points = D.wallet.balance;
    const st = gates[gate];
    st.mode = 'scan'; st.t0 = ctx.time.t; st.read = rd; st.key = String(key);
    const env = { laneStatus: laneStatus(), stats: ctx.capstone.stats };
    if (gate === 'in') st.msg = entryMessage(rd, env);
    else {
      const vis = visits.get(rd.plate) || visits.get(String(key)) || null;
      let visit = vis;
      if (!visit && rd.optedIn) { const lit = 10 + Math.round(rr() * 140) / 10, price = ctx.services.forecourt?.prices?.premier || 265.6; visit = { amount: Math.round(lit * price / 10) * 10, litres: lit, grade: 'premier', simulated: true }; }
      if (visit) visit = { ...visit, points: rd.isPlayer ? (vis?.points ?? Math.floor(visit.amount / 100)) : Math.floor(visit.amount / 100), forecast: rainOutlook(ctx.services.weather?.get?.()), helmet: rd.type === 'motorcycle' };
      st.msg = exitMessage(rd, visit || { forecast: rainOutlook(ctx.services.weather?.get?.()) }); st.visit = visit;
    }
    const entry = { key: String(key), gate, plate: rd.plate, optedIn: rd.optedIn, readAt: ctx.time.t, readTime: rd.readTime, kind: st.msg.kind, read: rd, msgAt: ctx.time.t + rd.readTime };
    log.push(entry); if (log.length > 200) log.shift();
    ctx.bus.emit('plate:read', { plate: rd.plate, gate, optedIn: rd.optedIn, readTime: rd.readTime, confidence: rd.confidence, type: rd.type || '', vehicleId: v.id ?? '', message: st.msg.kind });
    if (gate === 'in' && st.msg.lane != null) ctx.services.forecourt?.pulseLane?.(st.msg.lane);
    if (rd.isPlayer && gate === 'in') ctx.hud.toast(`${st.msg.en[0]} ${st.msg.en[2] || ''}`, { kind: 'good', icon: '🚗' });
    return rd;
  }

  ctx.bus.on('gate:entry', (p) => read(p, p?.gate === 'out' ? 'out' : 'in'));
  ctx.bus.on('gate:exit', (p) => read(p, 'out'));
  const remember = (p) => {
    if (!p) return; const amount = p.amount ?? p.total ?? (p.amountPaisa != null ? p.amountPaisa / 100 : null); if (!amount) return;
    const rec = { amount: Math.round(amount), litres: +(p.litres ?? p.volume ?? 0), grade: p.grade || 'premier', points: p.points };
    for (const k of [p.plate, p.vehicleId]) if (k) visits.set(String(k), rec);
    if (p.by === 'player' || p.player) visits.set(PLAYER_PLATE, rec);
  };
  ctx.bus.on('receipt:print', remember);
  ctx.bus.on('pump:hangup', remember);

  /* ---- drawing ---- */
  function drawGate(x, w, h, t, st) {
    const now = ctx.time.t, age = now - st.t0;
    if (st.mode === 'scan' && age >= st.read.readTime) st.mode = 'msg';
    if (st.mode === 'msg' && age > st.read.readTime + 10) st.mode = 'idle';
    const wx = ctx.services.weather?.get?.() || ENV.weather;
    const night = ctx.U.uNight.value;
    // background
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#061224'); g.addColorStop(1, '#0b2244'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    // header
    const hb = h * 0.15; x.fillStyle = BRAND.psoBlue; x.fillRect(0, 0, w, hb);
    x.fillStyle = BRAND.psoGreen; x.fillRect(0, hb, w, h * 0.008); x.fillStyle = BRAND.psoYellow; x.fillRect(0, hb + h * 0.008, w, h * 0.006);
    TX.drawRoundel(x, hb * 0.58, hb / 2, hb * 0.84);
    TX.text(x, STATION.en, hb * 1.15, hb * 0.36, hb * 0.32, { align: 'left', weight: 900 });
    TX.text(x, STATION.sd, hb * 1.15, hb * 0.74, hb * 0.26, { align: 'left', weight: 400, font: BRAND.URDU, color: '#d8e8ff' });
    const c = condOf(wx); const hour = wx?.hour ?? 12;
    weatherIcon(x, c.id, w - hb * 2.55, hb / 2, hb * 0.7, (wx?.night ?? night) > 0.5);
    TX.text(x, `${fmtClock(hour)}`, w - hb * 0.2, hb * 0.36, hb * 0.32, { align: 'right', weight: 800 });
    TX.text(x, `${tempAt(hour)}° · ${c.en}`, w - hb * 0.2, hb * 0.74, hb * 0.22, { align: 'right', weight: 600, color: '#d8e8ff' });
    const top = hb + h * 0.02, bot = h * 0.77;
    if (st.mode === 'scan') drawScan(x, w, h, top, bot, st, age);
    else if (st.mode === 'msg') drawMsg(x, w, h, top, bot, st, age - st.read.readTime);
    else drawIdle(x, w, h, top, bot, st, t);
    // lane strip
    drawLanes(x, w, h, h * 0.78, h * 0.11, st, now);
    // privacy notice (always visible)
    x.fillStyle = '#000'; x.fillRect(0, h * 0.9, w, h * 0.1);
    if (st.mode === 'idle' && st.id === 'in' && Math.floor(t / 12) % 2 === 1) ticker(x, w, h, t, ENV, h * 0.9, h * 0.1);
    else {
      x.fillStyle = '#9fb6d6'; x.beginPath(); x.arc(h * 0.04, h * 0.95, h * 0.018, 0, 6.28); x.fill();
      TX.text(x, PRIVACY.en, h * 0.075, h * 0.95, h * 0.036, { align: 'left', weight: 600, color: '#cfe0f5' });
      TX.text(x, PRIVACY.ur, w - h * 0.03, h * 0.95, h * 0.034, { align: 'right', weight: 400, font: BRAND.URDU, color: '#cfe0f5' });
    }
  }
  function drawScan(x, w, h, top, bot, st, age) {
    const rd = st.read, k = Math.min(1, age / rd.readTime);
    const cx = w * 0.36, cy = (top + bot) / 2 + h * 0.02, cw = w * 0.46, ch = (bot - top) * 0.8;
    // stylised vehicle (rear view, no people)
    x.save(); x.fillStyle = '#1d2c44'; TX.rr(x, cx - cw / 2, cy - ch * 0.35, cw, ch * 0.75, ch * 0.12); x.fill();
    x.fillStyle = '#0d1626'; TX.rr(x, cx - cw * 0.36, cy - ch * 0.48, cw * 0.72, ch * 0.3, ch * 0.08); x.fill();
    x.fillStyle = '#b3261e'; x.fillRect(cx - cw * 0.47, cy - ch * 0.12, cw * 0.12, ch * 0.09); x.fillRect(cx + cw * 0.35, cy - ch * 0.12, cw * 0.12, ch * 0.09);
    // plate
    const pw = cw * 0.36, ph = ch * 0.16, px = cx - pw / 2, py = cy + ch * 0.05;
    x.fillStyle = '#f4f4ef'; x.fillRect(px, py, pw, ph); x.strokeStyle = '#111'; x.lineWidth = 3; x.strokeRect(px, py, pw, ph);
    const shown = rd.plate.slice(0, Math.max(0, Math.round(rd.plate.length * Math.min(1, k * 1.25))));
    TX.text(x, shown, cx, py + ph * 0.55, ph * 0.62, { weight: 900, color: '#111', font: 'Consolas, "Courier New", monospace' });
    TX.text(x, 'SINDH', cx, py + ph * 0.12, ph * 0.16, { weight: 700, color: '#0B51A0' });
    // sweeping bounding box: from wide to tight on the plate
    const e = 1 - Math.pow(1 - k, 3);
    const bx0 = THREE.MathUtils.lerp(cx - cw * 0.55, px - 8, e), by0 = THREE.MathUtils.lerp(cy - ch * 0.55, py - 8, e);
    const bx1 = THREE.MathUtils.lerp(cx + cw * 0.55, px + pw + 8, e), by1 = THREE.MathUtils.lerp(cy + ch * 0.5, py + ph + 8, e);
    x.strokeStyle = '#39ff9c'; x.lineWidth = 4; const L = 26;
    for (const [ax, ay, sx, sy] of [[bx0, by0, 1, 1], [bx1, by0, -1, 1], [bx0, by1, 1, -1], [bx1, by1, -1, -1]]) { x.beginPath(); x.moveTo(ax, ay + sy * L); x.lineTo(ax, ay); x.lineTo(ax + sx * L, ay); x.stroke(); }
    const sy = by0 + (by1 - by0) * ((age * 2.2) % 1); x.fillStyle = 'rgba(57,255,156,.45)'; x.fillRect(bx0, sy, bx1 - bx0, 3);
    x.restore();
    // right: confidence
    const rx = w * 0.66;
    TX.text(x, 'Reading plate…', rx, top + h * 0.08, h * 0.06, { align: 'left', weight: 800 });
    TX.text(x, 'نمبر پلیٹ پڑھی جا رہی ہے', rx, top + h * 0.17, h * 0.05, { align: 'left', weight: 400, font: BRAND.URDU, color: '#cfe0f5' });
    TX.text(x, `${rd.type || 'vehicle'} · ${rd.colour || ''}`, rx, top + h * 0.27, h * 0.042, { align: 'left', weight: 600, color: '#9fb6d6' });
    const conf = rd.confidence * Math.min(1, k * 1.1);
    TX.fillRR(x, rx, top + h * 0.34, w * 0.3, h * 0.04, 8, '#ffffff22'); TX.fillRR(x, rx, top + h * 0.34, w * 0.3 * conf, h * 0.04, 8, '#39ff9c');
    TX.text(x, `confidence ${(conf * 100).toFixed(1)} %`, rx, top + h * 0.43, h * 0.04, { align: 'left', weight: 700 });
    TX.text(x, `${(age).toFixed(1)} s`, rx, top + h * 0.5, h * 0.04, { align: 'left', weight: 600, color: '#9fb6d6' });
  }
  function drawMsg(x, w, h, top, bot, st, age) {
    const m = st.msg, k = Math.min(1, age / 0.5), pad = w * 0.04;
    x.save(); x.globalAlpha = k;
    const personal = m.kind === 'personal';
    TX.text(x, m.en[0], pad, top + h * 0.08, h * (personal ? 0.085 : 0.07), { align: 'left', weight: 900, color: personal ? BRAND.psoYellow : '#fff', maxW: w * 0.62 });
    let y = top + h * 0.17;
    for (const line of m.en.slice(1, 6)) { TX.text(x, line, pad, y, h * 0.045, { align: 'left', weight: 650, maxW: w * 0.6 }); y += h * 0.062; }
    // Urdu column
    let yu = top + h * 0.08;
    for (const line of m.ur.slice(0, 4)) { TX.text(x, line, w - pad, yu, h * (yu === top + h * 0.08 ? 0.06 : 0.045), { align: 'right', weight: 400, font: BRAND.URDU, color: '#e8f0ff', maxW: w * 0.32 }); yu += h * 0.075; }
    // offer / complaint / safety chip
    const chipY = bot - h * 0.1;
    if (st.id === 'in' && m.offer) {
      const s = ctx.capstone.stats[m.offer.statKey];
      TX.fillRR(x, pad, chipY, w * 0.92, h * 0.085, 12, 'rgba(255,213,32,.16)'); x.strokeStyle = BRAND.psoYellow; x.lineWidth = 2; TX.rr(x, pad, chipY, w * 0.92, h * 0.085, 12); x.stroke();
      TX.text(x, `OFFER  ${m.offer.en}`, pad + w * 0.015, chipY + h * 0.043, h * 0.04, { align: 'left', weight: 800, color: BRAND.psoYellow, maxW: w * 0.58 });
      if (s) TX.text(x, `${s.value}${s.unit.startsWith('%') ? ' %' : ''} ${s.label} · §${s.section}`, pad + w * 0.91, chipY + h * 0.043, h * 0.028, { align: 'right', weight: 600, color: '#ffe9a0', maxW: w * 0.33 });
    } else if (st.id === 'out') {
      TX.fillRR(x, pad, chipY, w * 0.92, h * 0.085, 12, 'rgba(0,166,90,.2)');
      TX.text(x, `🛡 ${m.safety.en}`, pad + w * 0.015, chipY + h * 0.043, h * 0.042, { align: 'left', weight: 800, color: '#bff5d6' });
      if (st.visit?.simulated) TX.text(x, 'bill SIMULATED', pad + w * 0.91, chipY + h * 0.043, h * 0.028, { align: 'right', weight: 700, color: '#f59e0b' });
    }
    x.restore();
  }
  function drawIdle(x, w, h, top, bot, st, t) {
    if (st.id === 'in') {
      TX.text(x, 'Welcome · خوش آمدید · ڀلي ڪري آيا', w / 2, top + h * 0.1, h * 0.075, { weight: 800, font: `${BRAND.FONT}`, maxW: w * 0.92 });
      TX.text(x, 'Order from your car with the PSO app — delivered to your window', w / 2, top + h * 0.22, h * 0.042, { weight: 600, color: '#cfe0f5' });
      TX.text(x, 'Fast Lane 1 · prepaid  |  Motorcycles: lane M  |  PSO Shaheen: lane S  |  EV Hub: keep left', w / 2, top + h * 0.32, h * 0.036, { weight: 600, color: BRAND.psoYellow, maxW: w * 0.94 });
      const pulse = 0.5 + 0.5 * Math.sin(t * 2);
      TX.text(x, '▼', w / 2, top + h * 0.45 + pulse * 6, h * 0.06, { color: BRAND.psoGreen });
    } else {
      TX.text(x, 'Shukriya · شکریہ · مهرباني', w / 2, top + h * 0.1, h * 0.08, { weight: 800 });
      TX.text(x, 'Seat belts on · helmets fastened · give way to pedestrians', w / 2, top + h * 0.22, h * 0.042, { weight: 650, color: '#cfe0f5' });
      TX.text(x, rainOutlook(ctx.services.weather?.get?.()), w / 2, top + h * 0.32, h * 0.04, { weight: 600, color: BRAND.psoYellow });
      TX.text(x, 'Rate today\'s visit in the PSO app', w / 2, top + h * 0.42, h * 0.036, { weight: 600 });
    }
  }
  function drawLanes(x, w, h, y, lh, st, now) {
    const ls = laneStatus(); const ids = [1, 2, 3, 4, 'M', 'S', 'EV'];
    const cw = w / ids.length;
    const rec = st.mode === 'msg' && st.msg?.lane != null ? String(st.msg.lane) : null;
    ids.forEach((id, i) => {
      const busy = id === 'EV' ? (ctx.services.ev?.busy?.() ?? false) : ls[id] === 'busy';
      const X = i * cw + 4;
      TX.fillRR(x, X, y + 4, cw - 8, lh - 8, 10, busy ? 'rgba(245,158,11,.85)' : 'rgba(0,166,90,.85)');
      if (rec === String(id)) { x.save(); x.strokeStyle = '#fff'; x.lineWidth = 3 + 2 * Math.sin(now * 3); TX.rr(x, X, y + 4, cw - 8, lh - 8, 10); x.stroke(); x.restore(); }
      const lab = typeof id === 'number' ? `Lane ${id}${id === 1 ? ' ⚡' : ''}` : id === 'M' ? 'Moto' : id === 'S' ? 'Shaheen' : 'EV';
      TX.text(x, lab, X + (cw - 8) / 2, y + lh * 0.38, lh * 0.3, { weight: 800, color: busy ? '#111' : '#fff', maxW: cw - 16 });
      TX.text(x, busy ? 'busy' : 'free', X + (cw - 8) / 2, y + lh * 0.72, lh * 0.24, { weight: 600, color: busy ? '#111' : '#e8fff2' });
    });
    if (ls.simulated) TX.text(x, 'SIM', w - 6, y + 10, 10, { align: 'right', color: '#f59e0b' });
  }

  return {
    read, registry, log, gates, PLAYER_PLATE, privacy: PRIVACY, visits,
    lastRead(gate) { return [...log].reverse().find(l => l.gate === gate) || null; },
    optOut(plate) { registry.optOut(plate); },
    fmt,
  };
}
