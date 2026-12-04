/* PBR MATERIAL LIBRARY with the global wetness hook.
   mats.get(name) returns a shared material; mats.make(name, params, {wet})
   registers a new one. wetify(material, strength) patches any
   MeshStandard/Physical material so U.uWet darkens albedo, drops roughness and
   (on horizontal surfaces) adds puddle reflections and rain ripples. Zone
   modules call mats.wetify(m) on their own materials. */
import * as THREE from 'three';
import { U } from './uniforms.js';
import { canvasTex, valueNoise, normalFromHeight } from './textures.js';
import { BRAND } from '../core/config.js';

const REG = new Map();
export const MATSTATS = { count: 0 };

export function wetify(m, strength = 1, puddles = false) {
  if (m.userData.wet) return m;
  m.userData.wet = true;
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    prev && prev.call(m, sh, r);
    sh.uniforms.uWet = U.uWet; sh.uniforms.uRain = U.uRain; sh.uniforms.uTime = U.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWWet; varying vec3 vWNor;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWWet = (modelMatrix * vec4(transformed,1.0)).xyz; vWNor = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uWet; uniform float uRain; uniform float uTime; varying vec3 vWWet; varying vec3 vWNor;
float wHash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float wNoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(wHash(i),wHash(i+vec2(1,0)),f.x), mix(wHash(i+vec2(0,1)),wHash(i+vec2(1,1)),f.x), f.y); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
float wUp = smoothstep(0.6, 0.95, vWNor.y);
float wPud = ${puddles ? '1.0' : '0.0'} * wUp * smoothstep(0.55, 0.75, wNoise(vWWet.xz*0.18) * 0.7 + wNoise(vWWet.xz*0.9)*0.3 + uWet*0.35 - 0.2);
float wAmt = clamp(uWet * ${strength.toFixed(3)} * mix(0.55, 1.0, wUp), 0.0, 1.0);
roughnessFactor = mix(roughnessFactor, mix(0.18, 0.04, wPud), wAmt);`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ float wUp2 = smoothstep(0.6, 0.95, vWNor.y); float wA = clamp(uWet * ${strength.toFixed(3)} * mix(0.55, 1.0, wUp2), 0.0, 1.0);
  diffuseColor.rgb *= mix(1.0, 0.62, wA); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
${puddles ? `if (uRain > 0.01) { vec2 cell = floor(vWWet.xz*1.7); vec2 f = fract(vWWet.xz*1.7)-0.5; float ph = fract(uTime*0.9 + wHash(cell));
  float d = length(f + (vec2(wHash(cell+3.1), wHash(cell+7.7))-0.5)*0.5); float ring = sin((d - ph*0.5)*60.0) * exp(-d*6.0) * (1.0-ph) * uRain;
  normal = normalize(normal + vec3(ring*0.25, ring*0.25, 0.0)); }` : ''}`);
  };
  m.customProgramCacheKey = () => 'wet' + strength + puddles + (m.userData.extraKey || '');
  return m;
}

