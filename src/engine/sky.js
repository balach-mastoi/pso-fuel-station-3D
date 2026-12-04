/* Physically-inspired sky (WS1.2).
   Single scattering through a spherical atmosphere (Rayleigh + Mie + ozone
   absorption, Earth-shadowed sun rays → Belt of Venus / Earth shadow at
   twilight) plus a cheap multiple-scattering term, rendered into a small
   sky-view LUT (Hillaire 2020 parameterisation: azimuth × non-linear
   elevation) only when the sun or the atmosphere changes. The dome samples
   the LUT, adds the sun disc, night airglow, the Hyderabad city light dome and
   blends to the fog colour at the horizon so there is no seam. A CPU copy of
   the same integral (skyRadianceCPU) gives fog / hemisphere colours and the
   reference values for the readback check. Units: km; radiance relative to a
   sun of irradiance 1 (the dome multiplies by uSunI). */
import * as THREE from 'three';

export const ATMO = {
  Rg: 6360, Rt: 6420, HR: 8.0, HM: 1.2,
  betaR: [5.802e-3, 13.558e-3, 33.1e-3],     // per km
  betaM: 3.996e-3, absM: 0.44e-3, g: 0.8,
  ozone: [0.650e-3, 1.881e-3, 0.085e-3],
  camAlt: 0.05,
};

/* shared GLSL: needs uniforms uMie uMieH uMieAbs(vec3) uMieTint(vec3) uRay uOzone uMieG */
export const ATMO_GLSL = /* glsl */`
#define PI 3.14159265
const float Rg = ${ATMO.Rg.toFixed(1)}; const float Rt = ${ATMO.Rt.toFixed(1)};
const vec3 BR = vec3(${ATMO.betaR.map(v => v.toExponential(4)).join(',')});
const vec3 BO = vec3(${ATMO.ozone.map(v => v.toExponential(4)).join(',')});
uniform float uMie; uniform float uMieH; uniform vec3 uMieAbs; uniform vec3 uMieTint; uniform float uRay; uniform float uOzone; uniform float uMieG;
vec3 extinctionAt(float h, out vec3 scatR, out vec3 scatM){
  float dR = exp(-h / ${ATMO.HR.toFixed(2)});
  float dM = exp(-h / uMieH);
  float dO = max(0.0, 1.0 - abs(h - 25.0) / 15.0);
  scatR = BR * uRay * dR;
  scatM = ${ATMO.betaM.toExponential(4)} * uMie * uMieTint * dM;
  return scatR + scatM + (${ATMO.absM.toExponential(4)} * uMie + uMieAbs) * dM + BO * uOzone * dO;
}
float distTop(float r, float mu){ float disc = r*r*(mu*mu-1.0) + Rt*Rt; return max(0.0, -r*mu + sqrt(max(disc, 0.0))); }
/* ground hit distance or -1; h = r - Rg passed exactly to avoid cancellation */
float distGround(float r, float h, float mu){ if (mu >= 0.0) return -1.0; float disc = r*r*mu*mu - h*(2.0*Rg + h); return disc < 0.0 ? -1.0 : -r*mu - sqrt(disc); }
vec3 sunTrans(float r, float h, float mu){
  if (distGround(r, h, mu) > 0.0) return vec3(0.0);
  float L = distTop(r, mu); float dt = L / 4.0; vec3 od = vec3(0.0);
  for (int i = 0; i < 4; i++){ float t = (float(i)+0.5)*dt; float rr = sqrt(r*r + t*t + 2.0*r*mu*t); vec3 a, b; od += extinctionAt(rr - Rg, a, b) * dt; }
  return exp(-od);
}
float phaseR(float c){ return 3.0/(16.0*PI)*(1.0+c*c); }
float phaseM(float c, float g){ float g2 = g*g; return 3.0/(8.0*PI)*((1.0-g2)*(1.0+c*c))/((2.0+g2)*pow(max(1.0+g2-2.0*g*c, 1e-4), 1.5)); }
vec3 skyScatter(vec3 dir, vec3 sun){
  float h0 = ${ATMO.camAlt.toFixed(3)}; float r = Rg + h0; float mu = dir.y;
  float tg = distGround(r, h0, mu); float L = tg > 0.0 ? tg : distTop(r, mu);
  L = min(L, 900.0);
  const int N = 20; vec3 acc = vec3(0.0); vec3 od = vec3(0.0);
  float c = dot(dir, sun); float pR = phaseR(c), pM = phaseM(c, uMieG);
  float prev = 0.0;
  for (int i = 0; i < N; i++){
    float f = (float(i)+0.5)/float(N); float t = L * f * f;        // denser near the viewer
    float tn = L * (float(i)+1.0)/float(N) * (float(i)+1.0)/float(N); float dt = tn - prev; prev = tn;
    vec3 p = vec3(0.0, r, 0.0) + dir * t; float rr = length(p); float h = rr - Rg;
    vec3 sR, sM; vec3 ext = extinctionAt(h, sR, sM);
    vec3 Tv = exp(-(od + ext * dt * 0.5));
    float mus = dot(p / rr, sun);
    vec3 Ts = sunTrans(rr, h, mus);
    float ms = 0.18 * smoothstep(-0.2, 0.1, mus);                  // approx multiple scattering
    acc += Tv * (Ts * (sR * pR + sM * pM) + (sR + sM) * ms * (0.08 + 0.92 * max(mus, 0.0)) / (4.0*PI)) * dt;
    od += ext * dt;
  }
  return acc;
}`;

