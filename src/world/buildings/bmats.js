/* Shared materials for buildings / Shaheen / EV hub (made once, cached in mats). */
import * as THREE from 'three';
import { U } from '../../engine/uniforms.js';

let M = null;
export function bmats(ctx) {
  if (M) return M;
  const { mats, tex: T } = ctx; const r = ctx.rng('bmats');
  const ct = (k, w, h, d, opt) => T.canvasTex(k, w, h, d, opt);

  /* polished terrazzo floor tile 0.6 m */
  const terr = ct('b_terrazzo', 256, 256, (x, w, h) => {
    x.fillStyle = '#d9d6cf'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) { const v = 120 + r() * 120; x.fillStyle = `rgba(${v},${v - 6},${v - 14},${0.3 + r() * 0.5})`; x.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2); }
    x.strokeStyle = 'rgba(120,118,112,0.6)'; x.lineWidth = 2; x.strokeRect(1, 1, w - 2, h - 2);
  }, { repeat: [1, 1] });
  const wood = ct('b_woodGrain', 256, 256, (x, w, h) => {
    x.fillStyle = '#9a6b42'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { const y = r() * h; x.strokeStyle = `rgba(${60 + r() * 40},${35 + r() * 25},15,${0.15 + r() * 0.25})`; x.lineWidth = 1 + r() * 2; x.beginPath(); x.moveTo(0, y); for (let k = 0; k <= 8; k++) x.lineTo(k * w / 8, y + Math.sin(k + i) * 2); x.stroke(); }
  }, { repeat: [1, 1] });
  const hala = ct('b_halaTile', 256, 256, (x, w, h) => {
    /* Hala-style tin-glazed tile: white ground, cobalt and turquoise floral star */
    x.fillStyle = '#f4f1e8'; x.fillRect(0, 0, w, h);
    const c = w / 2;
    x.fillStyle = '#1D5FA8';
    for (let k = 0; k < 8; k++) { x.save(); x.translate(c, c); x.rotate(k * Math.PI / 4); x.beginPath(); x.ellipse(0, -60, 18, 52, 0, 0, 6.283); x.fill(); x.restore(); }
    x.fillStyle = '#3fb4c4'; for (let k = 0; k < 8; k++) { x.save(); x.translate(c, c); x.rotate(k * Math.PI / 4 + Math.PI / 8); x.beginPath(); x.ellipse(0, -42, 8, 26, 0, 0, 6.283); x.fill(); x.restore(); }
    x.fillStyle = '#f4f1e8'; x.beginPath(); x.arc(c, c, 18, 0, 6.283); x.fill(); x.fillStyle = '#1D5FA8'; x.beginPath(); x.arc(c, c, 10, 0, 6.283); x.fill();
    x.fillStyle = '#1D5FA8'; for (const [a, b] of [[0, 0], [w, 0], [0, h], [w, h]]) { x.beginPath(); x.arc(a, b, 34, 0, 6.283); x.fill(); }
    x.strokeStyle = '#c9c3b4'; x.lineWidth = 3; x.strokeRect(0, 0, w, h);
  }, { repeat: [1, 1] });
  const carpet = ct('b_carpet', 256, 512, (x, w, h) => {
    /* musalla carpet in rows (saf) — plain geometric arches, deep green and cream */
    x.fillStyle = '#2f5a3e'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#d8c48f'; x.lineWidth = 6;
    x.beginPath(); x.moveTo(20, h - 20); x.lineTo(20, 170); x.quadraticCurveTo(w / 2, 20, w - 20, 170); x.lineTo(w - 20, h - 20); x.closePath(); x.stroke();
    x.fillStyle = '#244a32'; x.fillRect(34, 200, w - 68, h - 240);
    for (let i = 0; i < 4000; i++) { x.fillStyle = `rgba(0,0,0,${r() * 0.08})`; x.fillRect(r() * w, r() * h, 2, 2); }
  }, { repeat: [1, 1] });
  const rubberMat = ct('b_rubberTile', 128, 128, (x, w, h) => { x.fillStyle = '#3a3d40'; x.fillRect(0, 0, w, h); x.fillStyle = '#2c2e31'; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { x.beginPath(); x.arc(i * 16 + 8, j * 16 + 8, 4, 0, 6.283); x.fill(); } }, { repeat: [1, 1] });
  const epoxy = ct('b_epoxy', 256, 256, (x, w, h) => { x.fillStyle = '#7e858c'; x.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(30,25,20,${0.04 + r() * 0.08})`; x.beginPath(); x.ellipse(r() * w, r() * h, 6 + r() * 30, 4 + r() * 18, r() * 3, 0, 6.283); x.fill(); } for (let i = 0; i < 3000; i++) { x.fillStyle = `rgba(255,255,255,${r() * 0.06})`; x.fillRect(r() * w, r() * h, 1, 1); } }, { repeat: [1, 1] });

  /* perforated green LED façade with a bamboo-forest motif (halftone dots) */
  const bambooH = 512, bambooW = 512;
  const bambooSrc = document.createElement('canvas'); bambooSrc.width = bambooW; bambooSrc.height = bambooH;
  { const x = bambooSrc.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, bambooW, bambooH);
    for (let i = 0; i < 14; i++) {
      const bx = r() * bambooW, wd = 8 + r() * 14, lean = (r() - 0.5) * 40, br = 0.35 + r() * 0.65;
      x.strokeStyle = `rgba(255,255,255,${br})`; x.lineWidth = wd; x.beginPath(); x.moveTo(bx, bambooH + 10); x.lineTo(bx + lean, -10); x.stroke();
      for (let y = 0; y < bambooH; y += 50 + r() * 30) { x.fillStyle = '#000'; x.fillRect(bx + lean * (1 - y / bambooH) - wd, y, wd * 2, 3); }
      for (let k = 0; k < 6; k++) { const ly = r() * bambooH, lx = bx + lean * (1 - ly / bambooH); x.fillStyle = `rgba(255,255,255,${br * 0.8})`; x.save(); x.translate(lx, ly); x.rotate((r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.6)); x.beginPath(); x.ellipse(28, 0, 30, 6, 0, 0, 6.283); x.fill(); x.restore(); }
    }
    /* wrap-around copy so the texture tiles horizontally */
    const img = x.getImageData(0, 0, 40, bambooH); x.putImageData(img, bambooW - 40, 0);
  }
  const sd = bambooSrc.getContext('2d').getImageData(0, 0, bambooW, bambooH).data;
  const ledDots = ct('b_bambooLed', 512, 512, (x, w, h) => {
    x.fillStyle = '#0a1a10'; x.fillRect(0, 0, w, h);
    const step = 8;
    for (let j = 0; j < h; j += step) for (let i = 0; i < w; i += step) {
      const v = sd[((j + 4) * bambooW + (i + 4)) * 4] / 255; const rad = 0.8 + v * 3.0;
      x.fillStyle = `rgb(${30 + v * 60},${110 + v * 145},${50 + v * 50})`; x.beginPath(); x.arc(i + 4, j + 4, rad, 0, 6.283); x.fill();
    }
  }, { repeat: [1, 1] });
  const ledFacade = mats.make('b_ledFacade', { color: 0x9fb8a5, map: ledDots, emissive: 0xffffff, emissiveMap: ledDots, emissiveIntensity: 0.25, roughness: 0.45, metalness: 0.6 });
  ledFacade.userData.led = { dayI: 0.25, nightI: 2.2 };
  ledFacade.userData.extraKey = 'bamboo';
  ledFacade.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.uTime; sh.uniforms.uPhotoSafe = U.uPhotoSafe;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime; varying vec3 vWp;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float wv = 0.72 + 0.28 * sin(vWp.y*0.9 - uTime*0.55 + (vWp.x+vWp.z)*0.35); totalEmissiveRadiance *= wv;');
  };
  ledFacade.customProgramCacheKey = () => 'bambooLed';

  const mk = (n, p, o) => mats.make(n, p, o);
  M = {
    terrazzo: mk('b_terrazzo', { map: terr, roughness: 0.18, metalness: 0 }),
    woodFloor: mk('b_woodFloor', { map: wood, roughness: 0.45 }),
    wood: mk('b_wood', { map: wood, color: 0xc49a6c, roughness: 0.55 }),
    woodDark: mk('b_woodDark', { map: wood, color: 0x6a4a32, roughness: 0.5 }),
    hala: mk('b_hala', { map: hala, roughness: 0.15 }),
    carpet: mk('b_carpet', { map: carpet, roughness: 1 }),
    rubberFloor: mk('b_rubberFloor', { map: rubberMat, roughness: 0.9 }),
    epoxy: mk('b_epoxy', { map: epoxy, roughness: 0.35 }, { wet: 0.8, puddles: true }),
    ledFacade,
    wallIn: mk('b_wallIn', { color: 0xf3f1ec, roughness: 0.85 }),
    wallOut: mk('b_wallOut', { color: 0xe4e2dd, roughness: 0.8 }, { wet: 0.7 }),
    soffit: mk('b_soffit', { color: 0xe9ecef, roughness: 0.6, metalness: 0.2 }),
    ceiling: mk('b_ceiling', { color: 0xf5f5f2, roughness: 0.9 }),
    fascia: mk('b_fascia', { color: 0x0f3f86, roughness: 0.32, metalness: 0.35 }, { wet: 0.4 }),
    fasciaDark: mk('b_fasciaDark', { color: 0x0a2a5c, roughness: 0.4, metalness: 0.3 }),
    mullion: mk('b_mullion', { color: 0x2a2e33, roughness: 0.35, metalness: 0.8 }),
    glass: mk('b_glass', { color: 0xcfe3ea, roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false, envMapIntensity: 1.6 }, { physical: true }),
    glassFrost: mk('b_glassFrost', { color: 0xf8fafc, roughness: 0.5, transparent: true, opacity: 0.78, depthWrite: false }),
    tileWall: mk('b_tileWall', { color: 0xeef2f3, roughness: 0.15 }),
    tileGrey: mk('b_tileGrey', { color: 0x9aa3a8, roughness: 0.25 }),
    steel: mats.get('steelSatin'), chrome: mats.get('chrome'), alu: mats.get('aluminium'), gun: mats.get('gunmetal'),
    white: mats.get('paintWhite'), blue: mats.get('paintBlue'), green: mats.get('paintGreen'), yellow: mats.get('paintYellow'),
    navy: mats.get('paintNavy'), pink: mats.get('paintPink'), black: mats.get('paintBlack'), gold: mats.get('gold'),
    plasticW: mats.get('plasticWhite'), plasticB: mats.get('plasticBlack'), rubber: mats.get('rubber'), concrete: mats.get('concrete'),
    paver: mats.get('paver'), kerb: mats.get('kerb'), hazard: mats.get('hazard'),
    ledW: mats.get('ledWhite'), ledB: mats.get('ledBlue'), ledG: mats.get('ledGreen'), ledY: mats.get('ledYellow'), ledP: mats.get('ledPink'), ledWarm: mats.get('ledWarm'), ledR: mats.get('ledRed'),
    ledPanel: mats.led('b_ledPanel', 0xf4f8ff, 0.85, 1.25),        // interior ceiling panels (bright day & night)
    ledWarmPanel: mats.led('b_ledWarmPanel', 0xffd9a8, 0.8, 1.2),
    ledCyan: mats.led('b_ledCyan', 0x48e0ff, 0.6, 2.6),
    ledOrange: mats.led('b_ledOrange', 0xff8a2a, 0.6, 2.6),
    fabric: mk('b_fabric', { color: 0x4d5a6a, roughness: 1 }),
    fabricWarm: mk('b_fabricWarm', { color: 0xb5643e, roughness: 1 }),
    fabricPink: mk('b_fabricPink', { color: 0xe9a3b9, roughness: 1 }),
    fabricCream: mk('b_fabricCream', { color: 0xe8dcc4, roughness: 1 }),
    leaf: mk('b_leaf', { color: 0x3f7a35, roughness: 0.7, side: THREE.DoubleSide }),
    pot: mk('b_pot', { color: 0x8f5a3a, roughness: 0.85 }),
    soil: mats.get('soil'),
    brass: mk('b_brass', { color: 0xc9953f, roughness: 0.28, metalness: 1 }),
    copper: mk('b_copper', { color: 0xc27a4c, roughness: 0.3, metalness: 1 }),
    orange: mk('b_orange', { color: 0xF26522, roughness: 0.45 }, { wet: 0.5 }),
    redPaint: mk('b_red', { color: 0xc8261e, roughness: 0.4 }),
    water: mk('b_water', { color: 0x3a8fb0, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.72, depthWrite: false }),
    pv: null,
  };
  /* solar PV module texture: 6×10 cells, silver busbars */
  const pvTex = ct('b_pv', 256, 512, (x, w, h) => {
    x.fillStyle = '#c9ccd0'; x.fillRect(0, 0, w, h);
    const cw = (w - 12) / 6, ch = (h - 12) / 10;
    for (let j = 0; j < 10; j++) for (let i = 0; i < 6; i++) {
      const g = x.createLinearGradient(0, 6 + j * ch, 0, 6 + (j + 1) * ch); g.addColorStop(0, '#1a2848'); g.addColorStop(1, '#101a33');
      x.fillStyle = g; x.fillRect(6 + i * cw + 1, 6 + j * ch + 1, cw - 2, ch - 2);
      x.fillStyle = 'rgba(200,210,230,0.35)'; for (let k = 1; k < 3; k++) x.fillRect(6 + i * cw + k * cw / 3, 6 + j * ch + 1, 1, ch - 2);
    }
  });
  M.pv = mk('b_pvMod', { map: pvTex, roughness: 0.15, metalness: 0.3 }, { wet: 0.3 });
  return M;
}
