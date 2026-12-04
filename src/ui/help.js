/* Help (F1): controls cheat sheet by context, reflecting any user rebinding. */
import { effectiveMap, LABELS, keyName } from './keys.js';
import { t } from './i18n.js';
import { esc } from '../exhibit/fmt.js';

export function createHelp(U) {
  const { ctx } = U;
  function section(title, rows) {
    return `<div><div class="ui-h">${esc(title)}</div><table class="kbtable">${rows.map(([k, l]) => `<tr><td style="width:44%"><kbd>${esc(k)}</kbd></td><td>${esc(l)}</td></tr>`).join('')}</table></div>`;
  }
  function open() {
    const m = effectiveMap(ctx.settings.keys || {});
    const rows = (c, extra = []) => [...Object.entries(m[c]).map(([a, code]) => [keyName(code), LABELS[a] || a]), ...extra];
    const ctxNow = ctx.input.context;
    ctx.hud.openPanel({ id: 'help', wide: true, title: '❔ ' + t('help'), render(el) {
      el.innerHTML = `<div class="ui-note">You are in <b>${esc({ walk: 'on foot', drive: 'driving', ride: 'riding', drone: 'drone', tour: 'tour' }[ctxNow] || ctxNow)}</b> mode. Keys can be changed in Options → Controls.</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:4px 18px">
        ${section('On foot', rows('walk', [['Mouse', 'Look (click the view to capture the pointer)'], ['Hold left mouse', 'Pet / stroke an animal']]))}
        ${section('Driving / riding', rows('drive'))}
        ${section('Everywhere', rows('global', [['Esc', 'Menu and release pointer'], ['Ctrl+H', 'Hide HUD (any mode)']]))}
        ${section('Drone', rows('drone'))}
        ${section('Capstone Tour (presenter)', [['Space', 'Pause / continue'], ['← →', 'Previous / next chapter'], ['1 … 14', 'Jump to chapter (two digits within 0.6 s)'], ['Esc', 'Exit tour']])}
        ${section('Touch (tablets)', [['Left stick', 'Move'], ['Drag the view', 'Look'], ['E / F buttons', 'Interact / enter vehicle']])}
        </div>`;
    } });
  }
  return { open };
}
