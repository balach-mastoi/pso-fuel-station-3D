/* Stars, Milky Way, planets and shooting stars (WS1.4).
   Everything lives in an equatorial frame (x → RA 0h, y → RA 6h, z → north
   celestial pole) and the group's matrix is set every frame from
   solar.equatorialBasis(LST) — so the sky turns about the pole, which stands
   at an altitude equal to the latitude (25.4°) due north. Seeded. */
import * as THREE from 'three';

const EQ2GAL = [-0.0548755604, -0.8734370902, -0.4838350155, 0.4941094279, -0.4448296300, 0.7469822445, -0.8676661490, -0.1980763734, 0.4559837762];

export function createStars(rng, { count = 3000 } = {}) {
  const group = new THREE.Group(); group.name = 'starDome'; group.matrixAutoUpdate = false; group.renderOrder = -980;
  const R = 1500;
  // ---- star field ----
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), mag = new Float32Array(count * 2);
  const mMin = -1.4, mMax = 6.3, k = 0.46;
  const cA = Math.pow(10, k * mMin), cB = Math.pow(10, k * mMax);
  const spectral = [ // [B–V weight, colour] O/B, A, F, G, K, M
    [0.04, [0.62, 0.72, 1.0]], [0.18, [0.8, 0.86, 1.0]], [0.2, [1.0, 0.98, 0.95]], [0.2, [1.0, 0.93, 0.8]], [0.26, [1.0, 0.8, 0.58]], [0.12, [1.0, 0.65, 0.45]],
  ];
  const planets = [[60, -2.3, [1.0, 0.95, 0.85]], [112, 0.4, [1.0, 0.6, 0.4]], [300, 0.7, [1.0, 0.93, 0.75]]];   // Jupiter-, Mars-, Saturn-like on the ecliptic
  const eps = 23.44 * Math.PI / 180;
  for (let i = 0; i < count; i++) {
    let ra, dec, m, c;
    if (i < planets.length) {
      const [lon, pm, pc] = planets[i]; const l = lon * Math.PI / 180;
      ra = Math.atan2(Math.sin(l) * Math.cos(eps), Math.cos(l)); dec = Math.asin(Math.sin(eps) * Math.sin(l)); m = pm; c = pc;
      mag[i * 2 + 1] = 0;                       // planets don't twinkle
    } else {
      m = Math.log10(rng() * (cB - cA) + cA) / k;
      // 35 % of faint stars concentrate toward the galactic plane
      for (let tries = 0; tries < 6; tries++) {
        ra = rng() * Math.PI * 2; dec = Math.asin(rng() * 2 - 1);
        if (m < 4 || rng() > 0.35) break;
        const e = [Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)];
        const gz = EQ2GAL[6] * e[0] + EQ2GAL[7] * e[1] + EQ2GAL[8] * e[2];
        if (Math.abs(gz) < 0.25) break;
      }
      let u = rng(), s = spectral[0];
      for (const sp of spectral) { s = sp; u -= sp[0]; if (u < 0) break; }
      c = s[1]; mag[i * 2 + 1] = 0.6 + rng() * 0.8;
    }
    pos[i * 3] = Math.cos(dec) * Math.cos(ra) * R; pos[i * 3 + 1] = Math.cos(dec) * Math.sin(ra) * R; pos[i * 3 + 2] = Math.sin(dec) * R;
    col.set(c, i * 3);
    mag[i * 2] = m;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('mag', new THREE.BufferAttribute(mag, 2));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), R * 2);
  const U = { uVis: { value: 0 }, uTime: { value: 0 }, uPx: { value: 1 }, uLimit: { value: 6.3 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: /* glsl */`
      attribute vec2 mag; varying vec3 vCol; varying float vB; uniform float uVis; uniform float uTime; uniform float uPx; uniform float uLimit;
      void main(){
        vec3 wd = normalize((modelMatrix * vec4(position, 0.0)).xyz);
        float alt = wd.y;
        float b = pow(10.0, -0.4 * (mag.x - 1.0));                 // 1st magnitude = 1
        b *= smoothstep(uLimit + 0.5, uLimit - 0.5, mag.x);           // haze / twilight limiting magnitude
        float ext = smoothstep(-0.02, 0.25, alt);                     // extinction near the horizon
        float tw = 1.0 + mag.y * (0.12 + 0.55 * (1.0 - smoothstep(0.0, 0.6, alt))) * sin(uTime * (7.0 + mag.y * 9.0) + position.x * 0.13 + position.y * 0.07);
        vB = b * ext * tw * uVis; vCol = color;
        gl_PointSize = clamp((1.3 + 1.6 * sqrt(min(b, 9.0))) * uPx, 1.0, 9.0);
        vec4 p = projectionMatrix * viewMatrix * vec4(cameraPosition + wd * 1500.0, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vCol; varying float vB;
      void main(){ vec2 q = gl_PointCoord - 0.5; float a = exp(-dot(q, q) * 22.0); gl_FragColor = vec4(vCol * vB * a * 1.6, 0.0); }`,
    vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  });
  const points = new THREE.Points(geo, mat); points.frustumCulled = false; points.renderOrder = -980;
  group.add(points);

  // ---- Milky Way: a band around the galactic equator with bulge and dust lanes ----
  const mwU = { uVis: { value: 0 }, uEq2Gal: { value: new THREE.Matrix3().set(...EQ2GAL) } };
  const mwMat = new THREE.ShaderMaterial({
    uniforms: mwU,
    vertexShader: /* glsl */`varying vec3 vE; varying float vAlt; void main(){ vE = position; vec3 wd = normalize((modelMatrix * vec4(position, 0.0)).xyz); vAlt = wd.y;
      vec4 p = projectionMatrix * viewMatrix * vec4(cameraPosition + wd * 1450.0, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`
      uniform float uVis; uniform mat3 uEq2Gal; varying vec3 vE; varying float vAlt;
      float h31(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
      float fb(vec3 p){ return n3(p) * 0.5 + n3(p * 2.1) * 0.27 + n3(p * 4.3) * 0.15 + n3(p * 8.9) * 0.08; }
      void main(){
        if (uVis < 0.01 || vAlt < -0.05) discard;
        vec3 g = uEq2Gal * normalize(vE);                 // galactic frame (z = north galactic pole)
        float b = asin(clamp(g.z, -1.0, 1.0)); float l = atan(g.y, g.x);
        float band = exp(-b * b / 0.022) ;
        float bulge = exp(-(l * l) / 0.35 - b * b / 0.05) * 1.4;
        float clumps = fb(g * 9.0);
        float dust = smoothstep(0.42, 0.7, fb(g * 14.0 + 3.0)) * exp(-b * b / 0.004) * 0.85;
        float I = (band * (0.5 + 0.8 * clumps) + bulge * (0.6 + 0.6 * clumps)) * (1.0 - dust);
        vec3 c = mix(vec3(0.75, 0.82, 1.0), vec3(1.0, 0.88, 0.72), clamp(bulge, 0.0, 1.0));
        float ext = smoothstep(-0.02, 0.35, vAlt);
        gl_FragColor = vec4(c * I * 0.014 * uVis * ext, 0.0);
      }`,
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  });
  const mw = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), mwMat); mw.frustumCulled = false; mw.renderOrder = -985;
  group.add(mw);

  // ---- shooting star: one reusable streak in world space ----
  const ssGeo = new THREE.BufferGeometry();
  ssGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
  ssGeo.setAttribute('t', new THREE.BufferAttribute(new Float32Array([0, 1]), 1));
  const ssU = { uA: { value: 0 } };
  const ssMat = new THREE.ShaderMaterial({
    uniforms: ssU,
    vertexShader: 'attribute float t; varying float vT; void main(){ vT = t; vec4 p = projectionMatrix * viewMatrix * vec4(cameraPosition + normalize(position) * 1400.0, 1.0); gl_Position = p.xyww; }',
    fragmentShader: 'uniform float uA; varying float vT; void main(){ gl_FragColor = vec4(vec3(0.9, 0.95, 1.0) * uA * vT * 3.0, 0.0); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  });
  const streak = new THREE.LineSegments(ssGeo, ssMat); streak.frustumCulled = false; streak.renderOrder = -975; streak.visible = false;
  let ssNext = 8 + rng() * 20, ssT = -1; const ssA = new THREE.Vector3(), ssB = new THREE.Vector3(), head = new THREE.Vector3(), tail = new THREE.Vector3();

  const basis = new THREE.Matrix4();
  return {
    group, streak, U, mwU,
    /** colBasis: equatorialBasis(LST) column-major 9 numbers */
    update(dt, t, colBasis, vis, limitMag, pxRatio) {
      const b = colBasis;
      basis.set(b[0], b[3], b[6], 0, b[1], b[4], b[7], 0, b[2], b[5], b[8], 0, 0, 0, 0, 1);
      group.matrix.copy(basis); group.matrixWorldNeedsUpdate = true;
      U.uVis.value = vis; U.uTime.value = t; U.uLimit.value = limitMag; U.uPx.value = pxRatio;
      mwU.uVis.value = Math.max(0, vis * (limitMag - 4.2) / 2);
      group.visible = vis > 0.003;
      // shooting stars (rare, only with a dark sky)
      if (vis > 0.5) {
        if (ssT < 0) { ssNext -= dt; if (ssNext <= 0) { ssT = 0; const az = rng() * Math.PI * 2, el = 0.5 + rng() * 0.6; ssA.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); const da = (rng() - 0.5) * 0.5; ssB.set(Math.sin(az + da) * Math.cos(el - 0.18), Math.sin(el - 0.18), -Math.cos(az + da) * Math.cos(el - 0.18)); ssNext = 25 + rng() * 50; } }
      }
      if (ssT >= 0) {
        ssT += dt; const k = Math.min(1, ssT / 0.7);
        const p = ssGeo.attributes.position.array;
        head.copy(ssA).lerp(ssB, k); tail.copy(ssA).lerp(ssB, Math.max(0, k - 0.3));
        p[0] = tail.x; p[1] = tail.y; p[2] = tail.z; p[3] = head.x; p[4] = head.y; p[5] = head.z; ssGeo.attributes.position.needsUpdate = true;
        ssU.uA.value = Math.sin(k * Math.PI) * vis; streak.visible = true;
        if (k >= 1) { ssT = -1; streak.visible = false; }
      }
    },
    dispose() { geo.dispose(); mat.dispose(); mw.geometry.dispose(); mwMat.dispose(); ssGeo.dispose(); ssMat.dispose(); },
  };
}
