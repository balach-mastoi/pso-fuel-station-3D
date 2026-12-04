/* Baseline vs PSO Standard (WS15.4, key X). A DOM clip-path wipe over a
   snapshot of the last frame reveals the swapped site; ctx.variant objects
   are shown/hidden; emits exhibit:baseline {on}. The banner explains the
   dealer-network reason (report §1.8.2) respectfully. */
import { esc } from './fmt.js';

export function createBaseline(E) {
  const { ctx, fmt } = E;
  const { hud, bus, variant, renderer } = ctx;
  let on = false, banner = null, wiping = false;

  function apply(v) {
    for (const o of variant.flagship) o.visible = !v;
    for (const o of variant.baseline) o.visible = v;
  }
  function snapshot() {
    try { return renderer.domElement.toDataURL('image/jpeg', 0.85); } catch { return null; }
  }
  function wipe(src) {
    if (!src || ctx.settings.reducedMotion) return;
    const w = document.createElement('div'); w.id = 'wipe';
    w.innerHTML = `<img alt=""><div class="edge"></div>`;
    w.querySelector('img').src = src; document.body.append(w);
    const img = w.querySelector('img'), edge = w.querySelector('.edge');
    const t0 = performance.now(), D = 1300; wiping = true;
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / D), e = k * k * (3 - 2 * k);
      const x = (e * 100).toFixed(2);
      img.style.clipPath = `inset(0 0 0 ${x}%)`; edge.style.left = `calc(${x}% - 2px)`;
      if (k < 1) requestAnimationFrame(step); else { w.remove(); wiping = false; }
    };
    requestAnimationFrame(step);
  }
  function showBanner() {
    banner?.remove(); banner = null;
    if (!on) return;
    banner = document.createElement('div'); banner.className = 'railcard'; banner.dataset.hudControl = '1';
    banner.innerHTML = `<b>⚖️ A typical dealer-run station today</b><div class="ui-note" style="max-width:300px">${esc('Most PSO outlets are run by independent dealers, so standards vary by outlet')} (report §1.8.2). ${esc(fmt.val('outlets'))} outlets nationwide (${esc(fmt.src('outlets'))}).</div>
      <button class="btn" data-b="why">Why?</button> <button class="btn" data-b="back">Back to PSO Standard (X)</button>`;
    banner.querySelector('[data-b=why]').onclick = () => E.insight.card('baseline');
    banner.querySelector('[data-b=back]').onclick = () => set(false);
    E.rail().append(banner);
  }
  function set(v) {
    v = !!v; if (v === on) return;
    const src = snapshot();
    on = v; apply(on); wipe(src); showBanner();
    bus.emit('exhibit:baseline', { on });
    if (!variant.baseline.length) hud.toast(on ? 'Baseline view: the world builders have not registered baseline props yet — the flagship stays visible.' : 'PSO Standard', { kind: 'info' });
    else hud.toast(on ? 'Baseline: a typical dealer-run station today' : 'PSO Standard — the flagship', { kind: on ? 'warn' : 'good' });
  }
  return { set, toggle: () => set(!on), get on() { return on; }, get wiping() { return wiping; } };
}
