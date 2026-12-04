/* PSO FUTURE FORECOURT V2 — HYDERABAD FLAGSHIP
   Boot, service registry and the main loop. Every module receives `ctx` (see
   docs/ARCHITECTURE.md) and runs inside a guard that disables only itself. */
import * as THREE from 'three';
import './styles/main.css';
import { createBus } from './core/bus.js';
import { makeRng } from './core/rng.js';
import { TIERS, BRAND, DISCLAIMER } from './core/config.js';
import { loadSettings, saveSettings } from './core/settings.js';
import { DIAG, guard, guardAsync, fallback } from './core/guard.js';
import { createPhysics } from './core/physics.js';
import { createInteract } from './core/interact.js';
import { createInsight } from './core/insight.js';
import { createInput } from './core/input.js';
import { createCameraRig } from './core/camera.js';
import { createRenderer } from './engine/renderer.js';
import { createMaterials, MATSTATS } from './engine/materials.js';
import { U } from './engine/uniforms.js';
import * as TX from './engine/textures.js';
import { createBatcher } from './engine/batch.js';
import { createHud } from './ui/hud.js';
import { SITE, areaAt } from './data/site.js';
import CAPSTONE from './data/capstone.json';
import { MODULES } from './modules.js';

const params = new URLSearchParams(location.search);
const SEED = params.get('seed') || 'hyderabad';
const settings = loadSettings();
if (params.get('tier')) settings.tier = params.get('tier');

function detectTier() {
  if (settings.tier && settings.tier !== 'auto' && TIERS[settings.tier]) return settings.tier;
  if (typeof __LITE__ !== 'undefined' && __LITE__) return 'low';
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    const dbg = gl && gl.getExtension('WEBGL_debug_renderer_info');
    const r = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    if (/swiftshader|llvmpipe|software/i.test(r)) return 'low';
    if (/rtx|radeon rx|geforce gtx 1[0-9]|apple m[2-9]/i.test(r)) return 'high';
  } catch { /* ignore */ }
  return 'exhibition';
}

