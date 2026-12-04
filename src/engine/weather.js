/* ATMOSPHERE & WEATHER (WS1) — module entry, id 'atmosphere', order 10.
   Owns the sky, sun, moon, stars, clouds, rain, lightning and wind, and
   drives the shared lights (ctx.lights.sun/hemi/moon), fog, exposure, the
   PMREM environment map and the shared uniforms (U.uWet uRain uNight uSunDir
   uSunColor uMoonDir uWind uGust uDust uPhotoSafe).
   Services: ctx.services.weather, ctx.services.wind (docs/ARCHITECTURE.md).
   Details and tuning notes: docs/WEATHER_SYSTEM.md. */
import * as THREE from 'three';
import { solarPosition, dirFromElAz, equatorialBasis, lst as localSidereal, sunKelvin, kelvinRGB, SITE_LAT, SITE_LON } from '../sim/solar.js';
import { moonPosition } from '../sim/lunar.js';
import { createWeatherModel, PRESETS, PRESET_IDS, presetById, nightFactor, beaufortToMs, YEAR, clamp } from '../sim/weathermodel.js';
import { createWind } from '../sim/wind.js';
import { createSky, skyRadianceCPU, sunTransCPU, ATMO } from './sky.js';
import { createClouds, sunOcclusion } from './clouds.js';
import { createStars } from './stars.js';
import { createMoon } from './moon.js';
import { createPrecip } from './precip.js';
import { createLightning } from './lightning.js';
import { createWeatherWheel } from '../ui/weatherwheel.js';

const SUN_I_SKY = 20;          // sky radiance scale (sun irradiance → dome units)
const NOON_KEY = 1.25;         // adaptation luminance at clear noon (exposure reference)

