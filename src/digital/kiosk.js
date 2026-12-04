/* KIOSKS (WS8.2): three freestanding kiosks near the building frontage, the
   drive-thru board + speaker post, and in-lane kiosks at car-window height
   (C4's services.forecourt.laneKiosks when present, else our own slim posts).
   Each kiosk screen is a live canvas: attract loop when idle, a mirror of the
   DOM ordering panel while someone is using it. Use with E, or click the screen. */
import * as THREE from 'three';
import { BRAND } from '../core/config.js';
import { mountOrderUI } from './orders-ui.js';
import { drawIcon } from './icons.js';
import { drawChannel, ENV, drawMenuBoard } from './playlists.js';
import { CATEGORIES, MENU, STATUS_LABEL, fmt, cartTotal, PAY } from '../sim/orders.js';
import { screenMaterial } from './screens.js';

export function buildKiosks(ctx, D) {
  const { site: SITE, mats, tex: TX } = ctx;
  const root = new THREE.Group(); root.name = 'digital:kiosks'; ctx.scene.add(root);
  const B = ctx.batcher(root, 'kiosks');
  const laneRoot = new THREE.Group(); laneRoot.name = 'digital:laneKiosks'; root.add(laneRoot);
  const BL = ctx.batcher(laneRoot, 'laneKiosks');
  const kiosks = []; const screenMeshes = [];
  let session = null;               // { kiosk, ui }
  const roundelMat = new THREE.MeshBasicMaterial({ map: TX.roundelTex(256), transparent: true, toneMapped: false });
  const geo = {
    box: new THREE.BoxGeometry(1, 1, 1), plane: new THREE.PlaneGeometry(1, 1), circle: new THREE.CircleGeometry(0.5, 32), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 16),
  };
  const M = (n) => mats.get(n);
  /* place a local-space box (sx,sy,sz at lx,ly,lz) of a kiosk at world (x,z) rotated ry */
  function partAdder(x, z, ry, y0 = 0, b = B) {
    const c = Math.cos(ry), s = Math.sin(ry);
    return (mat, lx, ly, lz, sx, sy, sz, g = geo.box) => b.add(g, mat, x + lx * c + lz * s, y0 + ly, z - lx * s + lz * c, 0, ry, 0, sx, sy, sz);
  }
  function addScreen(live, x, y, z, ry, w, h, tilt = 0, parent = root) {
    const m = new THREE.Mesh(geo.plane, screenMaterial(ctx, live)); m.scale.set(w, h, 1);
    m.position.set(x, y, z); m.rotation.set(0, ry, 0); m.rotateX(-tilt); parent.add(m); m.updateMatrixWorld(true);
    D.screenMats.push(m.material); screenMeshes.push(m); return m;
  }
  function addRoundel(x, y, z, ry, s) { const m = new THREE.Mesh(geo.circle, roundelMat); m.scale.setScalar(s); m.position.set(x, y, z); m.rotation.y = ry; root.add(m); return m; }
  const fwd = (ry, d) => [Math.sin(ry) * d, Math.cos(ry) * d];

  /* ---- freestanding kiosk ---- */
  function freestanding(id, x, z, ry) {
    const P = partAdder(x, z, ry);
    P(M('gunmetal'), 0, 0.04, 0, 0.74, 0.08, 0.5);
    P(M('paintWhite'), 0, 0.08 + 0.86, 0, 0.62, 1.72, 0.3);
    P(M('paintBlue'), -0.32, 0.94, 0, 0.03, 1.74, 0.32); P(M('paintBlue'), 0.32, 0.94, 0, 0.03, 1.74, 0.32);
    P(M('ledBlue'), 0, 1.92, 0, 0.66, 0.2, 0.34);
    P(M('plasticBlack'), 0, 1.25, 0.16, 0.56, 1.0, 0.025);
    P(M('plasticBlack'), 0.0, 0.66, 0.17, 0.3, 0.16, 0.06);          // card reader + PIN pad
    P(M('aluminium'), 0.0, 0.66, 0.205, 0.12, 0.08, 0.01);
    P(M('plasticBlack'), 0.0, 0.5, 0.155, 0.22, 0.02, 0.02);          // receipt slot
    P(M('ledGreen'), 0, 0.14, 0.152, 0.6, 0.025, 0.01);
    const [fx, fz] = fwd(ry, 0.175);
    const live = TX.liveTex(480, 854);
    const scr = addScreen(live, x + fx, 1.25, z + fz, ry, 0.5, 0.89, 0.0);
    const [rx, rz] = fwd(ry, 0.172); addRoundel(x + rx, 1.92, z + rz, ry, 0.15);
    ctx.physics.addBox(x, z, 0.74, 0.5, ry, 0, 2.0, 'kiosk');
    const [ix, iz] = fwd(ry, 0.9);
    return addKiosk({ id, kind: 'free', channel: 'kiosk', live, mesh: scr, x, z, ry, use: { x: x + ix, y: 1.2, z: z + iz }, radius: 1.8, modes: ['walk'] });
  }
  /* ---- in-lane kiosk post (car-window height) ---- */
  function lanePost(id, island, x, z, ry) {
    const P = partAdder(x, z, ry, 0.15, BL);
    P(M('gunmetal'), 0, 0.5, 0, 0.18, 1.0, 0.18);
    P(M('paintWhite'), 0, 1.15, 0, 0.5, 0.56, 0.14);
    P(M('paintBlue'), 0, 1.47, 0, 0.5, 0.08, 0.15);
    P(M('ledGreen'), 0, 0.86, 0.075, 0.46, 0.02, 0.01);
    const [fx, fz] = fwd(ry, 0.073);
    const live = TX.liveTex(512, 320);
    const scr = addScreen(live, x + fx, 0.15 + 1.16, z + fz, ry, 0.44, 0.275, 0.12, laneRoot);
    const [ix, iz] = fwd(ry, 1.6);
    return addKiosk({ id, kind: 'lane', island, channel: 'lane-kiosk', live, mesh: scr, x, z, ry, own: true, use: { x: x + ix, y: 1.2, z: z + iz }, radius: 3.4, modes: ['walk', 'drive'],
      bay: { x: x + Math.sin(ry) * 2.0, z: z + Math.cos(ry) * 2.0 } });
  }
  function addKiosk(k) {
    k.screen = ctx.services.screens.register({ id: 'kiosk-' + k.id, live: k.live, channel: 'custom', hz: 5, mesh: k.mesh, draw: (x, w, h, t) => drawKiosk(x, w, h, t, k) });
    k.removeInteract = ctx.interact.add({ id: 'kiosk-' + k.id, pos: k.use, radius: k.radius, modes: k.modes,
      label: () => k.kind === 'lane' ? 'Order at the in-lane kiosk' : k.kind === 'drive' ? 'Order at the drive-thru' : 'Order at the kiosk', onUse: () => openKiosk(k) });
    kiosks.push(k); return k;
  }

  /* frontage kiosks: x −6..6, z −3, facing north */
  for (const [i, x] of [-6, 0, 6].entries()) freestanding('front' + (i + 1), x, -3, Math.PI);
  /* own in-lane posts (east edge of each island, screen facing the east lane's driver window) */
  const laneGroup = [];
  for (const isl of SITE.islands) laneGroup.push(lanePost('lane' + isl.id, isl.id, isl.x + 0.95, -31, Math.PI / 2));

  /* ---- drive-thru board + speaker post ---- */
  {
    const dt = SITE.building.driveThru;
    const bx = dt.x + 0.5, bz = dt.z - 6.5, ry = Math.PI / 2;      // menu board before the window, facing the lane (east)
    const P = partAdder(bx, bz, ry);
    P(M('gunmetal'), -1.0, 1.1, -0.05, 0.12, 2.2, 0.12); P(M('gunmetal'), 1.0, 1.1, -0.05, 0.12, 2.2, 0.12);
    P(M('paintNavy'), 0, 1.65, -0.06, 2.26, 1.5, 0.1);
    P(M('paintBlue'), 0, 2.5, -0.06, 2.4, 0.2, 0.3); P(M('ledYellow'), 0, 2.39, 0.08, 2.3, 0.02, 0.02);
    P(M('concrete'), 0, 0.1, -0.05, 2.5, 0.2, 0.5);
    const live = TX.liveTex(768, 512);
    const [fx, fz] = fwd(ry, 0.0);
    const scr = addScreen(live, bx + fx, 1.65, bz + fz, ry, 2.1, 1.38);
    ctx.physics.addBox(bx, bz, 2.5, 0.5, ry, 0, 2.6, 'driveThruBoard');
    const sx = dt.x + 0.5, sz = dt.z - 4.2;
    const Q = partAdder(sx, sz, ry);
    Q(M('gunmetal'), 0, 0.6, 0, 0.12, 1.2, 0.12); Q(M('paintBlue'), 0, 1.3, 0, 0.36, 0.46, 0.2); Q(M('plasticBlack'), 0, 1.2, 0.105, 0.26, 0.16, 0.01);
    Q(M('ledGreen'), 0, 1.53, 0.0, 0.36, 0.02, 0.2);
    const sLive = TX.liveTex(256, 160);
    const sScr = addScreen(sLive, sx + 0.106, 1.42, sz, ry, 0.26, 0.14);
    ctx.physics.addCircle(sx, sz, 0.2, 0, 1.6, 'speakerPost');
    const k = addKiosk({ id: 'drive', kind: 'drive', channel: 'drive-thru', live: sLive, mesh: sScr, x: sx, z: sz, ry, use: { x: sx + 1.5, y: 1.2, z: sz }, radius: 3.8, modes: ['walk', 'drive'], bay: { x: dt.x + 1.8, z: dt.z } });
    k.boardMesh = scr;
    k.board = ctx.services.screens.register({ id: 'drive-board', live, channel: 'custom', hz: 4, mesh: scr, draw: (x, w, h, t) => {
      if (session?.kiosk === k && session.ui.S.cart.length) return drawMirror(x, w, h, t, k, session.ui.S);
      drawMenuBoard(x, w, h, t);
    } });
  }
  B.flush(); BL.flush();

  /* ---- C4's in-lane kiosks (attach after boot if they exist) ---- */
  function attachForecourtKiosks() {
    const list = ctx.services.forecourt?.laneKiosks;
    if (!Array.isArray(list) || !list.length || D.laneAttached) return false;
    D.laneAttached = true;
    for (const k of laneGroup) { k.removeInteract(); k.screen?.remove(); kiosks.splice(kiosks.indexOf(k), 1); }
    laneRoot.visible = false;
    list.forEach((lk, i) => {
      const pos = lk.pos || lk.position || { x: lk.x, y: lk.y ?? 1.2, z: lk.z };
      const k = { id: 'fc' + (lk.id ?? i), kind: 'lane', island: lk.island, channel: 'lane-kiosk', live: lk.live || null, mesh: lk.mesh || null, x: pos.x, z: pos.z, ry: lk.ry ?? 0,
        use: { x: pos.x, y: pos.y ?? 1.2, z: pos.z }, radius: 3.4, modes: ['walk', 'drive'], bay: lk.bay || { x: pos.x + Math.sin(lk.ry ?? 0) * 2, z: pos.z + Math.cos(lk.ry ?? 0) * 2 } };
      if (k.live) addKiosk(k);
      else { k.removeInteract = ctx.interact.add({ id: 'kiosk-' + k.id, pos: k.use, radius: k.radius, modes: k.modes, label: 'Order at the in-lane kiosk', onUse: () => openKiosk(k) }); kiosks.push(k); }
      if (lk.mesh) screenMeshes.push(lk.mesh);
    });
    return true;
  }
  attachForecourtKiosks();
  ctx.bus.on('boot:ready', () => { attachForecourtKiosks(); });

  /* ---- open the ordering panel ---- */
  function where(k) {
    const pv = ctx.services.player?.vehicle; const pp = ctx.services.player?.position;
    const inCar = ctx.services.player?.mode === 'drive' || !!pv;
    let bay = k.bay || null;
    if (k.kind === 'free' && !inCar) bay = null;
    if (inCar && pp) bay = { x: pp.x, z: pp.z };
    return { bay, plate: inCar ? (pv?.plate || D.recognition?.PLAYER_PLATE || '') : '' };
  }
  function openKiosk(k) {
    if (session) ctx.hud.closePanel();
    ctx.services.audio?.play?.('uiOpen');
    ctx.hud.openPanel({ id: 'kiosk', wide: true, title: k.kind === 'lane' ? `In-lane kiosk · Island ${k.island}` : k.kind === 'drive' ? 'Drive-thru · speak or tap to order' : 'Order kiosk · VIBE Café & Shop Stop',
      render(el) {
        const ui = mountOrderUI(el, D, { channel: k.channel, where: () => where(k), channelLabel: k.channel, title: 'PSO · VIBE · Shop Stop' });
        session = { kiosk: k, ui }; D.kioskSession = session;
      },
      onClose() { session?.ui.destroy(); session = null; D.kioskSession = null; } });
  }

  /* click the kiosk screen in the world */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  ctx.renderer.domElement.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || ctx.hud.panelOpen || !ctx.input.enabled) return;
    const cam = ctx.R.activeCamera; const locked = !!document.pointerLockElement;
    if (locked) ndc.set(0, 0); else ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, cam); ray.far = 4.5;
    const hit = ray.intersectObjects(screenMeshes.filter(m => m.visible), false)[0];
    if (!hit) return;
    const k = kiosks.find(q => q.mesh === hit.object || (q.board && hit.object === q.boardMesh));
    if (k) openKiosk(k);
  });

  /* ---- kiosk screen drawing ---- */
  function header(x, w, h, s) {
    x.fillStyle = BRAND.psoBlue; x.fillRect(0, 0, w, s);
    TX.drawRoundel(x, s * 0.55, s / 2, s * 0.8);
    TX.text(x, 'Order here · یہاں آرڈر کریں', s * 1.05, s / 2, s * 0.34, { align: 'left', weight: 800, maxW: w - s * 1.2 });
  }
  function drawKiosk(x, w, h, t, k) {
    const S = session?.kiosk === k ? session.ui.S : null;
    if (S) return drawMirror(x, w, h, t, k, S);
    // attract loop
    const portrait = h > w;
    x.fillStyle = '#060c18'; x.fillRect(0, 0, w, h);
    const hs = portrait ? h * 0.08 : h * 0.16; header(x, w, h, hs);
    const ph = portrait ? h * 0.5 : h * 0.6;
    x.save(); x.translate(0, hs); drawChannel(x, w, ph, t + k.x * 3.1, 'promo', ENV); x.restore();
    if (portrait) {
      const cats = CATEGORIES.slice(0, 6), cw = w / 3, ch = h * 0.13, y0 = hs + ph + h * 0.02;
      cats.forEach((c, i) => { const cx = (i % 3) * cw + cw / 2, cy = y0 + Math.floor(i / 3) * ch + ch / 2;
        TX.fillRR(x, cx - cw * 0.45, cy - ch * 0.45, cw * 0.9, ch * 0.9, 12, '#14223a'); drawIcon(x, c.icon, cx, cy - ch * 0.08, ch * 0.62);
        TX.text(x, c.en, cx, cy + ch * 0.34, ch * 0.13, { weight: 700, maxW: cw * 0.85 }); });
    }
    const pulse = 0.55 + 0.45 * Math.sin(t * 2.2);
    const by = portrait ? h * 0.9 : h * 0.88, bh = portrait ? h * 0.07 : h * 0.18;
    x.save(); x.globalAlpha = 0.75 + 0.25 * pulse; TX.fillRR(x, w * 0.08, by - bh / 2, w * 0.84, bh, bh / 2, BRAND.psoGreen); x.restore();
    TX.text(x, k.kind === 'drive' ? 'Speak or tap to order' : 'Touch to order  ·  آرڈر کریں', w / 2, by, bh * 0.42, { weight: 800, maxW: w * 0.8 });
  }
  function drawMirror(x, w, h, t, k, S) {
    const portrait = h > w; const ur = S.lang === 'ur';
    x.fillStyle = S.hc ? '#000' : '#0b1220'; x.fillRect(0, 0, w, h);
    const hs = portrait ? h * 0.08 : h * 0.16; header(x, w, h, hs);
    const tot = cartTotal(S.cart, D.book.activeOffer);
    const sz = (portrait ? w * 0.06 : h * 0.08) * (S.large ? 1.2 : 1);
    if (S.step === 'browse' || S.step === 'custom') {
      const cat = CATEGORIES.find(c => c.id === (S.item?.cat || S.cat));
      TX.text(x, ur ? cat.ur : cat.en, w / 2, hs + sz * 1.2, sz * 1.1, { weight: 800, color: BRAND.psoYellow, font: ur ? BRAND.URDU : BRAND.FONT });
      const items = S.step === 'custom' ? [S.item] : MENU.filter(m => m.cat === S.cat).slice(0, portrait ? 6 : 4);
      const cols = S.step === 'custom' ? 1 : 2, cw = w / cols, chh = portrait ? h * 0.18 : h * 0.26;
      items.forEach((it, i) => { const cx = (i % cols) * cw + cw / 2, cy = hs + sz * 2.6 + Math.floor(i / cols) * chh + chh / 2;
        TX.fillRR(x, cx - cw * 0.45, cy - chh * 0.45, cw * 0.9, chh * 0.9, 14, S.hc ? '#000' : '#1b2a44'); if (S.hc) { x.strokeStyle = '#fff'; x.lineWidth = 2; TX.rr(x, cx - cw * 0.45, cy - chh * 0.45, cw * 0.9, chh * 0.9, 14); x.stroke(); }
        drawIcon(x, it.icon, cx, cy - chh * 0.1, chh * 0.6);
        TX.text(x, ur ? it.ur : it.en, cx, cy + chh * 0.28, sz * 0.62, { weight: 700, maxW: cw * 0.85, font: ur ? BRAND.URDU : BRAND.FONT }); });
    } else if (S.step === 'pay' || S.step === 'paying') {
      TX.text(x, S.step === 'pay' ? 'Choose payment' : (PAY[S.pay]?.en || ''), w / 2, hs + sz * 1.4, sz * 1.1, { weight: 800, color: BRAND.psoYellow });
      if (S.step === 'paying' && S.pay === 'raast') TX.drawQR(x, w / 2 - w * 0.2, h * 0.32, w * 0.4, 99);
      else Object.values(PAY).forEach((p, i) => TX.text(x, p.en, w / 2, hs + sz * (3 + i * 1.5), sz * 0.8, { weight: 700, color: S.pay && PAY[S.pay] === p ? BRAND.psoGreen : '#fff' }));
    } else if (S.step === 'done' && S.order) {
      const o = D.book.get(S.order.id) || S.order;
      TX.text(x, 'Order number', w / 2, h * 0.3, sz * 0.9, { weight: 700 });
      TX.text(x, o.number, w / 2, h * 0.42, sz * 2.4, { weight: 900, color: BRAND.psoYellow });
      TX.text(x, STATUS_LABEL[o.status]?.en || o.status, w / 2, h * 0.56, sz * 0.9, { weight: 800, color: BRAND.psoGreen });
      TX.text(x, o.bay ? 'to your car window' : 'collect at the VIBE counter', w / 2, h * 0.64, sz * 0.7, { weight: 600 });
    }
    // cart bar
    const cb = portrait ? h * 0.09 : h * 0.17;
    x.fillStyle = '#000c'; x.fillRect(0, h - cb, w, cb);
    TX.text(x, `${S.cart.length} item${S.cart.length === 1 ? '' : 's'}`, w * 0.05, h - cb / 2, cb * 0.32, { align: 'left', weight: 700 });
    TX.text(x, `PKR ${fmt(tot.total)}`, w * 0.95, h - cb / 2, cb * 0.36, { align: 'right', weight: 900, color: BRAND.psoYellow });
    TX.text(x, 'SIMULATED', w / 2, h - cb / 2, cb * 0.2, { weight: 700, color: '#f59e0b' });
  }

  return { kiosks, openKiosk, attachForecourtKiosks, get session() { return session; }, laneGroup };
}
