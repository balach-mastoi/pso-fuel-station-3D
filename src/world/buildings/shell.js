/* Main building shell (image 4): glazed shopfront facing the canopy (north),
   deep-blue fascia band that sweeps forward at the east end with the SHOP
   STOP and VIBE logos as lit panels, green perforated LED bamboo façade,
   blue totem with a lit chevron, Hala tile entrances, a modern mang
   (wind-catcher), rooftop solar and screened plant, sabeel cooler. */
import * as THREE from 'three';
import { kit, planeUV, boxUV, tri } from './kit.js';

export const B = { x0: -35, x1: 32, z0: 0, z1: 20, H: 5.6, F: 0.15, T: 0.25, canopyZ: -3.6, soffitY: 3.6 };
/* fascia front line: straight, then sweeping forward (−z) and up at the east end */
export function fasciaZ(x) { const s = Math.max(0, (x - 14) / 19); return B.canopyZ - 2.9 * s * s; }
export function fasciaTop(x) { const s = Math.max(0, (x - 14) / 19); return 5.95 + 0.75 * s * s; }

/* ribbon geometry along a polyline: front face from yb to yt(x), plus underside back to the wall at z=0 */
function fasciaGeo(xs, bottomY, back = 0, part = 'front') {
  const pos = [], nor = [], uv = [];
  const quad = (a, b, c, d, n) => { for (const p of [a, b, c, a, c, d]) { pos.push(...p); nor.push(...n); uv.push(p[0] * 0.1, p[1] * 0.1); } };
  for (let i = 0; i < xs.length - 1; i++) {
    const x0 = xs[i], x1 = xs[i + 1], z0 = fasciaZ(x0), z1 = fasciaZ(x1), t0 = fasciaTop(x0), t1 = fasciaTop(x1);
    const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), n = [dz / L, 0, -dx / L];
    if (part === 'front') {
      quad([x0, bottomY, z0], [x1, bottomY, z1], [x1, t1, z1], [x0, t0, z0], n);          // front face
      quad([x0, t0, z0], [x1, t1, z1], [x1, t1 - 0.02, back], [x0, t0 - 0.02, back], [0, 1, 0]);   // top
    } else quad([x0, bottomY, back], [x1, bottomY, back], [x1, bottomY, z1], [x0, bottomY, z0], [0, -1, 0]); // soffit
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
/* thin strip following the fascia line at height y (LED lines) */
function lineGeo(xs, yOf, h, off = -0.02) {
  const pos = [], nor = [], uv = [];
  for (let i = 0; i < xs.length - 1; i++) {
    const x0 = xs[i], x1 = xs[i + 1], z0 = fasciaZ(x0) + off, z1 = fasciaZ(x1) + off, y0 = yOf(x0), y1 = yOf(x1);
    const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), n = [dz / L, 0, -dx / L];
    for (const p of [[x0, y0, z0], [x1, y1, z1], [x1, y1 + h, z1], [x0, y0, z0], [x1, y1 + h, z1], [x0, y0 + h, z0]]) { pos.push(...p); nor.push(...n); uv.push(0, 0); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

export function buildShell(ctx, root, M, A) {
  const T = ctx.tex, P = ctx.physics;
  const core = new THREE.Group(); core.name = 'buildingShell'; root.add(core);
  const flag = new THREE.Group(); flag.name = 'buildingFlagship'; root.add(flag);
  const base = new THREE.Group(); base.name = 'buildingBaseline'; root.add(base);
  const K = kit(ctx, core, 'shell'), KF = kit(ctx, flag, 'shellFlag'), KB = kit(ctx, base, 'shellBase');
  const { x0, x1, z0, z1, H, F, T: WT } = B;

  /* ---- slab, floors, walkway apron ---- */
  K.span(M.concrete, x0 - 0.1, 0, z0, x1 + 0.1, F - 0.005, z1 + 0.1);
  K.span(M.concrete, x0 - 1, 0, -4.0, x1 + 1, F - 0.004, z0);
  K.geo(planeUV(x1 - x0 + 2, 4, 2), ctx.mats.get('paver'), (x0 + x1) / 2, F + 0.001, -2, -Math.PI / 2, 0, 0);
  K.span(M.kerb, x0 - 1, 0, -4.15, x1 + 1, F + 0.01, -3.95);
  P.addPlatform(x0 - 1, -4.1, x1 + 1, z0, F, 'bld');
  P.addPlatform(x0, z0, x1, z1, F, 'bld');
  /* floors per unit */
  const fl = (m, a, b, c, d, tile) => K.geo(planeUV(b - a, d - c, tile), m, (a + b) / 2, F + 0.003, (c + d) / 2, -Math.PI / 2, 0, 0);
  fl(M.terrazzo, x0, -9, z0, z1, 0.6);
  fl(M.terrazzo, -9, 12, z0, 9, 0.6); fl(M.woodFloor, -9, 12, 9, z1, 1.6);
  fl(M.tileWall, 12, 22, z0, z1, 0.3);
  fl(M.tileGrey, 22, 28, z0, 6, 0.3); fl(M.carpet, 22, 28, 6, z1, 1.2);
  fl(M.woodFloor, 28, 32, z0, z1, 1.6);
  /* ceiling */
  K.span(M.ceiling, x0, 3.5, z0, x1, 3.55, z1);
  K.span(M.concrete, x0 - 0.3, 5.25, z0 - 0.3, x1 + 0.3, H, z1 + 0.3);           // roof slab
  for (const [a, b, c, d] of [[x0 - 0.3, -0.3, x1 + 0.3, -0.1], [x0 - 0.3, z1 + 0.1, x1 + 0.3, z1 + 0.3], [x0 - 0.3, -0.3, x0 - 0.1, z1 + 0.3], [x1 + 0.1, -0.3, x1 + 0.3, z1 + 0.3]])
    K.span(M.wallOut, a, H, b, c, H + 0.9, d);                                     // parapet

  /* ---- exterior walls ---- */
  const wall = (m, a, b, c, d, y0 = F, y1 = 3.55, collide = true) => { K.span(m, a, y0, b, c, y1, d); if (collide) P.addBox((a + c) / 2, (b + d) / 2, Math.abs(c - a), Math.abs(d - b), 0, 0, y1, 'bld'); };
  wall(M.wallOut, x0, z0, x0 + WT, z1, 0, 5.3);                // west
  wall(M.wallOut, x1 - WT, z0, x1, 10.6, 0, 5.3);             // east (drive-thru window gap 10.6..12.4)
  wall(M.wallOut, x1 - WT, 12.4, x1, z1, 0, 5.3);
  K.span(M.wallOut, x1 - WT, 0, 10.6, x1, 1.05, 12.4); K.span(M.wallOut, x1 - WT, 2.4, 10.6, x1, 5.3, 12.4);
  P.addBox(x1 - WT / 2, 11.5, WT, 1.8, 0, 0, 5.3, 'bld');
  wall(M.wallOut, x0, z1 - WT, x1, z1, 0, 5.3);                // back
  /* above the ceiling, the front wall is solid behind the fascia */
  K.span(M.fasciaDark, x0, 3.55, z0, x1, 5.3, z0 + WT);

  /* front glazing x0..12 with two automatic doors */
  const doors = [{ x: -21, w: 2.4 }, { x: 0.5, w: 2.4 }];
  const glazeTo = 12;
  let cx = x0 + WT;
  const segs = [];
  for (const d of doors) { segs.push([cx, d.x - d.w / 2]); cx = d.x + d.w / 2; }
  segs.push([cx, glazeTo]);
  for (const [a, b] of segs) {
    P.addBox((a + b) / 2, 0.06, b - a, 0.14, 0, 0, 3.5, 'bld');
    const n = Math.max(1, Math.round((b - a) / 1.6));
    for (let i = 0; i <= n; i++) K.box(M.mullion, a + (b - a) * i / n, (F + 3.5) / 2, 0.05, 0.07, 3.5 - F, 0.16);
    K.box(M.glass, (a + b) / 2, (F + 3.5) / 2, 0.06, b - a, 3.5 - F, 0.02);
  }
  K.span(M.mullion, x0, F, -0.03, glazeTo, F + 0.12, 0.13);                         // sill
  K.span(M.mullion, x0, 3.0, -0.02, glazeTo, 3.07, 0.12);                          // transom
  for (const d of doors) {
    K.span(M.mullion, d.x - d.w / 2 - 0.08, F, -0.06, d.x - d.w / 2, 2.25, 0.16); K.span(M.mullion, d.x + d.w / 2, F, -0.06, d.x + d.w / 2 + 0.08, 2.25, 0.16);
    K.span(M.mullion, d.x - d.w / 2 - 0.08, 2.25, -0.06, d.x + d.w / 2 + 0.08, 2.45, 0.16);   // door head (2.1 m clear + track)
    K.box(M.glass, d.x, 2.73, 0.06, d.w, 0.55, 0.02);
    K.span(M.ledG, d.x - d.w / 2, 2.3, -0.075, d.x + d.w / 2, 2.34, -0.06);                  // sensor/LED strip
    K.flat(M.rubberFloor, d.x, F + 0.006, -1.0, d.w + 0.6, 1.6);                              // entrance mat
  }
  /* sliding door leaves (instanced: frames + glass), open when someone is near */
  const leafF = new THREE.InstancedMesh(boxUV(1, 1, 1), M.mullion, 4), leafG = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M.glass, 4);
  leafF.castShadow = false; leafG.castShadow = false; core.add(leafF, leafG);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), vp = new THREE.Vector3(), vs = new THREE.Vector3();
  const doorOpen = [0, 0];
  const setLeaves = () => {
    let k = 0;
    doors.forEach((d, i) => {
      for (const s of [-1, 1]) {
        const cxL = d.x + s * (d.w / 4 + doorOpen[i] * d.w / 2 * 0.95);
        m4.compose(vp.set(cxL, F + 1.06, -0.02), q, vs.set(d.w / 2, 2.1, 0.06)); leafF.setMatrixAt(k, m4);
        m4.compose(vp.set(cxL, F + 1.06, -0.02), q, vs.set(d.w / 2 - 0.1, 1.98, 0.065)); leafG.setMatrixAt(k, m4); k++;
      }
    });
    leafF.instanceMatrix.needsUpdate = true; leafG.instanceMatrix.needsUpdate = true;
  };
  setLeaves();
  /* leaf frames are hollow-looking: thin glass inside a frame — approximate with frame box scaled smaller visually by drawing glass on top */
  leafF.scale.set(1, 1, 1);
  const camV = new THREE.Vector3();
  ctx.addUpdate('bld:doors', (dt) => {
    const p = ctx.services.player?.position || ctx.R.activeCamera.getWorldPosition(camV);
    let changed = false;
    doors.forEach((d, i) => {
      const near = Math.abs(p.x - d.x) < 2.6 && p.z > -3.2 && p.z < 3.2 && p.y < 4;
      const tgt = near ? 1 : 0, v = doorOpen[i] + Math.sign(tgt - doorOpen[i]) * Math.min(Math.abs(tgt - doorOpen[i]), dt * 1.6);
      if (v !== doorOpen[i]) { doorOpen[i] = v; changed = true; }
    });
    if (changed) setLeaves();
  }, 20);

  /* front solid section 12..32 with the doors to washrooms, musalla, office */
  const fdoors = [{ a: 15.4, b: 16.6 }, { a: 24.4, b: 25.6 }, { a: 30.0, b: 31.0 }];
  let fx = glazeTo;
  for (const d of fdoors) { wall(M.wallOut, fx, z0, d.a, z0 + WT, 0, 3.55); K.span(M.wallOut, d.a, 2.25, z0, d.b, 3.55, z0 + WT); fx = d.b; }
  wall(M.wallOut, fx, z0, x1, z0 + WT, 0, 3.55);
  for (const d of fdoors) {
    /* door leaf (ajar look avoided: closed, but the collider leaves a gap so the player walks through a push door) */
    K.span(M.steel, d.a, F, z0 + 0.1, d.b, F + 2.1, z0 + 0.14);
    K.span(M.chrome, d.b - 0.18, 1.0, z0 + 0.05, d.b - 0.14, 1.3, z0 + 0.1);
    /* Hala tile surround */
    K.geo(boxUV(0.35, 2.4, 0.06, 0.35), M.hala, d.a - 0.2, F + 1.2, -0.03); K.geo(boxUV(0.35, 2.4, 0.06, 0.35), M.hala, d.b + 0.2, F + 1.2, -0.03);
    K.geo(boxUV(d.b - d.a + 0.75, 0.35, 0.06, 0.35), M.hala, (d.a + d.b) / 2, F + 2.32, -0.03);
  }
  /* Hala tiles framing the two glazed entrances too */
  for (const d of doors) {
    K.geo(boxUV(0.4, 2.9, 0.08, 0.4), M.hala, d.x - d.w / 2 - 0.32, F + 1.45, -0.1);
    K.geo(boxUV(0.4, 2.9, 0.08, 0.4), M.hala, d.x + d.w / 2 + 0.32, F + 1.45, -0.1);
  }

  /* ---- green perforated LED bamboo façade (flagship) ---- */
  const ledPanel = (x, y, z, w, h, ry) => {
    KF.geo(planeUV(w, h, 4), M.ledFacade, x, y, z, 0, ry, 0);
    /* panel joints / frame */
    const n = Math.round(w / 1.2);
    for (let i = 0; i <= n; i++) { const o = -w / 2 + w * i / n; KF.box(M.gun, x + Math.cos(ry) * o, y, z - Math.sin(ry) * o, 0.04, h, 0.04, ry); }
  };
  const fsegs = [[glazeTo + 0.05, 15.0], [17.0, 24.0], [26.0, 29.6]];
  for (const [a, b] of fsegs) ledPanel((a + b) / 2, F + 1.65, -0.06, b - a, 3.3, Math.PI);
  /* plain painted wall for the baseline */
  for (const [a, b] of fsegs) KB.span(M.wallOut, a, F, -0.06, b, 3.45, -0.03);
  /* end walls: big LED fields */
  ledPanel(x0 - 0.06, 2.75, 10, 19.4, 5.2, -Math.PI / 2);
  ledPanel(x1 + 0.06, 2.75, 5, 9.6, 5.2, Math.PI / 2);
  ledPanel(x1 + 0.06, 2.75, 16.3, 7.0, 5.2, Math.PI / 2);

  /* ---- canopy overhang + fascia band ---- */
  const xs = []; for (let x = x0 - 1; x <= 14; x += 7) xs.push(x); for (let x = 14; x <= x1 + 1.001; x += 0.95) xs.push(+x.toFixed(3));
  const fasciaGroup = new THREE.Group(); core.add(fasciaGroup);
  K.geo(fasciaGeo(xs, B.soffitY, 0), M.fascia); K.geo(fasciaGeo(xs, B.soffitY, 0, 'soffit'), M.soffit);
  K.geo(lineGeo(xs, () => B.soffitY + 0.04, 0.07), M.ledB);           // blue LED line along the bottom edge
  K.geo(lineGeo(xs, (x) => fasciaTop(x) - 0.12, 0.05), M.ledW);        // white top line
  /* east end cap */
  { const xe = x1 + 1, ze = fasciaZ(xe), te = fasciaTop(xe); K.span(M.fascia, xe - 0.05, B.soffitY, ze, xe, te, 0); }
  /* soffit downlights */
  for (let x = x0 + 1; x < x1; x += 3) { const zc = (fasciaZ(x) + 0) / 2; K.cyl(M.ledW, x, B.soffitY - 0.01, zc, 0.11, 0.02, 12); K.cyl(M.alu, x, B.soffitY - 0.005, zc, 0.15, 0.012, 12); }
  /* slim steel columns carrying the sweep */
  for (const x of [20, 26, 31.5]) { const z = fasciaZ(x) + 0.5; K.post(M.gun, x, F, z, 0.11, B.soffitY - F); P.addCircle(x, z, 0.15, 0, 3.6, 'bld'); }

  /* ---- logos on the fascia (flagship: official marks as lit panels) ---- */
  const ssRect = A.lit.add(1024, 256, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); T.drawShopStop(x, 30, 22, w - 60, h - 44); });
  const vbRect = A.lit.add(640, 256, (x, w, h) => { T.drawVibe(x, 0, 0, w, h, '#fff'); });
  const roRect = A.lit.add(256, 256, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#0f3f86'; x.fillRect(0, 0, w, h); T.drawRoundel(x, w / 2, h / 2, w * 0.96); });
  const logo = (rect, x, w, h) => {
    const z = fasciaZ(x) - 0.16, y = (B.soffitY + fasciaTop(x)) / 2 + 0.05;
    KF.box(M.white, x, y, z + 0.07, w + 0.16, h + 0.16, 0.14);          // white box
    KF.sign(A.lit, rect, x, y, z - 0.005, w, h, Math.PI);
    KF.box(M.chrome, x, y - h / 2 - 0.1, z + 0.07, w + 0.2, 0.03, 0.16);
  };
  logo(ssRect, -21, 6.4, 1.6);
  logo(vbRect, 0.5, 4.0, 1.6);
  /* roundel on the sweep */
  { const x = 27.5, z = fasciaZ(x) - 0.12, y = (B.soffitY + fasciaTop(x)) / 2 + 0.15; KF.sign(A.lit, roRect, x, y, z, 2.0, 2.0, Math.PI + Math.atan2(-(fasciaZ(x + 0.5) - fasciaZ(x - 0.5)), 1)); }
  /* text panel: AutoCare · Washrooms · Musalla on the fascia */
  const facRect = A.lit.add(1024, 128, (x, w, h) => { x.fillStyle = '#0f3f86'; x.fillRect(0, 0, w, h); T.text(x, 'WASHROOMS  ·  MUSALLA  ·  WUDU  ·  SABEEL', w / 2, h / 2, 54, { weight: 800, color: '#fff', maxW: w * 0.94, track: 4 }); });
  KF.sign(A.lit, facRect, 19.5, 4.55, fasciaZ(19.5) - 0.03 - 0.25, 8.5, 1.06, Math.PI + Math.atan2(-(fasciaZ(20) - fasciaZ(19)), 1));

  /* ---- baseline: plain fascia sign ---- */
  const plainRect = A.sign.add(1024, 128, (x, w, h) => { x.fillStyle = '#e8e8e6'; x.fillRect(0, 0, w, h); T.text(x, 'PSO  SHOP  ·  TUCK SHOP  ·  TOILET', w / 2, h / 2, 60, { weight: 700, color: '#1b3d78', maxW: w * 0.9 }); });
  KB.box(M.wallOut, -10, 4.7, B.canopyZ - 0.35, 50, 2.3, 0.4);
  KB.sign(A.sign, plainRect, -10, 4.7, B.canopyZ - 0.56, 16, 2.0, Math.PI);
  const wcRect = A.sign.add(256, 128, (x, w, h) => { x.fillStyle = '#f2f2f2'; x.fillRect(0, 0, w, h); T.text(x, 'TOILET →', w / 2, h / 2, 46, { weight: 700, color: '#333' }); });
  KB.sign(A.sign, wcRect, 16, 2.6, -0.08, 0.9, 0.45, Math.PI);

  /* ---- directional totem (west end) ---- */
  { const tx = -33.4, tz = -2.6;
    KF.boxB(M.fascia, tx, F, tz, 1.3, 6.2, 0.45); KF.boxB(M.gun, tx, 0, tz, 1.5, 0.3, 0.65);
    const totRect = A.lit.add(256, 1216, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1157b0'); g.addColorStop(1, '#0a2f66'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      T.drawRoundel(x, w / 2, 130, 200);
      const items = [['AutoCare', 'آٹو کیئر'], ['AutoWash', 'آٹو واش'], ['Water corner', 'پانی کا گوشہ'], ['Exit', 'باہر']];
      items.forEach(([en, ur], i) => { const y = 330 + i * 190; x.fillStyle = 'rgba(255,255,255,0.12)'; x.fillRect(16, y - 70, w - 32, 150);
        /* chevron pointing west (left as you face the totem from the forecourt) */
        x.fillStyle = '#FFD520'; x.beginPath(); x.moveTo(36, y); x.lineTo(76, y - 36); x.lineTo(96, y - 36); x.lineTo(56, y); x.lineTo(96, y + 36); x.lineTo(76, y + 36); x.closePath(); x.fill();
        T.text(x, en, 160, y - 18, 34, { weight: 800, color: '#fff', maxW: 150 }); T.urdu(x, ur, 160, y + 32, 30, '#dfe9ff'); });
    });
    KF.sign(A.lit, totRect, tx, F + 3.4, tz - 0.235, 1.18, 5.6, Math.PI);
    KF.sign(A.lit, totRect, tx, F + 3.4, tz + 0.235, 1.18, 5.6, 0);
    /* big lit chevron on top */
    const chev = new THREE.Shape(); chev.moveTo(0, 0); chev.lineTo(0.55, 0.45); chev.lineTo(0.75, 0.45); chev.lineTo(0.2, 0); chev.lineTo(0.75, -0.45); chev.lineTo(0.55, -0.45); chev.closePath();
    const cg = new THREE.ExtrudeGeometry(chev, { depth: 0.12, bevelEnabled: false }); cg.translate(-0.37, 0, -0.06);
    KF.geo(cg, M.ledY, tx, F + 6.75, tz, 0, 0, 0, 1, 1, 1);
    KF.boxB(M.gun, tx, F + 6.2, tz, 0.08, 0.15, 0.08);
    P.addBox(tx, tz, 1.4, 0.55, 0, 0, 6.5, 'bld');
  }

  /* ---- modern mang (wind-catcher) above the café ---- */
  { const mx = 4, mz = 12, base = H + 0.0, top = H + 4.2;
    KF.span(M.wallOut, mx - 1.2, base, mz - 1.2, mx + 1.2, top - 1.0, mz + 1.2);
    KF.geo(boxUV(2.5, 0.5, 2.5, 0.35), M.hala, mx, base + 0.8, mz);
    /* angled hood opening to the south-west (sea breeze) */
    KF.box(M.wood, mx, top - 0.3, mz, 2.6, 0.12, 2.9, Math.PI / 4, 0.32);
    for (let i = 0; i < 7; i++) KF.box(M.woodDark, mx - 0.85 + i * 0.285 * Math.SQRT1_2 * 0 + (i - 3) * 0.2 * Math.SQRT1_2, top - 0.75, mz + (i - 3) * 0.2 * Math.SQRT1_2 + 0.0, 0.05, 0.75, 1.9, Math.PI / 4);
    KF.span(M.steel, mx - 1.25, top - 1.05, mz - 1.25, mx + 1.25, top - 0.98, mz + 1.25);
    for (const [a, b] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) KF.box(M.gun, mx + a, top - 0.65, mz + b, 0.08, 0.8, 0.08);
  }

  /* ---- rooftop solar on the Shop Stop roof ---- */
  for (let row = 0; row < 7; row++) for (let i = 0; i < 12; i++) {
    const x = -33 + i * 1.95 + 0.9, z = 2.2 + row * 2.4;
    KF.box(M.pv, x, H + 0.55, z, 1.9, 0.04, 1.05, 0, -0.33);
    KF.box(M.alu, x, H + 0.3, z + 0.35, 0.05, 0.6, 0.05); KF.box(M.alu, x, H + 0.2, z - 0.35, 0.05, 0.25, 0.05);
  }
  K.span(M.gun, -33, H + 0.05, 18.8, -10, H + 0.18, 19.0);                   // cable tray
  /* screened rooftop plant over the washrooms */
  { const a = 13, b = 30, c = 7, d = 18;
    for (let x = a; x <= b; x += 0.25) { K.box(M.alu, x, H + 0.95, c, 0.05, 1.9, 0.12); K.box(M.alu, x, H + 0.95, d, 0.05, 1.9, 0.12); }
    for (let z = c; z <= d; z += 0.25) { K.box(M.alu, a, H + 0.95, z, 0.12, 1.9, 0.05); K.box(M.alu, b, H + 0.95, z, 0.12, 1.9, 0.05); }
    for (let i = 0; i < 5; i++) { const x = 15 + i * 3.2; K.boxB(M.plasticW, x, H, 12, 1.0, 0.9, 1.1); K.cyl(M.plasticB, x, H + 0.92, 12, 0.36, 0.04, 16); K.cyl(M.gun, x, H + 0.95, 12, 0.08, 0.04, 8); }
    K.pipes(M.copper, [[15, H + 0.3, 12.6], [15, H + 0.3, 14.5], [27.8, H + 0.3, 14.5]], 0.04);
  }

  /* ---- sabeel water cooler by the café door ---- */
  { const sx = 3.6, sz = -0.55;
    K.boxB(M.steel, sx, F, sz, 1.1, 1.25, 0.5); K.box(M.white, sx, F + 1.1, sz - 0.26, 0.9, 0.18, 0.02);
    for (const o of [-0.25, 0.25]) { K.cyl(M.chrome, o + sx, F + 0.85, sz - 0.3, 0.025, 0.1, 8, Math.PI / 2); K.box(M.steel, o + sx, F + 0.45, sz - 0.3, 0.3, 0.02, 0.12); }
    K.cyl(M.plasticW, sx + 0.5, F + 1.45, sz, 0.045, 0.4, 10);
    const sbRect = A.sign.add(512, 300, (x, w, h) => tri(T, x, w, h, 'SABEEL · Free chilled drinking water', 'سبیل — مفت ٹھنڈا پانی', 'سبيل — مفت ٿڌو پاڻي', { bg: '#1D5FA8' }));
    K.sign(A.sign, sbRect, sx, F + 1.75, sz - 0.02, 1.1, 0.64, Math.PI);
    K.boxB(M.hala, sx, F + 1.42, sz + 0.05, 1.2, 0.04, 0.6);
    P.addBox(sx, sz, 1.1, 0.5, 0, 0, 1.4, 'bld');
  }

  /* trilingual welcome strip by the main door */
  const welRect = A.sign.add(768, 300, (x, w, h) => tri(T, x, w, h, 'Welcome to PSO Hyderabad Flagship', 'پی ایس او میں خوش آمدید', 'پي ايس او ۾ ڀليڪار', { bg: '#0f3f86' }));
  K.sign(A.sign, welRect, -12.4, 2.6, -0.02, 1.6, 0.63, Math.PI);

  /* ---- outside: planters, bins, bike hoops, bollards along the walkway ---- */
  for (let x = -30; x < 30; x += 6.5) {
    if (Math.abs(x + 21) < 2.5 || Math.abs(x - 0.5) < 2.5) continue;
    K.boxB(M.concrete, x, F, -3.4, 1.4, 0.55, 0.6); K.boxB(M.soil, x, F + 0.5, -3.4, 1.3, 0.06, 0.5);
    for (let k = 0; k < 5; k++) K.sph(M.leaf, x - 0.5 + k * 0.25, F + 0.75, -3.4 + (k % 2 ? 0.1 : -0.1), 0.22, 0.9);
    P.addBox(x, -3.4, 1.4, 0.6, 0, 0, 0.7, 'bld');
  }
  for (const x of [-26, -16, 5, 9]) { K.post(M.gun, x, F, -3.75, 0.09, 0.95); K.post(M.ledW, x, F + 0.95, -3.75, 0.07, 0.04); }
  for (const x of [-24.5, -3.2, 13.8]) { K.boxB(M.gun, x, F, -0.5, 0.55, 0.95, 0.4); K.box(M.green, x, F + 0.7, -0.71, 0.4, 0.15, 0.01); K.box(M.yellow, x + 0.14, F + 0.98, -0.5, 0.2, 0.04, 0.3); P.addBox(x, -0.5, 0.55, 0.4, 0, 0, 1, 'bld'); }

  return { K, KF, KB, core, flag, base };
}
