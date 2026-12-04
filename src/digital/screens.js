/* SCREEN MANAGER (WS9). services.screens.register({id, live, channel, draw, hz, mesh})
   Builders own their screen meshes and register a liveTex; this manager redraws
   each registered screen at its own rate (4–8 Hz) from one throttled update,
   never per frame, and skips screens that are far away or out of view.
   Also provides makePanel() for the screens C7 builds itself. */
import * as THREE from 'three';
import { drawChannel, ENV } from './playlists.js';

export function createScreenManager(ctx) {
  const list = [];
  const frustum = new THREE.Frustum(), m4 = new THREE.Matrix4(), sph = new THREE.Sphere(), camPos = new THREE.Vector3();
  let hashN = 0;
  const S = {
    list, ENV,
    channels: ['mixed', 'promo', 'news', 'weather', 'menu', 'custom'],
    register(spec) {
      if (!spec || !spec.live) return null;
      const hz = Math.min(8, Math.max(4, spec.hz || 5));
      const s = { id: spec.id || 'screen' + list.length, live: spec.live, channel: spec.channel || 'mixed', draw: spec.draw || null, hz,
        mesh: spec.mesh || spec.live.mesh || null, acc: Math.random() / hz, offset: (hashN++ * 7.31) % 60, maxDist: spec.maxDist || 140, frames: 0, ms: 0 };
      list.push(s);
      S.drawOne(s, ctx.time.t);                       // first frame right away
      return { setChannel(c) { s.channel = c; }, setDraw(fn) { s.draw = fn; }, remove() { const i = list.indexOf(s); if (i >= 0) list.splice(i, 1); }, s };
    },
    drawChannel(x, w, h, t, channel = 'mixed') { return drawChannel(x, w, h, t, channel, ENV); },
    drawOne(s, t) {
      const t0 = performance.now();
      s.live.redraw((x, w, h) => {
        if (s.channel === 'custom' && s.draw) s.draw(x, w, h, t, ENV);
        else if (s.draw) s.draw(x, w, h, t + s.offset, ENV);
        else drawChannel(x, w, h, t + s.offset, s.channel, ENV);
      });
      s.frames++; s.ms = s.ms * 0.9 + (performance.now() - t0) * 0.1;
    },
    visible(s) {
      if (!s.mesh) return true;
      const cam = ctx.R?.activeCamera || ctx.camera;
      cam.getWorldPosition(camPos);
      if (!s.mesh.geometry.boundingSphere) s.mesh.geometry.computeBoundingSphere();
      sph.copy(s.mesh.geometry.boundingSphere).applyMatrix4(s.mesh.matrixWorld);
      if (camPos.distanceTo(sph.center) > s.maxDist) return false;
      m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); frustum.setFromProjectionMatrix(m4);
      let o = s.mesh; while (o) { if (!o.visible) return false; o = o.parent; }
      return frustum.intersectsSphere(sph);
    },
    stats() { return list.map(s => ({ id: s.id, channel: s.channel, hz: s.hz, frames: s.frames, ms: +s.ms.toFixed(2) })); },
  };
  /* one 8 Hz scheduler for all screens; each screen at its own hz */
  ctx.addUpdate('screens', (dt, t) => {
    const w = ctx.services.weather?.get?.() || null;
    ENV.weather = w; ENV.night = ctx.U.uNight.value; ENV.photoSafe = !!ctx.settings.photoSafe; ENV.t = t;
    ENV.laneStatus = ctx.services.forecourt?.laneStatus?.() || ENV.laneStatus;
    for (const s of list) {
      s.acc += dt; if (s.acc < 1 / s.hz) continue; s.acc = 0;
      if (!S.visible(s)) continue;
      S.drawOne(s, t);
    }
  }, 8);
  return S;
}

/* an LED panel: emissive-looking basic material using the live texture, dimmed at night */
export function screenMaterial(ctx, live) {
  const m = new THREE.MeshBasicMaterial({ map: live.tex, toneMapped: false, color: 0xe8e8e8 });
  m.userData.screen = true;
  return m;
}
export function dimScreens(mats, night) {
  const k = 0.92 - 0.2 * night;           // brighter by day, calmer at night
  for (const m of mats) m.color.setScalar(k);
}
/* a framed panel: bezel box + face plane. w,h metres; returns {group, face} with the face's normal +Z */
export function makePanel(ctx, live, w, h, { bezel = 0.06, depth = 0.12, frameMat } = {}) {
  const g = new THREE.Group();
  const fm = frameMat || ctx.mats.get('gunmetal');
  const box = new THREE.Mesh(new THREE.BoxGeometry(w + bezel * 2, h + bezel * 2, depth), fm); box.position.z = -depth / 2; box.castShadow = true; box.receiveShadow = true;
  const mat = screenMaterial(ctx, live);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); face.position.z = 0.004;
  g.add(box, face);
  return { group: g, face, mat };
}
