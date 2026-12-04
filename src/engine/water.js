/* LAKE WATER — PSO Bagh lake (SITE.park.lake) plus the waterfall pool and its
   little stream. One analytic shape (signed distance to shore) drives
   everything so the water, bed, shore, foam and animals agree with no seams:
   - lakeSdf(x,z): metres to the shoreline (negative = in water);
   - bedHeight(x,z): ground height for the park ground mesh (bed → shore → lawn);
   - Gerstner waves (4 wavelengths, wind-driven from U.uWind/U.uGust, total
     amplitude clamped to MAX_WAVE and faded to zero at the shore);
   - shoreline foam, depth colour + fresnel (PBR env reflection from
     scene.environment or a built-in sky probe), rain rings via U.uRain,
     16 interactive ripple sources (services.water.ripple), bed caustics;
   - koi, lily pads and lotus, the waterfall with spray and mist. */
import * as THREE from 'three';
import { U } from './uniforms.js';
import { SITE } from '../data/site.js';

export const WATER_Y = -0.15;
export const MAX_WAVE = 0.18;                    // m, sum of wave amplitudes in a storm (bounded)
const L = SITE.park.lake;
export const LAKE = {
  x: L.x, z: L.z, rx: L.rx, rz: L.rz,
  stream: { ax: -19, az: 61, bx: -9, bz: 55.5, r: 1.1 },
  pool: { x: -19.2, z: 61.2, r: 1.7 },
  fall: { x: -20.2, z: 62.3 },                    // waterfall lip (falls toward the pool)
};

/* signed distance to the shore (approximate, exact on the ellipse axes) */
export function lakeSdf(x, z) {
  const qx = (x - LAKE.x) / LAKE.rx, qz = (z - LAKE.z) / LAKE.rz, l = Math.hypot(qx, qz) || 1e-3;
  const gx = qx / (LAKE.rx * l), gz = qz / (LAKE.rz * l);
  const de = (l - 1) / Math.max(1e-3, Math.hypot(gx, gz));
  const S = LAKE.stream, bax = S.bx - S.ax, baz = S.bz - S.az, pax = x - S.ax, paz = z - S.az;
  const h = Math.max(0, Math.min(1, (pax * bax + paz * baz) / (bax * bax + baz * baz)));
  const ds = Math.hypot(pax - bax * h, paz - baz * h) - S.r;
  const dp = Math.hypot(x - LAKE.pool.x, z - LAKE.pool.z) - LAKE.pool.r;
  return Math.min(de, ds, dp);
}
function maxDepthAt(x, z) {          // the stream and pool are shallow
  const qx = (x - LAKE.x) / LAKE.rx, qz = (z - LAKE.z) / LAKE.rz;
  return Math.hypot(qx, qz) < 1.02 ? 1.5 : 0.4;
}
/* ground height of the park: lake bed under water, sloping shore, flat lawn (0.012) */
export const LAWN_Y = 0.012;
export function bedHeight(x, z) {
  const s = lakeSdf(x, z);
  if (s < 0) return WATER_Y - Math.min(maxDepthAt(x, z), 0.06 + 0.42 * Math.pow(-s, 0.8));
  if (s < 2.4) { const t = s / 2.4; return WATER_Y + (LAWN_Y - WATER_Y) * (t * t * (3 - 2 * t)) + 0.004; }
  return LAWN_Y;
}

/* wave set for a wind speed (m/s) and gust 0..1; amplitudes clamped so Σa ≤ MAX_WAVE */
export function waveSet(wind = 2, gust = 0, out = []) {
  const w = Math.min(1, (wind + gust * 4) / 16);
  const base = [[0.55, 0.012, 0.0], [1.1, 0.02, 0.45], [2.3, 0.032, -0.35], [4.2, 0.04, 0.2]];
  let sum = 0;
  for (let i = 0; i < 4; i++) { const a = base[i][1] * (0.25 + w * 3.2); out[i] = { wl: base[i][0], amp: a, ang: base[i][2], steep: 0.55 }; sum += a; }
  const k = sum > MAX_WAVE ? MAX_WAVE / sum : 1; for (const o of out) o.amp *= k;
  return out;
}

