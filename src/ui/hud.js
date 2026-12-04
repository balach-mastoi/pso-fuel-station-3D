/* HUD CORE (R12). Nothing permanent on the left edge except a small
   auto-hiding brand mark. A compact bottom-centre dock (≤ 8 buttons), a
   context prompt under the crosshair, a top-right status chip, top-centre
   toasts, bottom captions, and one modal panel host. Other modules call:
     hud.toast(msg, {kind, ms}) · hud.caption(text, {speaker, ms}) · hud.prompt(text|null)
     hud.status({area, time, weather, music}) · hud.addDock({id, icon, label, onClick, order})
     hud.openPanel({id, title, wide, render(el), onClose}) · hud.closePanel() · hud.panelOpen
     hud.setHidden(bool) · hud.el (root) · hud.layer(name) → a full-screen layer div */
import { roundelTex, drawRoundel } from '../engine/textures.js';

export function createHud(root, bus, input, settings) {
  root.innerHTML = `
    <div id="brandmark" title="PSO Future Forecourt V2"><canvas width="96" height="96"></canvas><span>Hyderabad Flagship</span></div>
    <div id="crosshair"></div>
    <div id="prompt" hidden></div>
    <div id="status"><span class="area"></span><span class="sep">·</span><span class="time"></span><span class="wx"></span><span class="mus" hidden>♪</span></div>
    <div id="toasts"></div>
    <div id="captions"></div>
    <nav id="dock" aria-label="Main controls"></nav>
    <div id="layers"></div>
    <div id="panelHost" hidden><div class="panel" role="dialog" aria-modal="true"><header><h2></h2><button class="x" aria-label="Close">✕</button></header><div class="body"></div></div></div>`;
  const $ = (s) => root.querySelector(s);
  { const c = $('#brandmark canvas'); drawRoundel(c.getContext('2d'), 48, 48, 92); }
  const dockItems = [];
  let hidden = false, panel = null, brandTimer = 0;
  const hud = {
    el: root,
    get panelOpen() { return !!panel; },
    toast(msg, { kind = 'info', ms = 3800, icon = '' } = {}) {
      const d = document.createElement('div'); d.className = 'toast ' + kind; d.innerHTML = (icon ? `<b>${icon}</b> ` : '') + msg;
      $('#toasts').prepend(d); const all = $('#toasts').children; while (all.length > 4) all[all.length - 1].remove();
      setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 400); }, ms);
      return d;
    },
    caption(textStr, { speaker = '', ms = 3500 } = {}) {
      if (!settings.captions) return;
      const c = $('#captions'); const d = document.createElement('div'); d.className = 'cap';
      d.innerHTML = speaker ? `<b>${speaker}:</b> ${textStr}` : textStr; c.append(d);
      while (c.children.length > 3) c.firstChild.remove();
      setTimeout(() => d.remove(), ms);
    },
    prompt(t) { const p = $('#prompt'); if (!t) { p.hidden = true; return; } if (p.textContent !== t) p.innerHTML = t; p.hidden = false; },
    status({ area, time, weather, music } = {}) {
      if (area != null) $('#status .area').textContent = area;
      if (time != null) $('#status .time').textContent = time;
      if (weather != null) $('#status .wx').innerHTML = weather;
      if (music != null) $('#status .mus').hidden = !music;
    },
    addDock({ id, icon, label, onClick, order = 50, key = '' }) {
      if (dockItems.length >= 8) { console.warn('dock full, ignoring', id); return null; }
      const b = document.createElement('button'); b.className = 'dockbtn'; b.dataset.id = id; b.dataset.order = order;
      b.innerHTML = `<span class="ic">${icon}</span><span class="lb">${label}${key ? ` <kbd>${key}</kbd>` : ''}</span>`;
      b.setAttribute('aria-label', label);
      b.addEventListener('click', (e) => { e.stopPropagation(); onClick(e); });
      dockItems.push(b); dockItems.sort((a, c) => a.dataset.order - c.dataset.order);
      const dock = $('#dock'); dock.innerHTML = ''; dockItems.forEach(x => dock.append(x));
      return b;
    },
    layer(name) { let l = root.querySelector(`#layers > [data-layer="${name}"]`); if (!l) { l = document.createElement('div'); l.className = 'layer'; l.dataset.layer = name; $('#layers').append(l); } return l; },
    openPanel(spec) {
      if (panel) hud.closePanel();
      panel = spec; const host = $('#panelHost'); host.hidden = false;
      host.querySelector('.panel').classList.toggle('wide', !!spec.wide);
      host.querySelector('h2').textContent = spec.title || '';
      const body = host.querySelector('.body'); body.innerHTML = ''; spec.render(body);
      input.unlock(); input.enabled = false; bus.emit('ui:panel', { id: spec.id, open: true });
    },
    closePanel() {
      if (!panel) return; const p = panel; panel = null; $('#panelHost').hidden = true; input.enabled = true;
      try { p.onClose && p.onClose(); } catch (e) { console.warn(e); }
      bus.emit('ui:panel', { id: p.id, open: false });
    },
    setHidden(h) { hidden = h; root.classList.toggle('hud-hidden', h); bus.emit('ui:hud', { hidden: h }); },
    get hidden() { return hidden; },
    /* layout gate (WS14.1): returns a list of overlapping/clipped controls */
    checkLayout() {
      const sel = ['#dock', '#status', '#prompt:not([hidden])', '#crosshair', '#brandmark', ...[...root.querySelectorAll('[data-hud-control]')].map((e, i) => { e.dataset.hudIdx = i; return `[data-hud-idx="${i}"]`; })];
      const rects = []; const issues = [];
      for (const s of sel) { const e = root.querySelector(s); if (!e || e.offsetParent === null) continue; const r = e.getBoundingClientRect(); if (!r.width) continue; rects.push([s, r]);
        if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) issues.push(`${s} clipped`); }
      for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) { const a = rects[i][1], b = rects[j][1];
        if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) issues.push(`${rects[i][0]} overlaps ${rects[j][0]}`); }
      if (issues.length) bus.emit('layout:overflow', { issues: issues.join('; ') });
      return issues;
    },
  };
  $('#panelHost .x').addEventListener('click', () => hud.closePanel());
  $('#panelHost').addEventListener('click', (e) => { if (e.target.id === 'panelHost') hud.closePanel(); });
  input.onKey('Escape', () => { if (panel) { hud.closePanel(); return true; } return false; }, 'any', 100);
  input.onKey('KeyH', () => { hud.setHidden(!hidden); return true; }, 'walk');
  input.onKey('Ctrl+KeyH', () => { hud.setHidden(!hidden); return true; }, 'any');
  /* brand mark auto-hides after 6 s without pointer near it */
  const bm = $('#brandmark'); const showBrand = () => { bm.classList.remove('dim'); clearTimeout(brandTimer); brandTimer = setTimeout(() => bm.classList.add('dim'), 6000); };
  showBrand(); addEventListener('mousemove', (e) => { if (e.clientX < 160 && e.clientY < 90) showBrand(); });
  return hud;
}
