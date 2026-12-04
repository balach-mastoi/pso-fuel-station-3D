/* Diagnostics overlay (Options → Graphics) and "Copy diagnostics". */
import { getRail } from './rail.js';
import { BUDGETS } from '../core/config.js';

export function gpuInfo(renderer) {
  try {
    const gl = renderer.getContext(); const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    return { vendor: dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR), renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER), webgl2: renderer.capabilities.isWebGL2, maxTexture: renderer.capabilities.maxTextureSize };
  } catch { return { renderer: 'unknown' }; }
}

export function diagnosticsText(ctx) {
  const s = window.PSO?.stats?.() || {};
  const g = gpuInfo(ctx.renderer);
  const software = /swiftshader|llvmpipe|software/i.test(g.renderer || '');
  const out = {
    note: software ? 'SOFTWARE RENDERER detected — these fps numbers are NOT representative. Report fps measured on the real exhibition laptop GPU.' : 'Real-GPU fps is the number to report (measure after 30 s in the Exhibition preset).',
    time: new Date().toISOString(), url: location.href.split('?')[0].split('/').pop(), query: location.search,
    stats: s, budget: BUDGETS[ctx.tierName] || null, buildTimes: window.PSO?.buildTimes,
    gpu: g, navigator: { userAgent: navigator.userAgent, platform: navigator.platform, cores: navigator.hardwareConcurrency, memoryGB: navigator.deviceMemory ?? null, language: navigator.language },
    screen: { w: screen.width, h: screen.height, inner: `${innerWidth}x${innerHeight}`, dpr: devicePixelRatio },
    renderer: { pixelRatio: ctx.R.pixelRatio, bloom: ctx.R.bloom?.enabled, shadows: ctx.renderer.shadowMap.enabled },
    settings: { tier: ctx.settings.tier, renderScale: ctx.settings.renderScale },
    failures: ctx.diag.failures, fallbacks: ctx.diag.fallbacks,
  };
  return JSON.stringify(out, null, 2);
}

export async function copyDiagnostics(ctx) {
  const txt = diagnosticsText(ctx);
  try { await navigator.clipboard.writeText(txt); ctx.hud.toast('Diagnostics copied to the clipboard', { kind: 'good' }); return 'clipboard'; } catch { /* fall back */ }
  const ta = document.createElement('textarea'); ta.value = txt; ta.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(700px,90vw);height:60vh;z-index:40;background:#0b111b;color:#fff;border:1px solid #fff4;border-radius:10px;padding:10px;font:12px monospace';
  document.body.append(ta); ta.focus(); ta.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; }
  if (ok) { ta.remove(); ctx.hud.toast('Diagnostics copied', { kind: 'good' }); return 'execCommand'; }
  ctx.hud.toast('Select all and copy the text box (click outside to close)', { kind: 'warn', ms: 6000 });
  const close = (e) => { if (e.target !== ta) { ta.remove(); removeEventListener('mousedown', close, true); } };
  setTimeout(() => addEventListener('mousedown', close, true), 50);
  return 'textarea';
}

export function createDiagOverlay(ctx) {
  let box = null, off = null;
  const fmtN = (n) => (n == null ? '—' : n >= 1e6 ? (n / 1e6).toFixed(2) + ' M' : n >= 1e3 ? (n / 1e3).toFixed(1) + ' k' : String(n));
  function draw() {
    if (!box) return;
    const s = window.PSO?.stats?.() || {};
    const b = BUDGETS[ctx.tierName] || {};
    box.innerHTML = `<b>FPS</b> ${s.fps ?? '—'} · <b>frame</b> ${s.ms ?? '—'} ms<br><b>draw calls</b> ${s.drawCalls ?? '—'}${b.calls ? ' / ' + b.calls : ''}<br><b>triangles</b> ${fmtN(s.triangles)}${b.tris ? ' / ' + fmtN(b.tris) : ''}<br><b>heap</b> ${s.heap != null ? s.heap + ' MB' : 'n/a'} · <b>tier</b> ${ctx.tierName}<br><b>fallbacks</b> ${ctx.diag.fallbacks.length} · <b>failures</b> ${ctx.diag.failures.length}${ctx.diag.failures.length ? '<br>' + ctx.diag.failures.map(f => '✖ ' + f.name).join('<br>') : ''}`;
  }
  return {
    get on() { return !!box; },
    set(on) {
      if (on && !box) { box = document.createElement('div'); box.id = 'diagBox'; box.className = 'railcard'; box.dataset.hudControl = '1'; getRail(ctx.hud).prepend(box); draw(); off = ctx.addUpdate('ui:diag', draw, 4); }
      else if (!on && box) { box.remove(); box = null; off?.(); off = null; }
    },
  };
}
