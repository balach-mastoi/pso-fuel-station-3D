/* The right-hand rail under the status chip: transient cards (diagnostics,
   baseline banner, "Show me" return card). Checked by hud.checkLayout(). */
export function getRail(hud) {
  let r = hud.el.querySelector('#rightRail');
  if (!r) { r = document.createElement('div'); r.id = 'rightRail'; hud.el.append(r); }
  return r;
}
/* bind a global key-map action; skipped in the drone context when the drone
   deliberately overrides that key (see DRONE_OVERRIDES in core/keymap.js) */
export function bindGlobal(input, code, fn, overrides, prio = 20) {
  return input.onKey(code, (e) => {
    if (input.context === 'drone' && overrides.has(code)) return false;
    return fn(e) !== false;
  }, 'any', prio);
}