export function createMaterials(rng) {
  const mats = {
    REG,
    get(name) { const m = REG.get(name); if (!m) throw new Error('material not found: ' + name); return m; },
    has(name) { return REG.has(name); },
    make(name, params, opt = {}) {
      if (REG.has(name)) return REG.get(name);
      const Ctor = opt.physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
      const m = new Ctor(params); m.name = name;
      if (opt.wet) wetify(m, opt.wet === true ? 1 : opt.wet, !!opt.puddles);
      REG.set(name, m); MATSTATS.count++;
      return m;
    },
    wetify,
    /* emissive LED material that ramps with U.uNight: day level -> night level */
    led(name, color, dayI = 0.6, nightI = 3.2) {
      if (REG.has(name)) return REG.get(name);
      const m = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: new THREE.Color(color), emissiveIntensity: dayI, roughness: 0.4, metalness: 0 });
      m.name = name; m.userData.led = { dayI, nightI }; REG.set(name, m); MATSTATS.count++;
      return m;
    },
    /* call once per frame (main loop does it) */
    updateLeds(night) { for (const m of REG.values()) if (m.userData.led) m.emissiveIntensity = THREE.MathUtils.lerp(m.userData.led.dayI, m.userData.led.nightI, night); },
  };

  /* ---- base surface textures ---- */
  const N = 256;
  const nPave = valueNoise(N, N, 64, 5, rng);
  const paverAlb = canvasTex('paverAlb', 512, 512, (x, w, h) => {
    x.fillStyle = '#7d7b77'; x.fillRect(0, 0, w, h);
    const bw = w / 8, bh = h / 16;                                  // 0.5 x 0.25 m blocks on a 4 m tile
    for (let j = 0; j < 16; j++) for (let i = -1; i < 9; i++) {
      const off = (j % 2) * bw / 2, v = 105 + rng() * 34, tint = rng() * 8;
      x.fillStyle = `rgb(${v + tint},${v + tint * 0.6},${v - 4})`; x.fillRect(i * bw + off + 1.5, j * bh + 1.5, bw - 3, bh - 3);
    }
    for (let i = 0; i < 2200; i++) { x.fillStyle = `rgba(0,0,0,${rng() * 0.08})`; x.fillRect(rng() * w, rng() * h, 1 + rng() * 2, 1 + rng() * 2); }
    for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(30,30,30,${0.05 + rng() * 0.12})`; x.beginPath(); x.arc(rng() * w, rng() * h, 1 + rng() * 2.5, 0, 6.28); x.fill(); } // gum spots
  }, { repeat: [1, 1] });
  const paverNor = normalFromHeight('paverNor', (() => { const h = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const bw = N / 8, bh = N / 16, off = (Math.floor(j / bh) % 2) * bw / 2; const gx = ((i + off) % bw), gy = j % bh; h[j * N + i] = (gx < 1.5 || gy < 1.5 ? 0 : 1) * 0.6 + nPave[j * N + i] * 0.4; } return h; })(), N, N, 3);
  const asphaltAlb = canvasTex('asphaltAlb', 512, 512, (x, w, h) => {
    x.fillStyle = '#3b3c3e'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) { const v = 40 + rng() * 60; x.fillStyle = `rgba(${v},${v},${v + 3},${0.25 + rng() * 0.4})`; x.fillRect(rng() * w, rng() * h, 1.2, 1.2); }
    for (let i = 0; i < 12; i++) { x.fillStyle = `rgba(15,15,15,${0.05 + rng() * 0.08})`; x.beginPath(); x.ellipse(rng() * w, rng() * h, 20 + rng() * 60, 8 + rng() * 25, rng() * 3, 0, 6.28); x.fill(); }
  }, { repeat: [1, 1] });
  const concreteAlb = canvasTex('concreteAlb', 512, 512, (x, w, h) => {
    x.fillStyle = '#b4b1aa'; x.fillRect(0, 0, w, h);
    const n = valueNoise(128, 128, 32, 4, rng); const img = x.getImageData(0, 0, w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = n[(j >> 2) * 128 + (i >> 2)]; const k = (j * w + i) * 4; const d = (v - 0.5) * 34 + (rng() - 0.5) * 10; img.data[k] += d; img.data[k + 1] += d; img.data[k + 2] += d; }
    x.putImageData(img, 0, 0);
  }, { repeat: [1, 1] });
  const grassAlb = canvasTex('grassGroundAlb', 512, 512, (x, w, h) => {
    x.fillStyle = '#4c6b2f'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 30000; i++) { const g = 80 + rng() * 70; x.fillStyle = `rgba(${g * 0.55},${g},${g * 0.35},0.5)`; x.fillRect(rng() * w, rng() * h, 1, 2 + rng() * 3); }
    for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(120,100,60,${rng() * 0.15})`; x.beginPath(); x.arc(rng() * w, rng() * h, 6 + rng() * 20, 0, 6.28); x.fill(); }
  }, { repeat: [1, 1] });

  /* ---- the shared library ---- */
  mats.tex = { paverAlb, paverNor, asphaltAlb, concreteAlb, grassAlb };
  mats.make('paver', { map: paverAlb, normalMap: paverNor, roughness: 0.82, metalness: 0, normalScale: new THREE.Vector2(0.8, 0.8) }, { wet: 1, puddles: true });
  mats.make('paverDark', { map: paverAlb, normalMap: paverNor, color: 0x6a6d72, roughness: 0.55, metalness: 0, normalScale: new THREE.Vector2(0.6, 0.6) }, { wet: 1, puddles: true });
  mats.make('asphalt', { map: asphaltAlb, roughness: 0.92, metalness: 0 }, { wet: 1.1, puddles: true });
  mats.make('concrete', { map: concreteAlb, roughness: 0.86, metalness: 0 }, { wet: 0.9 });
  mats.make('kerb', { map: concreteAlb, color: 0xd2cfc6, roughness: 0.8 }, { wet: 0.9 });
  mats.make('groundGrass', { map: grassAlb, roughness: 0.95 }, { wet: 0.6 });
  mats.make('soil', { color: 0x6e5b45, roughness: 1 }, { wet: 1 });
  mats.make('steelSatin', { color: 0xb8bcc2, roughness: 0.38, metalness: 0.9 }, { wet: 0.4 });
  mats.make('gunmetal', { color: 0x30343a, roughness: 0.42, metalness: 0.85 }, { wet: 0.4 });
  mats.make('chrome', { color: 0xf0f0f0, roughness: 0.08, metalness: 1 });
  mats.make('gold', { color: 0xd8b25a, roughness: 0.18, metalness: 1 });
  mats.make('aluminium', { color: 0xc9ccd0, roughness: 0.3, metalness: 0.9 });
  mats.make('paintWhite', { color: 0xeef0ee, roughness: 0.6 }, { wet: 0.5 });
  mats.make('paintBlue', { color: BRAND.psoBlue, roughness: 0.45 }, { wet: 0.5 });
  mats.make('paintGreen', { color: BRAND.psoGreen, roughness: 0.45 }, { wet: 0.5 });
  mats.make('paintYellow', { color: BRAND.psoYellow, roughness: 0.45 }, { wet: 0.5 });
  mats.make('paintNavy', { color: BRAND.navy, roughness: 0.5 }, { wet: 0.5 });
  mats.make('paintPink', { color: BRAND.shaheenPink, roughness: 0.45 }, { wet: 0.5 });
  mats.make('paintBlack', { color: 0x16171a, roughness: 0.5 }, { wet: 0.5 });
  mats.make('plasticWhite', { color: 0xf2f2f0, roughness: 0.35 });
  mats.make('plasticBlack', { color: 0x1a1b1e, roughness: 0.4 });
  mats.make('rubber', { color: 0x141414, roughness: 0.9 });
  mats.make('glass', { color: 0xbfd6e0, roughness: 0.04, metalness: 0, transmission: 0.0, transparent: true, opacity: 0.28, envMapIntensity: 1.5, depthWrite: false }, { physical: true });
  mats.make('glassDark', { color: 0x1d2a33, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.6, depthWrite: false }, { physical: true });
  mats.make('frosted', { color: 0xf4f6f8, roughness: 0.6, transparent: true, opacity: 0.85 }, { physical: true });
  mats.make('wood', { color: 0xa87b4f, roughness: 0.7 });
  mats.make('tileWhite', { color: 0xf0f0ec, roughness: 0.25 });
  mats.make('halaTile', { color: BRAND.halaBlue, roughness: 0.25 });
  mats.make('brick', { color: 0xa65f45, roughness: 0.9 }, { wet: 1 });
  mats.make('plaster', { color: 0xe6dcc8, roughness: 0.9 }, { wet: 0.8 });
  mats.make('hazard', { map: canvasTex('hazard', 128, 128, (x, w, h) => { x.fillStyle = '#f5c400'; x.fillRect(0, 0, w, h); x.fillStyle = '#111'; for (let i = -4; i < 8; i++) { x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32 + 16, 0); x.lineTo(i * 32 + 16 + h, h); x.lineTo(i * 32 + h, h); x.fill(); } }, { repeat: [1, 1] }), roughness: 0.6 }, { wet: 0.6 });
  mats.make('markWhite', { color: 0xf4f4f0, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, { wet: 0.8 });
  mats.make('markYellow', { color: 0xf2c500, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, { wet: 0.8 });
  mats.led('ledWhite', 0xffffff, 0.9, 3.4);
  mats.led('ledBlue', BRAND.psoBlue, 0.5, 3.4);
  mats.led('ledGreen', 0x16d27a, 0.5, 3.4);
  mats.led('ledYellow', BRAND.psoYellow, 0.5, 3.0);
  mats.led('ledPink', BRAND.shaheenPink, 0.5, 3.0);
  mats.led('ledWarm', 0xffc98a, 0.2, 2.6);
  mats.led('ledRed', 0xff2a20, 0.6, 2.4);
  return mats;
}