/* ---------------- CPU twin of the GLSL (same constants) ---------------- */
export function atmoParams(state = {}) {
  const haze = state.haze ?? 0.3, fog = state.fog ?? 0.1, dust = state.dust ?? 0, rain = state.rain ?? 0;
  const mie = 1 + 3.5 * haze + 5 * fog + 10 * dust + 2 * rain;
  return {
    mie, mieH: 1.2 + 1.2 * dust - 0.5 * fog,
    mieAbs: [0.6e-3 * dust * 8, 1.3e-3 * dust * 8, 3.2e-3 * dust * 8],
    mieTint: [1, 1 - 0.12 * dust, 1 - 0.3 * dust],
    ray: 1, ozone: 1, g: 0.76 + 0.04 * (1 - fog) - 0.1 * dust,
  };
}
const { Rg, Rt, HR, betaR, betaM, absM, ozone } = ATMO;
function extCPU(h, P, sR, sM) {
  const dR = Math.exp(-h / HR), dM = Math.exp(-h / P.mieH), dO = Math.max(0, 1 - Math.abs(h - 25) / 15);
  const e = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    sR[i] = betaR[i] * P.ray * dR; sM[i] = betaM * P.mie * P.mieTint[i] * dM;
    e[i] = sR[i] + sM[i] + (absM * P.mie + P.mieAbs[i]) * dM + ozone[i] * P.ozone * dO;
  }
  return e;
}
const distTop = (r, mu) => Math.max(0, -r * mu + Math.sqrt(Math.max(r * r * (mu * mu - 1) + Rt * Rt, 0)));
const distGround = (r, h, mu) => { if (mu >= 0) return -1; const d = r * r * mu * mu - h * (2 * Rg + h); return d < 0 ? -1 : -r * mu - Math.sqrt(d); };
export function sunTransCPU(r, h, mu, P, steps = 8) {
  if (distGround(r, h, mu) > 0) return [0, 0, 0];
  const L = distTop(r, mu), dt = L / steps, od = [0, 0, 0], a = [0, 0, 0], b = [0, 0, 0];
  for (let i = 0; i < steps; i++) { const t = (i + 0.5) * dt; const rr = Math.sqrt(r * r + t * t + 2 * r * mu * t); const e = extCPU(rr - Rg, P, a, b); for (let k = 0; k < 3; k++) od[k] += e[k] * dt; }
  return od.map(v => Math.exp(-v));
}
/** radiance (relative to sun irradiance 1) for unit dir {x,y,z} and sun dir */
export function skyRadianceCPU(dir, sun, P, N = 20) {
  const h0 = ATMO.camAlt, r = Rg + h0, mu = dir.y;
  const tg = distGround(r, h0, mu); let L = tg > 0 ? tg : distTop(r, mu); L = Math.min(L, 900);
  const c = dir.x * sun.x + dir.y * sun.y + dir.z * sun.z;
  const pR = 3 / (16 * Math.PI) * (1 + c * c), g = P.g, g2 = g * g;
  const pM = 3 / (8 * Math.PI) * ((1 - g2) * (1 + c * c)) / ((2 + g2) * Math.pow(Math.max(1 + g2 - 2 * g * c, 1e-4), 1.5));
  const acc = [0, 0, 0], od = [0, 0, 0], sR = [0, 0, 0], sM = [0, 0, 0];
  let prev = 0;
  for (let i = 0; i < N; i++) {
    const f = (i + 0.5) / N, t = L * f * f, tn = L * ((i + 1) / N) ** 2, dt = tn - prev; prev = tn;
    const px = dir.x * t, py = r + dir.y * t, pz = dir.z * t, rr = Math.hypot(px, py, pz), h = rr - Rg;
    const e = extCPU(h, P, sR, sM);
    const mus = (px * sun.x + py * sun.y + pz * sun.z) / rr;
    const Ts = sunTransCPU(rr, h, mus, P, 4);
    const ss = Math.min(1, Math.max(0, (mus + 0.2) / 0.3)); const ms = 0.18 * ss * ss * (3 - 2 * ss);
    for (let k = 0; k < 3; k++) {
      const Tv = Math.exp(-(od[k] + e[k] * dt * 0.5));
      acc[k] += Tv * (Ts[k] * (sR[k] * pR + sM[k] * pM) + (sR[k] + sM[k]) * ms * (0.08 + 0.92 * Math.max(mus, 0)) / (4 * Math.PI)) * dt;
      od[k] += e[k] * dt;
    }
  }
  return acc;
}