export default {
  id: 'atmosphere', label: 'Sky & weather', order: 10,
  async build(ctx) {
    const { scene, renderer, U, lights, tier, bus } = ctx;
    const low = tier.id === 'low';
    const rng = ctx.rng('weather');
    const model = createWeatherModel({ initial: 'golden', duration: 8 });
    const wind = createWind({ seed: 11 });

    /* ---------- build the sky stack ---------- */
    const sky = createSky(renderer, { lowTier: low });
    let volumetric = tier.clouds === 'volumetric';
    const clouds = createClouds(renderer, { volumetric, lowTier: low });
    const stars = createStars(ctx.rng('stars'), { count: low ? 2200 : 4000 });
    const moon = createMoon();
    const precip = createPrecip(ctx.rng('rain'), { maxRain: Math.round(tier.rain || 20000), U });
    const lightning = createLightning(ctx.rng('lightning'), {
      onStrike: ({ x, z, dist, delay }) => {
        bus.emit('weather:lightning', { x, z, dist });
        ctx.services.audio?.play?.('thunder', { volume: clamp(1.25 - dist / 7000, 0.15, 1), delay, rate: clamp(1.1 - dist / 16000, 0.6, 1.1), distance: dist });
      },
    });
    scene.add(sky.dome, stars.group, stars.streak, moon.mesh, clouds.dome, lightning.mesh, precip.group);
    await ctx.slice();

    /* volumetric shader robustness: compile once; on failure fall back to the 2D deck */
    if (volumetric) {
      try {
        const prevCheck = renderer.debug.checkShaderErrors; renderer.debug.checkShaderErrors = true;
        renderer.compile(clouds.dome, ctx.camera);
        const props = renderer.properties.get(clouds.mat);
        renderer.debug.checkShaderErrors = prevCheck;
        if (props?.currentProgram && props.currentProgram.diagnostics && !props.currentProgram.diagnostics.runnable) throw new Error('volumetric clouds shader not runnable');
      } catch (e) {
        volumetric = false; clouds.mat.defines.VOLUMETRIC = 0; clouds.mat.needsUpdate = true;
        ctx.fallback?.('Volumetric clouds unavailable — 2D cloud layer');
      }
    }

    /* ---------- environment map (PMREM from our own sky) ---------- */
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    const envDome = new THREE.Mesh(sky.dome.geometry, sky.domeMat); envDome.scale.setScalar(50); envDome.frustumCulled = false;
    const envClouds = new THREE.Mesh(clouds.dome.geometry, clouds.mat); envClouds.scale.setScalar(49); envClouds.frustumCulled = false; envClouds.renderOrder = 1;
    envScene.add(envDome, envClouds);
    let envRT = null, envAge = 99, envDirty = true;
    function refreshEnv() {
      const t0 = performance.now();
      const rt = pmrem.fromScene(envScene, 0, 0.1, 100);
      const old = envRT; envRT = rt; scene.environment = rt.texture; old?.dispose();
      envAge = 0; envDirty = false; W.envMs = Math.round(performance.now() - t0);
    }

    /* ---------- state + scratch (no per-frame allocation) ---------- */
    const date = new Date();
    const sunDir = new THREE.Vector3(), moonDir = new THREE.Vector3(), keyDir = new THREE.Vector3();
    const camPos = new THREE.Vector3();
    const tmpC = new THREE.Color(), sunCol = new THREE.Color(), moonCol = new THREE.Color(), fogCol = new THREE.Color(), zenCol = new THREE.Color(), horCol = new THREE.Color();
    const skyHemi = new THREE.Color(), groundHemi = new THREE.Color(), rainCol = new THREE.Color(), dustCol = new THREE.Color();
    const kel = { r: 1, g: 1, b: 1 }, dv = { x: 0, y: 0, z: 0 }, ws = { x: 0, z: 0, speed: 0, gust: 0 };
    moonCol.setRGB(...(() => { const c = kelvinRGB(4300); const m = Math.max(c.r, c.g, c.b); return [c.r / m * 0.82, c.g / m * 0.9, c.b / m * 1.12]; })());
    if (!scene.fog || !scene.fog.isFogExp2) scene.fog = new THREE.FogExp2(0xbfd1e5, 0.0016);
    scene.background = null;
    const W = {
      sunElev: 0, sunAz: 0, moon: null, night: 0, exposure: 1, key: NOON_KEY, envMs: 0, lutRenders: 0, flash: 0,
      lastLightningAt: -1, sunI: 0, moonI: 0, cpuAcc: 99, lutAcc: 99, shadowAcc: 99, floorY: 0, floorAcc: 99, cloudOff: new THREE.Vector2(), ciOff: new THREE.Vector2(),
    };
    bus.on?.('weather:lightning', () => { W.lastLightningAt = ctx.time.t; });

    /* CPU sky colours (4 Hz): zenith, horizon average, sun-side horizon */
    const P0 = { x: 0, y: 1, z: 0 };
    const HZ = [0, 1, 2, 3, 4, 5].map(i => { const a = i / 6 * Math.PI * 2; return { x: Math.sin(a) * 0.996, y: 0.09, z: -Math.cos(a) * 0.996 }; });
    function cpuColours(s) {
      const P = sky.params;
      const z = skyRadianceCPU(P0, sunDir, P, 14);
      zenCol.setRGB(z[0], z[1], z[2]).multiplyScalar(SUN_I_SKY);
      horCol.setRGB(0, 0, 0);
      for (const d of HZ) { const h = skyRadianceCPU(d, sunDir, P, 14); horCol.r += h[0]; horCol.g += h[1]; horCol.b += h[2]; }
      horCol.multiplyScalar(SUN_I_SKY / HZ.length);
    }

    /* ---------- the per-frame update ---------- */
    function update(dt, t) {
      const st = model.update(dt);
      const cam = ctx.R?.activeCamera || ctx.camera; cam.getWorldPosition(camPos);
      // clock → sun & moon
      date.setTime(Date.UTC(YEAR, 0, 1) + ((st.day - 1) * 24 + st.hour - 5) * 3600000);
      const sp = solarPosition(date);
      W.sunElev = sp.elevation; W.sunAz = sp.azimuth;
      dirFromElAz(sp.elevation, sp.azimuth, dv); sunDir.set(dv.x, dv.y, dv.z);
      const mp = moonPosition(date); W.moon = mp;
      dirFromElAz(mp.alt, mp.az, dv); moonDir.set(dv.x, dv.y, dv.z);
      const elev = sp.elevation;

      // condition helpers
      const cover = st.cloud, overcast = clamp(st.st * cover * 1.1 + st.cb * 0.6, 0, 1);
      const dark = clamp(st.cb * 0.65 + st.st * cover * 0.35 + st.rain * 0.15, 0, 0.92);   // light lost under thick cloud
      const night = clamp(Math.max(nightFactor(elev), st.cb * cover * 0.55 + st.st * st.rain * 0.3), 0, 1);
      W.night = night;

      // wind
      wind.set({ speed: beaufortToMs(st.windBft), dir: st.windDir, gust: st.gust });
      wind.sample(camPos.x, camPos.z, t, ws);
      U.uWind.value.x += (ws.x - U.uWind.value.x) * Math.min(1, dt * 3);
      U.uWind.value.y += (ws.z - U.uWind.value.y) * Math.min(1, dt * 3);
      U.uGust.value = ws.gust;

      // atmosphere LUT (throttled, only on change)
      W.lutAcc += dt;
      if (W.lutAcc > (model.transitioning ? (low ? 0.25 : 0.12) : 0.5)) { W.lutAcc = 0; if (sky.update(sunDir, st)) { W.lutRenders++; W.cpuAcc = 99; envDirty = true; } }
      W.cpuAcc += dt; if (W.cpuAcc > 0.25) { W.cpuAcc = 0; cpuColours(st); }

      // ---- sun light: colour temperature by elevation, dust tint, cloud dimming ----
      kelvinRGB(sunKelvin(elev), kel);
      const km = Math.max(kel.r, kel.g, kel.b);
      sunCol.setRGB(kel.r / km, kel.g / km * (1 - 0.1 * st.dust), kel.b / km * (1 - 0.3 * st.dust));
      const tr = sunTransCPU(ATMO.Rg + ATMO.camAlt, ATMO.camAlt, Math.max(sunDir.y, -0.2), sky.params, 6);
      const trY = (0.2126 * tr[0] + 0.7152 * tr[1] + 0.0722 * tr[2]) / 0.8;
      const occl = sunOcclusion(cover, st.st, st.cb, t * 0.05 + Math.sin(t * 0.013) * 3);
      const sunVis = clamp((elev + 1.0) / 3, 0, 1);
      W.sunI = 3.4 * clamp(Math.pow(trY, 0.6), 0, 1.2) * sunVis * (1 - occl * 0.85);
      // ---- moon ----
      const moonUp = clamp((mp.alt + 1) / 6, 0, 1);
      W.moonI = 0.32 * Math.pow(mp.illum, 1.5) * moonUp * (1 - dark * 0.9) * clamp((-elev - 2) / 6, 0, 1);
      // ---- key light: sun by day, moon by night (only the key light casts shadows) ----
      const sun = lights.sun;
      if (W.sunI >= W.moonI) { keyDir.copy(sunDir); sun.color.copy(sunCol); sun.intensity = W.sunI; }
      else { keyDir.copy(moonDir); sun.color.copy(moonCol); sun.intensity = W.moonI; }
      if (keyDir.y < 0.07) { keyDir.y = 0.07; keyDir.normalize(); }
      const texel = 220 / (tier.shadow || 2048) * 4;
      sun.target.position.set(Math.round(camPos.x / texel) * texel, 0, Math.round(camPos.z / texel) * texel);
      sun.position.copy(sun.target.position).addScaledVector(keyDir, 250);
      sun.target.updateMatrixWorld();
      sun.castShadow = sun.intensity > 0.02;
      // secondary moon light: cool fill when the moon is up (no shadows)
      lights.moon.color.copy(moonCol); lights.moon.intensity = W.sunI >= W.moonI ? W.moonI * 0.5 : W.moonI * 0.25;
      lights.moon.position.copy(camPos).addScaledVector(moonDir, 200); lights.moon.target.position.copy(camPos); lights.moon.target.updateMatrixWorld();

      // ---- sky / hemisphere / fog colours ----
      const city = night * (0.02 + 0.05 * overcast) + st.dust * 0.004 * night;
      skyHemi.copy(zenCol).lerp(horCol, 0.35);
      tmpC.setRGB(0.55, 0.57, 0.6).multiplyScalar(0.15 + 0.9 * (W.sunI / 3.4) + 0.01);
      skyHemi.lerp(tmpC, overcast * 0.8);
      skyHemi.r += 0.004 + city * 0.4; skyHemi.g += 0.006 + city * 0.25; skyHemi.b += 0.012 + city * 0.12;        // night floor + city glow
      const hemiLum = 0.2126 * skyHemi.r + 0.7152 * skyHemi.g + 0.0722 * skyHemi.b;
      const hemi = lights.hemi;
      hemi.color.copy(skyHemi).multiplyScalar(1 / Math.max(hemiLum, 1e-4)).multiplyScalar(0.8); hemi.color.r = Math.min(hemi.color.r, 1.4); hemi.color.b = Math.min(hemi.color.b, 1.6);
      groundHemi.setRGB(0.42, 0.36, 0.3).multiplyScalar(0.25 + 0.75 * clamp(W.sunI / 3.4, 0, 1));
      hemi.groundColor.copy(groundHemi);
      hemi.intensity = clamp(Math.sqrt(hemiLum) * 1.2, 0.06, 1.1) * (scene.environment ? 0.55 : 1) + lightning.flash * 3;

      // fog: horizon colour + city glow, density by condition (aerial perspective feel)
      fogCol.copy(horCol);
      tmpC.setRGB(0.6, 0.62, 0.65).multiplyScalar(0.05 + 1.4 * (W.sunI / 3.4));
      fogCol.lerp(tmpC, clamp(overcast * 0.9 + st.fog * 0.4, 0, 1));
      tmpC.setRGB(0.95, 0.72, 0.45).multiplyScalar(0.25 + 1.4 * (W.sunI / 3.4)); fogCol.lerp(tmpC, st.dust * 0.75);
      fogCol.r += city * 0.6 + 0.0015; fogCol.g += city * 0.38 + 0.002; fogCol.b += city * 0.22 + 0.0035;
      fogCol.r += lightning.flash * 0.6; fogCol.g += lightning.flash * 0.65; fogCol.b += lightning.flash * 0.75;
      scene.fog.color.copy(fogCol);
      scene.fog.density = 0.0006 + st.haze * 0.0009 + st.fog * st.fog * 0.013 + st.dust * 0.0055 + st.rain * 0.0045;

      // ---- dome uniforms ----
      const du = sky.domeU;
      du.uSunDir.value.copy(sunDir); du.uSunI.value = SUN_I_SKY * (1 - dark * 0.6);
      du.uSunDiscCol.value.setRGB(tr[0], tr[1], tr[2]).multiplyScalar(60 * sunVis);
      du.uSunDisc.value = 1;
      du.uFogCol.value.copy(fogCol); du.uHorizonFog.value = clamp(0.15 + st.fog * 0.8 + st.dust * 0.6 + st.rain * 0.5 + st.haze * 0.15, 0, 1);
      du.uCity.value = city; du.uOvercast.value = overcast * 0.92;
      du.uOvercastCol.value.setRGB(0.55, 0.58, 0.62).multiplyScalar(0.03 + 1.5 * (W.sunI / 3.4) * (1 - dark * 0.5) + 0.25 * clamp(sunDir.y + 0.1, 0, 1)).lerp(fogCol, 0.25);
      du.uFlash.value = lightning.flash * 2.5; du.uFlashDir.value.copy(lightning.flashDir); du.uTime.value = t;

      // ---- clouds ----
      const cu = clouds.U;
      cu.uSunDir.value.copy(sunDir); cu.uSunCol.value.copy(sunCol).multiply(tmpC.setRGB(tr[0] / Math.max(tr[1], 1e-3) * 0.6 + 0.4, 1, tr[2] / Math.max(tr[1], 1e-3) * 0.6 + 0.4));
      cu.uSunI.value = 5.5 * clamp(Math.pow(trY, 0.45), 0, 1.2) * clamp((elev + 3) / 5, 0, 1);
      cu.uAmb.value.copy(zenCol).lerp(horCol, 0.5).multiplyScalar(1.1); cu.uAmb.value.r += city * 0.5 + 0.002; cu.uAmb.value.g += city * 0.3 + 0.0025; cu.uAmb.value.b += city * 0.15 + 0.004;
      tmpC.setRGB(0.5, 0.52, 0.56).multiplyScalar(0.02 + 1.2 * (W.sunI / 3.4)); cu.uAmb.value.lerp(tmpC, overcast * 0.6);
      cu.uHorizon.value.copy(fogCol); cu.uFogDist.value = 24000 / (1 + st.haze * 1.5 + st.fog * 8 + st.dust * 6 + st.rain * 4);
      cu.uCover.value = cover; cu.uCu.value = st.cu; cu.uSt.value = st.st; cu.uCb.value = st.cb; cu.uCi.value = st.ci;
      const windHi = beaufortToMs(st.windBft) * 1.6 + 2;
      W.cloudOff.x -= wind.fx * windHi * dt * 6; W.cloudOff.y -= wind.fz * windHi * dt * 6;      // ×6: time-lapse-ish drift reads at walking pace
      W.ciOff.x -= wind.fx * windHi * dt * 9 + dt * 4; W.ciOff.y -= wind.fz * windHi * dt * 9;
      cu.uWindOff.value.copy(W.cloudOff); cu.uCiOff.value.copy(W.ciOff);
      cu.uMoonDir.value.copy(moonDir); cu.uMoonI.value = W.moonI * 3; cu.uCity.value = city;
      cu.uFlash.value = lightning.flash; cu.uFlashDir.value.copy(lightning.flashDir); cu.uTime.value = t; cu.uNight.value = night;
      // rainbow: rain + low sun, sun not fully blocked
      const rbRain = clamp(st.rain * 3, 0, 1) * clamp(1 - st.rain, 0, 1) * 2.2;
      cu.uRainbow.value = clamp(st.rainbow * 0 + rbRain, 0, 1) * clamp((elev - 1) / 4, 0, 1) * clamp((42 - elev) / 8, 0, 1) * (1 - st.cb) * (1 - overcast * 0.6);
      W.shadowAcc += dt; if (W.shadowAcc > 0.5) { W.shadowAcc = 0; clouds.renderShadow(camPos.x, camPos.z); clouds.cloudShadow.uniforms.uCloudShadowXform.value.w = clamp(W.sunI / 3.4, 0, 1); }

      // ---- stars & moon ----
      const lstDeg = localSidereal(date, SITE_LON);
      const starVis = clamp((-elev - 3) / 10, 0, 1) * (1 - st.fog * 0.8) * (1 - st.dust * 0.7) * (1 - overcast);
      const limitMag = 1.5 + 4.8 * clamp((-elev - 4) / 12, 0, 1) - st.haze * 0.8 - (W.moonI > 0 ? 0.6 * mp.illum : 0);
      stars.update(dt, t, equatorialBasis(lstDeg, SITE_LAT), starVis, limitMag, ctx.R?.pixelRatio || 1);
      const moonVisI = (0.06 + 3.2 * clamp((-elev + 2) / 10, 0, 1)) * (1 - overcast * 0.95) * clamp((mp.alt + 2) / 4, 0, 1);
      moon.update(moonDir, sunDir, { intensity: moonVisI, alpha: clamp(night * 1.2, 0, 1), haze: clamp(st.haze * 0.6 + st.fog * 0.4, 0, 1), ring: st.ci > 0.3 && cover < 0.35 ? (st.ci - 0.3) * 1.4 : 0, earthshine: 0.06 * (1 - mp.illum) });

      // ---- precipitation, dust, lightning ----
      W.floorAcc += dt; if (W.floorAcc > 0.25) { W.floorAcc = 0; const g = ctx.groundAt?.(camPos.x, camPos.z); W.floorY = Number.isFinite(g) ? g : 0; }
      const photoSafe = !!ctx.settings.photoSafe;
      W.flash = lightning.update(dt, t, st.lightning * (st.rain > 0.3 ? 1 : 0), camPos, photoSafe);
      rainCol.copy(skyHemi).multiplyScalar(0.9 * clamp(hemi.intensity, 0.1, 1)).addScaledVector(sunCol, W.sunI * 0.06);
      rainCol.r += 0.03 * night; rainCol.g += 0.032 * night; rainCol.b += 0.04 * night;   // forecourt LEDs catching the drops
      dustCol.setRGB(0.85, 0.66, 0.42).multiplyScalar(0.15 + 0.5 * W.sunI / 3.4);
      precip.update({ rain: st.rain, camPos, floorY: W.floorY, rainCol, dustAmt: Math.max(st.dust, (st.windBft - 5) / 3), dustCol, flash: W.flash * 0.6, pxRatio: ctx.R?.pixelRatio || 1, fogCol });

      // ---- shared uniforms ----
      U.uWet.value = model.wet; U.uRain.value = st.rain; U.uNight.value = night; U.uDust.value = st.dust;
      U.uSunDir.value.copy(sunDir); U.uSunColor.value.copy(sunCol).multiplyScalar(clamp(W.sunI / 3.4, 0, 1));
      U.uMoonDir.value.copy(moonDir); U.uPhotoSafe.value = photoSafe ? 1 : 0;

      // ---- exposure (eye adaptation) ----
      const keyLum = W.sunI * Math.max(sunDir.y, 0.12) * 0.4 + W.moonI * 0.25 + hemi.intensity * 0.5 + 0.02;
      W.key += (keyLum - W.key) * Math.min(1, dt * 0.8);
      const target = clamp(0.92 * Math.pow(NOON_KEY / Math.max(W.key, 1e-3), 0.42), 0.75, 1.75);
      W.exposure += (target - W.exposure) * Math.min(1, dt * 1.2);
      renderer.toneMappingExposure = W.exposure;

      // sky objects follow the camera
      sky.dome.position.copy(camPos); clouds.dome.position.copy(camPos);

      // environment map: throttled
      envAge += dt;
      const envEvery = low ? (model.transitioning ? 3 : 8) : (model.transitioning ? 1.5 : 5);
      if ((envDirty && envAge > envEvery) || !envRT) refreshEnv();
    }

    /* ---------- services ---------- */
    const hh = (h) => { const m = Math.round(h * 60) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
    const weather = {
      presets: PRESETS.map(p => ({ id: p.id, name: p.name, icon: p.icon })),
      model, sky, clouds, stars, moon, precip, lightning,
      cloudShadow: clouds.cloudShadow,
      set(id, opts = {}) {
        const ok = model.set(id, opts); if (!ok) return false;
        envDirty = true;
        if (opts.instant) { update(0, ctx.time.t); W.exposure = 1; W.key = NOON_KEY; for (let i = 0; i < 40; i++) update(0.25, ctx.time.t); refreshEnv(); }
        bus.emit('weather:change', { id: model.id, name: model.preset.name, condition: model.preset.condition });
        return true;
      },
      get() {
        const s = model.state;
        return {
          id: model.id, name: model.preset.name, icon: model.preset.icon, hour: s.hour, day: Math.round(s.day), condition: model.condition,
          cloud: s.cloud, rain: s.rain, wet: model.wet, fog: s.fog, dust: s.dust, temp: s.temp,
          wind: { speed: wind.speed, dir: s.windDir, gust: U.uGust.value, bft: s.windBft },
          night: W.night, sunElev: W.sunElev, sunAz: W.sunAz, sunDir: sunDir.clone(), moonDir: moonDir.clone(),
          moonPhase: W.moon ? W.moon.frac : 0, moonIllum: W.moon ? W.moon.illum : 0, moonName: W.moon?.name,
          lightningAt: W.lastLightningAt, transitioning: model.transitioning, rainParticles: precip.rainCount,
          exposure: W.exposure, clock: hh(s.hour), autoCycle: model.auto * 60, volumetric,
        };
      },
      cycle(dir = 1) {
        const i = PRESET_IDS.indexOf(model.id); const n = PRESET_IDS[(i + (dir < 0 ? -1 : 1) + PRESET_IDS.length) % PRESET_IDS.length];
        weather.set(n); const p = presetById(n); ctx.hud?.toast?.(`${p.icon} ${p.name}`, { kind: 'info', ms: 1800 });
        return n;
      },
      setClock(h) { model.setClock(h); envDirty = true; },
      /** speed: game minutes per real second (1 = a full day in 24 min); 0 stops */
      autoCycle(speed = 1) { model.autoCycle((+speed || 0) / 60); },
      setWind(bft) { model.setWind(bft); },
      setRain(r) { model.setRain(r); },
      stats: () => ({ envMs: W.envMs, lutRenders: W.lutRenders, exposure: +W.exposure.toFixed(3), sunI: +W.sunI.toFixed(3), moonI: +W.moonI.toFixed(3), rain: precip.rainCount, fog: +scene.fog.density.toFixed(5), volumetric }),
      /** patch a MeshStandard/Physical material so the key light is dimmed by drifting cloud shadows */
      applyCloudShadow(mat) {
        const prev = mat.onBeforeCompile;
        mat.onBeforeCompile = (sh, r) => {
          prev?.call(mat, sh, r);
          Object.assign(sh.uniforms, clouds.cloudShadow.uniforms);
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCsW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvCsW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCsW;\n' + clouds.cloudShadow.glsl)
            .replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\n#if NUM_DIR_LIGHTS > 0\n{ float csF = cloudShadowAt(vCsW); reflectedLight.directDiffuse *= 1.0; }\n#endif')
            .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS > 0\nreflectedLight.directDiffuse *= cloudShadowAt(vCsW); reflectedLight.directSpecular *= cloudShadowAt(vCsW);\n#endif');
        };
        mat.customProgramCacheKey = () => 'cloudShadow' + (mat.uuid);
        mat.needsUpdate = true; return mat;
      },
    };
    ctx.services.weather = weather;
    ctx.services.wind = {
      sample(x, z, t = ctx.time.t, out) { return wind.sample(x, z, t, out || { x: 0, z: 0, speed: 0, gust: 0 }); },
      get speed() { return wind.speed; }, get dir() { return wind.dir; },
    };

    /* ---------- first frame state, env map ---------- */
    weather.set('golden', { instant: true });
    await ctx.slice();
    ctx.addUpdate('atmosphere', update, 0);

    /* ---------- HUD: status chip 2 Hz, dock button, keys, wheel ---------- */
    const wheel = createWeatherWheel(ctx, weather);
    ctx.hud?.addDock?.({ id: 'weather', icon: '⛅', label: 'Weather', key: 'G', order: 10, onClick: () => wheel.toggle() });
    ctx.addUpdate('weatherStatus', () => {
      const s = model.state; const p = model.preset;
      ctx.hud?.status?.({ time: hh(s.hour), weather: `${p.icon} ${p.name}` });
      wheel.refresh();
    }, 2);
    const inp = ctx.input;
    if (inp) {
      inp.onKey('KeyG', () => { wheel.toggle(); return true; }, 'any', 5);
      inp.onKey('BracketLeft', () => { weather.cycle(-1); return true; }, 'any', 5);
      inp.onKey('BracketRight', () => { weather.cycle(1); return true; }, 'any', 5);
      for (let i = 0; i < 10; i++) inp.onKey('Digit' + i, () => { if (!wheel.open) return false; wheel.pick((i + 9) % 10); return true; }, 'any', 50);
      inp.onKey('Escape', () => { if (!wheel.open) return false; wheel.close(); return true; }, 'any', 60);
    }
    // keep the photo-safe uniform in step even if the setting changes while paused
    U.uPhotoSafe.value = ctx.settings.photoSafe ? 1 : 0;
  },
};
