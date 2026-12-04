/* DRIVING AND RIDING — V1's arcade feel (speed-scaled turn rate, no tyre
   model) made grounded: inertia, engine braking, handbrake, reverse, soft
   collisions (the car simply stops), cockpit + chase cameras, a dashboard
   with speedometer and fuel gauge, engine/window/indicators/horn/wipers/
   lights, the motorcycle's lean, helmet visor and side-stand, gate events
   and the player's own fill-up at a fuelling point. */
import * as THREE from 'three';
import { buildCar, buildMoto, buildInterior, PLATE } from './vehicles.js';
import { springArm } from './views.js';
import { fuellingPoints } from '../data/site.js';

export const RIDE = {
  car:  { top: 15.5, acc: 5.2, brake: 10.5, drag: 0.9, engineBrake: 1.6, turn: 1.05, rev: 4.5, tank: 40, lPerM: 0.00008, eye: 1.25, camD: 6.2, camH: 2.4 },
  moto: { top: 18.5, acc: 6.5, brake: 9.5, drag: 0.8, engineBrake: 1.9, turn: 1.55, rev: 0, tank: 9, lPerM: 0.000022, eye: 1.62, camD: 4.4, camH: 1.9, lean: 0.42 },
};
const CSS = `
#pl-dash{position:absolute;right:18px;bottom:84px;width:268px;padding:10px 12px;border-radius:14px;background:rgba(10,16,28,.72);backdrop-filter:blur(6px);color:#e8eef7;font:12px/1.3 "Segoe UI",Arial,sans-serif;pointer-events:none;box-shadow:0 6px 24px rgba(0,0,0,.35)}
#pl-dash .row{display:flex;align-items:center;gap:10px}
#pl-dash svg{flex:none}
#pl-dash .kmh{font-size:30px;font-weight:700;line-height:1}
#pl-dash .u{opacity:.7;font-size:11px}
#pl-dash .fuel{margin-top:6px;height:8px;border-radius:4px;background:rgba(255,255,255,.12);position:relative;overflow:hidden}
#pl-dash .fuel i{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,#ffd520,#00a65a);transition:width .3s}
#pl-dash .fuel.low i{background:#e0483e}
#pl-dash .fl{display:flex;justify-content:space-between;font-size:10px;opacity:.75;margin-top:2px}
#pl-dash .ic{display:flex;gap:5px;flex-wrap:wrap;margin-top:6px}
#pl-dash .ic span{padding:1px 6px;border-radius:8px;background:rgba(255,255,255,.08);opacity:.45;font-size:11px}
#pl-dash .ic span.on{opacity:1;background:rgba(0,166,90,.55)}
#pl-dash .ic span.warn{opacity:1;background:rgba(224,72,62,.7)}
#pl-dash .ic span.blink{opacity:1;background:rgba(255,154,26,.8)}
#pl-visor{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse 75% 62% at 50% 46%,rgba(30,50,70,.0) 62%,rgba(10,14,20,.78) 82%,#07090c 100%),linear-gradient(rgba(70,100,130,.10),rgba(70,100,130,.10))}
#pl-visor.up{background:radial-gradient(ellipse 85% 70% at 50% 54%,rgba(0,0,0,0) 70%,rgba(8,10,14,.85) 92%,#07090c 100%)}
`;

