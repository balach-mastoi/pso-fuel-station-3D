/* Lightning (WS1.5): fractal branching cloud-to-ground bolts (midpoint
   displacement + forks) as camera-facing HDR ribbons that bloom; in-cloud
   flashes; a double flicker per strike. Every flash onset goes through the
   WCAG 2.3.1 limiter (≤ 3 per second). Photo-safe mode: no bolt and no
   flicker — a slow, dim glow only. Emits weather:lightning {x, z, dist} and
   plays thunder after distance / 343 m/s via services.audio. */
import * as THREE from 'three';
import { createFlashLimiter, thunderDelay } from '../sim/weathermodel.js';

const MAXV = 6000;

export function createLightning(rng, { onStrike } = {}) {
  const pos = new Float32Array(MAXV * 3), bright = new Float32Array(MAXV);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('b', new THREE.BufferAttribute(bright, 1));
  geo.setDrawRange(0, 0);
  const U = { uI: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'attribute float b; varying float vB; void main(){ vB = b; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uI; varying float vB; void main(){ gl_FragColor = vec4(vec3(0.82, 0.86, 1.0) * uI * vB * 14.0, 1.0); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.name = 'lightningBolt'; mesh.visible = false; mesh.renderOrder = -890;

  const limiter = createFlashLimiter(3, 1);
  const L = { mesh, flash: 0, flashDir: new THREE.Vector3(0, 1, 0), lastAt: -1, strikes: 0, limiter };
  let nv = 0, active = null, nextIn = 4;
  const camTmp = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), side = new THREE.Vector3(), toC = new THREE.Vector3();

  function ribbon(p0, p1, w, br, cam) {
    if (nv + 6 > MAXV) return;
    d.subVectors(p1, p0); toC.subVectors(cam, p0); side.crossVectors(d, toC).normalize().multiplyScalar(w);
    const v = [p0.x - side.x, p0.y - side.y, p0.z - side.z, p0.x + side.x, p0.y + side.y, p0.z + side.z, p1.x + side.x, p1.y + side.y, p1.z + side.z,
      p0.x - side.x, p0.y - side.y, p0.z - side.z, p1.x + side.x, p1.y + side.y, p1.z + side.z, p1.x - side.x, p1.y - side.y, p1.z - side.z];
    pos.set(v, nv * 3); bright.fill(br, nv, nv + 6); nv += 6;
  }
  function bolt(x0, y0, z0, x1, y1, z1, w, br, depth, cam) {
    // midpoint displacement in 3D
    let pts = [[x0, y0, z0], [x1, y1, z1]];
    let disp = Math.hypot(x1 - x0, y1 - y0, z1 - z0) * 0.18;
    for (let it = 0; it < 6; it++) {
      const np = [pts[0]];
      for (let i = 1; i < pts.length; i++) {
        const p = pts[i - 1], q = pts[i];
        np.push([(p[0] + q[0]) / 2 + (rng() - 0.5) * disp, (p[1] + q[1]) / 2 + (rng() - 0.5) * disp * 0.3, (p[2] + q[2]) / 2 + (rng() - 0.5) * disp], q);
      }
      pts = np; disp *= 0.55;
    }
    for (let i = 1; i < pts.length; i++) {
      a.fromArray(pts[i - 1]); b.fromArray(pts[i]);
      ribbon(a, b, w, br, cam);
      if (depth < 2 && rng() < (depth === 0 ? 0.09 : 0.05)) {
        const len = (y0 - y1) * (0.12 + rng() * 0.25) / (depth + 1);
        const ang = rng() * Math.PI * 2;
        bolt(b.x, b.y, b.z, b.x + Math.cos(ang) * len * 0.7, b.y - len, b.z + Math.sin(ang) * len * 0.7, w * 0.45, br * 0.5, depth + 1, cam);
      }
    }
  }

  /** trigger a strike now. cam: camera world position. */
  L.strike = (t, cam, { photoSafe = false, cloudToGround = true } = {}) => {
    const dist = 500 + Math.pow(rng(), 0.7) * 7500, ang = rng() * Math.PI * 2;
    const x = cam.x + Math.cos(ang) * dist, z = cam.z + Math.sin(ang) * dist;
    L.flashDir.set(x - cam.x, 1400, z - cam.z).normalize();
    nv = 0;
    if (cloudToGround && !photoSafe) {
      const w = Math.max(1.5, dist * 0.0016);
      bolt(x + (rng() - 0.5) * 300, 1500, z + (rng() - 0.5) * 300, x, 0, z, w, 1, 0, cam);
    }
    geo.setDrawRange(0, nv); geo.attributes.position.needsUpdate = true; geo.attributes.b.needsUpdate = true;
    geo.computeBoundingSphere();
    active = { t0: t, dist, x, z, photoSafe, bolt: nv > 0, pulses: photoSafe ? [] : [[0, 0.07, 1], [0.13, 0.24, 0.75]], allowed: [] };
    L.lastAt = t; L.strikes++;
    onStrike?.({ x: Math.round(x), z: Math.round(z), dist: Math.round(dist), delay: thunderDelay(dist) });
  };

  /** call each frame. rate: strikes per minute; returns current flash 0..~1 */
  L.update = (dt, t, rate, cam, photoSafe) => {
    camTmp.copy(cam);
    if (rate > 0.05) { nextIn -= dt; if (nextIn <= 0) { L.strike(t, camTmp, { photoSafe, cloudToGround: rng() < 0.6 }); nextIn = (-Math.log(1 - rng() * 0.999) * 60 / rate) + 0.8; } }
    else nextIn = Math.max(nextIn, 2);
    let f = 0, boltI = 0;
    if (active) {
      const e = t - active.t0;
      if (active.photoSafe) {
        // slow glow: 0.8 s up, 1.6 s down, dim — no flash onsets at all
        f = e < 0.8 ? (e / 0.8) * 0.25 : Math.max(0, 0.25 * (1 - (e - 0.8) / 1.6));
        if (e > 2.4) active = null;
      } else {
        active.pulses.forEach((p, i) => {
          if (e >= p[0] && e < p[1]) {
            if (active.allowed[i] === undefined) active.allowed[i] = limiter.tryFlash(t);
            if (active.allowed[i]) { const k = p[2] * (1 - (e - p[0]) / (p[1] - p[0]) * 0.5); f = Math.max(f, k); boltI = Math.max(boltI, k); }
          }
        });
        if (e > 0.24 && e < 0.6 && active.allowed[1]) boltI = Math.max(boltI, 0.12 * (1 - (e - 0.24) / 0.36));   // afterglow
        f *= Math.max(0.3, 1 - active.dist / 9000);
        if (e > 0.6) active = null;
      }
    }
    L.flash = f;
    U.uI.value = boltI; mesh.visible = boltI > 0.001 && nv > 0;
    return f;
  };
  L.dispose = () => { geo.dispose(); mat.dispose(); };
  return L;
}
