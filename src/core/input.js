/* Input: key state, key-press handlers with contexts, mouse look deltas,
   pointer lock on canvas click, Esc releases. Handlers return true to consume.
   Keys are ignored while focus is in a text field. */
export function createInput(canvas) {
  const down = new Set();
  const handlers = [];               // { code, fn, ctx: 'any'|'walk'|'drive'|'drone'|..., prio }
  const mouse = { dx: 0, dy: 0, locked: false, buttons: 0, x: 0, y: 0, wheel: 0 };
  let lastInput = performance.now();
  const I = {
    down, mouse, context: 'walk', enabled: true,
    get idleSeconds() { return (performance.now() - lastInput) / 1000; },
    isDown(code) { return I.enabled && down.has(code); },
    onKey(code, fn, ctx = 'any', prio = 0) { const h = { code, fn, ctx, prio }; handlers.push(h); handlers.sort((a, b) => b.prio - a.prio); return () => handlers.splice(handlers.indexOf(h), 1); },
    consumeMouse() { const d = { dx: mouse.dx, dy: mouse.dy, wheel: mouse.wheel }; mouse.dx = mouse.dy = mouse.wheel = 0; return d; },
    lock() { if (!mouse.locked && canvas.requestPointerLock) { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch { /* ignore */ } } },
    unlock() { if (document.pointerLockElement) document.exitPointerLock(); },
    touchActivity() { lastInput = performance.now(); },
  };
  const typing = (e) => { const t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable); };
  addEventListener('keydown', (e) => {
    lastInput = performance.now();
    if (typing(e)) return;
    let code = e.code; if (e.ctrlKey && code !== 'ControlLeft' && code !== 'ControlRight') code = 'Ctrl+' + code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'F1', 'Tab'].includes(e.code)) e.preventDefault();
    if (!e.repeat) {
      for (const h of handlers) {
        if (h.code !== code) continue;
        if (h.ctx !== 'any' && h.ctx !== I.context) continue;
        if (h.fn(e) === true) { e.preventDefault(); break; }
      }
    }
    if (!e.ctrlKey) down.add(e.code);
  });
  addEventListener('keyup', (e) => { down.delete(e.code); });
  addEventListener('blur', () => down.clear());
  addEventListener('mousemove', (e) => { lastInput = performance.now(); mouse.x = e.clientX; mouse.y = e.clientY; if (mouse.locked) { mouse.dx += e.movementX || 0; mouse.dy += e.movementY || 0; } });
  addEventListener('mousedown', (e) => { lastInput = performance.now(); mouse.buttons = e.buttons; });
  addEventListener('mouseup', (e) => { mouse.buttons = e.buttons; });
  addEventListener('wheel', (e) => { lastInput = performance.now(); mouse.wheel += Math.sign(e.deltaY); }, { passive: true });
  addEventListener('touchstart', () => { lastInput = performance.now(); }, { passive: true });
  canvas.addEventListener('click', () => { if (I.enabled && I.wantsLock !== false) I.lock(); });
  document.addEventListener('pointerlockchange', () => { mouse.locked = document.pointerLockElement === canvas; });
  return I;
}
