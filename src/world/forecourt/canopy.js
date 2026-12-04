/* THE DENDRIFORM CANOPY (image 4) and the plain image-7 dealer canopy used by
   the Baseline variant.

   Lattice: rhombic coffers on a diamond grid centred on the canopy, half
   diagonals A (x) and B (z). Ribs are long clipped beams along the two lattice
   directions; nodes get welded hubs; every edge carries a white LED bar on its
   underside; each coffer is a white/silver bevelled frame around a frosted
   panel lit PSO blue / green / yellow / white with a slow breathing wave. */
import * as THREE from 'three';
import { tubeBetween, beamBetween, xform, ledTexMat, poolTex } from './common.js';
import { BRAND } from '../../core/config.js';

export const LAT = { A: 2.5, B: 1.875 };

export function canopyNodes(C) {
  const { A, B } = LAT, cx = (C.x0 + C.x1) / 2, cz = (C.z0 + C.z1) / 2;
  const nu = Math.floor((C.x1 - cx) / A), nv = Math.floor((C.z1 - cz) / B);
  const out = [];
  for (let v = -nv; v <= nv; v++) for (let u = -nu; u <= nu; u++) if (((u + v) & 1) === 0) out.push({ u, v, x: cx + u * A, z: cz + v * B });
  return out;
}

/* Sutherland–Hodgman clip of a convex xz polygon to the canopy rectangle */
function clipRect(poly, r) {
  const edges = [[p => p[0] >= r.x0, (a, b) => cut(a, b, 0, r.x0)], [p => p[0] <= r.x1, (a, b) => cut(a, b, 0, r.x1)],
    [p => p[1] >= r.z0, (a, b) => cut(a, b, 1, r.z0)], [p => p[1] <= r.z1, (a, b) => cut(a, b, 1, r.z1)]];
  function cut(a, b, k, val) { const t = (val - a[k]) / (b[k] - a[k]); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
  let out = poly;
  for (const [inside, inter] of edges) {
    const inp = out; out = [];
    for (let i = 0; i < inp.length; i++) {
      const a = inp[i], b = inp[(i + 1) % inp.length];
      const ia = inside(a), ib = inside(b);
      if (ia && ib) out.push(b); else if (ia && !ib) out.push(inter(a, b)); else if (!ia && ib) { out.push(inter(a, b)); out.push(b); }
    }
    if (!out.length) return out;
  }
  return out;
}

/* geometry builder that guarantees face orientation (down = facing -y) */
function GB() {
  const pos = [], col = [], acc = [], edge = [];
  return {
    tri(a, b, c, wantDown, color = [1, 1, 1], ac = 0, e = [0, 0, 0]) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const ny = uz * vx - ux * vz;
      if ((ny > 0) === wantDown) { const t = b; b = c; c = t; const te = e[1]; e = [e[0], e[2], te]; }
      pos.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) { col.push(...color); acc.push(ac); } edge.push(...e);
    },
    geo(withExtra) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      if (withExtra) { g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aAcc', new THREE.Float32BufferAttribute(acc, 1)); g.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1)); }
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
      g.computeVertexNormals(); g.computeBoundingSphere();
      return g;
    },
  };
}

function cofferMaterial(ctx) {
  const { U } = ctx;
  const m = new THREE.MeshStandardMaterial({ color: 0x2a3038, roughness: 0.3, metalness: 0.0, emissive: 0xffffff, vertexColors: true });
  m.name = 'fcCofferPanel';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.uTime; sh.uniforms.uNight = U.uNight; sh.uniforms.uPhotoSafe = U.uPhotoSafe;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aAcc; attribute float aEdge; varying float vAcc; varying float vEdge; varying vec3 vPW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvAcc = aAcc; vEdge = aEdge; vPW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uNight; uniform float uPhotoSafe; varying float vAcc; varying float vEdge; varying vec3 vPW;')
      .replace('#include <emissivemap_fragment>', `
      vec3 cc = vColor.rgb;
      cc = mix(cc, vec3(1.0, 0.62, 0.02), vAcc * smoothstep(0.5, 0.85, vEdge));
      float br = mix(0.35, 0.8, uNight);
      // breathing wave: 0.07 Hz travelling across the lattice, night only, never a flash
      float wave = 1.0 + 0.2 * uNight * (1.0 - 0.75 * uPhotoSafe) * sin(6.2831 * 0.07 * uTime - vPW.x * 0.08 - vPW.z * 0.05);
      float rim = 0.82 + 0.18 * (1.0 - abs(vEdge));
      totalEmissiveRadiance = cc * br * wave * rim;`);
  };
  m.customProgramCacheKey = () => 'fcCoffer1';
  return m;
}