const GLSL_COMMON = /* glsl */`
uniform vec4 uLake; uniform vec4 uStream; uniform vec3 uPool; uniform vec4 uWaveA; uniform vec4 uWaveL; uniform vec4 uWaveAng;
uniform vec2 uWindDir; uniform float uWaterY; uniform vec4 uRip[16]; uniform vec2 uFall;
float lakeSdf(vec2 p){
  vec2 R = uLake.zw; vec2 q = (p - uLake.xy) / R; float l = max(length(q), 1e-3);
  vec2 g = q / (R * l); float de = (l - 1.0) / max(length(g), 1e-3);
  vec2 pa = p - uStream.xy, ba = uStream.zw - uStream.xy; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  float ds = length(pa - ba * h) - 1.1;
  float dp = length(p - uPool.xy) - uPool.z;
  return min(de, min(ds, dp));
}
vec2 wDir(int i){ float a = atan(uWindDir.y, uWindDir.x) + (i==0?uWaveAng.x:i==1?uWaveAng.y:i==2?uWaveAng.z:uWaveAng.w); return vec2(cos(a), sin(a)); }
float wHash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float wNoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(wHash(i),wHash(i+vec2(1,0)),f.x), mix(wHash(i+vec2(0,1)),wHash(i+vec2(1,1)),f.x), f.y); }
`;
const GERSTNER = /* glsl */`
vec3 gerstner(vec2 p, float t, float att, inout vec3 nrm){
  vec3 d = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    float wl = i==0?uWaveL.x:i==1?uWaveL.y:i==2?uWaveL.z:uWaveL.w;
    float a = (i==0?uWaveA.x:i==1?uWaveA.y:i==2?uWaveA.z:uWaveA.w) * att;
    vec2 dir = wDir(i); float k = 6.2831853 / wl, c = sqrt(9.8 / k), f = k * (dot(dir, p) - c * t);
    float Q = 0.55 / (k * max(a, 1e-4) * 4.0 + 1e-4); Q = min(Q, 1.0);
    d.x += Q * a * dir.x * cos(f); d.z += Q * a * dir.y * cos(f); d.y += a * sin(f);
    nrm.x -= dir.x * k * a * cos(f); nrm.z -= dir.y * k * a * cos(f); nrm.y -= Q * k * a * sin(f);
  }
  return d;
}
float ripples(vec2 p, float t, inout vec2 grad){
  float h = 0.0;
  for (int i = 0; i < 16; i++) {
    vec4 r = uRip[i]; float age = t - r.z; if (age < 0.0 || age > 4.0 || r.w <= 0.0) continue;
    vec2 dv = p - r.xy; float d = length(dv); float rad = age * 0.75; float x = d - rad;
    float env = exp(-x * x * 10.0) * (1.0 - age / 4.0) * r.w / (1.0 + rad * 1.5);
    h += sin(x * 16.0) * env * 0.03;
    grad += (d > 1e-3 ? dv / d : vec2(0.0)) * cos(x * 16.0) * 16.0 * env * 0.03;
  }
  return h;
}
`;

