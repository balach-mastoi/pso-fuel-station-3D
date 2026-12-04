/* QR OFFERS AT THE PUMP (WS8.5, Rec. b). A QR panel on each island; scanning it
   with the phone (aim and hold) unlocks one personalised offer which the order
   pipeline applies to the next order (services.orders.activeOffer) and the
   receipt shows. Numbers only from capstone.json. */
import * as THREE from 'three';
import { BRAND } from '../core/config.js';

export function buildQrPanels(ctx, D) {
  const { site: SITE, tex: TX } = ctx;
  const st = ctx.capstone.stats;
  const root = new THREE.Group(); root.name = 'digital:qrPanels'; ctx.scene.add(root);
  const B = ctx.batcher(root, 'qrPosts');
  const tex = TX.canvasTex('c7-qrpanel', 256, 384, (x, w, h) => {
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    x.fillStyle = BRAND.psoBlue; x.fillRect(0, 0, w, 70); TX.drawRoundel(x, 38, 35, 56);
    TX.text(x, 'Scan for', 160, 24, 22, { weight: 700 }); TX.text(x, "today's offer", 160, 50, 22, { weight: 800, color: BRAND.psoYellow });
    TX.drawQR(x, 38, 92, 180, 3540);
    TX.text(x, 'PSO app · Phone (P)', w / 2, 300, 18, { weight: 700, color: '#12233d' });
    TX.text(x, 'آفر کے لیے اسکین کریں', w / 2, 330, 20, { weight: 400, font: BRAND.URDU, color: '#12233d' });
    x.fillStyle = BRAND.psoGreen; x.fillRect(0, h - 22, w, 22); TX.text(x, 'Pay before lifting the nozzle', w / 2, h - 11, 13, { weight: 700 });
  });
  const faceMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.25 });
  const panels = [];
  const fc = ctx.services.forecourt?.qrPanels;
  const spots = Array.isArray(fc) && fc.length ? fc.map((p, i) => ({ id: p.id ?? i, x: p.x, y: p.y ?? 1.25, z: p.z, ry: p.ry ?? -Math.PI / 2, external: true, island: p.island }))
    : SITE.islands.map(isl => ({ id: isl.id, island: isl.id, x: isl.x - 0.95, y: 0.15 + 1.15, z: -31, ry: -Math.PI / 2 }));
  for (const s of spots) {
    if (!s.external) {
      const c = Math.cos(s.ry), sn = Math.sin(s.ry);
      B.add(new THREE.BoxGeometry(0.16, 1.0, 0.16), ctx.mats.get('gunmetal'), s.x, 0.15 + 0.5, s.z, 0, s.ry, 0);
      B.add(new THREE.BoxGeometry(0.42, 0.6, 0.06), ctx.mats.get('paintBlue'), s.x, s.y, s.z, 0, s.ry, 0);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.54), faceMat);
      face.position.set(s.x + sn * 0.032, s.y, s.z + c * 0.032); face.rotation.y = s.ry; root.add(face);
    }
    ctx.interact.add({ id: 'qr-' + s.id, pos: { x: s.x + Math.sin(s.ry) * 1.2, y: 1.2, z: s.z + Math.cos(s.ry) * 1.2 }, radius: 3.2, modes: ['walk', 'drive'],
      label: 'Scan the QR offer with your phone', onUse: () => { D.phone?.open('pso', 'scan'); setTimeout(() => scan(), 900); } });
    panels.push(s);
  }
  B.flush();

  /* the offer the player gets depends on their profile (non-PSO-oil users get Carient) */
  let rot = 0;
  function chooseOffer() {
    const prof = D.recognition?.registry.get(D.recognition.PLAYER_PLATE);
    const nonPsoOil = prof ? !prof.pso_oil : true;
    const kinds = nonPsoOil && rot === 0 ? ['carient'] : ['chai', 'raast', 'carient'];
    const k = kinds[rot++ % kinds.length];
    const s = (key) => st[key] || {};
    if (k === 'carient') return { kind: 'carient', pct: 0.15, title: 'Fuel + Carient bundle −15 %',
      body: `For drivers who don't use PSO oil yet: Carient Ultra 15 % off with today's fill.`,
      why: `${s('competitorOil').value} % of PSO fuel customers buy another brand's engine oil (§${s('competitorOil').section}). PSO-lube use: ${s('lubeTrustDriven').value} % among trust-driven vs ${s('lubeLocationDriven').value} % among location-driven customers (§${s('lubeTrustDriven').section}) — p = ${String(s('lubeChiP').value).replace(/^0/, '')}, not statistically significant.` };
    if (k === 'chai') return { kind: 'chai', pct: 0.3, title: 'Karak chai 30 % off', body: 'Order from your seat — delivered to your window.',
      why: `${s('digitalQR').value} % would use QR discounts at the pump (§${s('digitalQR').section}).` };
    return { kind: 'raast', pct: 0.05, cap: 300, title: 'Raast cashback 5 % (max PKR 300)', body: 'Pay with Raast QR in the app.',
      why: `Raast QR payments are live at ${s('raastOutlets').value} PSO outlets (§${s('raastOutlets').section}).` };
  }
  const v = new THREE.Vector3(), f = new THREE.Vector3();
  function aimed() {
    const cam = ctx.R.activeCamera; cam.getWorldPosition(v); cam.getWorldDirection(f);
    let best = null, bd = 1e9;
    for (const p of panels) { const dx = p.x - v.x, dz = p.z - v.z, d = Math.hypot(dx, dz); if (d > 4.5) continue;
      const dot = (dx * f.x + dz * f.z) / Math.max(0.01, d * Math.hypot(f.x, f.z)); if (dot < 0.5 && d > 1.5) continue;
      if (d < bd) { bd = d; best = p; } }
    return best;
  }
  /* returns {ok, offer|reason} */
  function scan(force = false) {
    const p = aimed();
    if (!p && !force) { ctx.hud.toast('Aim at the QR panel on the island (within 4 m) and scan again', { kind: 'warn', icon: '📷' }); return { ok: false, reason: 'no-panel' }; }
    const offer = chooseOffer();
    D.book.setOffer(offer);
    ctx.services.audio?.play?.('scannerBeep');
    ctx.hud.toast(`Offer unlocked: <b>${offer.title}</b> — applied to your next order`, { kind: 'good', icon: '🎁' });
    D.notify?.('PSO app', `Offer unlocked: ${offer.title}`);
    D.phone?.refresh();
    return { ok: true, offer, panel: p?.id ?? null };
  }
  return { panels, scan, aimed, chooseOffer };
}
