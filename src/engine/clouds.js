/* Clouds (WS1.3).
   All tiers: a layered 2D cloud deck (cumulus / stratus / cumulonimbus blend
   at ~1.6 km plus a cirrus veil at ~8 km) projected on a curved plane, with
   fake lighting: a second density tap toward the sun gives bright sun-facing
   edges and darker, thicker bases; a Henyey–Greenstein forward lobe gives
   silver linings; wind advection; aerial-perspective fade to the horizon.
   High/Ultra ('volumetric' tier): the low deck is ray-marched through a
   1.2–3.4 km slab (16 view steps × 3 light steps, Beer–powder, dual-lobe HG,
   blue-noise-ish jitter). Shader errors or tier fallbacks use the 2D path.
   Cloud shadows: a 128² coverage map around the camera (cloudShadow.texture)
   that other materials can sample (see docs/WEATHER_SYSTEM.md). The rainbow
   (42° from the antisolar point) is drawn here, on top of the clouds. */
import * as THREE from 'three';

const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p * vec2(233.34, 851.73)); p += dot(p, p + 23.45); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p, int oct){ float a = 0.5, s = 0.0, n = 0.0; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 6; i++){ if (i >= oct) break; s += a * vn(p); n += a; p = m * p; a *= 0.5; } return s / n; }
uniform float uCover; uniform float uCu; uniform float uSt; uniform float uCb; uniform vec2 uWindOff;
/* cloud density 0..1 at a world xz position (m) for the low deck */
float deckDensity(vec2 xz, int oct){
  vec2 p = (xz + uWindOff) / 2200.0;
  float base = fbm(p, oct);
  float puff = 1.0 - abs(vn(p * 3.1 + 7.0) * 2.0 - 1.0);              // billowy cumulus detail
  float cu = base * 0.78 + puff * 0.22;
  float st = fbm(p * vec2(0.45, 1.1) + 3.0, 3) * 0.7 + base * 0.3;      // flatter, larger stratus
  float n = mix(cu, st, uSt / max(uCu + uSt, 0.001));
  float cov = clamp(uCover, 0.0, 1.0);
  float lo = 1.0 - cov * 1.05 - 0.02, soft = mix(0.16, 0.34, uSt);
  return smoothstep(lo, lo + soft, n) * mix(1.0, 1.25, uCb);
}`;

export function createClouds(renderer, { volumetric = false, lowTier = false } = {}) {
  const U = {
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uSunI: { value: 3 },
    uAmb: { value: new THREE.Color(0.5, 0.6, 0.75) }, uHorizon: { value: new THREE.Color(0.7, 0.75, 0.8) }, uFogDist: { value: 30000 },
    uCover: { value: 0.2 }, uCu: { value: 1 }, uSt: { value: 0 }, uCb: { value: 0 }, uCi: { value: 0.3 }, uWindOff: { value: new THREE.Vector2() }, uCiOff: { value: new THREE.Vector2() },
    uMoonDir: { value: new THREE.Vector3(0, 1, 0) }, uMoonI: { value: 0 }, uCity: { value: 0 },
    uFlash: { value: 0 }, uFlashDir: { value: new THREE.Vector3(0, 1, 0) },
    uRainbow: { value: 0 }, uTime: { value: 0 }, uNight: { value: 0 },
  };
  const OCT = lowTier ? 4 : 5;
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    defines: { VOLUMETRIC: volumetric ? 1 : 0, OCT },
    vertexShader: /* glsl */`varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`
      #define PI 3.14159265
      uniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uSunI; uniform vec3 uAmb; uniform vec3 uHorizon; uniform float uFogDist;
      uniform float uCi; uniform vec2 uCiOff; uniform vec3 uMoonDir; uniform float uMoonI; uniform float uCity;
      uniform float uFlash; uniform vec3 uFlashDir; uniform float uRainbow; uniform float uTime; uniform float uNight;
      varying vec3 vDir;
      ${NOISE}
      float hg(float c, float g){ float g2 = g * g; return (1.0 - g2) / (4.0 * PI * pow(max(1.0 + g2 - 2.0 * g * c, 1e-4), 1.5)); }
      vec3 rainbow(vec3 d){
        vec3 anti = -uSunDir; float a = acos(clamp(dot(d, anti), -1.0, 1.0)) * 57.2958;
        // primary 40.5°(violet)–42.3°(red); secondary 50–53° reversed and fainter; Alexander's dark band between
        float t = (a - 40.4) / 2.2; vec3 c1 = clamp(vec3(abs(t * 6.0 - 3.0) - 1.0, 2.0 - abs(t * 6.0 - 4.0), 2.0 - abs(t * 6.0 - 2.0)), 0.0, 1.0);
        float m1 = smoothstep(0.0, 0.15, t) * smoothstep(1.0, 0.85, t);
        float t2 = (53.2 - a) / 3.0; vec3 c2 = clamp(vec3(abs(t2 * 6.0 - 3.0) - 1.0, 2.0 - abs(t2 * 6.0 - 4.0), 2.0 - abs(t2 * 6.0 - 2.0)), 0.0, 1.0);
        float m2 = smoothstep(0.0, 0.2, t2) * smoothstep(1.0, 0.8, t2) * 0.35;
        float inside = smoothstep(40.5, 30.0, a) * 0.06;                  // brighter sky inside the bow
        return (c1 * m1 + c2 * m2 + inside) * smoothstep(-0.01, 0.06, d.y);
      }
      void main(){
        vec3 d = normalize(vDir);
        vec3 outc = vec3(0.0); float alpha = 0.0;
        if (d.y > 0.0) {
          float cs = dot(d, uSunDir);
          float lightAmt = uSunI * max(smoothstep(-0.06, 0.08, uSunDir.y), 0.0);
          // ----- cirrus veil (8 km), streaky -----
          float tc = 8000.0 / (d.y + 0.05);
          vec2 pc = (d.xz * tc + uCiOff) / 9000.0;
          float ci = fbm(pc * vec2(1.0, 4.0) + vn(pc * 2.0) * 0.6, 4);
          float ciA = smoothstep(0.55, 0.95, ci) * uCi * 0.55 * (1.0 - uSt * 0.8);
          vec3 ciCol = uSunCol * lightAmt * (0.08 + 0.35 * hg(cs, 0.6)) + uAmb * 0.9 + vec3(1.0, 0.6, 0.35) * uCity * 0.3;
          outc = ciCol * ciA; alpha = ciA;
          // ----- low deck -----
          float H = 1600.0; float t = H / (d.y + 0.035);
          vec2 xz = d.xz * t;
          float dens, lit;
#if VOLUMETRIC
          { // ray-march the slab 1.2–3.4 km
            float t0 = 1200.0 / (d.y + 0.035), t1 = min(3400.0 / (d.y + 0.035), t0 + 9000.0);
            float stepL = (t1 - t0) / 16.0; float jit = h21(gl_FragCoord.xy + fract(uTime) * 17.0);
            float T = 1.0; vec3 L = vec3(0.0); float powderAcc = 0.0;
            for (int i = 0; i < 16; i++) {
              float tt = t0 + (float(i) + jit) * stepL; vec3 p = d * tt; float hf = (p.y - 1200.0) / 2200.0;
              float cov = deckDensity(p.xz, OCT);
              float prof = mix(smoothstep(0.0, 0.12, hf) * smoothstep(0.75, 0.25, hf), smoothstep(0.0, 0.05, hf) * smoothstep(0.35, 0.15, hf), uSt);
              prof = mix(prof, smoothstep(0.0, 0.05, hf) * smoothstep(1.0, 0.8, hf), uCb);
              float de = max(cov - (1.0 - prof) * 0.85, 0.0) * 2.2;
              if (de < 0.004) continue;
              float od = 0.0; vec3 q = p;
              for (int j = 0; j < 3; j++) { q += uSunDir * 180.0; float hq = (q.y - 1200.0) / 2200.0; od += max(deckDensity(q.xz, 3) - (1.0 - clamp(prof, 0.0, 1.0)) * 0.85, 0.0) * 2.2 * (hq < 1.0 ? 1.0 : 0.0); }
              float beer = exp(-od * 1.6), powder = 1.0 - exp(-de * 4.0);
              float ph = mix(hg(cs, 0.65), hg(cs, -0.2), 0.35);
              vec3 sc = uSunCol * lightAmt * beer * powder * ph * 6.0 * (1.0 - uCb * 0.6) + uAmb * (0.45 + 0.55 * hf) * (1.0 - uCb * 0.55);
              float a = 1.0 - exp(-de * stepL / 180.0);
              L += T * a * sc; T *= 1.0 - a;
              if (T < 0.03) break;
            }
            dens = 1.0 - T; lit = 1.0;
            vec3 col = L / max(dens, 1e-3);
            col += vec3(1.0, 0.55, 0.3) * uCity * 0.25 * dens + vec3(0.6, 0.65, 0.8) * uMoonI * 0.08;
            col += vec3(0.8, 0.85, 1.0) * uFlash * 1.6 * (0.3 + 0.7 * pow(max(dot(d, uFlashDir), 0.0), 4.0));
            float fade = exp(-t / uFogDist);
            col = mix(uHorizon, col, fade); dens *= smoothstep(0.0, 0.08, d.y);
            outc = col * dens + outc * (1.0 - dens); alpha = dens + alpha * (1.0 - dens);
          }
#else
          dens = deckDensity(xz, OCT);
          if (dens > 0.002) {
            // light tap toward the sun: less cloud there = lit edge
            vec2 toSun = normalize(uSunDir.xz + vec2(1e-4)) * 380.0;
            float dl = deckDensity(xz + toSun, 3);
            float thick = dens;
            lit = clamp(1.0 - (dl - dens * 0.55) * 1.6, 0.0, 1.0);
            float beer = exp(-thick * mix(1.8, 3.2, uSt + uCb));
            float ph = mix(hg(cs, 0.6), hg(cs, -0.15), 0.4) * 4.0 * PI;
            vec3 sunPart = uSunCol * lightAmt * (lit * 0.55 + 0.25) * (0.35 + 0.65 * beer) * (0.6 + 0.6 * ph) * (1.0 - uCb * 0.75) * (1.0 - uSt * 0.55);
            vec3 base = uAmb * mix(1.05, 0.55, thick) * (1.0 - uCb * 0.6);
            vec3 col = base + sunPart * 0.42;
            // silver lining: thin edges glowing near the sun
            col += uSunCol * lightAmt * pow(max(cs, 0.0), 12.0) * (1.0 - smoothstep(0.1, 0.6, dens)) * 0.9;
            col += vec3(1.0, 0.55, 0.3) * uCity * 0.22 * (0.5 + thick) + vec3(0.6, 0.65, 0.8) * uMoonI * 0.06 * (lit + 0.3);
            col += vec3(0.8, 0.85, 1.0) * uFlash * 1.6 * (0.3 + 0.7 * pow(max(dot(d, uFlashDir), 0.0), 4.0)) * thick;
            float fade = exp(-t / uFogDist);
            col = mix(uHorizon, col, fade);
            float a = clamp(dens * 1.35, 0.0, 1.0) * smoothstep(0.0, 0.07, d.y);
            outc = col * a + outc * (1.0 - a); alpha = a + alpha * (1.0 - a);
          }
#endif
        }
        // rainbow sits in the rain in front of the clouds
        vec3 rb = uRainbow > 0.001 ? rainbow(d) * uRainbow * uSunI * 0.06 : vec3(0.0);
        gl_FragColor = vec4(outc + rb, alpha);
      }`,
    side: THREE.BackSide, transparent: true, depthWrite: false, depthTest: true, fog: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.52), mat);
  dome.name = 'cloudDome'; dome.frustumCulled = false; dome.renderOrder = -900; dome.scale.setScalar(1800);

  /* ---- cloud shadow map: coverage around the camera, 128², ~2.4 km square ---- */
  const SH = 128, SPAN = 2400;
  const shadowRT = new THREE.WebGLRenderTarget(SH, SH, { depthBuffer: false, stencilBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  shadowRT.texture.name = 'cloudShadow';
  const shU = { uCover: U.uCover, uCu: U.uCu, uSt: U.uSt, uCb: U.uCb, uWindOff: U.uWindOff, uCenter: { value: new THREE.Vector2() }, uSunDir: U.uSunDir };
  const shMat = new THREE.ShaderMaterial({
    uniforms: shU,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: NOISE + /* glsl */`
      uniform vec2 uCenter; uniform vec3 uSunDir; varying vec2 vUv;
      void main(){
        vec2 xz = uCenter + (vUv - 0.5) * ${SPAN.toFixed(1)};
        vec3 s = normalize(vec3(uSunDir.x, max(uSunDir.y, 0.12), uSunDir.z));
        xz += s.xz / s.y * 1600.0;                                 // project along the sun ray to the deck
        float d = deckDensity(xz, 3);
        gl_FragColor = vec4(vec3(1.0 - clamp(d * 1.3, 0.0, 1.0) * 0.85), 1.0);
      }`,
    depthTest: false, depthWrite: false,
  });
  const shScene = new THREE.Scene(); const shQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shMat); shQuad.frustumCulled = false; shScene.add(shQuad);
  const shCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  /* uniforms other materials can share: lightFactor = texture2D(uCloudShadow, (worldXZ - uCloudShadowXform.xy) / uCloudShadowXform.z + 0.5).r */
  const cloudShadow = {
    texture: shadowRT.texture,
    uniforms: { uCloudShadow: { value: shadowRT.texture }, uCloudShadowXform: { value: new THREE.Vector4(0, 0, SPAN, 1) } },
    glsl: 'uniform sampler2D uCloudShadow; uniform vec4 uCloudShadowXform;\nfloat cloudShadowAt(vec3 wp){ vec2 uv = (wp.xz - uCloudShadowXform.xy) / uCloudShadowXform.z + 0.5; return mix(1.0, texture2D(uCloudShadow, uv).r, uCloudShadowXform.w); }',
  };
  function renderShadow(cx, cz) {
    // snap to a texel so the pattern does not swim as the camera moves
    const texel = SPAN / SH; cx = Math.round(cx / texel) * texel; cz = Math.round(cz / texel) * texel;
    shU.uCenter.value.set(cx, cz); cloudShadow.uniforms.uCloudShadowXform.value.set(cx, cz, SPAN, 1);
    const prev = renderer.getRenderTarget(); renderer.setRenderTarget(shadowRT); renderer.render(shScene, shCam); renderer.setRenderTarget(prev);
  }
  return {
    dome, mat, U, cloudShadow, renderShadow, volumetric,
    dispose() { mat.dispose(); dome.geometry.dispose(); shadowRT.dispose(); shMat.dispose(); shQuad.geometry.dispose(); },
  };
}

/* CPU twin of the coverage (statistical, for dimming the sun light at the camera): fraction of sky blocked toward the sun */
export function sunOcclusion(cover, st, cb, phase) {
  // fair-weather cumulus: the sun is intermittently hidden; stratus/cb: mostly hidden
  const solid = Math.min(1, st * cover * 0.95 + cb * 0.9);
  const patch = cover * (1 - st) * (0.5 + 0.5 * Math.sin(phase)) * 0.75;
  return Math.min(0.95, Math.max(solid, patch));
}
