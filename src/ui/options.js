/* Options menu (WS14.3, key O). Tabs: Graphics, Weather & Time, Audio,
   Controls, Camera, Accessibility, Language, About. Every change goes
   through setSetting(): persisted with ctx.saveSettings() and broadcast as
   bus 'settings:change' {key, value}. */
import { TIERS } from '../core/config.js';
import { t, isRTL } from './i18n.js';
import { setSetting, getSetting, COLOR_BLIND } from './a11y.js';
import { CONTEXTS, LABELS, keyName, effectiveMap, conflicts, FIXED } from './keys.js';
import { copyDiagnostics } from './diagnostics.js';
import { esc } from '../exhibit/fmt.js';

const TABS = ['graphics', 'weather', 'audio', 'controls', 'camera', 'access', 'language', 'about'];
const VOL_LABELS = { master: 'Master', music: 'Music', ambience: 'Ambience', nature: 'Nature & birds', animals: 'Animals', forecourt: 'Forecourt & pumps', city: 'City traffic', player: 'Player & vehicle', ui: 'Interface', voice: 'Voices' };

export function createOptions(U) {
  const { ctx } = U;
  const { hud, services, R, renderer } = ctx;
  let tab = 'graphics', body = null, cancelCapture = null;

  /* ---------- small control builders ---------- */
  function row(label, control, note = '') {
    const r = document.createElement('div'); r.className = 'ui-row';
    const l = document.createElement('label'); l.textContent = label; r.append(l, ...[].concat(control));
    if (note) { const n = document.createElement('div'); n.className = 'ui-note'; n.style.flexBasis = '100%'; n.innerHTML = note; r.append(n); }
    return r;
  }
  function toggle(get, set, aria) {
    const b = document.createElement('button'); b.className = 'toggle' + (get() ? ' on' : ''); b.setAttribute('role', 'switch'); b.setAttribute('aria-label', aria); b.setAttribute('aria-checked', String(!!get()));
    b.onclick = () => { const v = !get(); set(v); b.classList.toggle('on', v); b.setAttribute('aria-checked', String(v)); };
    return b;
  }
  const tog = (key, label, note) => row(label, toggle(() => getSetting(ctx, key), (v) => setSetting(ctx, key, v), label), note);
  function range(get, set, min, max, step, show, aria) {
    const i = document.createElement('input'); i.type = 'range'; i.min = min; i.max = max; i.step = step; i.value = get(); i.setAttribute('aria-label', aria);
    const v = document.createElement('span'); v.className = 'v'; v.textContent = show(+i.value);
    i.oninput = () => { v.textContent = show(+i.value); set(+i.value, false); };
    i.onchange = () => set(+i.value, true);
    return [i, v];
  }
  function select(opts, get, set, aria) {
    const s = document.createElement('select'); s.setAttribute('aria-label', aria);
    for (const [v, l] of opts) { const o = document.createElement('option'); o.value = v; o.textContent = l; s.append(o); }
    s.value = get(); s.onchange = () => set(s.value); return s;
  }
  function button(label, fn, cls = 'btn') { const b = document.createElement('button'); b.className = cls; b.innerHTML = label; b.onclick = fn; return b; }
  const h = (text) => { const d = document.createElement('div'); d.className = 'ui-h'; d.textContent = text; return d; };
  const note = (html) => { const d = document.createElement('div'); d.className = 'ui-note'; d.innerHTML = html; return d; };

  /* ---------- tabs ---------- */
  const T = {
    graphics(el) {
      const cur = ctx.settings.tier || 'auto';
      const reloadBtn = button('↻ ' + t('reload'), () => location.reload(), 'btn primary'); reloadBtn.hidden = true;
      el.append(row(t('quality'), [select([['auto', 'Auto (detect)'], ...Object.entries(TIERS).map(([k, v]) => [k, v.name + (k === 'exhibition' ? ' — tuned for exhibition laptops' : '')])], () => cur, (v) => {
        setSetting(ctx, 'tier', v);
        const tier = TIERS[v === 'auto' ? ctx.tierName : v];
        if (tier) R.setTier(tier, ctx.settings.renderScale || 1);
        if (R.bloom && tier) R.bloom.enabled = tier.bloom && ctx.settings.gfx.bloom;
        reloadBtn.hidden = (v === 'auto' ? ctx.tierName : v) === ctx.tierName;
      }, t('quality')), reloadBtn], `Running <b>${esc(TIERS[ctx.tierName]?.name || ctx.tierName)}</b>. Pixel ratio and bloom change now; grass, trees, crowds, traffic and shadow resolution are built at boot, so they need a reload.`));
      el.append(row(t('renderScale'), range(() => ctx.settings.renderScale || 1, (v, commit) => { R.setTier(ctx.tier, v); if (commit) setSetting(ctx, 'renderScale', v); }, 0.5, 1, 0.05, (v) => Math.round(v * 100) + ' %', t('renderScale'))));
      el.append(h(t('features')));
      const gfx = ctx.settings.gfx;
      const setG = (k, v) => { setSetting(ctx, 'gfx', { ...ctx.settings.gfx, [k]: v }); applyGfx(ctx); };
      el.append(row('Bloom (LED glow)', toggle(() => gfx.bloom, (v) => setG('bloom', v), 'Bloom')));
      el.append(row('Sun shadows', toggle(() => gfx.shadows, (v) => setG('shadows', v), 'Shadows')));
      if (R.smaa) el.append(row('Anti-aliasing (SMAA)', toggle(() => gfx.smaa, (v) => setG('smaa', v), 'SMAA')));
      /* features exposed by other modules: service.toggles = [{id,label,get(),set(v)}] */
      for (const [name, svc] of Object.entries(services)) {
        if (!svc || !Array.isArray(svc.toggles)) continue;
        for (const f of svc.toggles) { try { el.append(row(f.label, toggle(() => !!f.get(), (v) => { f.set(v); ctx.bus.emit('settings:change', { key: `${name}.${f.id}`, value: v }); }, f.label))); } catch (e) { console.warn(e); } }
      }
      el.append(h(t('diagnostics')));
      el.append(row(t('diagnostics'), toggle(() => U.diag.on, (v) => { U.diag.set(v); setSetting(ctx, 'diag', v); }, t('diagnostics')), 'FPS, frame time, draw calls, triangles, heap, fallbacks and failures.'));
      el.append(row('', [button('📋 ' + t('copyDiag'), () => copyDiagnostics(ctx), 'btn primary')], 'Copies window.PSO.stats() with browser and GPU details. <b>Report fps from the real exhibition laptop GPU</b> — software rendering (SwiftShader) is not representative.'));
    },
    weather(el) {
      const W = services.weather;
      if (!W?.set) { el.append(note('The atmosphere module is not running (see the diagnostics overlay), so weather and time controls are unavailable.')); return; }
      el.append(h(t('presets')));
      const g = document.createElement('div'); g.className = 'ui-grid';
      const presets = W.presets?.length ? W.presets : ['morning', 'dawn', 'sunlight', 'noon', 'golden', 'evening', 'night', 'windy', 'rainy', 'stormy', 'monsoon', 'dust', 'mist'].map(id => ({ id, name: id[0].toUpperCase() + id.slice(1), icon: '' }));
      const curId = () => { try { return W.get?.().id; } catch { return null; } };
      for (const p of presets) {
        const b = button(`${p.icon || ''} ${esc(p.name)}`, () => { W.set(p.id, { duration: 3 }); g.querySelectorAll('.btn').forEach(x => x.classList.toggle('on', x === b)); });
        if (curId() === p.id) b.classList.add('on'); g.append(b);
      }
      el.append(g);
      el.append(h(t('timeOfDay')));
      if (W.setClock) {
        const hr = (() => { try { return W.get?.().hour ?? 12; } catch { return 12; } })();
        el.append(row(t('timeOfDay'), range(() => hr, (v) => W.setClock(v), 0, 24, 0.25, (v) => `${String(Math.floor(v) % 24).padStart(2, '0')}:${String(Math.round((v % 1) * 60)).padStart(2, '0')}`, t('timeOfDay'))));
      }
      if (W.autoCycle) { let on = false; el.append(row(t('autoCycle'), toggle(() => on, (v) => { on = v; W.autoCycle(v ? 1 : 0); }, t('autoCycle')))); }
      el.append(note('Shortcuts: <kbd>G</kbd> weather wheel · <kbd>[</kbd> <kbd>]</kbd> previous / next preset.'));
    },
    audio(el) {
      for (const k of Object.keys(ctx.settings.volume)) {
        el.append(row(VOL_LABELS[k] || k, range(() => ctx.settings.volume[k], (v, commit) => { ctx.settings.volume[k] = v; if (commit) setSetting(ctx, 'volume.' + k, v); else ctx.bus.emit('settings:change', { key: 'volume.' + k, value: v }); }, 0, 1, 0.05, (v) => Math.round(v * 100) + ' %', VOL_LABELS[k] || k)));
      }
      el.append(h(t('music')));
      const M = services.audio?.music;
      el.append(row(t('music'), toggle(() => (M ? !!M.on : ctx.settings.music), (v) => { if (M && !!M.on !== v) M.toggle?.(); setSetting(ctx, 'music', v); }, t('music')), M ? '' : 'The audio module is not running; the setting is saved for next time.'));
      const moods = M?.moods || ['auto', 'calm', 'bright', 'evening', 'night'];
      el.append(row(t('mood'), select(moods.map(m => [m, m[0].toUpperCase() + m.slice(1)]), () => ctx.settings.musicMood, (v) => { setSetting(ctx, 'musicMood', v); M?.setMood?.(v); }, t('mood'))));
      if (services.audio?.soundTest?.open) el.append(row('', [button('🔊 ' + t('soundTest'), () => { hud.closePanel(); services.audio.soundTest.open(); }, 'btn primary')], 'Plays every sound in the library with its name — useful to check headphones at the stand.'));
    },
    controls(el) {
      const keys = ctx.settings.keys || {};
      const eff = effectiveMap(keys);
      const bad = conflicts(keys);
      if (bad.length) el.append(note('⚠ Conflicts: ' + esc(bad.join('; '))));
      el.append(note('Click <b>Rebind</b>, then press a key. The action that used that key swaps to the old one, so nothing is lost. Fixed keys: <kbd>Esc</kbd> menu, <kbd>F1</kbd> help, <kbd>Ctrl</kbd>+<kbd>H</kbd> hide HUD while driving, <kbd>Space</kbd> <kbd>←</kbd> <kbd>→</kbd> and number keys inside the tour, mouse look and buttons.'));
      for (const c of CONTEXTS) {
        el.append(h({ global: 'Everywhere', walk: 'On foot', drive: 'Driving / riding', drone: 'Drone' }[c]));
        const tb = document.createElement('table'); tb.className = 'kbtable';
        tb.innerHTML = '<tr><th>Action</th><th>Key</th><th></th></tr>';
        for (const [a, code] of Object.entries(eff[c])) {
          const tr = document.createElement('tr'); if (FIXED.has(code)) tr.className = 'fixed';
          tr.innerHTML = `<td>${esc(LABELS[a] || a)}</td><td><kbd>${esc(keyName(code))}</kbd>${keys[`${c}.${a}`] ? ' <span class="src-tag">custom</span>' : ''}</td><td></td>`;
          if (!FIXED.has(code)) {
            const b = button(t('rebind'), () => {
              b.textContent = t('pressKey'); cancelCapture?.();
              cancelCapture = U.remap.capture((nc) => {
                cancelCapture = null;
                if (nc && !FIXED.has(nc) && nc !== 'F1') { const k2 = { ...(ctx.settings.keys || {}) }; if (nc === KEYDEF(c, a)) delete k2[`${c}.${a}`]; else k2[`${c}.${a}`] = nc; setSetting(ctx, 'keys', k2); U.remap.refresh(); }
                render();
              });
            });
            b.style.padding = '2px 8px'; tr.lastChild.append(b);
          } else tr.lastChild.textContent = t('fixed');
          tb.append(tr);
        }
        el.append(tb);
      }
      el.append(row('', [button(t('resetKeys'), () => { setSetting(ctx, 'keys', {}); U.remap.refresh(); render(); })]));
      el.append(note('Why <kbd>H</kbd> moves to <kbd>Ctrl</kbd>+<kbd>H</kbd> while driving: <kbd>H</kbd> is the horn in a vehicle. The drone deliberately reuses Z/X (gimbal), E (yaw), H (return home) and F (photo). See docs/CONTROLS.md.'));
    },
    camera(el) {
      el.append(row(t('fov'), range(() => ctx.settings.fov, (v, commit) => { if (ctx.cameraRig.is('player')) { ctx.camera.fov = v; ctx.camera.updateProjectionMatrix(); } if (commit) setSetting(ctx, 'fov', v); }, 60, 110, 1, (v) => v + '°', t('fov'))));
      el.append(tog('headBob', t('headBob')));
      el.append(row(t('sensitivity'), range(() => ctx.settings.sensitivity, (v, commit) => { ctx.settings.sensitivity = v; if (commit) setSetting(ctx, 'sensitivity', v); }, 0.3, 3, 0.05, (v) => v.toFixed(2) + '×', t('sensitivity'))));
      el.append(tog('invertY', t('invertY')));
    },
    access(el) {
      el.append(tog('captions', t('captions'), 'Captions for every voice line and important sound.'));
      el.append(tog('largeText', t('largeText')));
      el.append(row(t('colorBlind'), select(COLOR_BLIND, () => ctx.settings.colorBlind, (v) => setSetting(ctx, 'colorBlind', v), t('colorBlind')), 'Swaps good / warning / bad state colours for a safe palette (no screen filters).'));
      el.append(tog('reducedMotion', t('reducedMotion'), 'Cuts instead of camera flights, no UI animation.'));
      el.append(tog('photoSafe', t('photoSafe'), 'Lightning and screens glow slowly instead of flashing (always ≤ 3 flashes/s anyway).'));
      el.append(tog('calm', t('calm')));
      el.append(tog('animalFree', t('animalFree')));
      el.append(tog('insightMarkers', t('insightMarkers'), 'Floating <b>i</b> markers over features that have a Capstone Insight card.'));
      el.append(tog('tourSpeech', t('tourSpeech'), 'Uses the browser’s speech voice where available; captions are always shown.'));
    },
    language(el) {
      el.append(row(t('language'), select([['en', t('english')], ['ur', t('urdu')]], () => ctx.settings.language, (v) => { setSetting(ctx, 'language', v); U.relabel?.(); render(); }, t('language')), 'Menus switch language; safety and welcome signage in the world stays trilingual (English, اردو, سنڌي).'));
    },
    about(el) {
      const r = ctx.capstone.report || {};
      el.innerHTML = `<div style="display:flex;gap:14px;align-items:center"><canvas width="96" height="96" style="width:72px;height:72px"></canvas><div><b style="font-size:1.15em">PSO Future Forecourt V2 — Hyderabad Flagship</b><br><span class="ui-note">${esc(r.title || '')}</span></div></div>
        <div class="ui-h">Team</div><div>${esc(r.group || '')}, ${esc(r.university || '')}<br>${esc((r.members || []).join(' · '))}</div>
        <div class="ui-h">Supervisor</div><div>${esc(r.supervisor || '')}</div>
        <div class="ui-h">Client</div><div>${esc(r.client || '')} — ${esc(r.clientRep || '')}</div>
        <div class="ui-h">Licences</div><div class="ui-note">three.js — MIT licence. All 3D models, textures, sounds and music are generated procedurally in this file. PSO, Shop Stop and VIBE marks belong to Pakistan State Oil and are used for this student concept only; every other brand, plate and person is invented.</div>
        <div class="ui-h">Disclaimer</div><div class="ui-note">${esc(ctx.disclaimer)}</div>`;
      ctx.tex.drawRoundel(el.querySelector('canvas').getContext('2d'), 48, 48, 92);
    },
  };
  const KEYDEF = (c, a) => U.KEYMAP[c][a];

  function render() {
    if (!body) return;
    body.innerHTML = '';
    body.dir = isRTL() ? 'rtl' : 'ltr';
    const tabs = document.createElement('div'); tabs.className = 'ui-tabs'; tabs.setAttribute('role', 'tablist');
    for (const id of TABS) {
      const b = document.createElement('button'); b.textContent = t(id); b.dataset.tab = id; b.setAttribute('role', 'tab'); b.className = id === tab ? 'on' : '';
      b.onclick = () => { tab = id; render(); }; tabs.append(b);
    }
    const pane = document.createElement('div'); pane.setAttribute('role', 'tabpanel');
    body.append(tabs, pane);
    try { T[tab](pane); } catch (e) { console.warn('[options]', tab, e); pane.append(note('This section could not load: ' + esc(e.message))); }
  }
  function open(which) {
    if (which && TABS.includes(which)) tab = which;
    hud.openPanel({ id: 'options', wide: true, title: '⚙ ' + t('options'), render(el) { body = el; render(); }, onClose: () => { body = null; cancelCapture?.(); cancelCapture = null; } });
  }
  return { open, tabs: TABS, get tab() { return tab; }, render };
}

export function applyGfx(ctx) {
  const g = ctx.settings.gfx || {};
  if (ctx.R.bloom) ctx.R.bloom.enabled = !!(ctx.tier.bloom && g.bloom !== false);
  if (ctx.R.smaa) ctx.R.smaa.enabled = g.smaa !== false;
  const sh = g.shadows !== false;
  if (ctx.renderer.shadowMap.enabled !== sh) { ctx.renderer.shadowMap.enabled = sh; ctx.lights.sun.castShadow = sh; ctx.scene.traverse((o) => { if (o.material && !Array.isArray(o.material)) o.material.needsUpdate = true; }); }
}
