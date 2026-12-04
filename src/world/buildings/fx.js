/* Cheap GPU particle effects: one Points draw call per system, all motion in
   the vertex shader (no per-frame CPU work besides a few uniforms).
   steam(): rising wisps from emitters (espresso, patila, food warmer, mist)
   spray(): directional jets/curtains/droplets for the wash tunnel; each
   emitter has its own amount uniform (0..1). */
import * as THREE from 'three';
import { U } from '../../engine/uniforms.js';

function softDot() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t;
}
let DOT = null;

/* emitters: [{x,y,z, rise, spread, size, life, n, color, amount}] */
export function particles(ctx, parent, emitters, opt = {}) {
  DOT = DOT || softDot();
  const total = emitters.reduce((a, e) => a + (e.n || 40), 0);
  const pos = new Float32Array(total * 3), seed = new Float32Array(total * 4), em = new Float32Array(total);
  let k = 0; const r = ctx.rng('fx' + (opt.name || ''));
  emitters.forEach((e, i) => { for (let j = 0; j < (e.n || 40); j++, k++) { pos[k * 3] = e.x; pos[k * 3 + 1] = e.y; pos[k * 3 + 2] = e.z; seed.set([r(), r(), r(), r()], k * 4); em[k] = i; } });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4)); g.setAttribute('aEm', new THREE.BufferAttribute(em, 1));
  /* per-emitter params packed in uniform arrays: dir(xyz)+spread, colour+amount, life/size/speed/gravity */
  const N = emitters.length;
  const uDir = emitters.map(e => new THREE.Vector4(...(e.dir || [0, 1, 0]), e.spread ?? 0.15));
  const uCol = emitters.map(e => new THREE.Vector4(...new THREE.Color(e.color ?? 0xffffff).toArray(), e.amount ?? 1));
  const uPar = emitters.map(e => new THREE.Vector4(e.life ?? 2.5, e.size ?? 0.25, e.speed ?? 0.3, e.gravity ?? 0));
  const uExt = emitters.map(e => new THREE.Vector4(...(e.extent || [0, 0, 0]), e.opacity ?? 0.35));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uMap: { value: DOT }, uDir: { value: uDir }, uCol: { value: uCol }, uPar: { value: uPar }, uExt: { value: uExt }, uScale: { value: 500 } },
    vertexShader: `
      #define N ${N}
      uniform float uTime; uniform vec4 uDir[N]; uniform vec4 uCol[N]; uniform vec4 uPar[N]; uniform vec4 uExt[N]; uniform float uScale;
      attribute vec4 aSeed; attribute float aEm; varying vec4 vC;
      void main(){
        int i = int(aEm + 0.5);
        vec4 d = uDir[i], c = uCol[i], p = uPar[i], ex = uExt[i];
        float life = p.x, ph = fract(uTime / life + aSeed.x), t = ph * life;
        vec3 jit = (aSeed.yzw - 0.5) * 2.0;
        vec3 o = position + jit * ex.xyz;                       // spawn across the emitter extent
        vec3 dir = normalize(d.xyz + jit * d.w);
        vec3 wp = o + dir * p.z * t + vec3(0.0, -0.5 * p.w * t * t, 0.0) + jit * 0.06 * t;
        vec4 mv = modelViewMatrix * vec4(wp, 1.0);
        gl_Position = projectionMatrix * mv;
        float amt = c.w * step(aSeed.y, c.w + 0.001);            // fewer particles at low amount
        gl_PointSize = p.y * (0.6 + ph * 1.2) * uScale / max(0.5, -mv.z) * amt;
        vC = vec4(c.rgb, ex.w * (1.0 - ph) * smoothstep(0.0, 0.08, ph) * amt);
      }`,
    fragmentShader: `uniform sampler2D uMap; varying vec4 vC; void main(){ vec4 t = texture2D(uMap, gl_PointCoord); gl_FragColor = vec4(vC.rgb, t.a * vC.a); if (gl_FragColor.a < 0.01) discard; }`,
    transparent: true, depthWrite: false,
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 5; pts.name = 'fx:' + (opt.name || '');
  parent.add(pts);
  return { pts, set(i, amount) { uCol[i].w = amount; }, get(i) { return uCol[i].w; }, uCol, uDir };
}
