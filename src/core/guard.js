/* Subsystem guards: a subsystem that throws is disabled (only itself) and
   reported to the diagnostics overlay — never a blank screen. */
export const DIAG = { failures: [], fallbacks: [], disabled: new Set(), warnings: [] };
export function guard(name, fn) {
  return function guarded(...args) {
    if (DIAG.disabled.has(name)) return undefined;
    try { return fn.apply(this, args); }
    catch (e) { fail(name, e); return undefined; }
  };
}
export async function guardAsync(name, fn) {
  try { return await fn(); } catch (e) { fail(name, e); return undefined; }
}
export function fail(name, e) {
  DIAG.disabled.add(name);
  DIAG.failures.push({ name, message: String(e && e.message || e), stack: String(e && e.stack || '').split('\n').slice(0, 4).join('\n') });
  console.warn(`[guard] subsystem "${name}" disabled:`, e);
}
export function fallback(what) { DIAG.fallbacks.push(what); }
