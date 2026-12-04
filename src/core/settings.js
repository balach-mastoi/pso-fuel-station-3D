/* Persistent settings (display, audio, controls, accessibility). Simulation
   state is never saved. Every storage access is wrapped. */
const KEY = 'pso-forecourt-v2-settings';
export const DEFAULTS = {
  tier: 'auto', renderScale: 1, fov: 72, headBob: true, sensitivity: 1, invertY: false,
  volume: { master: 0.8, music: 0.5, ambience: 0.8, nature: 0.8, animals: 0.8, forecourt: 0.8, city: 0.7, player: 0.8, ui: 0.6, voice: 0.9 },
  music: false, musicMood: 'auto', captions: true, largeText: false, colorBlind: 'none', reducedMotion: false,
  photoSafe: false, calm: false, animalFree: false, language: 'en', insightMarkers: true, lensRain: true,
  playerName: 'Guest', keys: {},
};
export function loadSettings() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { s = {}; }
  return deepMerge(structuredClone(DEFAULTS), s);
}
export function saveSettings(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } }
function deepMerge(a, b) {
  for (const k in b) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') deepMerge(a[k], b[k]); else if (k in a) a[k] = b[k]; }
  return a;
}