async function boot() {
  const loadEl = document.getElementById('load');
  const bar = document.querySelector('#loadBar i'), msg = document.getElementById('loadMsg');
  TX.drawRoundel(document.getElementById('loadC').getContext('2d'), 150, 150, 290);
  const progress = (f, text) => { bar.style.width = (f * 100).toFixed(1) + '%'; if (text) msg.textContent = text; };
  const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));

  const tierName = detectTier();
  const tier = { ...TIERS[tierName], id: tierName };
  const bus = createBus();
  const canvas = document.getElementById('c');
  const R = createRenderer(canvas, tier, settings);
  const { renderer, scene, camera } = R;
  const input = createInput(canvas);
  const rng = (name) => makeRng(SEED, name);
  const mats = createMaterials(rng('materials'));
  const physics = createPhysics();
  const interact = createInteract();
  const insight = createInsight();
  const cameraRig = createCameraRig(bus);
  const hud = createHud(document.getElementById('ui'), bus, input, settings);

  /* base lights — the atmosphere module drives them every frame */
  const sun = new THREE.DirectionalLight(0xfff1dd, 3.0);
  sun.position.set(60, 120, 40); sun.castShadow = true;
  sun.shadow.mapSize.set(tier.shadow, tier.shadow); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  const sc = sun.shadow.camera; sc.left = -110; sc.right = 110; sc.top = 110; sc.bottom = -110; sc.near = 1; sc.far = 500;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xbcd4ff, 0x5a4a3a, 0.9); scene.add(hemi);
  const moon = new THREE.DirectionalLight(0x9db4ff, 0.0); moon.position.set(-60, 80, -20); scene.add(moon, moon.target);
  scene.background = new THREE.Color(0x8fb3d9);

  const updates = [];         // { name, fn, hz, acc }
  const variant = { flagship: [], baseline: [], add(kind, obj) { (kind === 'baseline' ? this.baseline : this.flagship).push(obj); if (kind === 'baseline') obj.visible = false; } };
  let lastYield = performance.now();
  const services = {};

  const ctx = {
    THREE, renderer, scene, camera, R, bus, services, settings, saveSettings: () => saveSettings(settings),
    tier, tierName, U, mats, tex: TX, rng, physics, interact, insight, hud, input, cameraRig, variant,
    site: SITE, areaAt, capstone: CAPSTONE, brand: BRAND, disclaimer: DISCLAIMER,
    lights: { sun, hemi, moon },
    groundAt: (x, z) => physics.groundAt(x, z),
    batcher: (parent, name) => createBatcher(parent || scene, name),
    time: { t: 0, dt: 0, frame: 0 },
    /* per-frame update; hz > 0 throttles (screens 4–8 Hz, NPC logic 10 Hz, etc.) */
    addUpdate(name, fn, hz = 0) { const u = { name, fn: guard(name, fn), hz, acc: 0 }; updates.push(u); return () => updates.splice(updates.indexOf(u), 1); },
    /* yield to the browser if this task has run > 25 ms */
    async slice() { if (performance.now() - lastYield > 25) { await new Promise(r => setTimeout(r, 0)); lastYield = performance.now(); } },
    fallback,
    diag: DIAG,
  };
  window.PSO = { ctx, services, bus, U, THREE, DIAG, log: bus.log, ready: false,
    stats() {
      const i = renderer.info; return { tier: tierName, fps: +fpsAvg.toFixed(1), ms: +(1000 / Math.max(1, fpsAvg)).toFixed(2), drawCalls: i.render.calls, triangles: i.render.triangles,
        textures: i.memory.textures, geometries: i.memory.geometries, materials: MATSTATS.count, canvasTextures: TX.TEXSTATS.count, failures: DIAG.failures, fallbacks: DIAG.fallbacks,
        heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null, interactables: interact.items.size, colliders: physics.boxes.length + physics.circles.length };
    } };

  progress(0.02, 'Loading brand marks…');
  const brand = await TX.loadBrandImages();
  if (!brand.official.length) fallback('Official logo files not embedded — using traced vector redraws (see docs/REFERENCE_LOOK.md)');

  const total = MODULES.length;
  for (let i = 0; i < total; i++) {
    const m = MODULES[i];
    progress(0.05 + 0.9 * i / total, `Building ${m.label}…`);
    await nextFrame(); lastYield = performance.now();
    const t0 = performance.now();
    await guardAsync(m.id, () => m.build(ctx));
    m.buildMs = Math.round(performance.now() - t0);
  }
  window.PSO.buildTimes = Object.fromEntries(MODULES.map(m => [m.id, m.buildMs]));
  progress(0.97, 'Compiling shaders…');
  await nextFrame();
  try { renderer.compile(scene, camera); } catch (e) { console.warn(e); }

  /* fallback free camera if the player module is missing or failed */
  if (!services.player) {
    fallback('Player module unavailable — free camera');
    let yaw = Math.PI, pitch = -0.1;
    ctx.addUpdate('freecam', (dt) => {
      if (!cameraRig.is('player')) return;
      const m = input.consumeMouse(); yaw -= m.dx * 0.0022; pitch = Math.max(-1.4, Math.min(1.4, pitch - m.dy * 0.0022));
      const f = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), r = new THREE.Vector3(-f.z, 0, f.x), sp = input.isDown('ShiftLeft') ? 20 : 6;
      if (input.isDown('KeyW')) camera.position.addScaledVector(f, sp * dt); if (input.isDown('KeyS')) camera.position.addScaledVector(f, -sp * dt);
      if (input.isDown('KeyD')) camera.position.addScaledVector(r, sp * dt); if (input.isDown('KeyA')) camera.position.addScaledVector(r, -sp * dt);
      camera.rotation.set(pitch, yaw, 0, 'YXZ');
    });
  }

  progress(1, 'Ready');
  loadEl.remove();
  window.PSO.ready = true;
  bus.emit('boot:ready', { tier: tierName, buildTimes: window.PSO.buildTimes });

  /* simple title gate unless the UI module took over (it sets services.title) */
  if (!services.title) {
    const t = document.createElement('div'); t.id = 'title';
    t.innerHTML = `<canvas width="220" height="220"></canvas><h1 style="margin:0;letter-spacing:.04em">PSO FUTURE FORECOURT</h1><div style="opacity:.8">Hyderabad Flagship · V2</div>
      <div style="display:flex;gap:10px"><button class="btn primary" data-m="walk">Explore</button><button class="btn" data-m="drive">Drive</button><button class="btn" data-m="exhibition">Exhibition</button></div><div class="disclaimer">${DISCLAIMER}</div>`;
    TX.drawRoundel(t.querySelector('canvas').getContext('2d'), 110, 110, 210);
    document.body.append(t);
    t.addEventListener('click', (e) => { const m = e.target.dataset?.m; if (!m) return; t.remove(); bus.emit('title:choice', { mode: m }); });
    if (params.has('autostart')) { t.remove(); bus.emit('title:choice', { mode: params.get('autostart') || 'walk' }); }
  }

  /* ---- main loop ---- */
  const clock = new THREE.Timer(); clock.connect?.(document);
  let fpsAvg = 30, areaAcc = 0;
  function frame() {
    requestAnimationFrame(frame);
    if (R.lost) return;
    clock.update(); const rawDt = clock.getDelta();
    const dt = Math.min(rawDt, 0.1) * (window.PSO.speed || 1);
    ctx.time.dt = dt; ctx.time.t += dt; ctx.time.frame++;
    fpsAvg += ((1 / Math.max(rawDt, 1e-3)) - fpsAvg) * 0.05;
    U.uTime.value = ctx.time.t;
    U.uCamPos.value.copy(R.activeCamera.getWorldPosition(new THREE.Vector3()));
    for (const u of updates) {
      if (u.hz > 0) { u.acc += dt; if (u.acc < 1 / u.hz) continue; u.fn(u.acc, ctx.time.t); u.acc = 0; }
      else u.fn(dt, ctx.time.t);
    }
    mats.updateLeds(U.uNight.value);
    areaAcc += dt;
    if (areaAcc > 0.5) { areaAcc = 0; const p = R.activeCamera.getWorldPosition(new THREE.Vector3()); hud.status({ area: areaAt(p.x, p.z).name }); }
    R.render();
  }
  frame();
}

boot().catch((e) => {
  console.error(e);
  const m = document.getElementById('loadMsg'); if (m) m.textContent = 'Boot failed: ' + e.message;
});