/* ---------------- GPU: LUT + dome ---------------- */
const LUT_W = 128, LUT_H = 48;
export const LUT_SCALE = 20;   // stored ×20 for half-float precision at twilight

export function createSky(renderer, { lowTier = false } = {}) {
  const atmoU = {
    uMie: { value: 1 }, uMieH: { value: 1.2 }, uMieAbs: { value: new THREE.Vector3() }, uMieTint: { value: new THREE.Vector3(1, 1, 1) },
    uRay: { value: 1 }, uOzone: { value: 1 }, uMieG: { value: 0.8 },
  };
  const lutRT = new THREE.WebGLRenderTarget(LUT_W, LUT_H, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, stencilBuffer: false,
    magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping, generateMipmaps: false });
  lutRT.texture.name = 'skyViewLUT';
  const lutMat = new THREE.ShaderMaterial({
    uniforms: { ...atmoU, uSunDir: { value: new THREE.Vector3(0, 1, 0) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: ATMO_GLSL + /* glsl */`
      uniform vec3 uSunDir; varying vec2 vUv;
      void main(){
        float az = vUv.x * 2.0 * PI; float el = vUv.y * vUv.y * PI * 0.5;
        vec3 d = vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el));
        gl_FragColor = vec4(skyScatter(d, uSunDir) * ${LUT_SCALE.toFixed(1)}, 1.0);
      }`,
    depthTest: false, depthWrite: false,
  });
  const lutScene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), lutMat); quad.frustumCulled = false; lutScene.add(quad);
  const lutCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const domeU = {
    uLut: { value: lutRT.texture }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunI: { value: 20 },
    uSunDiscCol: { value: new THREE.Color(1, 1, 1) }, uSunDisc: { value: 1 }, uFogCol: { value: new THREE.Color(0.6, 0.7, 0.8) },
    uHorizonFog: { value: 0.3 }, uNightSky: { value: new THREE.Color(0.0004, 0.0007, 0.0016) }, uCity: { value: 0 },
    uOvercast: { value: 0 }, uOvercastCol: { value: new THREE.Color(0.5, 0.52, 0.55) }, uFlash: { value: 0 }, uFlashDir: { value: new THREE.Vector3(0, 1, 0) },
    uTime: { value: 0 },
  };
  const domeMat = new THREE.ShaderMaterial({
    uniforms: domeU,
    vertexShader: /* glsl */`varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`
      #define PI 3.14159265
      uniform sampler2D uLut; uniform vec3 uSunDir; uniform float uSunI; uniform vec3 uSunDiscCol; uniform float uSunDisc;
      uniform vec3 uFogCol; uniform float uHorizonFog; uniform vec3 uNightSky; uniform float uCity; uniform float uOvercast; uniform vec3 uOvercastCol;
      uniform float uFlash; uniform vec3 uFlashDir; uniform float uTime;
      varying vec3 vDir;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec3 d = normalize(vDir);
        float el = asin(clamp(d.y, -1.0, 1.0)); float az = atan(d.x, -d.z);
        float elc = max(el, 0.0);
        vec2 uv = vec2(az / (2.0 * PI), sqrt(elc / (PI * 0.5)));
        vec3 col = texture2D(uLut, uv).rgb * (uSunI / ${LUT_SCALE.toFixed(1)});
        float up = max(d.y, 0.0);
        // night: airglow + Hyderabad city light dome (sodium/LED mix) low on the horizon
        col += uNightSky * (0.6 + 0.4 * up);
        col += vec3(1.0, 0.55, 0.28) * uCity * pow(1.0 - up, 6.0);
        // overcast: the cloud deck hides the gradient; keep a soft lighter band at the horizon
        col = mix(col, uOvercastCol * (0.85 + 0.25 * pow(1.0 - up, 3.0)), uOvercast);
        // sun disc (0.53°, limb darkened) — hidden by the cloud layer drawn after
        float cs = dot(d, uSunDir); float ang = acos(clamp(cs, -1.0, 1.0));
        float r = ang / 0.0050;
        if (r < 1.0) { float mu = sqrt(1.0 - r * r); col += uSunDiscCol * uSunDisc * (0.4 + 0.6 * mu) * smoothstep(1.0, 0.85, r); }
        col += uSunDiscCol * uSunDisc * 0.004 * exp(-ang * 40.0) * (1.0 - uOvercast);
        // lightning lighting the sky from inside the clouds
        col += vec3(0.75, 0.8, 1.0) * uFlash * (0.25 + 0.75 * pow(max(dot(d, uFlashDir), 0.0), 3.0));
        // horizon: blend into fog colour (no seam with geometry fog), below horizon = fog
        float hz = exp(-up * mix(14.0, 4.0, uHorizonFog)) * uHorizonFog;
        col = mix(col, uFogCol, clamp(hz, 0.0, 1.0));
        col = mix(col, uFogCol, smoothstep(0.0, -0.04, d.y));
        // dither against banding (pre tone-map, scaled to the value)
        float n = hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5;
        col *= 1.0 + n * 0.012; col += n * 0.0004;
        gl_FragColor = vec4(max(col, 0.0), 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), domeMat);
  dome.name = 'skyDome'; dome.frustumCulled = false; dome.renderOrder = -1000; dome.scale.setScalar(1900);

  let lastSun = new THREE.Vector3(9, 9, 9), lastKey = '';
  const sky = {
    dome, domeMat, lutRT, atmoU, domeU, params: atmoParams(),
    /** apply atmosphere params; re-render the LUT only when something changed */
    update(sunDir, state, force = false) {
      const P = atmoParams(state); sky.params = P;
      const key = [P.mie, P.mieH, P.g, P.mieAbs[2]].map(v => v.toFixed(3)).join('|');
      if (!force && key === lastKey && lastSun.dot(sunDir) > 0.99996) return false;   // < ~0.5°
      lastKey = key; lastSun.copy(sunDir);
      atmoU.uMie.value = P.mie; atmoU.uMieH.value = P.mieH; atmoU.uMieAbs.value.fromArray(P.mieAbs); atmoU.uMieTint.value.fromArray(P.mieTint); atmoU.uMieG.value = P.g;
      lutMat.uniforms.uSunDir.value.copy(sunDir);
      const prev = renderer.getRenderTarget(), xr = renderer.xr.enabled; renderer.xr.enabled = false;
      renderer.setRenderTarget(lutRT); renderer.render(lutScene, lutCam); renderer.setRenderTarget(prev); renderer.xr.enabled = xr;
      return true;
    },
    /** debug/test: read the LUT radiance (unscaled, relative to sun 1) for a direction */
    readLUT(dir) {
      const el = Math.asin(Math.max(-1, Math.min(1, dir.y))), az = Math.atan2(dir.x, -dir.z);
      const u = ((az / (2 * Math.PI)) % 1 + 1) % 1, v = Math.sqrt(Math.max(el, 0) / (Math.PI / 2));
      const x = Math.min(LUT_W - 1, Math.floor(u * LUT_W)), y = Math.min(LUT_H - 1, Math.floor(v * LUT_H));
      const buf = new Uint16Array(4); renderer.readRenderTargetPixels(lutRT, x, y, 1, 1, buf);
      return [0, 1, 2].map(i => THREE.DataUtils.fromHalfFloat(buf[i]) / LUT_SCALE);
    },
    dispose() { lutRT.dispose(); lutMat.dispose(); domeMat.dispose(); dome.geometry.dispose(); quad.geometry.dispose(); },
  };
  return sky;
}
