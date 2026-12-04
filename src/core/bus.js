/* Event bus. Events are documented in docs/ARCHITECTURE.md. A short ring
   buffer of recent events feeds the e2e/acceptance logs (window.PSO.log). */
export function createBus() {
  const map = new Map();
  const log = [];
  const bus = {
    on(type, fn) { if (!map.has(type)) map.set(type, new Set()); map.get(type).add(fn); return () => bus.off(type, fn); },
    once(type, fn) { const off = bus.on(type, (p) => { off(); fn(p); }); return off; },
    off(type, fn) { map.get(type)?.delete(fn); },
    emit(type, payload = {}) {
      log.push({ t: +(performance.now() / 1000).toFixed(3), type, payload: safe(payload) });
      if (log.length > 4000) log.splice(0, 1000);
      const set = map.get(type);
      if (set) for (const fn of [...set]) { try { fn(payload); } catch (e) { console.warn('[bus]', type, e); } }
      const any = map.get('*');
      if (any) for (const fn of [...any]) { try { fn(type, payload); } catch (e) { /* ignore */ } }
    },
    log,
  };
  return bus;
}
function safe(p) {
  if (!p || typeof p !== 'object') return p;
  const o = {};
  for (const k in p) { const v = p[k]; if (v == null || typeof v !== 'object') o[k] = v; else if (Array.isArray(v) && v.length < 20 && v.every(x => typeof x !== 'object')) o[k] = v; }
  return o;
}
