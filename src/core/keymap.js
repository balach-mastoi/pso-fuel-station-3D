/* Key map (§6). Pure. Resolved conflicts are documented in docs/CONTROLS.md.
   Contexts: 'walk' (on foot), 'drive' (in vehicle), 'drone', 'global'. */
export const KEYMAP = {
  global: {
    weatherWheel: 'KeyG', weatherPrev: 'BracketLeft', weatherNext: 'BracketRight', options: 'KeyO', map: 'KeyM',
    music: 'KeyU', insight: 'KeyI', tour: 'KeyT', kpi: 'KeyK', baseline: 'KeyX', xray: 'KeyZ',
    drill: 'KeyY', journeyCam: 'KeyJ', help: 'F1', phone: 'KeyP', drone: 'KeyB', view: 'KeyV',
  },
  walk: {
    forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', run: 'ShiftLeft', crouch: 'KeyC', jump: 'Space',
    interact: 'KeyE', enterVehicle: 'KeyF', hideHud: 'KeyH',
  },
  drive: {
    throttle: 'KeyW', brake: 'KeyS', steerLeft: 'KeyA', steerRight: 'KeyD', indicatorL: 'Comma', indicatorR: 'Period',
    lights: 'KeyL', wipers: 'KeyR', engine: 'KeyN', handbrake: 'Space', horn: 'KeyH', interact: 'KeyE',
    exitVehicle: 'KeyF', window: 'KeyQ', hideHud: 'Ctrl+KeyH',
  },
  drone: {
    forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', up: 'Space', down: 'ShiftLeft', yawL: 'KeyQ', yawR: 'KeyE',
    mode: 'KeyN', rth: 'KeyH', photo: 'KeyF', record: 'KeyR', gimbalUp: 'KeyZ', gimbalDown: 'KeyX', zoomIn: 'Equal', zoomOut: 'Minus', autopilot: 'KeyL',
  },
};
/* Returns [] when no key is bound twice within a context, or within a
   context and global (global keys must be unique against every context,
   except where a context deliberately overrides — drone uses Z/X for gimbal). */
export const DRONE_OVERRIDES = new Set(['KeyZ', 'KeyX', 'KeyE', 'KeyH', 'KeyF']);
export function keyConflicts(map = KEYMAP) {
  const out = [];
  for (const ctx of ['walk', 'drive', 'drone']) {
    const seen = new Map();
    for (const [a, k] of Object.entries(map[ctx])) { if (seen.has(k)) out.push(`${ctx}: ${k} = ${seen.get(k)} & ${a}`); seen.set(k, a); }
    for (const [a, k] of Object.entries(map.global)) {
      if (seen.has(k) && !(ctx === 'drone' && DRONE_OVERRIDES.has(k))) out.push(`${ctx}/global: ${k} = ${seen.get(k)} & ${a}`);
    }
  }
  const g = new Map();
  for (const [a, k] of Object.entries(map.global)) { if (g.has(k)) out.push(`global: ${k}`); g.set(k, a); }
  return out;
}
