/* Shared uniforms. Every custom shader and every patched material reads these
   same objects, so one write per frame updates the whole world.
   Owners: weather (uWet, uRain, uNight, uSunDir, uSunColor, uMoonDir), wind
   (uWind = xz direction * strength in m/s, uGust), main loop (uTime). */
import * as THREE from 'three';
export const U = {
  uTime: { value: 0 },
  uWet: { value: 0 },            // 0 bone dry .. 1 sheeting wet
  uRain: { value: 0 },           // 0 .. 1 precipitation intensity
  uNight: { value: 0 },          // 0 day .. 1 night (drives emissive ramps)
  uWind: { value: new THREE.Vector2(1.5, 0.4) },   // m/s, xz
  uGust: { value: 0 },           // 0..1 current gust at the camera
  uSunDir: { value: new THREE.Vector3(0.4, 0.6, 0.2).normalize() },
  uSunColor: { value: new THREE.Color(1, 0.95, 0.85) },
  uMoonDir: { value: new THREE.Vector3(-0.4, 0.5, 0.1).normalize() },
  uCamPos: { value: new THREE.Vector3() },
  uDust: { value: 0 },           // dust haze amount
  uTrample: { value: null },     // grass trample render target texture (flora)
  uTrampleCenter: { value: new THREE.Vector2() },
  uPhotoSafe: { value: 0 },
};