export function createDrive(ctx, P, avatar) {
  const { THREE: _T, input, bus, physics, hud } = ctx; void _T;
  const cam = ctx.camera;
  const recs = [];
  const D = { active: null, view: 'chase', lookYaw: 0, lookPitch: 0.05, camPos: new THREE.Vector3(), snap: true, gateState: {}, pumping: false, fuelPoint: null, serving: false, blinkT: 0 };

  /* ---------- styles + dashboard ---------- */
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
  const dashLayer = hud.layer('dash');
  dashLayer.innerHTML = `<div id="pl-dash" data-hud-control hidden><div class="row">
    <svg width="96" height="62" viewBox="0 0 96 62"><path d="M8 56 A40 40 0 0 1 88 56" stroke="rgba(255,255,255,.18)" stroke-width="7" fill="none" stroke-linecap="round"/>
    <path class="arc" d="M8 56 A40 40 0 0 1 88 56" stroke="#12a0ff" stroke-width="7" fill="none" stroke-linecap="round" stroke-dasharray="126" stroke-dashoffset="126"/>
    <line class="needle" x1="48" y1="56" x2="14" y2="56" stroke="#ffd520" stroke-width="2.5" stroke-linecap="round"/><circle cx="48" cy="56" r="4" fill="#ffd520"/></svg>
    <div><div class="kmh">0</div><div class="u">km/h · <b class="veh">Car</b></div><div class="u gear">P</div></div></div>
    <div class="fuel"><i style="width:30%"></i></div><div class="fl"><span>E</span><span class="litres">— L</span><span>F</span></div>
    <div class="ic"><span data-i="engine">Engine N</span><span data-i="window">Window Q</span><span data-i="lights">Lights L</span><span data-i="wipers">Wipers R</span><span data-i="indL">◀ ,</span><span data-i="indR">. ▶</span><span data-i="hb">Handbrake ␣</span></div></div>`;
  const dash = dashLayer.querySelector('#pl-dash');
  const $d = (s) => dash.querySelector(s);
  const visorLayer = hud.layer('visor'); visorLayer.innerHTML = '<div id="pl-visor" hidden></div>';
  const visorEl = visorLayer.querySelector('#pl-visor');

  /* ---------- vehicles ---------- */
  function makeVehicle(kind, x, z, heading) {
    let v = null;
    const S = ctx.services.vehicles;
    if (S?.create) {
      try { v = S.create(kind === 'car' ? 'mid sedan' : '70cc motorcycle', { color: kind === 'car' ? 0xe9eef3 : 0xc41e24, plate: PLATE, seed: 2035 }); } catch (e) { console.warn('[player] vehicles.create failed — own model used', e); v = null; }
      if (v && !v.group) v = null;
      if (v) {
        v.kind = kind;
        if (v.modelYaw == null) {   // C8 models: assume -Z forward unless they are clearly longer along X (then +X forward)
          const bb = new THREE.Box3().setFromObject(v.group), sz = bb.getSize(new THREE.Vector3());
          v.modelYaw = sz.x > sz.z * 1.2 ? Math.PI / 2 : 0;
        }
        if (!v.eye) v.eye = (v.driverSeat ? v.driverSeat.clone() : new THREE.Vector3(0.38, 0.5, 0)).add(new THREE.Vector3(0, kind === 'car' ? 0.75 : 0.8, -0.06));
        if (!v.driverSeat) v.driverSeat = new THREE.Vector3(kind === 'car' ? 0.38 : 0, kind === 'car' ? 0.5 : 0.82, 0.1);
        v.update = v.update || (() => {});
      }
    }
    if (!v) v = kind === 'car' ? buildCar(ctx) : buildMoto(ctx);
    v.id = 'player' + (recs.length ? '-' + recs.length : ''); v.vehicleId = 'player'; v.plate = PLATE; v.owner = 'player';
    v.group.traverse(m => { if (m.isMesh) { m.castShadow = m.castShadow !== false; m.receiveShadow = true; } });
    ctx.scene.add(v.group);
    const R = RIDE[kind];
    const rec = { v, kind, R, pos: new THREE.Vector3(x, ctx.groundAt(x, z), z), heading, speed: 0, steer: 0, lean: 0, engine: false, fuel: R.tank * (kind === 'car' ? 0.24 : 0.3),
      windowOpen: false, ind: { l: false, r: false }, lights: false, wipers: false, visorUp: false, brakeOn: false,
      collider: physics.addBox(x, z, v.dims.len * 0.96, v.dims.wid * 0.96, heading, 0, v.dims.hgt, 'player-vehicle') };
    if (kind === 'car') rec.interior = buildInterior(ctx, v);
    rec.interior && (rec.interior.group.visible = false);
    v.setStand?.(true);
    place(rec);
    recs.push(rec);
    return rec;
  }
  function place(rec) {
    const { v } = rec;
    v.group.position.copy(rec.pos); v.group.rotation.set(0, rec.heading + (v.modelYaw || 0), 0);
    if (rec.kind === 'car') v.group.rotation.z = 0;
    const c = rec.collider; c.x = rec.pos.x; c.z = rec.pos.z;
    /* physics box: hw along local x (width), hd along z (length); rotate by heading */
    c.hw = v.dims.wid * 0.48; c.hd = v.dims.len * 0.48; c.c = Math.cos(rec.heading); c.s = Math.sin(rec.heading);
    c.y0 = rec === D.active ? 1e6 : 0; c.y1 = rec === D.active ? 1e6 : v.dims.hgt;
  }
  function nearest(maxD = 3.2) {
    let best = null, bd = maxD;
    for (const r of recs) { const d = Math.hypot(r.pos.x - P.pos.x, r.pos.z - P.pos.z) - (r.kind === 'car' ? 1.2 : 0.4); if (d < bd) { bd = d; best = r; } }
    return best;
  }

  /* ---------- enter / exit ---------- */
  function enter(rec) {
    if (!rec) return false;
    if (D.active) exit(true);
    D.active = rec; place(rec);
    P.mode = rec.kind === 'car' ? 'drive' : 'ride'; P.vehicle = rec.v;
    input.context = P.mode === 'drive' ? 'drive' : 'ride';
    rec.v.group.add(avatar.group);
    const seatY = rec.kind === 'car' ? 0.5 : 0.8;
    avatar.group.position.set(rec.v.driverSeat.x, rec.v.driverSeat.y - seatY, rec.v.driverSeat.z);
    avatar.group.rotation.set(0, 0, 0);
    avatar.setHelmet(rec.kind === 'moto'); avatar.setVisor(rec.visorUp);
    avatar.hands.group.visible = false;
    rec.v.setStand?.(false);
    D.view = P.vehView[rec.kind] || (rec.kind === 'car' ? 'chase' : 'chase');
    D.snap = true; D.lookYaw = 0; D.lookPitch = 0.05;
    if (!rec.engine) toggleEngine(true, true);
    dash.hidden = false; $d('.veh').textContent = rec.kind === 'car' ? 'Car' : 'Motorcycle';
    bus.emit('camera:view', { owner: 'player', view: D.view });
    hud.toast(rec.kind === 'car' ? 'Driving — <kbd>W</kbd><kbd>S</kbd> throttle/brake, <kbd>A</kbd><kbd>D</kbd> steer, <kbd>F</kbd> to get out'
      : 'Riding — lean into corners, <kbd>Q</kbd> raises the visor, <kbd>F</kbd> to get off', { kind: 'info' });
    return true;
  }
  function exit(silent) {
    const rec = D.active; if (!rec) return false;
    if (Math.abs(rec.speed) > 1.5) { if (!silent) hud.toast('Slow down to get out', { kind: 'warn' }); return false; }
    rec.speed = 0;
    /* step out on the driver's side (right-hand drive), else the other side, else behind */
    const rx = Math.cos(rec.heading), rz = -Math.sin(rec.heading), fx = -Math.sin(rec.heading), fz = -Math.cos(rec.heading);
    const half = rec.v.dims.wid / 2 + 0.6;
    const cands = [[rx * half, rz * half], [-rx * half, -rz * half], [-fx * (rec.v.dims.len / 2 + 0.8), -fz * (rec.v.dims.len / 2 + 0.8)], [fx * (rec.v.dims.len / 2 + 0.8), fz * (rec.v.dims.len / 2 + 0.8)]];
    D.active = null; place(rec);
    let ox = rec.pos.x + cands[0][0], oz = rec.pos.z + cands[0][1];
    for (const [dx, dz] of cands) { const x = rec.pos.x + dx, z = rec.pos.z + dz; if (!physics.collide(x, z, 0.36, ctx.groundAt(x, z) + 0.12, 1.6).hit) { ox = x; oz = z; break; } }
    ctx.scene.add(avatar.group);
    avatar.setHelmet(false);
    P.pos.set(ox, ctx.groundAt(ox, oz), oz); P.vel.set(0, 0, 0); P.vy = 0; P.yaw = rec.heading; P.pitch = 0;
    P.mode = 'walk'; P.vehicle = null; input.context = 'walk';
    if (rec.kind === 'moto') { rec.v.setStand?.(true); rec.v.setLean?.(0); }
    toggleEngine(false, true, rec);
    rec.v.setLights({ brake: false, indL: false, indR: false, reverse: false }); rec.ind.l = rec.ind.r = false;
    if (rec.interior) rec.interior.group.visible = false;
    dash.hidden = true; visorEl.hidden = true;
    P.onExitVehicle?.();
    return true;
  }
  function toggleEngine(on, quiet, rec = D.active) {
    if (!rec) return;
    rec.engine = on ?? !rec.engine;
    if (rec.engine && rec.fuel <= 0.05) { rec.engine = false; if (!quiet) hud.toast('Out of fuel', { kind: 'bad' }); }
    if (rec.engine) { if (!rec.loop) rec.loop = ctx.services.audio?.loop?.('engineIdle', { pos: rec.pos, volume: 0.5 }) || null; }
    else if (rec.loop) { try { rec.loop.stop(); } catch { /* ignore */ } rec.loop = null; }
    if (!quiet) hud.toast(rec.engine ? 'Engine on' : 'Engine off', { kind: rec.engine ? 'good' : 'info', ms: 1600 });
  }

  /* ---------- keys (drive + ride contexts) ---------- */
  const both = (code, fn) => { input.onKey(code, fn, 'drive'); input.onKey(code, fn, 'ride'); };
  both('KeyF', () => { if (!D.active) return false; exit(); return true; });
  both('KeyN', () => { if (!D.active) return false; toggleEngine(); return true; });
  both('KeyQ', () => {
    const r = D.active; if (!r) return false;
    if (r.kind === 'moto') { r.visorUp = !r.visorUp; avatar.setVisor(r.visorUp); hud.toast(r.visorUp ? 'Visor up' : 'Visor down', { ms: 1400 }); }
    else { r.windowOpen = !r.windowOpen; r.v.setWindow(r.windowOpen); hud.toast(r.windowOpen ? 'Window down' : 'Window up', { ms: 1400 }); }
    return true;
  });
  both('Comma', () => { const r = D.active; if (!r) return false; r.ind.l = !r.ind.l; r.ind.r = false; return true; });
  both('Period', () => { const r = D.active; if (!r) return false; r.ind.r = !r.ind.r; r.ind.l = false; return true; });
  both('KeyH', () => { if (!D.active) return false; ctx.services.audio?.play?.('horn', { pos: D.active.pos }); D.horn = 0.4; return true; });
  both('KeyR', () => { const r = D.active; if (!r) return false; if (r.kind === 'car') { r.wipers = !r.wipers; r.v.setWipers(r.wipers); } return true; });
  both('KeyL', () => { const r = D.active; if (!r) return false; r.lights = !r.lights; r.v.setLights({ head: r.lights }); return true; });
  input.onKey('KeyF', () => { if (P.mode !== 'walk' || !P.started) return false; const r = nearest(); if (!r) return false; enter(r); return true; }, 'walk', 5);

  /* ---------- fuelling ---------- */
  const isMine = (p) => p && (p.vehicleId === 'player' || p.plate === PLATE || p.by === 'player' || (D.fuelPoint && (p.point === D.fuelPoint.id || p.pointId === D.fuelPoint.id)));
  bus.on('pump:start', (p) => { if (isMine(p)) D.pumping = true; });
  for (const ev of ['pump:stop', 'pump:hangup']) bus.on(ev, (p) => { if (isMine(p)) D.pumping = false; });
  function points() { const f = ctx.services.forecourt?.points; return Array.isArray(f) && f.length ? f : (D._pts ||= fuellingPoints()); }
  function atPoint(rec) {
    if (Math.abs(rec.speed) > 0.4) return null;
    let best = null, bd = rec.kind === 'car' ? 2.4 : 1.8;
    for (const p of points()) {
      const okKind = rec.kind === 'moto' ? p.kind === 'moto' : p.kind !== 'moto';
      if (!okKind) continue; const d = Math.hypot(p.x - rec.pos.x, p.z - rec.pos.z); if (d < bd) { bd = d; best = p; }
    }
    return best;
  }
  function startFill(rec, pt) {
    D.serving = true; D.fuelPoint = pt; const startFuel = rec.fuel;
    const F = ctx.services.forecourt;
    const done = (res) => {
      D.serving = false; D.pumping = false;
      if (res && res.litres != null) rec.fuel = Math.min(rec.R.tank, startFuel + res.litres);
      hud.toast(`Fill-up complete — ${(rec.fuel - startFuel).toFixed(1)} L${res?.grade ? ' ' + res.grade : ''}`, { kind: 'good' });
    };
    if (F?.serve) {
      Promise.resolve().then(() => F.serve(pt.id, rec.v, { by: 'player', grade: 'premier', helmet: rec.kind === 'moto', customer: { name: ctx.settings.playerName, plate: PLATE }, vehicleId: 'player' }))
        .then(done, (e) => { D.serving = false; D.pumping = false; hud.toast('The attendant could not start: ' + (e?.message || 'busy'), { kind: 'warn' }); });
    } else {
      /* forecourt service not running: a simple self-contained fill so the gauge still works */
      D.pumping = true; hud.toast('Attendant: zero shown on the meter — filling Premier (SIMULATED)', { kind: 'info' });
      const target = Math.min(rec.R.tank, startFuel + (rec.kind === 'car' ? 20 : 5));
      D.localFill = { target, done: () => done({ litres: target - startFuel }) };
    }
  }
  bus.on('title:choice', () => {});

  /* ---------- per frame ---------- */
  const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _l = new THREE.Vector3();
  function physicsStep(rec, dt) {
    const R = rec.R, k = (c) => input.isDown(c);
    const thr = (k('KeyW') || k('ArrowUp') ? 1 : 0), brk = (k('KeyS') || k('ArrowDown') ? 1 : 0);
    const st = (k('KeyA') || k('ArrowLeft') ? 1 : 0) - (k('KeyD') || k('ArrowRight') ? 1 : 0);
    const hb = k('Space');
    const prevSpeed = rec.speed;
    if (!rec.engine || rec.fuel <= 0) {
      rec.speed -= Math.sign(rec.speed) * Math.min(Math.abs(rec.speed), (brk ? R.brake : R.drag) * dt);
    } else if (thr && rec.speed >= -0.1) rec.speed += R.acc * (1 - Math.max(0, rec.speed) / R.top * 0.55) * dt;
    else if (brk && rec.speed > 0.15) rec.speed -= R.brake * dt;
    else if (brk && R.rev) rec.speed = Math.max(-R.rev, rec.speed - 3 * dt);
    else if (thr && rec.speed < 0) rec.speed = Math.min(0, rec.speed + R.brake * dt);
    else rec.speed -= Math.sign(rec.speed) * Math.min(Math.abs(rec.speed), (R.drag + R.engineBrake) * dt);
    if (hb) rec.speed -= Math.sign(rec.speed) * Math.min(Math.abs(rec.speed), 8 * dt);
    rec.speed = Math.max(-R.rev - 0.01, Math.min(R.top, rec.speed));
    rec.brakeOn = (brk && rec.speed > 0.1) || hb;
    rec.steer += (st - rec.steer) * Math.min(1, dt * (Math.abs(st) > 0 ? 5 : 7));
    const grip = Math.min(1, Math.abs(rec.speed) / 4.5) * (1 - Math.min(0.45, Math.abs(rec.speed) / R.top * 0.45));
    const turn = rec.steer * R.turn * grip * Math.sign(rec.speed || 1) * (hb ? 1.35 : 1);
    rec.heading += turn * dt;
    rec.accel = (rec.speed - prevSpeed) / Math.max(dt, 1e-4);
    /* move with sub-steps; test the nose and the tail circles */
    const dist = rec.speed * dt, n = Math.max(1, Math.ceil(Math.abs(dist) / 0.25)), sd = dist / n;
    const fx = -Math.sin(rec.heading), fz = -Math.cos(rec.heading), half = Math.max(0, rec.v.dims.len / 2 - rec.v.dims.wid / 2), r = rec.v.dims.wid / 2;
    let hit = false;
    for (let i = 0; i < n; i++) {
      const nx = rec.pos.x + fx * sd, nz = rec.pos.z + fz * sd, y = ctx.groundAt(nx, nz);
      let bad = y - rec.pos.y > 0.32;   // a raised island / step blocks wheels
      for (const s of [half, 0, -half]) { if (bad) break; const cx = nx + fx * s, cz = nz + fz * s; if (physics.collide(cx, cz, r, y + 0.2, rec.v.dims.hgt - 0.2).hit) bad = true; }
      if (bad) { hit = true; break; }
      rec.pos.x = nx; rec.pos.z = nz;
    }
    if (hit) { if (Math.abs(rec.speed) > 3) ctx.services.audio?.play?.('hornTap', { pos: rec.pos, volume: 0.0 }); rec.speed = 0; }
    rec.pos.x = Math.max(-255, Math.min(255, rec.pos.x)); rec.pos.z = Math.max(-255, Math.min(255, rec.pos.z));
    rec.pos.y += (ctx.groundAt(rec.pos.x, rec.pos.z) - rec.pos.y) * Math.min(1, dt * 10);
    rec.fuel = Math.max(0, rec.fuel - Math.abs(dist) * R.lPerM - (rec.engine ? 0.00012 * dt : 0));
    if (rec.engine && rec.fuel <= 0) { toggleEngine(false, true, rec); hud.toast('Out of fuel — push it to a pump (E at the fuelling point)', { kind: 'bad' }); }
    rec.v.setSteer(rec.steer * 0.55); rec.v.spinWheels(dist);
    if (rec.kind === 'moto') { const tl = -turn * 1.5 * Math.min(1, Math.abs(rec.speed) / 8); rec.lean += (Math.max(-R.lean, Math.min(R.lean, tl)) - rec.lean) * Math.min(1, dt * 6); rec.v.setLean?.(rec.lean); if (!rec.v.setLean) rec.v.group.rotation.z = rec.lean; }
    return hit;
  }
  function gates(rec, prevZ) {
    const G = ctx.site.gates;
    for (const [name, g] of Object.entries(G)) {
      const inside = Math.abs(rec.pos.x - g.x) < g.width / 2 + 2.5;
      const key = name; const crossed = name === 'in' ? (prevZ < g.gantryZ && rec.pos.z >= g.gantryZ) : (prevZ > g.gantryZ && rec.pos.z <= g.gantryZ);
      if (crossed && inside && !D.gateState[key]) {
        D.gateState[key] = true;
        bus.emit(name === 'in' ? 'gate:entry' : 'gate:exit', { vehicleId: 'player', plate: PLATE, type: rec.v.type, gate: name });
      }
      if (Math.abs(rec.pos.z - g.gantryZ) > 6 || !inside) D.gateState[key] = false;
    }
  }
  function cameraStep(rec, dt) {
    if (!ctx.cameraRig.is('player')) { D.snap = true; return; }
    const m = input.consumeMouse(), s = 0.0022 * (ctx.settings.sensitivity || 1), inv = ctx.settings.invertY ? -1 : 1;
    D.lookYaw = Math.max(-2.2, Math.min(2.2, D.lookYaw - m.dx * s)); D.lookPitch = Math.max(-0.9, Math.min(0.7, D.lookPitch - m.dy * s * inv));
    if (Math.abs(m.dx) < 0.5 && Math.abs(rec.speed) > 2) D.lookYaw *= Math.max(0, 1 - dt * 1.2);   // recentre while driving
    const fov = (ctx.settings.fov || 72) + Math.max(0, rec.speed - 8) * 0.5;
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 4); cam.updateProjectionMatrix(); }
    const cockpit = D.view === 'cockpit';
    const near = cockpit ? 0.05 : 0.1; if (cam.near !== near) { cam.near = near; cam.updateProjectionMatrix(); }
    avatar.setHeadVisible(!cockpit);
    if (rec.interior) rec.interior.group.visible = cockpit || (rec.windowOpen && Math.abs(D.lookYaw) > 0.1);
    visorEl.hidden = !(cockpit && rec.kind === 'moto'); visorEl.classList.toggle('up', rec.visorUp);
    if (cockpit) {
      rec.v.group.updateMatrixWorld(true);
      _v.copy(rec.v.eye); rec.v.group.localToWorld(_v);
      cam.position.copy(_v);
      cam.rotation.set(D.lookPitch - 0.05, rec.heading + D.lookYaw, rec.kind === 'moto' ? rec.lean * 0.5 : 0, 'YXZ');
      D.snap = true;
    } else {
      const R = rec.R, hy = rec.heading + D.lookYaw;
      _l.set(rec.pos.x, rec.pos.y + (rec.kind === 'car' ? 1.3 : 1.2), rec.pos.z);
      const d = R.camD + Math.max(0, rec.speed) * 0.08;
      _w.set(rec.pos.x + Math.sin(hy) * d * Math.cos(D.lookPitch * 0.6), rec.pos.y + R.camH + D.lookPitch * 3.2, rec.pos.z + Math.cos(hy) * d * Math.cos(D.lookPitch * 0.6));
      springArm(ctx, _l, _w, _w, 0.3);
      if (D.snap) { D.camPos.copy(_w); D.snap = false; } else D.camPos.lerp(_w, 1 - Math.exp(-dt * 7));
      cam.position.copy(D.camPos);
      _l.set(rec.pos.x - Math.sin(hy) * 4, rec.pos.y + 0.95, rec.pos.z - Math.cos(hy) * 4);
      cam.lookAt(_l);
    }
  }
  let dashAcc = 0, lastPrompt = '';
  function updateDash(rec, dt) {
    dashAcc += dt; if (dashAcc < 0.1) return; dashAcc = 0;
    const kmh = Math.abs(rec.speed) * 3.6, f = Math.min(1, kmh / 100);
    $d('.kmh').textContent = kmh.toFixed(0);
    $d('.arc').setAttribute('stroke-dashoffset', (126 * (1 - f)).toFixed(1));
    const a = Math.PI * (1 - f); $d('.needle').setAttribute('x2', (48 + Math.cos(a) * 34).toFixed(1)); $d('.needle').setAttribute('y2', (56 - Math.sin(a) * 34).toFixed(1));
    $d('.gear').textContent = !rec.engine ? 'Engine off' : rec.speed < -0.1 ? 'R' : Math.abs(rec.speed) < 0.1 ? 'N' : 'D';
    const ff = rec.fuel / rec.R.tank; $d('.fuel i').style.width = (ff * 100).toFixed(1) + '%'; $d('.fuel').classList.toggle('low', ff < 0.12);
    $d('.litres').textContent = `${rec.fuel.toFixed(1)} L${D.pumping || D.localFill ? ' ⛽ filling' : ''}`;
    const on = (i, v, cls = 'on') => { const e = $d(`[data-i="${i}"]`); e.classList.toggle('on', v && cls === 'on'); e.classList.toggle('blink', v && cls === 'blink'); e.classList.toggle('warn', v && cls === 'warn'); };
    on('engine', rec.engine); on('lights', rec.lights); on('wipers', rec.wipers); on('hb', input.isDown('Space'), 'warn');
    on('window', rec.kind === 'car' ? rec.windowOpen : rec.visorUp);
    $d('[data-i="window"]').textContent = rec.kind === 'car' ? 'Window Q' : 'Visor Q';
    $d('[data-i="wipers"]').hidden = rec.kind !== 'car';
    const blink = D.blinkT % 0.7 < 0.35;
    on('indL', rec.ind.l && blink, 'blink'); on('indR', rec.ind.r && blink, 'blink');
    if (rec.interior && rec.interior.group.visible) {
      rec.interior.live.redraw((x, w, h) => {
        x.fillStyle = '#05080d'; x.fillRect(0, 0, w, h);
        x.strokeStyle = 'rgba(255,255,255,.2)'; x.lineWidth = 8; x.beginPath(); x.arc(64, 70, 46, Math.PI, 0); x.stroke();
        x.strokeStyle = '#12a0ff'; x.beginPath(); x.arc(64, 70, 46, Math.PI, Math.PI + Math.PI * f); x.stroke();
        ctx.tex.text(x, kmh.toFixed(0), 64, 62, 26, { color: '#fff' }); ctx.tex.text(x, 'km/h', 64, 84, 11, { color: '#9ab' });
        x.fillStyle = 'rgba(255,255,255,.15)'; x.fillRect(140, 60, 100, 12); x.fillStyle = ff < 0.12 ? '#e0483e' : '#00a65a'; x.fillRect(140, 60, 100 * ff, 12);
        ctx.tex.text(x, 'FUEL', 190, 44, 12, { color: '#9ab' }); ctx.tex.text(x, rec.engine ? 'READY' : 'ENGINE OFF', 190, 86, 11, { color: rec.engine ? '#00d27a' : '#ffb020' });
        if (rec.ind.l && blink) ctx.tex.text(x, '◀', 14, 20, 16, { color: '#3f6' }); if (rec.ind.r && blink) ctx.tex.text(x, '▶', 242, 20, 16, { color: '#3f6' });
      });
    }
  }
  D.update = (dt) => {
    for (const r of recs) r.v.update?.(dt);
    const rec = D.active;
    if (!rec) { dash.hidden = true; return null; }
    const prevZ = rec.pos.z;
    physicsStep(rec, dt);
    place(rec);
    gates(rec, prevZ);
    D.blinkT += dt;
    const blink = D.blinkT % 0.7 < 0.35;
    if ((rec.ind.l || rec.ind.r) && blink !== D._lastBlink && blink) ctx.services.audio?.play?.('indicator', { pos: rec.pos, volume: 0.4 });
    D._lastBlink = blink;
    rec.v.setLights({ brake: rec.brakeOn, indL: rec.ind.l && blink, indR: rec.ind.r && blink, reverse: rec.speed < -0.1 });
    if (rec.loop) { rec.loop.setPos?.(rec.pos); rec.loop.setRate?.(0.75 + Math.abs(rec.speed) / rec.R.top * 1.3); }
    rec.interior?.update(dt, rec.steer, rec.accel || 0);
    if (D.localFill) { rec.fuel = Math.min(D.localFill.target, rec.fuel + 0.45 * dt); if (rec.fuel >= D.localFill.target - 1e-3) { const f = D.localFill; D.localFill = null; f.done(); } }
    else if (D.pumping) rec.fuel = Math.min(rec.R.tank, rec.fuel + 0.42 * dt);
    avatar.update(dt, { anim: rec.kind === 'car' ? 'drive' : (Math.abs(rec.speed) < 0.2 ? 'ride' : 'ride'), seatY: rec.kind === 'car' ? 0.5 : 0.8, speed: 0 });
    P.pos.copy(rec.pos); P.yaw = rec.heading;
    cameraStep(rec, dt);
    updateDash(rec, dt);
    /* the fuelling point prompt */
    const pt = atPoint(rec); let prompt = '';
    if (pt && !D.serving && !D.localFill) {
      if (rec.engine) prompt = `At pump ${pt.id}: switch off engine <kbd>N</kbd>`;
      else prompt = `<kbd>E</kbd> — Ask the attendant for a fill-up (pump ${pt.id})`;
    } else if (D.serving || D.localFill) prompt = 'Fuelling — keep the engine off';
    D.pointHere = pt && !rec.engine && !D.serving && !D.localFill ? pt : null;
    void lastPrompt;
    return prompt;
  };
  D.useE = () => { const rec = D.active; if (rec && D.pointHere) { startFill(rec, D.pointHere); return true; } return false; };
  D.makeVehicle = makeVehicle; D.enter = enter; D.exit = exit; D.nearest = nearest; D.recs = recs; D.toggleEngine = toggleEngine;
  D.cycleView = () => { if (!D.active) return null; D.view = D.view === 'chase' ? 'cockpit' : 'chase'; P.vehView[D.active.kind] = D.view; D.snap = true; return D.view === 'cockpit' && D.active.kind === 'moto' ? 'helmet' : D.view; };
  D.setView = (v) => { if (!D.active) return; D.view = v === 'cockpit' || v === 'helmet' ? 'cockpit' : 'chase'; P.vehView[D.active.kind] = D.view; D.snap = true; };
  return D;
}
