/* Capstone Insight cards (WS15.1): card rendering, key I near a spot, the
   "Show me" live demos, the card index and the Capstone hub panel. */
import { CARDS, CARD_IDS } from './cards.js';
import { SIM, esc } from './fmt.js';
import { createCineCam, viewFor } from './cam.js';

export function createInsight(E) {
  const { ctx, fmt } = E;
  const { hud, services, bus } = ctx;
  const cam = createCineCam(ctx, 'inspect', 45);
  let showing = null, showTimer = 0, rail = null;

  /* world position of a card: a registered spot if any, else its fallback */
  function spotOf(id) {
    const s = ctx.insight.spots.find(p => p.id === id);
    if (s) return [s.x, s.y ?? 1.5, s.z];
    return CARDS[id]?.at || [0, 1.5, -30];
  }
  function playerPos() {
    const p = services.player?.position;
    if (p && Number.isFinite(p.x)) return p;
    return (ctx.R.activeCamera || ctx.camera).position;
  }

  function evidenceHTML(c) {
    if (!c.evidence.length) return `<div class="ev"><span class="n">${SIM}</span><span>${esc(c.sim || 'Simulated demonstration — not a survey finding.')}</span></div>`;
    return c.evidence.filter(fmt.has).map(k => `<div class="ev" title="Report §${esc(fmt.section(k))} — capstone.json stats.${k}">
      <span class="n">${esc(fmt.val(k))}</span><span>${esc(fmt.label(k))}<small>${esc(fmt.test(k))} · ${esc(fmt.src(k))}</small></span></div>`).join('')
      + (c.sim ? `<div class="ui-note">${SIM} ${esc(c.sim)}</div>` : '');
  }
  function recHTML(c) {
    if (!c.rec.length) return '<div class="ui-note">A design response to the customer profile in the findings; not one of the seven numbered recommendations.</div>';
    return c.rec.map(l => { const r = fmt.rec(l); if (!r) return ''; return `<div class="rec"><b>(${l}) ${esc(r.title)}</b><br>${esc(r.text)} <span class="src-tag">§${esc(r.section)}</span></div>`; }).join('');
  }
  function capexOf(c) {
    if (c.capex) return { capex: c.capex, why: c.capexWhy };
    const r = fmt.rec(c.rec[0]); return r ? { capex: r.capex, why: r.capexWhy } : { capex: 'Low', why: '' };
  }

  function card(id) {
    const c = CARDS[id]; if (!c) { hud.toast('Unknown Insight card'); return; }
    const cx = capexOf(c);
    hud.openPanel({ id: 'card:' + id, wide: true, title: `${c.icon} ${c.name}`, render(el) {
      el.innerHTML = `<div class="icard">
        <div><h3>The problem</h3><div>${esc(c.problem.text)}</div><div class="src-tag">Report ${c.problem.section === 'HSE' ? 'HSE compliance (WS16)' : '§' + esc(c.problem.section)}</div></div>
        <div><h3>The evidence</h3>${evidenceHTML(c)}</div>
        <div><h3>Recommendation</h3>${recHTML(c)}</div>
        <div><h3>How it works here</h3><div>${esc(c.how)}</div>
          <h3 style="margin-top:10px">Affordability</h3><span class="capex ${cx.capex}">${cx.capex} capex</span> <span class="ui-note">${esc(cx.why)}</span>
          <div class="ui-note">Mindful of PSO’s receivables (${esc(fmt.val('receivables'))}, ${esc(fmt.src('receivables'))}): low-capex steps first. No rupee costs are invented.</div></div>
        <div class="full actions"><button class="btn primary" data-act="show">▶ Show me</button><button class="btn" data-act="all">All Insight cards</button><button class="btn" data-act="close">Close</button></div>
      </div>`;
      el.querySelector('[data-act=show]').onclick = () => showMe(id);
      el.querySelector('[data-act=all]').onclick = () => index();
      el.querySelector('[data-act=close]').onclick = () => hud.closePanel();
    } });
    bus.emit('exhibit:card', { id });
  }

  function endShow() {
    if (!showing) return;
    showing = null; cam.end(true); clearTimeout(showTimer);
    rail?.remove(); rail = null; removeAnyKey();
  }
  let anyKeyOff = null;
  function removeAnyKey() { if (anyKeyOff) { removeEventListener('keydown', anyKeyOff, true); anyKeyOff = null; } }

  /* "Show me": fly the camera to the feature and trigger its live demo */
  function showMe(id) {
    const c = CARDS[id]; if (!c) return;
    hud.closePanel();
    if (E.tour?.active) E.tour.stop();
    endShow();
    const [x, y, z] = spotOf(id);
    const v = viewFor(x, z, y);
    if (!cam.begin()) { hud.toast('Camera busy — try again in a moment', { kind: 'warn' }); return; }
    showing = id;
    const p = ctx.camera.position;
    cam.play({ path: [[p.x, p.y, p.z], [(p.x + v.from[0]) / 2, Math.max(p.y, v.from[1]) + 6, (p.z + v.from[2]) / 2], v.from], looks: [[x, y, z], [x, y, z]], dur: ctx.settings.reducedMotion ? 0.8 : 3 });
    const d = c.demo || 'fly';
    let note = '';
    try {
      if (d.startsWith('summon:')) { if (services.journey?.summon) { services.journey.summon(d.slice(7)); note = 'A simulated customer is on the way.'; } }
      else if (d === 'density') { if (services.forecourt?.densityCheck) { services.forecourt.densityCheck(3); note = 'The attendant runs a density check.'; } }
      else if (d === 'xray') { if (services.forecourt?.xray) { services.forecourt.xray(true); note = 'Safety X-ray on (Z toggles it).'; } }
      else if (d === 'tanker') { if (services.forecourt?.tanker) { services.forecourt.tanker(); note = 'A tanker is coming in to decant.'; } else if (services.journey?.summon) { services.journey.summon('tanker'); note = 'A tanker is on the way.'; } }
      else if (d.startsWith('phone:')) { if (services.phone?.open) { services.phone.open(d.slice(6)); note = 'The PSO app is open on the phone.'; } }
      else if (d === 'baseline') { E.baseline?.toggle(); note = 'Press X again to swap back.'; }
    } catch (e) { console.warn('[exhibit] show me', id, e); }
    rail = document.createElement('div'); rail.className = 'railcard'; rail.dataset.hudControl = '1';
    rail.innerHTML = `<b>${c.icon} ${esc(c.name)}</b><div class="ui-note">${esc(note || c.how)}</div><button class="btn">↩ Return (any key)</button>`;
    rail.querySelector('button').onclick = endShow;
    E.rail().append(rail);
    showTimer = setTimeout(endShow, 22000);
    /* any key returns (and is swallowed so it doesn't also trigger its action) */
    setTimeout(() => { if (showing !== id) return; anyKeyOff = (e) => { if (e.isTrusted) { e.stopImmediatePropagation(); e.preventDefault(); endShow(); } }; addEventListener('keydown', anyKeyOff, true); }, 400);
    bus.emit('exhibit:showme', { id, demo: d });
  }

  function index() {
    hud.openPanel({ id: 'cards', wide: true, title: '📊 Capstone Insight cards', render(el) {
      el.innerHTML = `<div class="ui-note">Every feature in the flagship exists because the survey asked for it. Walk up to an <b>i</b> marker and press <kbd>I</kbd>, or pick a card.</div><div class="cardlist">${CARD_IDS.map(id => `<button class="btn" data-card="${id}">${CARDS[id].icon} ${esc(CARDS[id].name)}</button>`).join('')}</div>`;
      el.querySelectorAll('[data-card]').forEach(b => { b.onclick = () => card(b.dataset.card); });
    } });
  }

  /* key I — nearest spot within its radius, else the index */
  function nearest() {
    const p = playerPos();
    let s = ctx.insight.nearest(p.x, p.z);
    if (!s) { /* fall back to card default spots */
      let bd = 9; for (const id of CARD_IDS) { const a = CARDS[id].at; const d = Math.hypot(a[0] - p.x, a[2] - p.z); if (d < bd) { bd = d; s = { id }; } }
    }
    return s;
  }
  function keyI() { const s = nearest(); if (s && CARDS[s.id]) card(s.id); else { hud.toast('No Insight card within reach — here are all of them.', { kind: 'info' }); index(); } return true; }

  function hub() {
    const fc = services.forecourt;
    hud.openPanel({ id: 'capstone', wide: true, title: '📊 Capstone — the business case', render(el) {
      const btns = [
        ['tour', '🎬 ' + 'Start the Capstone Tour', () => { hud.closePanel(); E.tour.start(); }],
        ['kpi', '📈 Live KPI board (K)', () => { E.kpi.open(); }],
        ['baseline', `⚖️ Baseline vs PSO Standard (X) — ${E.baseline.on ? 'showing baseline' : 'showing flagship'}`, () => { hud.closePanel(); E.baseline.toggle(); }],
      ];
      if (fc?.xray) btns.push(['xray', '🩻 Safety X-ray (Z)', () => { hud.closePanel(); fc.xray(); }]);
      if (fc?.drill) btns.push(['drill', '🧯 Safety drill (Y)', () => { hud.closePanel(); fc.drill(); }]);
      el.innerHTML = `<div class="hub-top">${btns.map(b => `<button class="btn ${b[0] === 'tour' ? 'primary' : ''}" data-h="${b[0]}">${b[1]}</button>`).join('')}</div>
        <div class="ui-note">${esc(fmt.report.group || '')} · ${esc(fmt.report.university || '')} · Supervisor ${esc(fmt.report.supervisor || '')}. Survey sample N = ${esc(String(fmt.report.sampleN ?? ''))} (§3.4.1). Numbers come from the report; anything modelled is tagged ${SIM}.</div>
        <div class="ui-h">Insight cards</div><div class="cardlist">${CARD_IDS.map(id => `<button class="btn" data-card="${id}">${CARDS[id].icon} ${esc(CARDS[id].name)}</button>`).join('')}</div>`;
      btns.forEach(b => { el.querySelector(`[data-h=${b[0]}]`).onclick = b[2]; });
      el.querySelectorAll('[data-card]').forEach(b => { b.onclick = () => card(b.dataset.card); });
    } });
  }

  return { card, showMe, endShow, index, hub, keyI, nearest, spotOf, get showing() { return showing; } };
}
