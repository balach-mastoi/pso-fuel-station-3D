/* Accessibility + settings application. Everything that has a visible
   effect owned by the UI is applied here; other modules listen for
   bus 'settings:change' {key, value} and read ctx.settings themselves
   (calm, animalFree, captions, volume.*, music, photoSafe, fov ...). */
import { setLang } from './i18n.js';

export const COLOR_BLIND = [['none', 'Off'], ['protan', 'Protanopia (red-weak)'], ['deutan', 'Deuteranopia (green-weak)'], ['tritan', 'Tritanopia (blue-weak)']];

export function applySettings(ctx) {
  const s = ctx.settings, b = document.body.classList;
  b.toggle('large-text', !!s.largeText);
  b.toggle('reduced-motion', !!s.reducedMotion);
  b.toggle('photo-safe', !!s.photoSafe);
  for (const [id] of COLOR_BLIND) b.toggle('cb-' + id, s.colorBlind === id && id !== 'none');
  ctx.U.uPhotoSafe.value = s.photoSafe ? 1 : 0;
  setLang(s.language);
  document.documentElement.lang = s.language === 'ur' ? 'ur' : 'en';
  if (ctx.camera && s.fov && Math.abs(ctx.camera.fov - s.fov) > 0.01 && ctx.cameraRig.is('player')) { ctx.camera.fov = s.fov; ctx.camera.updateProjectionMatrix(); }
}

/* UI-only preferences that core/settings.js DEFAULTS doesn't list yet
   (loadSettings drops unknown keys), persisted under our own key. */
const EXTRA_KEY = 'pso-forecourt-v2-ui';
export const EXTRA_DEFAULTS = { tourSpeech: false, diag: false, gfx: { bloom: true, shadows: true, smaa: true } };
export function loadExtras(ctx) {
  let x = {}; try { x = JSON.parse(localStorage.getItem(EXTRA_KEY) || '{}') || {}; } catch { x = {}; }
  for (const [k, d] of Object.entries(EXTRA_DEFAULTS)) if (!(k in ctx.settings)) ctx.settings[k] = typeof d === 'object' ? { ...d, ...(x[k] || {}) } : (k in x ? x[k] : d);
}
function saveExtras(ctx) {
  try { localStorage.setItem(EXTRA_KEY, JSON.stringify(Object.fromEntries(Object.keys(EXTRA_DEFAULTS).map(k => [k, ctx.settings[k]])))); } catch { /* private mode */ }
}

/* set a (possibly nested 'volume.master') setting, persist, broadcast */
export function setSetting(ctx, key, value) {
  const path = key.split('.'); let o = ctx.settings;
  for (let i = 0; i < path.length - 1; i++) o = o[path[i]] ??= {};
  o[path[path.length - 1]] = value;
  ctx.saveSettings(); if (path[0] in EXTRA_DEFAULTS) saveExtras(ctx);
  applySettings(ctx);
  ctx.bus.emit('settings:change', { key, value: typeof value === 'object' ? JSON.stringify(value) : value });
}
export function getSetting(ctx, key) { return key.split('.').reduce((a, k) => (a == null ? a : a[k]), ctx.settings); }