export function buildCanopy(ctx, parent, rng) {
  const { mats, tex: TX, site } = ctx;
  const C = site.canopy, S = C.soffit, { A, B } = LAT;
  const cx = (C.x0 + C.x1) / 2, cz = (C.z0 + C.z1) / 2;
  const g = new THREE.Group(); g.name = 'dendriformCanopy'; parent.add(g);
  const steel = mats.make('fcSteelDark', { color: 0x2a2e34, roughness: 0.36, metalness: 0.88 }, { wet: 0.3 });
  const frameMat = mats.make('fcCofferFrame', { color: 0xc9ced4, roughness: 0.34, metalness: 0.7 });
  const deck = mats.make('fcRoofDeck', { color: 0x8c9096, roughness: 0.75, metalness: 0.2 }, { wet: 0.8 });
  const alu = mats.get('aluminium'), led = mats.led('fcLedBar', 0xf4f8ff, 0.4, 1.15);
  const b = ctx.batcher(g, 'canopy');

  /* ---- ribs: two families of long beams, clipped to the rectangle ---- */
  const nu = Math.floor((C.x1 - cx) / A), nv = Math.floor((C.z1 - cz) / B);
  const ribH = 0.56, ribW = 0.16, ribY = S + ribH / 2;
  const W = (u, v) => new THREE.Vector3(cx + u * A, ribY, cz + v * B);
  const U0 = -(C.x1 - cx) / A, U1 = (C.x1 - cx) / A, V0 = -(C.z1 - cz) / B, V1 = (C.z1 - cz) / B;
  for (let c = -(nu + nv) - 2; c <= nu + nv + 2; c += 2) {
    for (const sgn of [1, -1]) {               // u - v = c  (sgn 1) and u + v = c (sgn -1)
      // v = sgn*(u - c)
      let t0 = U0, t1 = U1;
      const vAt = (u) => sgn * (u - c);
      // clip so V0 <= v <= V1
      const ua = c + sgn * V0, ub = c + sgn * V1; t0 = Math.max(t0, Math.min(ua, ub)); t1 = Math.min(t1, Math.max(ua, ub));
      if (t1 - t0 < 0.05) continue;
      b.add(beamBetween(W(t0, vAt(t0)), W(t1, vAt(t1)), ribW, ribH), steel);
    }
  }
  /* ---- welded node hubs and LED bars along every edge ---- */
  const nodes = canopyNodes(C);
  const hub = new THREE.CylinderGeometry(0.2, 0.15, 0.14, 10);
  for (const n of nodes) {
    if (n.x <= C.x0 + 0.01 || n.x >= C.x1 - 0.01 || n.z <= C.z0 + 0.01 || n.z >= C.z1 - 0.01) continue;
    b.add(hub, steel, n.x, S - 0.05, n.z);
  }
  const ledBar = new THREE.BoxGeometry(0.045, 0.03, 1);
  const eLen = Math.hypot(A, B), barLen = eLen * 0.42, ang = Math.atan2(A, B);
  for (const n of nodes) for (const [du, dv] of [[1, 1], [1, -1]]) {
    const x2 = n.x + du * A, z2 = n.z + dv * B;
    if (x2 > C.x1 + 0.01 || z2 < C.z0 - 0.01 || z2 > C.z1 + 0.01) continue;
    const mx = (n.x + x2) / 2, mz = (n.z + z2) / 2;
    b.add(ledBar, led, mx, S - 0.012, mz, 0, dv > 0 ? ang : Math.PI - ang, 0, 1, 1, barLen);
  }

  /* ---- coffers: clipped diamonds → bevelled frame + lit panel ---- */
  const frameB = GB(), panelB = GB();
  const PAL = { blue: [0.02, 0.16, 1.0], green: [0.0, 0.7, 0.22], yellow: [1.0, 0.62, 0.02], white: [0.8, 0.86, 1.0] };
  const rect = { x0: C.x0, x1: C.x1, z0: C.z0, z1: C.z1 };
  let coffers = 0;
  for (let v = -nv - 1; v <= nv + 1; v++) for (let u = -nu - 1; u <= nu + 1; u++) {
    if (((u + v) & 1) === 0) continue;
    const ox = cx + u * A, oz = cz + v * B;
    const poly = clipRect([[ox - A, oz], [ox, oz - B], [ox + A, oz], [ox, oz + B]], rect);
    if (poly.length < 3) continue;
    let px = 0, pz = 0; for (const p of poly) { px += p[0]; pz += p[1]; } px /= poly.length; pz /= poly.length;
    // area check: skip slivers
    let area = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], c2 = poly[(i + 1) % poly.length]; area += a[0] * c2[1] - c2[0] * a[1]; }
    if (Math.abs(area) / 2 < 0.4) continue;
    const r = rng();
    // colour pattern: PSO blue dominant, green bands toward the island ends, yellow and white accents
    const dz = Math.abs(pz - cz) / (C.z1 - cz), dx = Math.abs(px - cx) / (C.x1 - cx);
    let colr = 'blue';
    if (r < 0.2 + dz * 0.15) colr = 'green';
    else if (r > 0.9 - dx * 0.05) colr = 'white';
    else if (r > 0.82) colr = 'yellow';
    const accent = (colr === 'blue' || colr === 'green') && rng() < 0.45 ? 1 : 0;
    const k0 = 0.93, k1 = 0.72, y0 = S + 0.02, y1 = S + 0.47;
    const outer = poly.map(p => [px + (p[0] - px) * k0, y0, pz + (p[1] - pz) * k0]);
    const inner = poly.map(p => [px + (p[0] - px) * k1, y1, pz + (p[1] - pz) * k1]);
    for (let i = 0; i < poly.length; i++) {
      const j = (i + 1) % poly.length;
      frameB.tri(outer[i], outer[j], inner[j], true); frameB.tri(outer[i], inner[j], inner[i], true);
    }
    const ctr = [px, y1 + 0.02, pz];
    const ed = (p) => Math.max(-1, Math.min(1, (p[2] - pz) / (B * k1)));
    for (let i = 0; i < poly.length; i++) {
      const j = (i + 1) % poly.length;
      const a = [inner[i][0], y1 + 0.02, inner[i][2]], c2 = [inner[j][0], y1 + 0.02, inner[j][2]];
      panelB.tri(ctr, a, c2, true, PAL[colr], accent, [0, ed(a), ed(c2)]);
    }
    coffers++;
  }
  const frameMesh = new THREE.Mesh(frameB.geo(false), frameMat); frameMesh.castShadow = true; frameMesh.receiveShadow = true; g.add(frameMesh);
  const panelMat = cofferMaterial(ctx);
  const panelMesh = new THREE.Mesh(panelB.geo(true), panelMat); panelMesh.name = 'cofferPanels'; g.add(panelMesh);
  frameMesh.matrixAutoUpdate = panelMesh.matrixAutoUpdate = false;

  /* ---- roof deck, folded edge, fascia ---- */
  const E = 1.25, FB = S + 0.85, FT = S + 2.25;        // fold outward/up, fascia band 7.25..8.65
  b.add(new THREE.BoxGeometry(C.x1 - C.x0, 1.0, C.z1 - C.z0), deck, cx, S + 0.56 + 0.5, cz);
  // sloped soffit band (fold-up) on all four sides
  const foldMat = mats.make('fcFold', { color: 0xe9edf0, roughness: 0.35, metalness: 0.5, side: THREE.DoubleSide });
  const sides = [
    { ax: C.x0, az: C.z0, bx: C.x1, bz: C.z0, nx: 0, nz: -1 }, { ax: C.x1, az: C.z1, bx: C.x0, bz: C.z1, nx: 0, nz: 1 },
    { ax: C.x0, az: C.z1, bx: C.x0, bz: C.z0, nx: -1, nz: 0 }, { ax: C.x1, az: C.z0, bx: C.x1, bz: C.z1, nx: 1, nz: 0 },
  ];
  const foldPos = [];
  const Ci = [[C.x0, C.z0], [C.x1, C.z0], [C.x1, C.z1], [C.x0, C.z1]], Co = [[C.x0 - E, C.z0 - E], [C.x1 + E, C.z0 - E], [C.x1 + E, C.z1 + E], [C.x0 - E, C.z1 + E]];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const a = [Ci[i][0], S + 0.02, Ci[i][1]], c2 = [Ci[j][0], S + 0.02, Ci[j][1]], c3 = [Co[j][0], FB, Co[j][1]], a2 = [Co[i][0], FB, Co[i][1]];
    foldPos.push(...a, ...c2, ...c3, ...a, ...c3, ...a2);
  }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(foldPos, 3)); fg.computeVertexNormals();
  b.add(fg, foldMat);
  // roof plate over the fold and walkway
  b.add(new THREE.BoxGeometry(C.x1 - C.x0 + 2 * E, 0.12, C.z1 - C.z0 + 2 * E), deck, cx, FT - 0.45, cz);
  // fascia faces with the PSO band texture
  const fasciaTex = TX.canvasTex('fcFascia', 1024, 128, (x, w, h) => {
    const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0d3f86'); gr.addColorStop(1, '#0a336f');
    x.fillStyle = gr; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(255,255,255,.06)'; for (let i = 0; i < w; i += 64) x.fillRect(i, 0, 1, h * 0.66);
    x.fillStyle = BRAND.psoGreen; x.fillRect(0, h * 0.66, w, h * 0.12);
    x.fillStyle = BRAND.psoYellow; x.fillRect(0, h * 0.78, w, h * 0.1);
    x.fillStyle = '#5fa8ff'; x.fillRect(0, h * 0.9, w, h * 0.06);
    x.fillStyle = '#d9dde2'; x.fillRect(0, 0, w, h * 0.04);
  }, { repeat: [1, 1] });
  const fasciaMat = ledTexMat(mats, 'fcFasciaMat', fasciaTex, 0.05, 1.1, { roughness: 0.4, metalness: 0.3 });
  const FH = FT - FB;
  for (const s of sides) {
    const len = Math.hypot(s.bx - s.ax, s.bz - s.az) + 2 * E;
    const pg = new THREE.PlaneGeometry(len, FH);
    const uv = pg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * len / 8);
    const mx = (s.ax + s.bx) / 2 + s.nx * E, mz = (s.az + s.bz) / 2 + s.nz * E;
    b.add(pg, fasciaMat, mx, (FB + FT) / 2, mz, 0, Math.atan2(s.nx, s.nz), 0);
    // inside face (plain) so the fascia reads as a solid band from the drone
    b.add(new THREE.PlaneGeometry(len, FH), deck, mx - s.nx * 0.12, (FB + FT) / 2, mz - s.nz * 0.12, 0, Math.atan2(-s.nx, -s.nz), 0);
    // coping cap with bird spikes
    const cap = new THREE.BoxGeometry(len, 0.06, 0.16);
    b.add(cap, alu, mx - s.nx * 0.06, FT + 0.03, mz - s.nz * 0.06, 0, Math.atan2(s.nx, s.nz), 0);
  }
  // fascia repeat wraps properly
  fasciaTex.wrapS = THREE.RepeatWrapping;
  // roundels on the fascia (road side ×2, other sides ×1)
  const roundelMat = ledTexMat(mats, 'fcRoundelLit', TX.roundelTex(512), 0.15, 1.6, { transparent: true, alphaTest: 0.5 });
  const rd = new THREE.CircleGeometry(0.62, 40);
  const rpos = [[-15, C.z0 - E - 0.03, Math.PI], [15, C.z0 - E - 0.03, Math.PI], [0, C.z1 + E + 0.03, 0]];
  for (const [x, z, ry] of rpos) b.add(rd, roundelMat, x, (FB + FT) / 2 + 0.05, z, 0, ry, 0);
  for (const sx of [-1, 1]) b.add(rd, roundelMat, cx + sx * ((C.x1 - C.x0) / 2 + E + 0.03), (FB + FT) / 2 + 0.05, cz, 0, sx * Math.PI / 2, 0);
  // fascia lettering "PAKISTAN STATE OIL" on the road side
  const letterTex = TX.canvasTex('fcFasciaWords', 1024, 96, (x, w, h) => { x.clearRect(0, 0, w, h); TX.text(x, 'PAKISTAN STATE OIL', w / 2, h * 0.52, h * 0.62, { weight: 800, color: '#ffffff', track: 8 }); });
  const letterMat = ledTexMat(mats, 'fcFasciaWordsMat', letterTex, 0.25, 1.4, { transparent: true, alphaTest: 0.35 });
  b.add(new THREE.PlaneGeometry(9, 0.84), letterMat, 0, FB + FH * 0.36 + 0.02, C.z0 - E - 0.035, 0, Math.PI, 0);
  // bird-spike comb along the coping (one thin alpha strip)
  const spikeTex = TX.canvasTex('fcSpikes', 256, 32, (x, w, h) => { x.clearRect(0, 0, w, h); x.strokeStyle = '#d0d4d8'; x.lineWidth = 1.5; for (let i = 0; i < w; i += 6) { x.beginPath(); x.moveTo(i, h); x.lineTo(i + (i % 12 ? 3 : -3), 2); x.stroke(); } }, { repeat: [1, 1] });
  spikeTex.wrapS = THREE.RepeatWrapping;
  const spikeMat = mats.make('fcSpikeMat', { map: spikeTex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, metalness: 0.8, roughness: 0.3 });
  for (const s of sides) {
    const len = Math.hypot(s.bx - s.ax, s.bz - s.az) + 2 * E;
    const pg = new THREE.PlaneGeometry(len, 0.1); const uv = pg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * len / 1.5);
    b.add(pg, spikeMat, (s.ax + s.bx) / 2 + s.nx * (E - 0.06), FT + 0.11, (s.az + s.bz) / 2 + s.nz * (E - 0.06), 0, Math.atan2(s.nx, s.nz), 0);
  }
  // gutters (behind the fascia) and the maintenance walkway with handrails on the roof
  const grate = mats.make('fcGrating', { color: 0x9aa0a6, roughness: 0.55, metalness: 0.8 });
  for (const zz of [C.z0 - E + 0.35, C.z1 + E - 0.35]) b.add(new THREE.BoxGeometry(C.x1 - C.x0 + 2 * E - 0.4, 0.22, 0.3), alu, cx, FT - 0.28, zz);
  const roofTop = FT - 0.39;
  b.add(new THREE.BoxGeometry(C.x1 - C.x0 - 2, 0.05, 0.9), grate, cx, roofTop + 0.04, cz);
  b.add(new THREE.BoxGeometry(0.9, 0.05, C.z1 - C.z0 - 2), grate, cx, roofTop + 0.045, cz);
  const post = new THREE.CylinderGeometry(0.025, 0.025, 1.1, 6);
  for (let x = C.x0 + 1.5; x <= C.x1 - 1.5; x += 3) for (const s of [-1, 1]) b.add(post, mats.get('paintYellow'), x, roofTop + 0.6, cz + s * 0.5);
  for (const s of [-1, 1]) for (const hh of [0.6, 1.12]) b.add(new THREE.CylinderGeometry(0.022, 0.022, C.x1 - C.x0 - 3, 6), mats.get('paintYellow'), cx, roofTop + hh, cz + s * 0.5, 0, 0, Math.PI / 2);
  // roof access hatch and a few vents/units so the roof reads from the drone
  b.add(new THREE.BoxGeometry(1.0, 0.35, 1.0), alu, C.x1 - 3, roofTop + 0.17, cz + 1.2);
  for (const x of [-20, 20]) b.add(new THREE.CylinderGeometry(0.35, 0.35, 0.3, 14), alu, x, roofTop + 0.15, cz - 2.5);

  /* ---- dendriform trees at the island ends ---- */
  const trees = [];
  for (const isl of site.islands) for (const tz of [isl.z0 - 2.2, isl.z1 + 2.2]) trees.push({ x: isl.x, z: tz });
  const plinth = mats.make('fcPlinth', { color: 0x5b5f64, roughness: 0.6, metalness: 0.2 }, { wet: 0.8 });
  const sph = (r) => new THREE.SphereGeometry(r, 14, 10);
  const used = new Set();
  trees.forEach((T, ti) => {
    const base = new THREE.Vector3(T.x, 0.15, T.z), top = new THREE.Vector3(T.x, 3.1, T.z);
    // base: plinth collar, base plate, bolts
    b.add(new THREE.CylinderGeometry(0.95, 1.0, 0.15, 28), plinth, T.x, 0.075, T.z);
    b.add(new THREE.CylinderGeometry(0.62, 0.62, 0.04, 20), steel, T.x, 0.17, T.z);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; b.add(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 6), mats.get('chrome'), T.x + Math.cos(a) * 0.5, 0.2, T.z + Math.sin(a) * 0.5); }
    // trunk flares from the base, tapers to the first fork
    b.add(tubeBetween(base, new THREE.Vector3(T.x, 0.9, T.z), 0.42, 0.31, 18), steel);
    b.add(tubeBetween(new THREE.Vector3(T.x, 0.9, T.z), top, 0.31, 0.25, 18), steel);
    b.add(sph(0.27), steel, top.x, top.y, top.z);
    // pick lattice nodes in a ring around the trunk
    const cand = nodes.filter(n => { const d = Math.hypot(n.x - T.x, n.z - T.z); return d > 2.6 && d < 6.6 && n.x > C.x0 + 0.5 && n.x < C.x1 - 0.5 && n.z > C.z0 + 0.5 && n.z < C.z1 - 0.5 && !used.has(n.u + ',' + n.v); })
      .map(n => ({ ...n, a: Math.atan2(n.z - T.z, n.x - T.x) })).sort((p, q) => p.a - q.a);
    const pick = []; const want = 9;
    for (let i = 0; i < want && cand.length; i++) pick.push(cand[Math.floor(i * cand.length / want)]);
    for (const n of pick) used.add(n.u + ',' + n.v);
    const groups = [[], [], []]; pick.forEach((n, i) => groups[Math.floor(i * 3 / pick.length)].push(n));
    for (const grp of groups) {
      if (!grp.length) continue;
      let mx = 0, mz = 0; for (const n of grp) { mx += n.x; mz += n.z; } mx /= grp.length; mz /= grp.length;
      const d = Math.hypot(mx - T.x, mz - T.z) || 1;
      const k = Math.min(1.9, d * 0.42);
      const L1 = new THREE.Vector3(T.x + (mx - T.x) / d * k, 4.75, T.z + (mz - T.z) / d * k);
      b.add(tubeBetween(top, L1, 0.21, 0.16, 14), steel);
      b.add(sph(0.165), steel, L1.x, L1.y, L1.z);
      for (const n of grp) {
        const end = new THREE.Vector3(n.x, S - 0.05, n.z);
        // gentle curve: one intermediate point lifted toward the end for a "grown" look
        const mid = new THREE.Vector3().lerpVectors(L1, end, 0.5); mid.y += 0.22;
        b.add(tubeBetween(L1, mid, 0.13, 0.105, 12), steel);
        b.add(sph(0.105), steel, mid.x, mid.y, mid.z);
        b.add(tubeBetween(mid, end, 0.105, 0.085, 12), steel);
        b.add(new THREE.CylinderGeometry(0.22, 0.16, 0.08, 12), steel, end.x, S - 0.1, end.z);
      }
    }
    // downpipes run inside two trunks: stainless access hatch + gully grate at the base
    if (ti === 0 || ti === trees.length - 1) {
      b.add(new THREE.BoxGeometry(0.16, 0.34, 0.03), mats.get('chrome'), T.x, 0.7, T.z - 0.36);
      b.add(new THREE.BoxGeometry(0.4, 0.02, 0.4), steel, T.x, 0.16, T.z - 0.75);
    }
    ctx.physics.addCircle(T.x, T.z, 0.4, 0, 6.4, 'canopyColumn');
    ctx.physics.addPlatform(T.x - 0.85, T.z - 0.85, T.x + 0.85, T.z + 0.85, 0.15, 'canopyPlinth');
  });
  b.noShadow(led); b.noShadow(spikeMat);
  const meshes = b.flush();
  for (const m of meshes) if (m.material === letterMat || m.material === roundelMat) m.castShadow = false;

  /* ---- downlights over each fuelling point and island ---- */
  const dl = ctx.batcher(g, 'downlights');
  const puckFace = mats.led('fcDownlight', 0xfff4e0, 0.3, 2.4);
  const spots = [];
  for (const d of site.dispensers.filter(d => d.kind === 'car')) {
    spots.push([d.x, d.z]);
    for (const s of [-1, 1]) spots.push([d.x + s * 3.1, d.z + 0.6]);
  }
  for (const [x, z] of spots) {
    dl.add(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 16), steel, x, S - 0.06, z);
    dl.add(new THREE.CircleGeometry(0.16, 16), puckFace, x, S - 0.105, z, Math.PI / 2, 0, 0);
  }
  dl.noShadow(puckFace); dl.flush();

  /* light pools on the floor (additive) — the rest of the downlight budget */
  const pools = [];
  for (const [x, z] of spots) pools.push([x, z, 2.4, [0.55, 0.52, 0.46]]);
  for (let x = C.x0 + 4; x <= C.x1 - 4; x += 8) for (let z = C.z0 + 4; z <= C.z1 - 4; z += 7.5) pools.push([x + (rng() - 0.5), z, 5.5, [0.06, 0.16, 0.4]]);
  const pool = poolMesh(ctx, pools, 'fcPoolsCanopy');
  g.add(pool.mesh);

  /* a couple of real lights for under-canopy fill (budgeted) */
  const real = [];
  const nReal = Math.max(0, Math.min(2, (ctx.tier.maxLights || 4) - 2));
  for (let i = 0; i < nReal; i++) {
    const L = new THREE.PointLight(0xdfe8ff, 0, 34, 1.4); L.position.set(nReal === 1 ? 0 : (i ? 14 : -14), S - 1.0, cz); L.castShadow = false;
    g.add(L); real.push(L);
  }
  return {
    group: g, coffers, trees, nodes, pools: pool, real,
    update(night) {
      pool.mat.opacity = night * 0.6;
      for (const L of real) L.intensity = night * 18;
    },
  };
}

