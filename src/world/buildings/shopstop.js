/* Shop Stop interior (x −35..−9, z 0..20): wide aisles, gondolas with invented
   brands (instanced, atlas), PSO lubricants wall (Carient / Blaze 4T / DEO),
   glass-door chillers with condensation (one door opens), Grab & Go wall,
   hot-food corner, emergency car-care bay, motorcycle essentials, PSO own-brand
   range, checkout with POS + customer display, CCTV domes, "Fresh today". */
import * as THREE from 'three';
import { kit, atlas, instancedAtlas, G } from './kit.js';
import { plant, ceilingPanels, cctv, drawLabel, drawLube, fireExt, bin } from './props.js';

export async function buildShopStop(ctx, g, M, A) {
  const T = ctx.tex, P = ctx.physics, r = ctx.rng('shopstop');
  const K = kit(ctx, g, 'shopstop');
  const F = 0.15;
  /* product atlas (shared with the café) */
  const PA = A.prod || (A.prod = atlas(ctx, 'b_prodAtlas', 2048, 1024, { rough: 0.35 }));
  const labels = [];
  for (let i = 0; i < 72; i++) labels.push(PA.add(110, 150, (x, w, h) => drawLabel(T, x, w, h, i, r)));
  const lube = ['carient', 'blaze', 'deo', 'carient2'].map(k => PA.add(110, 150, (x, w, h) => drawLube(T, x, w, h, k)));
  const own = PA.add(110, 150, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#0b4ea2'; x.fillRect(0, h * 0.6, w, h * 0.4); T.drawRoundel(x, w / 2, h * 0.28, w * 0.42); T.text(x, 'PSO Essentials', w / 2, h * 0.73, w * 0.12, { weight: 800, color: '#fff', maxW: w * 0.9 }); T.text(x, 'own-brand', w / 2, h * 0.86, w * 0.09, { color: '#FFD520' }); });
  const carcare = ['Coolant', 'Wiper blades', 'Fuse kit', 'Jump leads', 'Tyre repair', 'Bulbs'].map((n, i) => PA.add(110, 150, (x, w, h) => { x.fillStyle = ['#0e7490', '#334155', '#b91c1c', '#ca8a04', '#1f2937', '#4338ca'][i]; x.fillRect(0, 0, w, h); T.text(x, 'AutoKit', w / 2, h * 0.22, 20, { weight: 900, color: '#FFD520' }); T.text(x, n, w / 2, h * 0.5, 18, { weight: 700, color: '#fff', maxW: w * 0.9 }); x.fillStyle = 'rgba(255,255,255,0.3)'; x.fillRect(10, h * 0.66, w - 20, 26); }));
  const moto = ['Chain lube', 'Gloves', 'Rain cover', 'Helmet visor', 'Spark plug'].map((n, i) => PA.add(110, 150, (x, w, h) => { x.fillStyle = ['#ea580c', '#111', '#1d4ed8', '#374151', '#b45309'][i]; x.fillRect(0, 0, w, h); T.text(x, 'RideRight', w / 2, h * 0.2, 19, { weight: 900, color: '#fff' }); T.text(x, n, w / 2, h * 0.5, 18, { weight: 700, color: '#fff', maxW: w * 0.9 }); }));
  const food = ['Chicken wrap', 'Club sandwich', 'Fruit cup', 'Shami burger', 'Samosa box', 'Lassi'].map((n, i) => PA.add(110, 150, (x, w, h) => { x.fillStyle = '#f8fafc'; x.fillRect(0, 0, w, h); x.fillStyle = ['#d97706', '#a16207', '#16a34a', '#b45309', '#c2410c', '#f1f5f9'][i]; x.fillRect(8, 30, w - 16, h - 70); T.text(x, 'Grab & Go', w / 2, 16, 15, { weight: 900, color: '#00A651' }); T.text(x, n, w / 2, h - 22, 15, { weight: 700, color: '#222', maxW: w * 0.92 }); }));

  /* shelf price strips */
  const strips = [0, 1, 2, 3].map(k => A.sign.add(1024, 28, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); for (let i = 0; i < 12; i++) { const X = i * w / 12; x.fillStyle = (i + k) % 5 === 0 ? '#F3E600' : '#fff'; x.fillRect(X + 2, 2, w / 12 - 4, h - 4); T.text(x, 'Rs ' + (60 + ((i * 37 + k * 53) % 480)), X + 30, h / 2, 15, { weight: 800, color: '#111', align: 'left' }); x.fillStyle = '#111'; for (let b = 0; b < 8; b++) x.fillRect(X + 6 + b * 3, 6, 1.4, h - 12); } }));

  const boxes = instancedAtlas(ctx, G.box(), PA, [...labels, ...lube, own, ...carcare, ...moto, ...food], 3200, 'shopProducts');
  const cans = instancedAtlas(ctx, new THREE.CylinderGeometry(1, 1, 1, 10), PA, [...labels, ...lube], 900, 'shopBottles');
  const L = { labels: [0, 72], lube: 72, own: 76, carcare: 77, moto: 83, food: 88 };

  /* ---- ceiling, lighting, decor ---- */
  ceilingPanels(K, M, -34.6, -9.4, 0.4, 19.6, 3.49, 2.5, 2.5, 0.6, 1.2);
  for (const [x, z] of [[-30, 3], [-13, 9], [-22, 17]]) cctv(K, M, x, 3.48, z);
  /* category hanging signs */
  const cats = [['Snacks & Nimko', -29.25, 10], ['Biscuits & Sweets', -22.3, 10], ['Drinks', -16.25, 10], ['Car care', -31, 17.5], ['Lubricants', -33.5, 10]];
  for (const [n, x, z] of cats) {
    const rc = A.sign.add(512, 128, (c, w, h) => { c.fillStyle = '#00A651'; c.fillRect(0, 0, w, h); c.fillStyle = '#F3E600'; c.fillRect(0, h - 14, w, 14); T.text(c, n, w / 2, h * 0.44, 54, { weight: 800, color: '#fff', maxW: w * 0.9 }); });
    const ry = n === 'Lubricants' ? Math.PI / 2 : 0;
    K.sign(A.sign, rc, x, 2.95, z, 2.0, 0.5, ry); K.sign(A.sign, rc, x + (ry ? 0.01 : 0), 2.95, z + (ry ? 0 : 0.01), 2.0, 0.5, ry + Math.PI);
    K.cyl(M.steel, x - (ry ? 0 : 0.8), 3.22, z - (ry ? 0.8 : 0), 0.004, 0.55, 4); K.cyl(M.steel, x + (ry ? 0 : 0.8), 3.22, z + (ry ? 0.8 : 0), 0.004, 0.55, 4);
  }
  /* wall graphics band */
  const band = A.sign.add(1024, 160, (c, w, h) => { c.fillStyle = '#00A651'; c.fillRect(0, 0, w, h); c.fillStyle = '#F3E600'; c.fillRect(0, h * 0.78, w, h * 0.22); T.drawShopStop(c, 20, 16, 380, h * 0.58); T.text(c, 'Everything for the road — 24/7', 650, h * 0.4, 46, { weight: 700, color: '#fff', maxW: 560 }); });
  K.sign(A.sign, band, -21.5, 3.05, 19.72, 12, 0.85, Math.PI);

  /* ---- gondolas (double-sided, 1.6 m) ---- */
  const gondola = (gx, z0, z1, kinds) => {
    const len = z1 - z0, zc = (z0 + z1) / 2;
    K.boxB(M.plasticW, gx, F, zc, 0.9, 0.12, len);             // plinth
    K.boxB(M.alu, gx, F, zc, 0.06, 1.65, len);                 // spine
    K.boxB(M.green, gx, F + 1.65, zc, 0.12, 0.18, len);        // header
    P.addBox(gx, zc, 0.95, len, 0, 0, 1.8, 'shop');
    for (const side of [-1, 1]) {
      for (let s = 0; s < 5; s++) {
        const y = F + 0.14 + s * 0.31, sx = gx + side * 0.23;
        K.box(M.plasticW, sx, y, zc, 0.4, 0.025, len);
        K.sign(A.sign, strips[(s + (side > 0 ? 1 : 0)) % 4], gx + side * 0.432, y - 0.005, zc, len, 0.035, side * Math.PI / 2);
        let z = z0 + 0.04;
        const kind = kinds[(s + (side > 0 ? 2 : 0)) % kinds.length];
        while (z < z1 - 0.1) {
          const w = 0.08 + r() * 0.16, h = Math.min(0.27, 0.1 + r() * 0.18), d = 0.3;
          if (z + w > z1 - 0.04) break;
          const li = kind === 'own' ? L.own : kind === 'moto' ? L.moto + r.int(0, 4) : kind === 'car' ? L.carcare + r.int(0, 5) : r.int(0, 71);
          if (kind === 'bottle') { const rr = 0.035 + r() * 0.02; cans.add(r.int(0, 71), sx + side * 0.04, y + 0.0125 + 0.12, z + rr, rr, 0.24, rr); z += rr * 2 + 0.012; }
          else { boxes.add(li, sx + side * 0.02, y + 0.0125 + h / 2, z + w / 2, d, h, w); z += w + 0.01; }
        }
      }
    }
  };
  gondola(-30.6, 6, 14, ['snack', 'snack', 'bottle']);
  gondola(-27.0, 6, 14, ['snack', 'own', 'snack']);
  gondola(-17.4, 6, 14, ['snack', 'bottle', 'snack']);
  gondola(-13.8, 6, 12, ['snack', 'snack', 'own']);
  await ctx.slice();
  /* end caps: motorcycle essentials + own brand + car care */
  const endcap = (x, z, face, li, n, title, col) => {
    K.boxB(M.plasticW, x, F, z, 0.9, 1.5, 0.45);
    for (let s = 0; s < 4; s++) for (let i = 0; i < 5; i++) boxes.add(li + (i % n), x - 0.34 + i * 0.17, F + 0.3 + s * 0.32, z + face * 0.24, 0.14, 0.2, 0.08);
    const rc = A.sign.add(256, 96, (c, w, h) => { c.fillStyle = col; c.fillRect(0, 0, w, h); T.text(c, title, w / 2, h / 2, 30, { weight: 800, color: '#fff', maxW: w * 0.92 }); });
    K.sign(A.sign, rc, x, F + 1.72, z + face * 0.23, 0.9, 0.34, face > 0 ? 0 : Math.PI);
    P.addBox(x, z, 0.95, 0.5, 0, 0, 1.8, 'shop');
  };
  endcap(-17.4, 5.5, -1, L.moto, 5, 'Motorcycle essentials', '#ea580c');
  endcap(-27.0, 5.5, -1, L.own, 1, 'PSO own brand', '#0b4ea2');
  endcap(-30.6, 5.5, -1, L.carcare, 6, 'Emergency car care', '#b91c1c');
  endcap(-13.8, 12.5, 1, L.own, 1, 'PSO Essentials', '#0b4ea2');

  /* ---- PSO lubricants wall (west) ---- */
  { const wx = -34.72;
    const lw = A.lit.add(1024, 300, (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#0b4ea2'); gr.addColorStop(1, '#073574'); c.fillStyle = gr; c.fillRect(0, 0, w, h); T.drawRoundel(c, 120, h / 2, 210); T.text(c, 'PSO Lubricants', 260, 80, 64, { weight: 900, color: '#fff', align: 'left' }); T.text(c, 'Carient  ·  Blaze 4T  ·  DEO', 260, 165, 46, { weight: 700, color: '#FFD520', align: 'left' }); T.text(c, 'Free oil change booking at PSO AutoCare →', 260, 240, 30, { weight: 600, color: '#cfe0ff', align: 'left' }); });
    K.sign(A.lit, lw, wx + 0.02, 2.75, 9.5, 5.6, 1.6, Math.PI / 2);
    K.box(M.fascia, wx + 0.05, 1.05, 9.5, 0.06, 1.85, 8.4);
    for (let s = 0; s < 5; s++) {
      const y = F + 0.15 + s * 0.38; K.box(M.alu, wx + 0.22, y, 9.5, 0.4, 0.025, 8.2);
      K.sign(A.sign, strips[s % 4], wx + 0.425, y - 0.005, 9.5, 8.2, 0.035, Math.PI / 2);
      let z = 5.5;
      while (z < 13.4) {
        const kind = Math.floor((z - 5.5) / 2) % 4, big = s < 2;
        if (big) { boxes.add(L.lube + kind, wx + 0.24, y + 0.0125 + 0.16, z + 0.11, 0.18, 0.32, 0.2); z += 0.23; }
        else { const rr = 0.045; cans.add(L.lube + kind, wx + 0.24, y + 0.0125 + 0.11, z + rr, rr, 0.22, rr); z += 0.1; }
      }
    }
  }
  /* ---- emergency car-care bay (back-west corner) ---- */
  { K.box(M.redPaint, -31, 2.5, 19.72, 5.6, 0.45, 0.04);
    const cc = A.lit.add(768, 96, (c, w, h) => { c.fillStyle = '#b91c1c'; c.fillRect(0, 0, w, h); T.text(c, 'EMERGENCY CAR CARE  ·  coolant · wipers · fuses · jump leads · tyre repair', w / 2, h / 2, 26, { weight: 800, color: '#fff', maxW: w * 0.95 }); });
    K.sign(A.lit, cc, -31, 2.5, 19.69, 5.5, 0.42, Math.PI);
    for (let s = 0; s < 4; s++) { const y = F + 0.2 + s * 0.45; K.box(M.alu, -31, y, 19.5, 5.4, 0.025, 0.45); K.sign(A.sign, strips[s % 4], -31, y - 0.005, 19.27, 5.4, 0.035, Math.PI);
      for (let x = -33.6; x < -28.4; x += 0.2) boxes.add(L.carcare + r.int(0, 5), x + 0.08, y + 0.0125 + 0.13, 19.5, 0.16, 0.26, 0.3); }
    /* wiper blades hanging on hooks */
    for (let i = 0; i < 10; i++) { K.box(M.plasticB, -28 + i * 0.12, 1.4, 19.66, 0.02, 0.6, 0.02); K.box(M.steel, -28 + i * 0.12, 1.73, 19.68, 0.01, 0.06, 0.06); }
    P.addBox(-31, 19.5, 5.6, 0.5, 0, 0, 2, 'shop');
  }
  await ctx.slice();

  /* ---- glass-door chillers along the back wall ---- */
  const frost = T.canvasTex('b_frost', 128, 256, (x, w, h) => {
    x.clearRect(0, 0, w, h); const g2 = x.createLinearGradient(0, h, 0, 0); g2.addColorStop(0, 'rgba(255,255,255,0.55)'); g2.addColorStop(0.35, 'rgba(255,255,255,0.18)'); g2.addColorStop(1, 'rgba(255,255,255,0.05)');
    x.fillStyle = g2; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { const yy = Math.pow(r(), 0.6) * h, rad = 0.6 + r() * 2.2; x.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.4})`; x.beginPath(); x.arc(r() * w, h - yy, rad, 0, 6.283); x.fill(); }
  });
  const frostMat = ctx.mats.make('b_frostGlass', { color: 0xdfefff, map: frost, transparent: true, opacity: 1, roughness: 0.1, depthWrite: false });
  const chZ = 19.75, chX0 = -27.2, nDoors = 10, dw = 0.78;
  K.boxB(M.white, chX0 + nDoors * dw / 2, F, chZ - 0.45, nDoors * dw + 0.2, 2.2, 0.9);           // cabinet (back)
  K.box(M.ledW, chX0 + nDoors * dw / 2, F + 2.12, chZ - 0.92, nDoors * dw, 0.05, 0.02);
  const chHead = A.lit.add(1024, 96, (c, w, h) => { c.fillStyle = '#0b2f66'; c.fillRect(0, 0, w, h); T.text(c, 'ICE COLD  ·  ٹھنڈے مشروبات  ·  juices · water · lassi · soft drinks', w / 2, h / 2, 34, { weight: 800, color: '#fff', maxW: w * 0.95 }); });
  K.sign(A.lit, chHead, chX0 + nDoors * dw / 2, F + 2.35, chZ - 0.905, nDoors * dw + 0.2, 0.3, Math.PI);
  K.box(M.fascia, chX0 + nDoors * dw / 2, F + 2.35, chZ - 0.86, nDoors * dw + 0.24, 0.32, 0.06);
  for (let i = 0; i < nDoors; i++) {
    const x = chX0 + i * dw + dw / 2;
    for (let s = 0; s < 5; s++) { const y = F + 0.25 + s * 0.4; K.box(M.alu, x, y, chZ - 0.5, dw - 0.04, 0.02, 0.6);
      for (let k = 0; k < 5; k++) { const rr = 0.032 + (s % 2) * 0.01; cans.add(r.int(0, 71), x - dw / 2 + 0.1 + k * 0.14, y + 0.01 + 0.13, chZ - 0.68, rr, 0.26, rr); cans.add(r.int(0, 71), x - dw / 2 + 0.1 + k * 0.14, y + 0.01 + 0.13, chZ - 0.48, rr, 0.26, rr); } }
    K.box(M.ledW, x - dw / 2 + 0.01, F + 1.1, chZ - 0.88, 0.025, 1.9, 0.02);
    if (i === 3) continue; // interactive door below
    K.box(M.mullion, x, F + 1.12, chZ - 0.93, dw - 0.02, 2.0, 0.035);
    K.box(frostMat, x, F + 1.12, chZ - 0.955, dw - 0.1, 1.9, 0.005);
    K.box(M.chrome, x + dw / 2 - 0.1, F + 1.12, chZ - 0.99, 0.025, 0.7, 0.03);
  }
  P.addBox(chX0 + nDoors * dw / 2, chZ - 0.45, nDoors * dw, 0.95, 0, 0, 2.4, 'shop');
  /* the interactive door: hinged group with its own frost material that clears when opened */
  const doorX = chX0 + 3 * dw;
  const hinge = new THREE.Group(); hinge.position.set(doorX + 0.01, F + 1.12, chZ - 0.93); g.add(hinge);
  const frostOwn = frostMat.clone(); frostOwn.name = 'b_frostGlassDoor';
  const fr = new THREE.Mesh(new THREE.BoxGeometry(dw - 0.02, 2.0, 0.035), M.mullion); fr.position.x = dw / 2; hinge.add(fr);
  const gl = new THREE.Mesh(new THREE.BoxGeometry(dw - 0.1, 1.9, 0.005), frostOwn); gl.position.set(dw / 2, 0, -0.026); hinge.add(gl);
  const hd = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.7, 0.03), M.chrome); hd.position.set(dw - 0.1, 0, -0.06); hinge.add(hd);
  const chill = { open: 0, target: 0, clear: 0 };
  ctx.addUpdate('shop:chiller', (dt) => {
    chill.open += (chill.target - chill.open) * Math.min(1, dt * 4);
    hinge.rotation.y = chill.open * 1.35;
    chill.clear = chill.target ? Math.min(1, chill.clear + dt * 0.8) : Math.max(0, chill.clear - dt * 0.05);    // re-fogs slowly
    frostOwn.opacity = 1 - chill.clear * 0.85;
  }, 15);
  ctx.interact.add({ id: 'shop:chiller', pos: { x: doorX + dw / 2, y: 1.2, z: chZ - 1.5 }, radius: 2.0,
    label: () => chill.target ? 'Close the chiller door' : 'Open the chiller (cold drinks)',
    onUse: () => { chill.target = chill.target ? 0 : 1; ctx.services.audio?.play('chillerOpen', { pos: hinge.getWorldPosition(new THREE.Vector3()) }); if (chill.target) ctx.hud.toast('Ice-cold Paani Pure water — <b>Rs 90</b> · condensation clears as the door opens', { kind: 'info' }); } });

  /* ---- Grab & Go wall (open multideck on the café partition) ---- */
  { const wx = -9.6;
    K.boxB(M.black, wx - 0.4, F, 9.5, 0.85, 2.2, 7);
    const gg = A.lit.add(768, 128, (c, w, h) => { c.fillStyle = '#00A651'; c.fillRect(0, 0, w, h); c.fillStyle = '#F3E600'; c.fillRect(0, h - 16, w, 16); T.text(c, 'GRAB & GO', 30, h * 0.45, 62, { weight: 900, color: '#fff', align: 'left' }); T.text(c, 'fresh wraps · sandwiches · fruit · lassi', w - 24, h * 0.45, 28, { weight: 600, color: '#fff', align: 'right' }); });
    K.sign(A.lit, gg, wx - 0.84, F + 2.45, 9.5, 7, 1.15, -Math.PI / 2);
    for (let s = 0; s < 5; s++) { const y = F + 0.35 + s * 0.36; K.box(M.alu, wx - 0.55, y, 9.5, 0.55, 0.02, 6.8); K.box(M.ledW, wx - 0.55, y + 0.33, 9.5, 0.5, 0.012, 6.8);
      K.sign(A.sign, strips[s % 4], wx - 0.83, y - 0.004, 9.5, 6.8, 0.03, -Math.PI / 2);
      for (let z = 6.2; z < 12.8; z += 0.17) boxes.add(L.food + r.int(0, 5), wx - 0.6, y + 0.01 + 0.06, z, 0.3, 0.12, 0.14); }
    K.box(M.plasticB, wx - 0.86, F + 0.18, 9.5, 0.04, 0.3, 7);
    P.addBox(wx - 0.4, 9.5, 0.9, 7, 0, 0, 2.4, 'shop');
  }

  /* ---- hot-food corner + Fresh today board ---- */
  { const hx = -11.2, hz = 15.8;
    K.boxB(M.woodDark, hx, F, hz, 2.6, 0.95, 0.8);
    K.boxB(M.steel, hx, F + 0.95, hz, 2.4, 0.08, 0.7);
    K.box(M.glass, hx, F + 1.3, hz - 0.33, 2.3, 0.55, 0.02, 0, -0.25);
    K.box(M.ledWarmPanel, hx, F + 1.58, hz, 2.3, 0.02, 0.6);
    for (let i = 0; i < 4; i++) { K.box(M.steel, hx - 0.85 + i * 0.57, F + 1.06, hz, 0.5, 0.06, 0.5); for (let k = 0; k < 5; k++) K.sph([M.fabricWarm, M.wood, M.orange, M.woodDark][i], hx - 1.0 + i * 0.57 + (k % 3) * 0.12, F + 1.12, hz - 0.12 + Math.floor(k / 3) * 0.2, 0.06, 0.6, 1.4); }
    const ft = A.lit.add(512, 380, (c, w, h) => { c.fillStyle = '#1b1b1b'; c.fillRect(0, 0, w, h); c.strokeStyle = '#b08d57'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10);
      T.text(c, 'FRESH TODAY', w / 2, 46, 46, { weight: 900, color: '#F3E600' }); T.urdu(c, 'آج کا تازہ', w / 2, 96, 34, '#fff');
      [['Chicken paratha roll', 'Rs 380'], ['Aloo samosa (2)', 'Rs 120'], ['Shami burger', 'Rs 320'], ['Chicken biryani box', 'Rs 450'], ['Karak chai', 'Rs 150']].forEach(([a, b], i) => { T.text(c, a, 40, 150 + i * 44, 28, { weight: 600, color: '#fff', align: 'left' }); T.text(c, b, w - 40, 150 + i * 44, 28, { weight: 800, color: '#F3E600', align: 'right' }); }); });
    K.sign(A.lit, ft, hx, 2.45, 19.7, 1.7, 1.26, Math.PI);
    K.box(M.woodDark, hx, 2.45, 19.73, 1.8, 1.36, 0.03);
    const hf = A.lit.add(512, 96, (c, w, h) => { c.fillStyle = '#c2410c'; c.fillRect(0, 0, w, h); T.text(c, 'HOT FOOD · گرم کھانا', w / 2, h / 2, 42, { weight: 900, color: '#fff' }); });
    K.sign(A.lit, hf, hx, 3.0, hz - 0.41, 2.4, 0.45, Math.PI);
    P.addBox(hx, hz, 2.6, 0.8, 0, 0, 1.6, 'shop');
  }

  /* ---- checkout ---- */
  { const cx = -14, cz = 2.4;
    K.boxB(M.white, cx, F, cz, 3.6, 1.0, 0.7); K.boxB(M.woodDark, cx, F + 1.0, cz, 3.7, 0.05, 0.8);
    K.box(M.green, cx, F + 0.6, cz + 0.355, 3.6, 0.5, 0.01);
    const ckRect = A.lit.add(512, 96, (c, w, h) => { c.fillStyle = '#00A651'; c.fillRect(0, 0, w, h); T.drawShopStop(c, 10, 10, 220, 76); T.text(c, 'PAY HERE · DIGICASH · Raast QR', 370, h / 2, 26, { weight: 800, color: '#fff', maxW: 260 }); });
    K.sign(A.lit, ckRect, cx, F + 0.6, cz + 0.362, 3.4, 0.5, 0);
    /* POS terminal facing the cashier (north side), customer display facing the shopper */
    K.box(M.plasticB, cx + 0.6, F + 1.18, cz - 0.15, 0.4, 0.28, 0.04, 0, 0.25);
    K.box(M.plasticB, cx + 0.6, F + 1.08, cz - 0.08, 0.06, 0.18, 0.06);
    const posRect = A.lit.add(256, 160, (c, w, h) => { c.fillStyle = '#0b1b33'; c.fillRect(0, 0, w, h); T.text(c, 'Shop Stop POS', w / 2, 22, 18, { weight: 800, color: '#7dd3fc' }); ['Paani Pure 1.5L  Rs 90', 'Thar Nimko  Rs 120', 'Carient 1L  Rs 2,150'].forEach((s, i) => T.text(c, s, 14, 60 + i * 26, 17, { color: '#fff', align: 'left' })); T.text(c, 'TOTAL  Rs 2,360', w - 12, h - 20, 20, { weight: 800, color: '#FFD520', align: 'right' }); });
    K.sign(A.lit, posRect, cx + 0.6, F + 1.185, cz - 0.175, 0.37, 0.24, Math.PI, -0.25);
    const cdRect = A.lit.add(256, 128, (c, w, h) => { c.fillStyle = '#062a18'; c.fillRect(0, 0, w, h); T.text(c, 'Thank you!', w / 2, 30, 26, { weight: 800, color: '#fff' }); T.text(c, 'Total Rs 2,360', w / 2, 70, 28, { weight: 900, color: '#F3E600' }); T.text(c, 'Fuelink points +24', w / 2, 104, 18, { color: '#86efac' }); });
    K.box(M.plasticB, cx - 0.2, F + 1.2, cz + 0.2, 0.3, 0.2, 0.03); K.post(M.gun, cx - 0.2, F + 1.05, cz + 0.2, 0.015, 0.1);
    K.sign(A.lit, cdRect, cx - 0.2, F + 1.2, cz + 0.217, 0.27, 0.15, 0);
    /* scanner, card terminal, receipt printer, impulse rack */
    K.box(M.plasticB, cx + 0.05, F + 1.08, cz - 0.05, 0.12, 0.06, 0.18); K.box(M.ledR, cx + 0.05, F + 1.112, cz - 0.05, 0.08, 0.002, 0.04);
    K.box(M.plasticB, cx - 0.55, F + 1.07, cz + 0.1, 0.09, 0.04, 0.17, 0, -0.3); K.box(M.plasticW, cx + 1.1, F + 1.09, cz - 0.15, 0.14, 0.1, 0.16); K.box(M.plasticW, cx + 1.1, F + 1.12, cz - 0.24, 0.07, 0.002, 0.08);
    K.boxB(M.plasticW, cx - 1.45, F + 1.05, cz + 0.2, 0.6, 0.5, 0.25);
    for (let s = 0; s < 3; s++) for (let i = 0; i < 6; i++) boxes.add(r.int(0, 71), cx - 1.7 + i * 0.1, F + 1.12 + s * 0.15, cz + 0.33, 0.07, 0.1, 0.03);
    P.addBox(cx, cz, 3.7, 0.8, 0, 0, 1.2, 'shop');
    fireExt(K, M, -9.6, F, 1.0);
    ctx.interact.add({ id: 'shop:checkout', pos: { x: cx, y: 1.1, z: cz + 0.9 }, radius: 2.0, label: 'Pay at the Shop Stop checkout',
      onUse: () => { ctx.services.audio?.play('scannerBeep'); setTimeout(() => ctx.services.audio?.play('receiptPrinter'), 400); ctx.hud.toast('Scanned 1 × Paani Pure 1.5 L — <b>Rs 90</b> paid with DIGICASH · receipt printed', { kind: 'good' }); ctx.bus.emit('receipt:print', { where: 'shopstop', amount: 90 }); } });
  }
  /* bins, plants, store room door */
  bin(K, M, -19.2, F, 1.0); plant(K, M, -34, F, 1.0, 1.1); plant(K, M, -10, F, 18.8, 1, 1);
  K.span(M.steel, -14.6, F, 19.7, -13.6, F + 2.1, 19.74); K.span(M.chrome, -13.8, 1.0, 19.66, -13.76, 1.3, 19.7);
  const sr = A.sign.add(256, 64, (c, w, h) => { c.fillStyle = '#334155'; c.fillRect(0, 0, w, h); T.text(c, 'STAFF ONLY · STORE', w / 2, h / 2, 24, { weight: 800, color: '#fff' }); });
  K.sign(A.sign, sr, -14.1, 2.45, 19.68, 0.8, 0.2, Math.PI);
  /* partition wall to the café with an opening z 0.3..4.8 */
  K.span(M.wallIn, -9.25, F, 4.8, -8.85, 3.5, 19.75); P.addBox(-9.05, 12.3, 0.4, 15, 0, 0, 3.5, 'shop');
  K.span(M.wallIn, -9.25, 3.0, 0.3, -8.85, 3.5, 4.8);

  g.add(boxes.done(), cans.done());
  K.flush();
  return { cx: -22, cz: 10, r: 80 };
}