export function createWater(ctx) {
  const { scene, rng: mkRng, tier } = ctx;
  const rng = mkRng('water');
  const group = new THREE.Group(); group.name = 'lake'; scene.add(group);

  /* ---------- uniforms ---------- */
  const rip = Array.from({ length: 16 }, () => new THREE.Vector4(0, 0, -99, 0));
  const UW = {
    uLake: { value: new THREE.Vector4(LAKE.x, LAKE.z, LAKE.rx, LAKE.rz) },
    uStream: { value: new THREE.Vector4(LAKE.stream.ax, LAKE.stream.az, LAKE.stream.bx, LAKE.stream.bz) },
    uPool: { value: new THREE.Vector3(LAKE.pool.x, LAKE.pool.z, LAKE.pool.r) },
    uWaveA: { value: new THREE.Vector4() }, uWaveL: { value: new THREE.Vector4() }, uWaveAng: { value: new THREE.Vector4() },
    uWindDir: { value: new THREE.Vector2(1, 0) }, uWaterY: { value: WATER_Y }, uRip: { value: rip },
    uFall: { value: new THREE.Vector2(LAKE.pool.x, LAKE.pool.z) },
  };
  const waves = waveSet(2, 0);
  const applyWaves = () => {
    UW.uWaveA.value.set(waves[0].amp, waves[1].amp, waves[2].amp, waves[3].amp);
    UW.uWaveL.value.set(waves[0].wl, waves[1].wl, waves[2].wl, waves[3].wl);
    UW.uWaveAng.value.set(waves[0].ang, waves[1].ang, waves[2].ang, waves[3].ang);
  };
  applyWaves();

  /* ---------- water surface: a 0.5 m grid trimmed to the water shape ---------- */
  const cell = tier.id === 'low' ? 0.6 : 0.4;
  const x0 = LAKE.x - LAKE.rx - 1, x1 = LAKE.x + LAKE.rx + 1, zA = LAKE.z - LAKE.rz - 1, zB = Math.max(LAKE.z + LAKE.rz, LAKE.pool.z + LAKE.pool.r) + 1;
  const xMin = Math.min(x0, LAKE.pool.x - LAKE.pool.r - 1);
  const nx = Math.ceil((x1 - xMin) / cell), nz = Math.ceil((zB - zA) / cell);
  const pos = [], idx = []; const vmap = new Int32Array((nx + 1) * (nz + 1)).fill(-1);
  const vert = (i, j) => { const k = j * (nx + 1) + i; if (vmap[k] < 0) { vmap[k] = pos.length / 3; pos.push(xMin + i * cell, WATER_Y, zA + j * cell); } return vmap[k]; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const cx = xMin + (i + 0.5) * cell, cz = zA + (j + 0.5) * cell;
    if (lakeSdf(cx, cz) > 0.9) continue;                         // runs ~0.9 m under the shore slope: no gap, no seam
    const a = vert(i, j), b = vert(i + 1, j), c = vert(i + 1, j + 1), d = vert(i, j + 1);
    idx.push(a, d, b, b, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  geo.setIndex(idx); geo.computeBoundingSphere();

  const mat = new THREE.MeshPhysicalMaterial({ color: 0x2a6f78, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.9,
    envMapIntensity: 1.1, specularIntensity: 1, ior: 1.33, clearcoat: 0 });
  mat.name = 'lakeWater';
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, UW, { uTime: U.uTime, uRain: U.uRain, uNight: U.uNight, uGust: U.uGust });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; varying vec3 vWp; varying float vSdf;' + GLSL_COMMON + GERSTNER)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  { vec2 p = transformed.xz; float s = lakeSdf(p); vSdf = s; float att = smoothstep(0.05, -2.6, s);
    vec3 nn = vec3(0.0, 1.0, 0.0); vec3 g = gerstner(p, uTime, att, nn);
    vec2 gr = vec2(0.0); float rh = ripples(p, uTime, gr);
    transformed += g; transformed.y += rh * smoothstep(0.1, -0.4, s); vWp = transformed; }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uRain; uniform float uNight; uniform float uGust; varying vec3 vWp; varying float vSdf;' + GLSL_COMMON + GERSTNER + `
float wFoam; float wDepth;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  { vec2 p = vWp.xz; float s = lakeSdf(p);
    float qd = length((p - uLake.xy) / uLake.zw);
    float maxD = qd < 1.02 ? 1.5 : 0.4;
    wDepth = min(maxD, 0.06 + 0.42 * pow(max(-s, 0.0), 0.8));
    vec3 shallow = vec3(0.32, 0.55, 0.5), deep = vec3(0.04, 0.17, 0.2);
    vec3 col = mix(shallow, deep, smoothstep(0.05, 1.2, wDepth));
    float n1 = wNoise(p * 2.2 + vec2(uTime * 0.25, uTime * 0.17)), n2 = wNoise(p * 5.0 - vec2(uTime * 0.4, -uTime * 0.2));
    float shore = smoothstep(-1.1, -0.02, s);
    float lap = 0.5 + 0.5 * sin(s * 9.0 + uTime * 2.2 + n1 * 3.0);
    float waveE = clamp((uWaveA.x + uWaveA.y + uWaveA.z + uWaveA.w) / 0.18, 0.0, 1.0);
    wFoam = smoothstep(0.55, 0.85, shore * (0.55 + 0.45 * lap) * (0.7 + 0.5 * n2));
    wFoam += smoothstep(0.78, 0.95, n1 * n2 * 1.8) * waveE * 0.9;                     /* whitecaps in a storm */
    float fd = length(p - uFall); wFoam += smoothstep(1.8, 0.2, fd) * (0.6 + 0.4 * n2);   /* waterfall plunge */
    wFoam = clamp(wFoam, 0.0, 1.0);
    diffuseColor.rgb = mix(col, vec3(0.92, 0.95, 0.96), wFoam);
    diffuseColor.a = mix(mix(0.25, 0.93, smoothstep(0.0, 0.9, wDepth)), 1.0, wFoam);
  }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor = mix(roughnessFactor, 0.7, wFoam);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  { vec2 p = vWp.xz; float s = lakeSdf(p); float att = smoothstep(0.05, -2.6, s);
    vec3 nW = vec3(0.0, 1.0, 0.0); gerstner(p, uTime, att, nW);
    vec2 gr = vec2(0.0); ripples(p, uTime, gr); nW.xz -= gr * smoothstep(0.1, -0.4, s);
    /* fine capillary detail, flow along the stream, rain rings */
    vec2 flow = normalize(uStream.zw - uStream.xy) * (length(p - uLake.xy) > 0.0 && length((p - uLake.xy) / uLake.zw) > 1.02 ? 0.6 : 0.0);
    float e = 0.07; vec2 q = p * 3.0 + uWindDir * uTime * 0.35 - flow * uTime * 3.0;
    float h0 = wNoise(q), hx = wNoise(q + vec2(e, 0.0)), hz = wNoise(q + vec2(0.0, e));
    float det = 0.10 + uGust * 0.15;
    nW.x -= (hx - h0) / e * det; nW.z -= (hz - h0) / e * det;
    if (uRain > 0.01) { vec2 c = floor(p * 1.4); vec2 f = fract(p * 1.4) - 0.5; float ph = fract(uTime * 0.9 + wHash(c));
      float d = length(f + (vec2(wHash(c + 3.1), wHash(c + 7.7)) - 0.5) * 0.5); float ring = cos((d - ph * 0.5) * 50.0) * exp(-d * 5.0) * (1.0 - ph) * uRain;
      nW.xz += normalize(f + 1e-4) * ring * 0.5; }
    nW = normalize(nW);
    normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
  }`);
  };
  mat.customProgramCacheKey = () => 'psoLakeWater';
  const surface = new THREE.Mesh(geo, mat); surface.name = 'lake:surface'; surface.renderOrder = 2; surface.receiveShadow = true;
  group.add(surface);

  /* sky probe fallback when the atmosphere has not set scene.environment */
  let probe = null;
  try {
    const pm = new THREE.PMREMGenerator(ctx.renderer);
    const sc = new THREE.Scene();
    const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'varying vec3 vP; void main(){ float y = normalize(vP).y; vec3 c = mix(vec3(0.82,0.86,0.88), vec3(0.32,0.55,0.86), smoothstep(0.0,0.6,y)); c = mix(c, vec3(0.30,0.32,0.26), smoothstep(0.0,-0.25,y)); gl_FragColor = vec4(c,1.0); }' }));
    sc.add(sky); probe = pm.fromScene(sc, 0.03).texture; pm.dispose(); sky.geometry.dispose(); sky.material.dispose();
  } catch (e) { ctx.fallback?.('Lake sky probe unavailable'); }
  const syncEnv = () => {
    const want = scene.environment ? null : probe;
    if (mat.envMap !== want) { mat.envMap = want; mat.needsUpdate = true; }
  };
  syncEnv();

  /* ---------- koi ---------- */
  const koiGeo = (() => {
    const body = new THREE.SphereGeometry(0.5, 14, 8); body.scale(0.13, 0.11, 0.55);
    const tail = new THREE.ConeGeometry(0.08, 0.16, 4, 1, true); tail.rotateX(Math.PI / 2); tail.scale(1.2, 0.25, 1); tail.translate(0, 0, -0.33);
    const fin = new THREE.ConeGeometry(0.03, 0.12, 3); fin.scale(0.3, 1, 1.6); fin.translate(0, 0.06, -0.02);
    const g = mergeSimple([body, tail, fin]);
    const p = g.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i); const belly = y < -0.02 ? 1 : 0; const patch = Math.sin(z * 17 + Math.cos(z * 7) * 3) > 0.2 ? 1 : 0;
      const w = Math.max(belly, 1 - patch); col.set([w, w, w], i * 3); }   // white belly + patches; instanceColor tints the rest
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  })();
  const koiMat = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.1, vertexColors: false });
  koiMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; attribute vec3 color; varying vec3 vKc;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vKc = color;
      { float ph = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3; float bend = smoothstep(0.1, -0.4, position.z);
        transformed.x += sin(uTime * 5.5 + ph - position.z * 6.0) * 0.08 * bend; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vKc;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95,0.94,0.9), vKc.r);');
  };
  koiMat.customProgramCacheKey = () => 'psoKoi';
  const NK = tier.id === 'low' ? 12 : 20;
  const koi = new THREE.InstancedMesh(koiGeo, koiMat, NK); koi.name = 'lake:koi';
  const koiCols = [0xe2561c, 0xf08a24, 0xc81e1e, 0xf2c14e, 0x222222, 0xe2561c];
  const fish = [];
  for (let i = 0; i < NK; i++) {
    koi.setColorAt(i, new THREE.Color(koiCols[i % koiCols.length]));
    const a = rng() * 6.28, r = rng() * 0.7;
    fish.push({ x: LAKE.x + Math.cos(a) * LAKE.rx * r, z: LAKE.z + Math.sin(a) * LAKE.rz * r, h: rng() * 6.28, sp: 0.25 + rng() * 0.3, turn: 0, y: -0.42 - rng() * 0.3, s: 0.8 + rng() * 0.6 });
  }
  group.add(koi);

  /* ---------- lily pads and lotus ---------- */
  const padGeo = new THREE.CircleGeometry(0.28, 14, 0.25, Math.PI * 2 - 0.3); padGeo.rotateX(-Math.PI / 2);
  const padMat = new THREE.MeshStandardMaterial({ color: 0x3f7a2c, roughness: 0.45, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 });
  padMat.name = 'lilyPad';
  const lotusGeo = (() => {
    const parts = [];
    for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 8; i++) {
      const pg = new THREE.SphereGeometry(0.1, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2); pg.scale(0.45, 1.1, 0.18);
      pg.rotateX(ring ? 0.55 : 0.95); pg.translate(0, 0.02, 0.03); pg.rotateY(i / 8 * Math.PI * 2 + ring * 0.4);
      parts.push(pg);
    }
    const pod = new THREE.CylinderGeometry(0.035, 0.025, 0.04, 8); pod.translate(0, 0.07, 0); parts.push(pod);
    const g = mergeSimple(parts);
    const p = g.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), r = Math.hypot(p.getX(i), p.getZ(i)); const pod = r < 0.04 && y > 0.05;
      const tip = Math.min(1, y / 0.12); col.set(pod ? [0.95, 0.78, 0.2] : [0.97, 0.75 - tip * 0.25, 0.85 - tip * 0.2], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  })();
  const lotusMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide, emissive: 0x3a1020, emissiveIntensity: 0.15 });
  lotusMat.name = 'lotus';
  const pads = [], blooms = [];
  const clusters = [[-6, 49], [24, 56.5], [2, 57.5], [27, 48.5], [-2, 46.5], [14, 58.6]];
  for (const [cx, cz] of clusters) {
    const n = 7 + Math.floor(rng() * 6);
    for (let i = 0; i < n; i++) {
      const x = cx + (rng() - 0.5) * 3.2, z = cz + (rng() - 0.5) * 1.8;
      if (lakeSdf(x, z) > -0.6) continue;
      pads.push({ x, z, r: rng() * 6.28, s: 0.7 + rng() * 0.9 });
      if (rng() < 0.28) blooms.push({ x: x + 0.1, z: z + 0.05, r: rng() * 6.28, s: 0.8 + rng() * 0.5 });
    }
  }
  const padIM = new THREE.InstancedMesh(padGeo, padMat, pads.length); padIM.name = 'lake:lilies';
  const lotusIM = new THREE.InstancedMesh(lotusGeo, lotusMat, Math.max(1, blooms.length)); lotusIM.name = 'lake:lotus';
  lotusIM.count = blooms.length;
  group.add(padIM, lotusIM);

  /* ---------- waterfall: falling sheet, spray, mist ---------- */
  const F = LAKE.fall, P = LAKE.pool;
  const fallDir = new THREE.Vector2(P.x - F.x, P.z - F.z).normalize();
  const sheetGeo = new THREE.PlaneGeometry(1.3, 1.9, 6, 12);
  { const p = sheetGeo.attributes.position; for (let i = 0; i < p.count; i++) { const v = (p.getY(i) + 0.95) / 1.9; p.setZ(i, (1 - v) * (1 - v) * 0.55 + Math.sin(p.getX(i) * 4) * 0.03); } sheetGeo.computeVertexNormals(); }
  const sheetMat = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uNight: U.uNight }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float uTime; uniform float uNight; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ float s = n(vec2(vUv.x * 22.0, vUv.y * 3.0 + uTime * 4.5)) * 0.6 + n(vec2(vUv.x * 50.0, vUv.y * 6.0 + uTime * 6.0)) * 0.4;
        float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
        float a = edge * (0.35 + 0.55 * smoothstep(0.35, 0.8, s)) * (0.75 + 0.25 * (1.0 - vUv.y));
        vec3 c = mix(vec3(0.62,0.78,0.82), vec3(0.97), smoothstep(0.5, 0.9, s));
        c *= mix(1.0, 0.25, uNight);
        gl_FragColor = vec4(c, a); }`,
  });
  const sheet = new THREE.Mesh(sheetGeo, sheetMat); sheet.name = 'lake:waterfall';
  sheet.position.set(F.x + fallDir.x * 0.2, WATER_Y + 0.95, F.z + fallDir.y * 0.2);
  sheet.rotation.y = Math.atan2(fallDir.x, fallDir.y); sheet.renderOrder = 3;
  group.add(sheet);
  /* spray particles */
  const NS = tier.id === 'low' ? 140 : 320;
  const spPos = new Float32Array(NS * 3), spSeed = new Float32Array(NS);
  for (let i = 0; i < NS; i++) { spSeed[i] = rng(); spPos[i * 3] = (rng() - 0.5) * 1.4; spPos[i * 3 + 1] = rng(); spPos[i * 3 + 2] = (rng() - 0.5) * 1.0; }
  const spGeo = new THREE.BufferGeometry(); spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3)); spGeo.setAttribute('aSeed', new THREE.BufferAttribute(spSeed, 1));
  const spMat = new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uNight: U.uNight }, transparent: true, depthWrite: false,
    vertexShader: `uniform float uTime; attribute float aSeed; varying float vA;
      void main(){ float t = fract(uTime * (0.35 + aSeed * 0.4) + aSeed * 7.0); vec3 p = position; p.xz *= 0.5 + t * 1.6; p.y = t * (0.6 + aSeed * 0.9) - t * t * 0.5;
        vA = (1.0 - t) * 0.55; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = (14.0 + aSeed * 26.0) / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uNight; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(vec3(0.92,0.96,1.0) * mix(1.0, 0.3, uNight), vA * smoothstep(0.5, 0.1, d)); }` });
  const spray = new THREE.Points(spGeo, spMat); spray.position.set(P.x, WATER_Y + 0.02, P.z); spray.name = 'lake:spray'; spray.frustumCulled = false;
  group.add(spray);
  /* mist sheet over the lake (dawn / mist / waterfall) */
  const mistMat = new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uAmt: { value: 0.0 }, uNight: U.uNight, uLake: UW.uLake }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uTime; uniform float uAmt; uniform float uNight; uniform vec4 uLake; varying vec3 vW;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec2 q = (vW.xz - uLake.xy) / (uLake.zw * 1.25); float e = smoothstep(1.0, 0.45, length(q));
        float m = n(vW.xz * 0.35 + vec2(uTime * 0.05, 0.0)) * 0.6 + n(vW.xz * 0.9 - vec2(0.0, uTime * 0.08)) * 0.4;
        gl_FragColor = vec4(mix(vec3(0.93,0.94,0.95), vec3(0.45,0.5,0.6), uNight), uAmt * e * smoothstep(0.25, 0.8, m) * 0.6); }` });
  const mistGeo = new THREE.PlaneGeometry(LAKE.rx * 2.6, LAKE.rz * 2.8); mistGeo.rotateX(-Math.PI / 2);
  const mist = []; for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(mistGeo, mistMat); m.position.set(LAKE.x, WATER_Y + 0.25 + i * 0.35, LAKE.z); m.renderOrder = 4; m.name = 'lake:mist'; group.add(m); mist.push(m); }
  const fallMist = new THREE.Mesh(new THREE.SphereGeometry(1.4, 10, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.07, depthWrite: false }));
  fallMist.position.set(P.x, WATER_Y + 0.5, P.z); fallMist.scale.set(1, 0.45, 1); fallMist.name = 'lake:fallMist'; group.add(fallMist);

  /* ---------- CPU mirror of the surface (ducks, pads, tests) ---------- */
  const heightAt = (x, z, t = U.uTime.value) => {
    const s = lakeSdf(x, z); const att = Math.max(0, Math.min(1, (0.05 - s) / 2.65)); const a2 = att * att * (3 - 2 * att);
    const wd = Math.atan2(UW.uWindDir.value.y, UW.uWindDir.value.x);
    let y = WATER_Y;
    for (const w of waves) { const ang = wd + w.ang, dx = Math.cos(ang), dz = Math.sin(ang), k = 6.2831853 / w.wl, c = Math.sqrt(9.8 / k);
      y += w.amp * a2 * Math.sin(k * (dx * x + dz * z - c * t)); }
    return y;
  };
  let ripI = 0;
  const ripple = (x, z, strength = 1) => {
    if (lakeSdf(x, z) > 0.3) return false;
    rip[ripI].set(x, z, U.uTime.value, Math.max(0, Math.min(2, strength))); ripI = (ripI + 1) % 16; return true;
  };

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), V = new THREE.Vector3(), E = new THREE.Euler();
  let envAcc = 0, mistAmt = 0;
  const update = (dt, t) => {
    /* wind → waves (eased so the surface never jumps) */
    const wv = U.uWind.value, ws = Math.hypot(wv.x, wv.y);
    if (ws > 0.01) { UW.uWindDir.value.lerp(V.set(wv.x / ws, wv.y / ws, 0), Math.min(1, dt * 0.5)); UW.uWindDir.value.normalize(); }
    const target = waveSet(ws, U.uGust.value, tmpW);
    for (let i = 0; i < 4; i++) waves[i].amp += (target[i].amp - waves[i].amp) * Math.min(1, dt * 0.4);
    applyWaves();
    envAcc += dt; if (envAcc > 2) { envAcc = 0; syncEnv(); }
    /* koi wander inside the deep water */
    for (let i = 0; i < NK; i++) {
      const f = fish[i];
      f.turn += (Math.sin(t * 0.3 + i * 1.7) * 0.6 - f.turn) * dt;
      const ahead = lakeSdf(f.x + Math.sin(f.h) * 2, f.z + Math.cos(f.h) * 2);
      if (ahead > -1.2) f.h += dt * 1.4; else f.h += f.turn * dt;
      f.x += Math.sin(f.h) * f.sp * dt; f.z += Math.cos(f.h) * f.sp * dt;
      if (lakeSdf(f.x, f.z) > -0.8) { f.h += Math.PI * 0.5; f.x -= Math.sin(f.h) * 0.05; }
      M.compose(V.set(f.x, f.y + Math.sin(t * 0.5 + i) * 0.05, f.z), Q.setFromEuler(E.set(0, f.h, 0)), S.setScalar(f.s));
      koi.setMatrixAt(i, M);
    }
    koi.instanceMatrix.needsUpdate = true;
    /* pads ride the waves */
    for (let i = 0; i < pads.length; i++) { const p = pads[i];
      M.compose(V.set(p.x, heightAt(p.x, p.z, t) + 0.012, p.z), Q.setFromEuler(E.set(0, p.r, 0)), S.setScalar(p.s)); padIM.setMatrixAt(i, M); }
    padIM.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < blooms.length; i++) { const p = blooms[i];
      M.compose(V.set(p.x, heightAt(p.x, p.z, t) + 0.03, p.z), Q.setFromEuler(E.set(0, p.r, 0)), S.setScalar(p.s)); lotusIM.setMatrixAt(i, M); }
    lotusIM.instanceMatrix.needsUpdate = true;
    /* mist at dawn / misty weather, a little always near the fall */
    const w = ctx.services.weather?.get?.();
    const hour = w?.hour ?? 12;
    const want = (w && (w.id === 'mist' || w.condition === 'mist')) ? 1 : (hour > 4.5 && hour < 8 ? 1 - Math.abs(hour - 6.2) / 1.8 : 0) * 0.9;
    mistAmt += (Math.max(0, want) - mistAmt) * Math.min(1, dt * 0.3);
    mistMat.uniforms.uAmt.value = mistAmt;
    for (const m of mist) m.visible = mistAmt > 0.02;
  };
  const tmpW = [];

  return { group, surface, material: mat, uniforms: UW, ripple, heightAt, sdf: lakeSdf, bedHeight, update, waves, koi: fish, pads, LAKE, WATER_Y };
}

/* bed caustics: patch a standard material so anything under the water line shimmers */
export function addCaustics(m) {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    prev && prev.call(m, sh, r);
    sh.uniforms.uTime = U.uTime; sh.uniforms.uNight = U.uNight; sh.uniforms.uSunDir = U.uSunDir; sh.uniforms.uSunColor = U.uSunColor;
    if (!sh.vertexShader.includes('varying vec3 vCWp;')) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCWp;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvCWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uTime; uniform float uNight; uniform vec3 uSunDir; uniform vec3 uSunColor; varying vec3 vCWp;
float causT(vec2 p, float t){ vec2 q = p * 1.4; float c = 0.0;
  for (int i = 0; i < 3; i++) { q += vec2(sin(q.y * 1.7 + t * 0.9), cos(q.x * 1.5 - t * 0.8)) * 0.55; c += abs(sin(q.x + q.y)); }
  return pow(max(0.0, 1.0 - c / 3.0 * 1.35), 3.0) * 3.0; }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ float dep = ${WATER_Y.toFixed(3)} - vCWp.y; if (dep > 0.0) {
    float c = causT(vCWp.xz, uTime) + causT(vCWp.xz * 1.7 + 3.0, uTime * 1.3) * 0.5;
    totalEmissiveRadiance += uSunColor * c * 0.16 * smoothstep(0.0, 0.15, dep) * exp(-dep * 1.1) * (1.0 - uNight) * clamp(uSunDir.y * 1.5, 0.0, 1.0);
    diffuseColor.rgb *= mix(vec3(1.0), vec3(0.55, 0.72, 0.68), smoothstep(0.0, 0.8, dep)); } }`);
  };
  m.customProgramCacheKey = () => 'caustics' + (m.userData.extraKey || '');
  return m;
}

/* merge non-indexed position+normal(+uv) geometries without BufferGeometryUtils attribute mismatch */
export function mergeSimple(list) {
  let n = 0; const gs = list.map(g => { const x = g.index ? g.toNonIndexed() : g; n += x.attributes.position.count; return x; });
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), UV = new Float32Array(n * 2); let o = 0;
  for (const g of gs) {
    if (!g.attributes.normal) g.computeVertexNormals();
    P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) UV.set(g.attributes.uv.array, o * 2);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); out.setAttribute('uv', new THREE.BufferAttribute(UV, 2));
  return out;
}