/* merged additive light pools on the ground: [x, z, radius, rgb] */
export function poolMesh(ctx, list, name, y = 0.03) {
  const pos = [], uv = [], col = [];
  for (const [x, z, r, c] of list) {
    const q = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
    for (const [a, bq] of q) { pos.push(x + a * r, y, z + bq * r); uv.push((a + 1) / 2, (bq + 1) / 2); col.push(...c); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  // winding: make faces point up
  const p = g.attributes.position.array;
  for (let i = 0; i < p.length; i += 9) { const t = [p[i + 3], p[i + 4], p[i + 5]]; p[i + 3] = p[i + 6]; p[i + 4] = p[i + 7]; p[i + 5] = p[i + 8]; p[i + 6] = t[0]; p[i + 7] = t[1]; p[i + 8] = t[2]; }
  const mat = new THREE.MeshBasicMaterial({ map: poolTex(ctx.tex), vertexColors: true, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: true });
  mat.name = name;
  const mesh = new THREE.Mesh(g, mat); mesh.name = name; mesh.renderOrder = 2; mesh.frustumCulled = true; g.computeBoundingSphere();
  return { mesh, mat };
}

/* ---- Baseline: plain image-7 dealer canopy (flat slab, slatted soffit) ---- */
export function buildBaselineCanopy(ctx, parent) {
  const { mats, tex: TX, site } = ctx;
  const C = site.canopy, S = 5.6;
  const cx = (C.x0 + C.x1) / 2, cz = (C.z0 + C.z1) / 2, w = C.x1 - C.x0, d = C.z1 - C.z0;
  const g = new THREE.Group(); g.name = 'baselineCanopy'; parent.add(g);
  const b = ctx.batcher(g, 'baseline');
  const slatTex = TX.canvasTex('fcSlats', 256, 256, (x, W, H) => { x.fillStyle = '#eceeee'; x.fillRect(0, 0, W, H); x.fillStyle = 'rgba(0,0,0,.18)'; for (let i = 0; i < H; i += 16) x.fillRect(0, i, W, 3); }, { repeat: [1, 1] });
  slatTex.wrapS = slatTex.wrapT = THREE.RepeatWrapping;
  const soffit = mats.make('fcSlatSoffit', { map: slatTex, roughness: 0.55 });
  const pg = new THREE.PlaneGeometry(w, d); const uv = pg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 4, uv.getY(i) * d / 4);
  b.add(pg, soffit, cx, S, cz, Math.PI / 2, 0, 0);
  // dark green centre panel with a white crescent
  const ctrTex = TX.canvasTex('fcBaseCentre', 512, 256, (x, W, H) => {
    x.fillStyle = '#0b4d2c'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#fff'; x.beginPath(); x.arc(W / 2, H / 2, H * 0.36, 0, 6.283); x.fill();
    x.fillStyle = '#0b4d2c'; x.beginPath(); x.arc(W / 2 + H * 0.12, H / 2 - H * 0.07, H * 0.33, 0, 6.283); x.fill();
  });
  b.add(new THREE.PlaneGeometry(16, 8), ledTexMat(mats, 'fcBaseCentreMat', ctrTex, 0.1, 0.8), cx, S - 0.01, cz, Math.PI / 2, 0, 0);
  b.add(new THREE.BoxGeometry(w + 0.4, 1.2, d + 0.4), mats.get('paintWhite'), cx, S + 0.6, cz);
  // blue LED edge line + green/yellow fascia stripes
  for (const [x, z, ww, dd] of [[cx, C.z0 - 0.21, w + 0.42, 0.02], [cx, C.z1 + 0.21, w + 0.42, 0.02], [C.x0 - 0.21, cz, 0.02, d + 0.42], [C.x1 + 0.21, cz, 0.02, d + 0.42]]) {
    b.add(new THREE.BoxGeometry(ww, 0.08, dd), mats.get('ledBlue'), x, S + 0.06, z);
    b.add(new THREE.BoxGeometry(ww, 0.16, dd), mats.get('paintGreen'), x, S + 0.9, z);
    b.add(new THREE.BoxGeometry(ww, 0.12, dd), mats.get('paintYellow'), x, S + 0.75, z);
  }
  // columns: dark blue wraps, green/yellow bands, grade names in yellow
  const wrapTex = TX.canvasTex('fcColWrap', 128, 512, (x, W, H) => {
    x.fillStyle = '#0f2f66'; x.fillRect(0, 0, W, H);
    x.fillStyle = BRAND.psoGreen; x.fillRect(0, H * 0.12, W, H * 0.05); x.fillStyle = BRAND.psoYellow; x.fillRect(0, H * 0.17, W, H * 0.03);
    x.save(); x.translate(W / 2, H * 0.6); x.rotate(-Math.PI / 2); TX.text(x, 'Hi-Cetane Diesel · Premier', 0, 0, 30, { weight: 800, color: BRAND.psoYellow, maxW: H * 0.7 }); x.restore();
  });
  const wrapMat = mats.make('fcColWrapMat', { map: wrapTex, roughness: 0.5 });
  for (const isl of site.islands) {
    b.add(new THREE.BoxGeometry(0.55, S - 0.15, 0.55), wrapMat, isl.x, 0.15 + (S - 0.15) / 2, (isl.z0 + isl.z1) / 2);
  }
  b.noShadow(mats.get('ledBlue'));
  b.flush();
  return g;
}
