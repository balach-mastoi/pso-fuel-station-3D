/* The Moon (WS1.4): a camera-facing quad at the true lunar direction. The disc
   is a lit sphere reconstructed per pixel, lit by the real sun direction — so
   the phase and the orientation of the terminator are geometrically correct for
   the sun–moon elongation. Procedural maria (fixed to the moon's face) and
   craters with bright rays, earthshine on the dark side, a soft aureole that
   grows with haze, and a 22° halo when thin cirrus is present.
   Drawn visually enlarged (2.2° instead of 0.52°) so the phase reads on screen. */
import * as THREE from 'three';

const DISC_DEG = 1.1;          // drawn radius (deg)
const QUAD_DEG = 26;           // quad half-size (deg) — room for the 22° halo

export function createMoon() {
  const U = {
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uRight: { value: new THREE.Vector3(1, 0, 0) }, uUp: { value: new THREE.Vector3(0, 1, 0) }, uFwd: { value: new THREE.Vector3(0, 0, 1) },
    uI: { value: 1 }, uAlpha: { value: 1 }, uHaze: { value: 0.2 }, uRing: { value: 0 }, uCol: { value: new THREE.Color(1, 0.96, 0.9) }, uEarthshine: { value: 0.02 },
    uDiscR: { value: Math.tan(DISC_DEG * Math.PI / 180) / Math.tan(QUAD_DEG * Math.PI / 180) }, uQuadTan: { value: Math.tan(QUAD_DEG * Math.PI / 180) },
  };
  const D = 1400, half = Math.tan(QUAD_DEG * Math.PI / 180) * D;
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: /* glsl */`
      uniform vec3 uRight; uniform vec3 uUp; uniform vec3 uFwd; varying vec2 vQ;
      void main(){ vQ = position.xy; vec3 wp = cameraPosition + uFwd * ${D.toFixed(1)} + (uRight * position.x + uUp * position.y) * ${half.toFixed(2)};
        vec4 p = projectionMatrix * viewMatrix * vec4(wp, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSunDir; uniform vec3 uRight; uniform vec3 uUp; uniform vec3 uFwd;
      uniform float uI; uniform float uAlpha; uniform float uHaze; uniform float uRing; uniform vec3 uCol; uniform float uEarthshine; uniform float uDiscR; uniform float uQuadTan;
      varying vec2 vQ;
      float h21(vec2 p){ p = fract(p * vec2(233.34, 851.73)); p += dot(p, p + 23.45); return fract(p.x * p.y); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y); }
      float fbm(vec2 p){ return vn(p) * 0.5 + vn(p * 2.03) * 0.25 + vn(p * 4.1) * 0.15 + vn(p * 8.3) * 0.1; }
      void main(){
        float r = length(vQ) / uDiscR;
        vec3 col = vec3(0.0); float a = 0.0;
        if (r < 1.0) {
          vec2 q = vQ / uDiscR;
          float z = sqrt(max(1.0 - dot(q, q), 0.0));
          vec3 n = normalize(uRight * q.x + uUp * q.y - uFwd * z);         // sphere normal toward the viewer
          // face texture in the moon's own frame (lunar north kept "up" for simplicity)
          vec2 f = q * 3.0;
          float maria = smoothstep(0.48, 0.62, fbm(f * 0.9 + vec2(1.7, 0.3)) + 0.18 * smoothstep(0.2, -0.6, q.y + q.x * 0.4));
          float albedo = mix(0.23, 0.12, maria);
          for (int i = 0; i < 9; i++) {
            vec2 c = vec2(h21(vec2(float(i), 1.3)), h21(vec2(float(i), 7.1))) * 1.8 - 0.9; float cr = 0.05 + 0.12 * h21(vec2(float(i), 3.7));
            float dd = length(q - c) / cr;
            albedo += 0.06 * smoothstep(1.0, 0.75, dd) * smoothstep(0.55, 0.9, dd) - 0.03 * smoothstep(0.7, 0.2, dd);
            if (i < 2) albedo += 0.05 * smoothstep(5.0, 1.0, dd) * pow(abs(sin(atan(q.y - c.y, q.x - c.x) * 7.0 + float(i))), 6.0);   // ray systems (Tycho/Copernicus-like)
          }
          albedo += (fbm(f * 6.0) - 0.5) * 0.05;
          float ndl = dot(n, uSunDir);
          float lit = smoothstep(-0.02, 0.08, ndl) * (0.25 + 0.75 * max(ndl, 0.0)) / max(0.25 + 0.75 * max(dot(-uFwd, uSunDir), 0.0), 0.35);
          lit = clamp(lit, 0.0, 1.6);
          col = uCol * albedo * 4.0 * (lit * uI + uEarthshine * (1.0 - smoothstep(-0.05, 0.05, ndl)));
          a = smoothstep(1.0, 0.94, r) * uAlpha;
          col *= smoothstep(1.0, 0.94, r);
        }
        // aureole (forward scattering in haze) + 22° halo with thin cirrus
        float ang = atan(length(vQ) * uQuadTan) * 57.2958;
        float glow = (exp(-ang * 1.4) * (0.05 + 0.5 * uHaze) + exp(-ang * 0.25) * 0.02 * uHaze) * uI;
        float ring = exp(-pow((ang - 22.0) / 0.9, 2.0)) * uRing * 0.05 * uI;
        col += uCol * (glow + ring) * (1.0 - a);
        gl_FragColor = vec4(col, a);
      }`,
    transparent: true, depthWrite: false, fog: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  mesh.name = 'moon'; mesh.frustumCulled = false; mesh.renderOrder = -950;
  const tmpUp = new THREE.Vector3();
  return {
    mesh, U,
    /** moonDir world unit vector; camPos unused (shader anchors at cameraPosition) */
    update(moonDir, sunDir, { intensity, alpha, haze, ring, earthshine }) {
      U.uFwd.value.copy(moonDir);
      tmpUp.set(0, 1, 0); if (Math.abs(moonDir.y) > 0.98) tmpUp.set(0, 0, -1);
      U.uRight.value.crossVectors(tmpUp, moonDir).normalize().negate();
      U.uUp.value.crossVectors(moonDir, U.uRight.value).normalize().negate();
      U.uSunDir.value.copy(sunDir);
      U.uI.value = intensity; U.uAlpha.value = alpha; U.uHaze.value = haze; U.uRing.value = ring; U.uEarthshine.value = earthshine;
      mesh.visible = moonDir.y > -0.05 && (intensity > 0.001);
    },
    dispose() { mat.dispose(); mesh.geometry.dispose(); },
  };
}
