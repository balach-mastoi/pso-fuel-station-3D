/* Attract mode (WS15.5). After 90 s with no input (and no panel, tour,
   title or demo running) a silent loop of station shots across golden →
   evening → night → rain → morning plays with headline findings and the
   logos. Any input returns exactly to where the player was (camera owner,
   transform, weather, clock, HUD). ?attract=<seconds> overrides the delay. */
import { createCineCam } from './cam.js';
import { esc } from './fmt.js';

export function createAttract(E) {
  const { ctx, fmt } = E;
  const { hud, services, input, bus, tex } = ctx;
  const cam = createCineCam(ctx, 'attract', 40);
  const q = new URLSearchParams(location.search);
  const DELAY = Math.max(3, +(q.get('attract') || 90));
  const SHOTS = [
    { weather: 'golden', path: [[120, 40, -120], [60, 22, -85], [10, 14, -62]], look: [0, 4, -30], dur: 16, k: 'storeRarelyNever', h: (v) => `${v} rarely or never visit the store — so the store comes to the car` },
    { weather: 'evening', path: [[70, 9, -50], [55, 6, -40], [45, 5, -26]], look: [52, 2, -30], dur: 14, k: 'female', h: (v) => `${v} of respondents were women — meet PSO Shaheen` },
    { weather: 'night', path: [[-45, 12, -70], [0, 10, -62], [45, 12, -70]], look: [0, 4, -30], dur: 18, k: 'fqtToBr', h: (v) => `Fuel quality & trust drives brand reputation (${v})` },
    { weather: 'rainy', path: [[30, 6, -14], [10, 4, -10], [-10, 4, -12]], look: [0, 2, 4], dur: 14, k: 'needWashrooms', h: (v) => `${v} say cleanliness & washrooms need improving most` },
    { weather: 'morning', path: [[75, 16, -24], [62, 9, -8], [50, 6, 0]], look: [57, 2, 4], dur: 14, k: 'ev1Awareness', h: (v) => `EV awareness is the lowest-rated item (${v}) — the EV hub fixes that` },
    { weather: 'golden', path: [[-25, 12, 28], [5, 8, 34], [30, 9, 30]], look: [10, 1, 52], dur: 14, k: 'neutral', h: (v) => `${v} are neutral today — every upgrade is for them` },
  ];
  let active = false, i = 0, ui = null, t0 = 0;
  const saved = { weather: null, hour: null, hidden: false, context: 'walk', lock: true };

  function buildUI() {
    ui = document.createElement('div'); ui.id = 'attractUI';
    ui.innerHTML = `<div class="logos"><canvas width="88" height="88" data-l="pso"></canvas><canvas width="210" height="60" data-l="ss"></canvas><canvas width="150" height="60" data-l="vibe"></canvas></div>
      <div class="head"></div><div class="press">Press any key to explore</div>`;
    try {
      tex.drawRoundel(ui.querySelector('[data-l=pso]').getContext('2d'), 44, 44, 86);
      tex.drawShopStop(ui.querySelector('[data-l=ss]').getContext('2d'), 0, 6, 210, 48);
      tex.drawVibe(ui.querySelector('[data-l=vibe]').getContext('2d'), 0, 0, 150, 60, '#fff');
    } catch (e) { console.warn(e); }
    document.body.append(ui);
  }
  function play() {
    const s = SHOTS[i % SHOTS.length];
    try { services.weather?.set?.(s.weather, { instant: true }); } catch (e) { console.warn(e); }
    const head = ui.querySelector('.head');
    head.innerHTML = `${esc(s.h(fmt.val(s.k)))}<small>${esc(fmt.label(s.k))} — ${esc(fmt.src(s.k))} · PSO Future Forecourt · ${esc(fmt.report.group || '')}</small>`;
    cam.play({ path: s.path, look: s.look, dur: s.dur, ease: 'linear' }, () => { i++; if (active) play(); });
  }
  function swallow(e) { if (!active || !e.isTrusted) return; e.stopImmediatePropagation(); e.preventDefault(); exit(); }
  function start() {
    if (active || !cam.begin()) return;
    active = true; t0 = performance.now(); i = 0;
    const w = services.weather?.get?.(); saved.weather = w?.id || null; saved.hour = w?.hour ?? null;
    saved.hidden = hud.hidden; saved.context = input.context; saved.lock = input.wantsLock;
    hud.setHidden(true); input.wantsLock = false; input.unlock();
    if (!ui) buildUI(); ui.hidden = false;
    for (const ev of ['keydown', 'mousedown', 'touchstart', 'wheel']) addEventListener(ev, swallow, { capture: true, passive: false });
    play();
    bus.emit('exhibit:attract', { on: true });
  }
  function exit() {
    if (!active) return;
    active = false; cam.end(true);
    for (const ev of ['keydown', 'mousedown', 'touchstart', 'wheel']) removeEventListener(ev, swallow, { capture: true });
    if (ui) ui.hidden = true;
    hud.setHidden(saved.hidden); input.wantsLock = saved.lock;
    if (saved.weather) { try { services.weather?.set?.(saved.weather, { instant: true }); if (saved.hour != null) services.weather?.setClock?.(saved.hour); } catch (e) { console.warn(e); } }
    input.touchActivity?.();
    bus.emit('exhibit:attract', { on: false });
  }
  ctx.addUpdate('exhibit:attract', () => {
    if (active) { if (performance.now() - t0 > 1200 && input.idleSeconds < 0.4) exit(); return; }
    if (input.idleSeconds >= DELAY && E.titleDone && !hud.panelOpen && !E.tour?.active && !E.insight?.showing && !ctx.services.drone?.active) start();
  }, 4);
  return { start, exit, get active() { return active; }, delay: DELAY };
}
