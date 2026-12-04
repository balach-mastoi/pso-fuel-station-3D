/* Key remapping layer. settings.keys = { 'walk.interact': 'KeyR', 'global.map': 'KeyN', ... }.
   A rebinding SWAPS keys inside the affected context (the action that used
   the new key takes the old one), so nothing becomes unreachable. The layer
   translates physical keys before the input system sees them (capture
   listener re-dispatching a synthetic event), so every module's bindings
   follow — no module has to read settings.keys. Fixed (not remappable):
   Esc, F1, Ctrl+H, arrows/number keys in the tour, mouse buttons. */
import { KEYMAP, keyConflicts } from '../core/keymap.js';

export const FIXED = new Set(['Escape', 'F1', 'Ctrl+KeyH', 'Ctrl+H']);
export const CONTEXTS = ['global', 'walk', 'drive', 'drone'];
export const LABELS = {
  weatherWheel: 'Weather wheel', weatherPrev: 'Previous weather', weatherNext: 'Next weather', options: 'Options', map: 'Site map', music: 'Music on/off',
  insight: 'Insight card', tour: 'Capstone Tour', kpi: 'KPI board', baseline: 'Baseline vs Standard', xray: 'Safety X-ray', drill: 'Safety drill',
  journeyCam: 'Journey Cam', help: 'Help', phone: 'Phone', drone: 'Drone', view: 'Camera view',
  forward: 'Forward', back: 'Back', left: 'Left', right: 'Right', run: 'Run', crouch: 'Crouch', jump: 'Jump', interact: 'Interact', enterVehicle: 'Enter vehicle', hideHud: 'Hide HUD',
  throttle: 'Throttle', brake: 'Brake / reverse', steerLeft: 'Steer left', steerRight: 'Steer right', indicatorL: 'Left indicator', indicatorR: 'Right indicator',
  lights: 'Headlights', wipers: 'Wipers', engine: 'Engine on/off', handbrake: 'Handbrake', horn: 'Horn', exitVehicle: 'Exit vehicle', window: 'Window up/down',
  up: 'Climb', down: 'Descend', yawL: 'Yaw left', yawR: 'Yaw right', mode: 'Flight mode', rth: 'Return to home', photo: 'Photo', record: 'Record video',
  gimbalUp: 'Gimbal up', gimbalDown: 'Gimbal down', zoomIn: 'Zoom in', zoomOut: 'Zoom out', autopilot: 'Autopilot',
};
export function keyName(code) {
  if (!code) return '—';
  return code.replace('Ctrl+', 'Ctrl+').replace(/^Key/, '').replace('Ctrl+Key', 'Ctrl+').replace(/^Digit/, '').replace('BracketLeft', '[').replace('BracketRight', ']')
    .replace('ShiftLeft', 'Shift').replace('Comma', ',').replace('Period', '.').replace('Equal', '=').replace('Minus', '−').replace('Space', 'Space');
}

/* effective key map after the user's swaps */
export function effectiveMap(keys = {}) {
  const m = JSON.parse(JSON.stringify(KEYMAP));
  for (const [id, code] of Object.entries(keys)) {
    const [c, a] = id.split('.'); if (!m[c] || !(a in m[c])) continue;
    const old = m[c][a]; if (old === code) continue;
    const scopes = c === 'global' ? CONTEXTS : [c, 'global'];
    for (const sc of scopes) for (const [b, k] of Object.entries(m[sc])) if (k === code && !(sc === c && b === a)) m[sc][b] = old;
    m[c][a] = code;
  }
  return m;
}
export function conflicts(keys) { return keyConflicts(effectiveMap(keys)); }

/* physical → logical code translation per input context */
function buildTables(keys) {
  const tables = {};
  for (const ctxName of ['walk', 'drive', 'drone', 'tour', 'ride']) {
    const t = {};
    const base = KEYMAP[ctxName] ? ctxName : 'walk';
    for (const [id, code] of Object.entries(keys)) {
      const [c, a] = id.split('.'); if (!KEYMAP[c] || !(a in KEYMAP[c])) continue;
      if (c !== 'global' && c !== base) continue;
      const def = KEYMAP[c][a]; if (def === code) continue;
      t[code] = def; if (!(def in t)) t[def] = code;
    }
    tables[ctxName] = t;
  }
  return tables;
}

export function installRemap(ctx) {
  const { input, settings } = ctx;
  let tables = buildTables(settings.keys || {});
  const pressed = new Map();
  const typing = (e) => { const el = e.target; return el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable); };
  const handler = (e) => {
    if (!e.isTrusted || typing(e) || remap.capturing) return;
    let to;
    if (e.type === 'keydown') { to = (tables[input.context] || tables.walk)[e.code]; if (!to) return; pressed.set(e.code, to); }
    else { to = pressed.get(e.code); pressed.delete(e.code); if (!to) return; }
    e.stopImmediatePropagation();
    const syn = new KeyboardEvent(e.type, { code: to, key: e.key, ctrlKey: e.ctrlKey, shiftKey: e.shiftKey, altKey: e.altKey, repeat: e.repeat, cancelable: true });
    dispatchEvent(syn);
    if (syn.defaultPrevented) e.preventDefault();
  };
  addEventListener('keydown', handler, true);
  addEventListener('keyup', handler, true);
  const remap = {
    capturing: false,
    refresh() { tables = buildTables(settings.keys || {}); },
    /* capture the next key press (for the Rebind button) */
    capture(cb) {
      remap.capturing = true;
      const f = (e) => { e.preventDefault(); e.stopImmediatePropagation(); removeEventListener('keydown', f, true); remap.capturing = false; cb(e.code === 'Escape' ? null : e.code); };
      addEventListener('keydown', f, true);
      return () => { removeEventListener('keydown', f, true); remap.capturing = false; };
    },
  };
  return remap;
}
