/* Precipitation and airborne particles (WS1.5).
   - Rain: GPU-instanced streak quads in a world-anchored box that wraps around
     the camera (no CPU work per drop). Fall speed ~9 m/s, slanted by the wind
     (uWind), motion-stretched along the velocity, lit by the sky/sun/lamps.
     instanceCount = tier.rain × intensity, so it is 0 when it is not raining.
   - Splashes: instanced rings + spray on the ground around the camera.
   - Rain curtain: a faint scrolling streak cylinder far out (reads as sheets
     of rain in the distance, on top of the heavier fog).
   - Dust motes: points drifting with the wind in dust / windy weather. */
import * as THREE from 'three';

export function createPrecip(rng, { maxRain = 20000, U }) {
  const group = new THREE.Group(); group.name = 'precip';
  const BOX = new THREE.Vector3(44, 26, 44);
  // ---------- rain streaks ----------
  const quad = new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]);
  const rg = new THREE.InstancedBufferGeometry();
  rg.setAttribute('position', new THREE.BufferAttribute(quad, 3));
  rg.setIndex([0, 1, 2, 0, 2, 3]);
  const seeds = new Float32Array(maxRain * 4);
  for (let i = 0; i < maxRain * 4; i++) seeds[i] = rng();
  rg.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
  rg.instanceCount = 0;
  const rU = {
    uTime: U.uTime, uWind: U.uWind, uBox: { value: BOX }, uFloor: { value: 0 }, uCol: { value: new THREE.Color(0.6, 0.65, 0.7) }, uAlpha: { value: 0.3 },
    uFlash: { value: 0 },
  };
  const rMat = new THREE.ShaderMaterial({
    uniforms: rU,
    vertexShader: /* glsl */`
      attribute vec4 seed; uniform float uTime; uniform vec2 uWind; uniform vec3 uBox; uniform float uFloor; varying float vA; varying float vX;
      void main(){
        float sp = 8.0 + seed.w * 3.0;
        vec3 vel = vec3(uWind.x * 0.9, -sp, uWind.y * 0.9);
        vec3 o = seed.xyz * uBox + vel * uTime;
        vec3 base = vec3(cameraPosition.x - uBox.x * 0.5, max(uFloor, cameraPosition.y - uBox.y * 0.45), cameraPosition.z - uBox.z * 0.5);
        vec3 p = base + mod(o - base, uBox);                          // world-anchored, wraps around the camera
        float len = clamp(length(vel) * 0.045, 0.25, 0.9);            // motion stretch (~45 ms exposure)
        vec3 dir = normalize(vel);
        vec3 toCam = normalize(cameraPosition - p);
        vec3 side = normalize(cross(dir, toCam));
        float w = 0.009 + 0.006 * seed.y;
        vec3 wp = p + side * position.x * w * (1.0 + distance(cameraPosition, p) * 0.04) - dir * position.y * len;
        float d = distance(cameraPosition, p);
        vA = smoothstep(0.4, 1.6, d) * smoothstep(uBox.x * 0.5, uBox.x * 0.32, d) * step(uFloor, wp.y);
        vX = position.x;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uCol; uniform float uAlpha; uniform float uFlash; varying float vA; varying float vX;
      void main(){ float e = 1.0 - abs(vX) * 2.0; gl_FragColor = vec4(uCol + uFlash * vec3(1.5), vA * uAlpha * e); }`,
    transparent: true, depthWrite: false, fog: false,
  });
  const rain = new THREE.Mesh(rg, rMat); rain.frustumCulled = false; rain.name = 'rain'; rain.renderOrder = 10;
  group.add(rain);

  // ---------- splashes ----------
  const MAXS = Math.min(3000, Math.round(maxRain / 10));
  const sg = new THREE.InstancedBufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3));
  sg.setIndex([0, 2, 1, 0, 3, 2]);
  const ss = new Float32Array(MAXS * 3); for (let i = 0; i < ss.length; i++) ss[i] = rng();
  sg.setAttribute('seed', new THREE.InstancedBufferAttribute(ss, 3));
  sg.instanceCount = 0;
  const sU = { uTime: U.uTime, uFloor: rU.uFloor, uCol: rU.uCol, uAlpha: { value: 0.5 } };
  const sMat = new THREE.ShaderMaterial({
    uniforms: sU,
    vertexShader: /* glsl */`
      attribute vec3 seed; uniform float uTime; uniform float uFloor; varying vec2 vQ; varying float vK; varying float vA;
      void main(){
        float per = 0.45 + seed.z * 0.3; float cyc = uTime / per + seed.z * 13.0; float k = fract(cyc); float id = floor(cyc);
        vec2 r = fract(vec2(sin(id * 12.9898 + seed.x * 78.2) * 43758.5, sin(id * 39.346 + seed.y * 11.1) * 24634.6));
        float R = 16.0; vec2 xz = cameraPosition.xz + (r - 0.5) * 2.0 * R;
        float sz = 0.03 + 0.13 * k;
        vec3 wp = vec3(xz.x + position.x * sz, uFloor + 0.015, xz.y + position.z * sz);
        vQ = position.xz; vK = k; vA = smoothstep(R, R * 0.6, distance(xz, cameraPosition.xz));
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uCol; uniform float uAlpha; varying vec2 vQ; varying float vK; varying float vA;
      void main(){ float r = length(vQ); float ring = smoothstep(0.7, 0.85, r) * smoothstep(1.0, 0.88, r); float dot0 = smoothstep(0.35, 0.0, r) * (1.0 - smoothstep(0.0, 0.25, vK));
        float a = (ring + dot0) * (1.0 - vK) * vA * uAlpha; if (a < 0.003) discard; gl_FragColor = vec4(uCol * 1.3, a); }`,
    transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const splash = new THREE.Mesh(sg, sMat); splash.frustumCulled = false; splash.name = 'rainSplash'; splash.renderOrder = 9;
  group.add(splash);

  // ---------- distant rain curtain ----------
  const cU = { uTime: U.uTime, uWind: U.uWind, uCol: { value: new THREE.Color(0.5, 0.55, 0.6) }, uA: { value: 0 } };
  const cMat = new THREE.ShaderMaterial({
    uniforms: cU,
    vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`
      uniform float uTime; uniform vec2 uWind; uniform vec3 uCol; uniform float uA; varying vec2 vUv; varying vec3 vW;
      float h(float x){ return fract(sin(x * 91.17) * 4375.5); }
      void main(){
        float x = vUv.x * 900.0 + vUv.y * 40.0 * length(uWind) * 0.08;
        float col = floor(x); float f = fract(x);
        float s = h(col); float y = fract(vUv.y * (2.0 + s) + uTime * (0.9 + s * 0.6) + s * 7.0);
        float streak = smoothstep(0.5, 0.0, abs(f - 0.5)) * smoothstep(0.0, 0.35, y) * smoothstep(1.0, 0.6, y) * step(0.35, s);
        float sheet = 0.55 + 0.45 * sin(vUv.x * 40.0 + uTime * 0.6 + sin(vUv.x * 13.0) * 2.0);
        float a = (0.35 * sheet + streak * 0.5) * uA * smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.6, vUv.y);
        gl_FragColor = vec4(uCol, a);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
  });
  const curtain = new THREE.Mesh(new THREE.CylinderGeometry(150, 150, 120, 48, 1, true), cMat);
  curtain.name = 'rainCurtain'; curtain.frustumCulled = false; curtain.renderOrder = 8; curtain.visible = false;
  group.add(curtain);

  // ---------- dust motes ----------
  const ND = 1800, dp = new Float32Array(ND * 3), dsd = new Float32Array(ND);
  for (let i = 0; i < ND; i++) { dp[i * 3] = rng(); dp[i * 3 + 1] = rng(); dp[i * 3 + 2] = rng(); dsd[i] = rng(); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('sd', new THREE.BufferAttribute(dsd, 1));
  const dU = { uTime: U.uTime, uWind: U.uWind, uCol: { value: new THREE.Color(0.8, 0.62, 0.4) }, uA: { value: 0 }, uFloor: rU.uFloor, uPx: { value: 1 } };
  const dMat = new THREE.ShaderMaterial({
    uniforms: dU,
    vertexShader: /* glsl */`
      attribute float sd; uniform float uTime; uniform vec2 uWind; uniform float uFloor; uniform float uPx; varying float vA;
      void main(){
        vec3 B = vec3(30.0, 8.0, 30.0);
        vec3 o = position * B + vec3(uWind.x, 0.15 * sin(uTime * 0.7 + sd * 30.0), uWind.y) * uTime * (0.7 + sd * 0.5) + vec3(sin(uTime * 0.9 + sd * 20.0), 0.0, cos(uTime * 1.1 + sd * 17.0)) * 0.6;
        vec3 base = vec3(cameraPosition.x - B.x * 0.5, uFloor, cameraPosition.z - B.z * 0.5);
        vec3 p = base + mod(o - base, B);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float d = -mv.z; vA = smoothstep(0.5, 2.0, d) * smoothstep(15.0, 9.0, d) * (1.0 - p.y / (uFloor + B.y) * 0.5);
        gl_PointSize = clamp((2.0 + 6.0 * sd) / max(d, 0.5) * 6.0 * uPx, 1.0, 14.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: 'uniform vec3 uCol; uniform float uA; varying float vA; void main(){ vec2 q = gl_PointCoord - 0.5; float a = smoothstep(0.25, 0.0, dot(q, q)) * vA * uA; if (a < 0.004) discard; gl_FragColor = vec4(uCol, a); }',
    transparent: true, depthWrite: false, fog: false,
  });
  const dust = new THREE.Points(dg, dMat); dust.frustumCulled = false; dust.name = 'dustMotes'; dust.renderOrder = 11; dust.visible = false;
  group.add(dust);

  return {
    group, rain, splash, curtain, dust, maxRain,
    get rainCount() { return rain.visible ? rg.instanceCount : 0; },
    update({ rain: r, camPos, floorY, rainCol, dustAmt, dustCol, flash, pxRatio, fogCol }) {
      const n = Math.round(maxRain * Math.min(1, r * 1.1));
      rg.instanceCount = r > 0.01 ? n : 0; rain.visible = rg.instanceCount > 0;
      rU.uFloor.value = floorY; rU.uCol.value.copy(rainCol); rU.uAlpha.value = 0.18 + 0.22 * r; rU.uFlash.value = flash;
      sg.instanceCount = r > 0.05 ? Math.round(MAXS * Math.min(1, r)) : 0; splash.visible = sg.instanceCount > 0;
      sU.uAlpha.value = 0.35 + 0.3 * r;
      curtain.visible = r > 0.15; cU.uA.value = Math.max(0, r - 0.15) * 0.5; cU.uCol.value.copy(fogCol);
      curtain.position.set(camPos.x, floorY + 55, camPos.z);
      dust.visible = dustAmt > 0.05; dU.uA.value = Math.min(1, dustAmt) * 0.55; dU.uCol.value.copy(dustCol); dU.uPx.value = pxRatio;
    },
    dispose() { rg.dispose(); rMat.dispose(); sg.dispose(); sMat.dispose(); curtain.geometry.dispose(); cMat.dispose(); dg.dispose(); dMat.dispose(); },
  };
}
