/* Guided Capstone Tour (WS15.2): fourteen chapters following the report's
   logic. Own spline camera (cameraRig 'tour', prio 50), captions always,
   optional speech, weather per chapter, a card/survey side panel.
   Presenter: Space pause · ← → skip · number keys jump (two digits within
   0.6 s, e.g. 1 then 2 = chapter 12) · Esc exits. Emits exhibit:chapter. */
import { CARDS } from './cards.js';
import { SIM, esc } from './fmt.js';
import { createCineCam } from './cam.js';

export function createTour(E) {
  const { ctx, fmt } = E;
  const { hud, services, bus, input } = ctx;
  const cam = createCineCam(ctx, 'tour', 50);
  const R = fmt.report;
  const V = fmt.val;
  const C = (text, ...keys) => ({ text, cite: keys.map(k => fmt.has(k) ? `${fmt.label(k)} — ${fmt.src(k)}` : '').filter(Boolean).join(' · ') });

  /* ---------- chapters ---------- */
  const chapters = [
    { title: 'The commodity problem', weather: 'golden', shots: [
        { path: [[150, 45, -140], [95, 30, -105], [45, 18, -82]], look: [0, 4, -30], dur: 12 },
        { from: [74, 1.7, -76], to: [58, 2.6, -72], look: [64, 8, -61], dur: 9 },
        { from: [-40, 20, -72], to: [20, 14, -66], look: [0, 4, -30], dur: 9 }],
      captions: [
        { text: 'Same fuel. Same regulated price. Every station sells the same product.', cite: 'Report §1.2' },
        { text: 'When product and price cannot differ, only location, experience and brand can — and location is costly to change.', cite: 'Report §1.2' },
        C(`So everything happens in ${V('forecourtSeconds')} — ${fmt.label('forecourtSeconds')}.`, 'forecourtSeconds')] },
    { title: 'What customers told us', weather: 'golden', side: 'survey', shots: [
        { from: [-32, 9, -60], to: [32, 9, -60], look: [0, 3, -30], dur: 30 }],
      captions: [
        { text: `We surveyed ${R.sampleN} fuel customers in Hyderabad.`, cite: `Sample N = ${R.sampleN} — §3.4.1` },
        C(`Overall satisfaction is ${V('satMean')}.`, 'satMean'),
        C(`${V('satisfied')} satisfied, ${V('neutral')} neutral, ${V('dissatisfied')} dissatisfied.`, 'satisfied', 'neutral', 'dissatisfied'),
        C(`The neutral ${V('neutral')} are not unhappy — just not yet enthusiastic. They are the audience for every upgrade you will see.`, 'neutral')] },
    { title: 'Trust you can see', weather: 'sunlight', card: 'zeroCheck', act: () => services.forecourt?.densityCheck?.(3), shots: [
        { from: [-12, 2.3, -39], to: [-9.5, 1.8, -36.5], look: [-7, 1.4, -33.5], dur: 10 },
        { from: [7, 3.2, -23], to: [3, 2.6, -19.5], look: [0, 2.2, -15.5], dur: 9 },
        { from: [12, 2.1, -24.5], to: [10, 1.8, -26.5], look: [7, 1, -28.5], dur: 9 }],
      captions: [
        C(`Fuel quality & trust is the strongest driver of brand reputation: ${V('fqtToBr')}.`, 'fqtToBr'),
        C(`${V('chooseQuality')} choose PSO for quality and trust — so make it visible: zero-check, “Quality tested today”, density check on request.`, 'chooseQuality'),
        { text: `Recommendation (c): ${fmt.rec('c')?.title}.`, cite: `§${fmt.rec('c')?.section} · ${fmt.rec('c')?.capex} capex` }] },
    { title: 'Bring the store to the car', weather: 'sunlight', card: 'carWindow', act: () => services.journey?.summon?.('carWindow'), shots: [
        { from: [27, 1.6, -41], to: [24.5, 1.5, -35], look: [21, 1.2, -31], dur: 12 },
        { from: [-17, 1.9, -36], to: [-15.5, 1.7, -33.5], look: [-14, 1.4, -31], dur: 9 },
        { from: [12, 12, -22], to: [6, 7.5, -7], look: [1, 2, 2], dur: 9 }],
      captions: [
        C(`${V('storeRarelyNever')} visit the store rarely or never.`, 'storeRarelyNever'),
        C(`Of those, ${V('noLeaveVehicle')} simply don’t want to leave the vehicle.`, 'noLeaveVehicle'),
        C(`Yet store engagement is the strongest driver of satisfaction: ${V('nfrToSat')}. So the store comes to the car.`, 'nfrToSat'),
        { text: `Recommendation (a): ${fmt.rec('a')?.title} — in-lane kiosks, the app and window delivery.`, cite: `§${fmt.rec('a')?.section} · ${fmt.rec('a')?.capex} capex` }] },
    { title: 'A reason to choose PSO oil', weather: 'sunlight', card: 'oilChange', shots: [
        { from: [10.5, 1.9, -37.5], to: [8.8, 1.6, -35.6], look: [7, 1.4, -33.5], dur: 12 },
        { from: [-48, 4.5, -9], to: [-54, 3, -4], look: [-57, 1.4, 6], dur: 14 }],
      captions: [
        C(`${V('competitorOil')} of PSO fuel customers buy someone else’s engine oil.`, 'competitorOil'),
        C(`QR discounts at the pump are the most wanted digital feature (${V('digitalQR')}): scan, pay, unlock a fuel + Carient bundle.`, 'digitalQR'),
        C(`PSO-lube use: ${V('lubeTrustDriven')} among trust-driven vs ${V('lubeLocationDriven')} among location-driven customers (${V('lubeChiP')}, not significant).`, 'lubeTrustDriven', 'lubeChiP'),
        { text: `Recommendations (b) and (g): QR bundles and an on-the-spot oil change in AutoCare.`, cite: `§${fmt.rec('g')?.section} · ${fmt.rec('b')?.capex} / ${fmt.rec('g')?.capex} capex` }] },
    { title: 'Clean, every time', weather: 'morning', card: 'washroom', shots: [
        { from: [26, 3.2, -11], to: [19, 2, -5], look: [17, 1.6, 0.5], dur: 14 },
        { from: [10, 2.2, -4], to: [14, 1.9, -2.5], look: [17, 1.6, 0.5], dur: 10 }],
      captions: [
        C(`The top improvement need: cleanliness & washrooms, ${V('needWashrooms')}.`, 'needWashrooms'),
        C(`Then staff service (${V('needStaff')}) and shop layout (${V('needShopLayout')}).`, 'needStaff', 'needShopLayout'),
        { text: `Recommendation (d): ${fmt.rec('d')?.title} — a rota, a live log and a QR rating in every washroom.`, cite: `§${fmt.rec('d')?.section} · ${fmt.rec('d')?.capex} capex` }] },
    { title: 'Heard within 24 hours', weather: 'morning', card: 'complaint', act: () => services.phone?.open?.('complaint'), shots: [
        { from: [37, 2.6, -9], to: [32, 2, -5], look: [30, 1.6, 0.5], dur: 12 },
        { from: [20, 6, -14], to: [26, 4, -10], look: [30, 1.6, 0.5], dur: 10 }],
      captions: [
        C(`Complaint response is the lowest-rated service item: ${V('sq2Complaints')}.`, 'sq2Complaints'),
        { text: 'Scan the QR or use the app: the ticket gets a number and a published response clock.', cite: 'Shown live on the office screen' },
        { text: `Recommendation (e): ${fmt.rec('e')?.title}.`, cite: `§${fmt.rec('e')?.section} · ${fmt.rec('e')?.capex} capex` }] },
    { title: 'PSO Shaheen', weather: 'evening', card: 'shaheen', act: () => services.journey?.summon?.('shaheen'), shots: [
        { from: [66, 9, -52], to: [59, 4.5, -41], look: [52, 2, -30], dur: 13 },
        { from: [44, 2.2, -23], to: [47.5, 1.8, -26.5], look: [52, 1.4, -30], dur: 11 }],
      captions: [
        C(`${V('female')} of our respondents were women, and ${V('age18to24')} were ${fmt.label('age18to24')}.`, 'female', 'age18to24'),
        { text: 'PSO Shaheen: women attendants, a bright pink canopy, a shaded lounge and a safe place to wait.', cite: 'Design response to §4.2' }] },
    { title: 'Riders first', weather: 'evening', card: 'motoLane', act: () => services.journey?.summon?.('moto'), shots: [
        { from: [-33, 3.2, -41], to: [-38, 2, -36], look: [-42, 1.2, -31], dur: 12 },
        { from: [-37, 1.9, -21], to: [-39.5, 1.6, -22.5], look: [-42, 1.3, -24], dur: 10 }],
      captions: [
        C(`${V('vehMotorcycle')} mainly ride a motorcycle; ${V('vehRickshaw')} use a rickshaw.`, 'vehMotorcycle', 'vehRickshaw'),
        C(`A separate lane keeps riders out of car queues; helmet care and essentials (${V('wantMotoEssentials')} asked) while they wait.`, 'wantMotoEssentials')] },
    { title: 'The EV future', weather: 'night', card: 'evHub', act: () => services.journey?.summon?.('ev'), shots: [
        { from: [72, 15, -22], to: [64, 8, -8], look: [57, 2, 2], dur: 13 },
        { from: [50, 2.3, -4], to: [47, 2, 0], look: [47, 1.6, 8], dur: 11 }],
      captions: [
        C(`EV-charging awareness is the lowest-rated item of all: ${V('ev1Awareness')}.`, 'ev1Awareness'),
        C(`While charging, customers want AC lounges & Wi-Fi (${V('evLoungeWifi')}) and coffee (${V('evCoffee')}).`, 'evLoungeWifi', 'evCoffee'),
        { text: `Recommendation (f): ${fmt.rec('f')?.title} — chargers, a lounge and a coffee bar, phased in at flagships.`, cite: `§${fmt.rec('f')?.section} · ${fmt.rec('f')?.capex} capex` }] },
    { title: 'Safe by design', weather: 'night', card: 'hazardZones', act: () => { services.forecourt?.xray?.(true); services.forecourt?.tanker?.(); }, end: () => services.forecourt?.xray?.(false), shots: [
        { from: [-23.5, 2.6, -36], to: [-22, 1.8, -33.5], look: [-21, 1, -30.5], dur: 9 },
        { from: [0, 30, -76], to: [12, 25, -70], look: [5, 0, -30], dur: 11 },
        { from: [43, 5, -46], to: [40.5, 3.6, -38], look: [35, 1.5, -32], dur: 10 }],
      captions: [
        { text: 'Touch the static pad before the nozzle — the attendant does it every time, so customers copy them.', cite: 'HSE practice (WS16)' },
        { text: 'The Safety X-ray shows hazardous zones, tanks, vents, drains and fire cover. No tree, light or kiosk sits in a vapour zone.', cite: 'Zone envelopes: stricter of the referenced codes' },
        { text: 'Tanker decanting: barrier, chocks, engine off, earthing first — disconnect last.', cite: 'Procedure demonstration' }] },
    { title: 'Water and sun', weather: 'rainy', card: 'rainwater', shots: [
        { from: [-68, 4.5, -11], to: [-73.5, 3, -4], look: [-80, 1.5, 5], dur: 13 },
        { from: [70, 17, -26], to: [62, 12, -11], look: [57, 4, 0], dur: 13 }],
      captions: [
        { text: 'Roof rain and filtered wash water are stored and reused for the next wash.', cite: 'Litres saved: SIMULATED by the wash model', sim: true },
        C(`Solar panels over the EV bays feed the chargers — PSO already targets ${V('solarTarget')} of solar at key terminals.`, 'solarTarget'),
        { text: 'Generation and water figures on site screens are model outputs, tagged SIMULATED.', cite: 'docs/SIM_MODELS.md', sim: true }] },
    { title: 'A stop for the family', weather: 'golden', card: 'park', shots: [
        { from: [-22, 11, 30], to: [0, 6.5, 36], look: [10, 1, 52], dur: 14 },
        { from: [31, 3, 43], to: [21, 2.4, 46.5], look: [10, 1, 52], dur: 12 }],
      captions: [
        C(`${V('neutral')} are neutral today. A reason to stay longer is how neutral becomes loyal.`, 'neutral'),
        { text: 'PSO Bagh: shade, a lake and seating behind the parking — and chai from VIBE.', cite: 'Supports recommendation (a)' }] },
    { title: 'Close', weather: 'night', side: 'close', shots: [
        { path: [[0, 42, -115], [85, 44, -60], [95, 40, 20], [40, 38, 85]], look: [0, 3, -15], dur: 32, ease: 'linear' }],
      captions: [
        { text: 'The recommendations, from the report, each tagged with its capital cost.', cite: `§${fmt.rec('a')?.section}` },
        { text: `${R.group}, ${R.university}. Supervisor: ${R.supervisor}.`, cite: (R.members || []).join(' · ') },
        { text: `With thanks to ${R.client} and ${R.clientRep}.`, cite: ctx.disclaimer }] },
  ];
  chapters.forEach((c, i) => { c.n = i + 1; c.dur = c.shots.reduce((a, s) => a + s.dur, 0); });

  /* ---------- overlay ---------- */
  let ui = null, active = false, idx = 0, shotIdx = 0, elapsed = 0, capIdx = -1, paused = false;
  const saved = { hidden: false, context: 'walk', weather: null, hour: null, lock: true };

  function buildUI() {
    ui = document.createElement('div'); ui.id = 'tourUI';
    ui.innerHTML = `<div class="letter t"></div><div class="letter b"></div><div class="chap"><div class="k"></div><h2></h2></div>
      <div class="side hide"></div><div class="lower"><span class="cap"></span></div><div class="prog"><i></i></div>
      <div class="ctrl"><button class="btn" data-t="prev" title="Previous chapter (←)">⏮</button><button class="btn" data-t="pause" title="Pause (Space)">⏯</button><button class="btn" data-t="next" title="Next chapter (→)">⏭</button><button class="btn" data-t="exit" title="Exit tour (Esc)">✕ Exit</button></div>
      <div class="paused" hidden>⏸ Paused — Space to continue</div>`;
    ui.querySelector('[data-t=prev]').onclick = () => go(idx - 1);
    ui.querySelector('[data-t=next]').onclick = () => go(idx + 1);
    ui.querySelector('[data-t=pause]').onclick = () => pause();
    ui.querySelector('[data-t=exit]').onclick = () => stop();
    hud.layer('tour').append(ui);
  }

  function cardSide(id) {
    const c = CARDS[id]; if (!c) return '';
    const r = c.rec.length ? fmt.rec(c.rec[0]) : null;
    const capex = c.capex || r?.capex || 'Low';
    const ev = c.evidence.filter(fmt.has).map(k => `<div class="ev" style="margin:4px 0"><b>${esc(V(k))}</b> ${esc(fmt.label(k))} <span class="src-tag">${esc(fmt.src(k))}</span></div>`).join('') || `<div>${SIM} ${esc(c.sim || '')}</div>`;
    return `<div style="font-weight:800;font-size:1.1em">${c.icon} ${esc(c.name)}</div><div class="ui-note">${esc(c.how)}</div>${ev}
      ${r ? `<div class="ui-note" style="border-left:3px solid var(--good);padding-left:8px">(${c.rec[0]}) ${esc(r.title)}</div>` : ''}
      <div style="margin-top:6px"><span class="capex ${capex}" style="padding:2px 9px;border-radius:12px;font-weight:800;font-size:.8em">${capex} capex</span></div>`;
  }
  function surveySide() {
    return `<div class="survey"><div class="ui-note">Customer survey · Hyderabad · N = ${esc(String(R.sampleN))}</div>
      <div class="big" data-count="${fmt.num('satMean')}">0.00</div><div class="ui-note">${esc(fmt.label('satMean'))} (${esc(fmt.src('satMean'))})</div>
      <div class="bar"><i data-w="${fmt.num('satisfied')}" style="background:var(--good)">${esc(V('satisfied'))}</i><i data-w="${fmt.num('neutral')}" style="background:#8a96a8">${esc(V('neutral'))}</i><i data-w="${fmt.num('dissatisfied')}" style="background:var(--bad)">${esc(V('dissatisfied'))}</i></div>
      <div class="legend"><span>satisfied</span><span>neutral</span><span>dissatisfied</span></div>
      <div class="ui-h" style="margin-top:14px">Why they choose PSO (${esc(fmt.src('chooseQuality'))})</div>
      ${['chooseQuality', 'chooseLocation', 'chooseLoyalty', 'chooseShopStop'].map(k => `<div class="hbar"><span>${esc(fmt.label(k).replace(/^choose PSO for /, ''))}</span><span><i data-w="${fmt.num(k)}"></i></span><b>${esc(V(k))}</b></div>`).join('')}</div>`;
  }
  function closeSide() {
    const recs = Object.entries(ctx.capstone.recommendations || {});
    return `<div style="font-weight:800">Recommendations (report §${esc(recs[0]?.[1].section || '')})</div>
      ${recs.map(([l, r]) => `<div class="ui-note" style="margin:5px 0"><b>(${l}) ${esc(r.title)}</b> <span class="capex ${r.capex}" style="padding:0 7px;border-radius:10px;font-size:.78em;font-weight:800">${r.capex}</span><br>${esc(r.text)}</div>`).join('')}
      <div class="ui-h">Credits</div><div class="ui-note"><b>${esc(R.group)}</b>, ${esc(R.university)}<br>${esc((R.members || []).join(', '))}<br>Supervisor: ${esc(R.supervisor)}<br>Client: ${esc(R.client)} — ${esc(R.clientRep)}</div>`;
  }

  function animateSide(side) {
    requestAnimationFrame(() => requestAnimationFrame(() => side.querySelectorAll('[data-w]').forEach(i => { i.style.width = i.dataset.w + '%'; })));
  }

  function enterChapter(i) {
    const ch = chapters[i]; idx = i; shotIdx = 0; elapsed = 0; capIdx = -1;
    ui.querySelector('.chap .k').textContent = `Chapter ${ch.n} of ${chapters.length}`;
    ui.querySelector('.chap h2').textContent = ch.title;
    const side = ui.querySelector('.side');
    const html = ch.side === 'survey' ? surveySide() : ch.side === 'close' ? closeSide() : ch.card ? cardSide(ch.card) : '';
    side.innerHTML = html; side.classList.toggle('hide', !html); if (html) animateSide(side);
    if (ch.weather && services.weather?.set) { try { services.weather.set(ch.weather, ctx.settings.reducedMotion ? { instant: true } : { duration: 4 }); } catch (e) { console.warn(e); } }
    try { ch.act?.(); } catch (e) { console.warn('[tour] act', e); }
    playShot();
    bus.emit('exhibit:chapter', { n: ch.n, title: ch.title });
  }
  function playShot() {
    const ch = chapters[idx]; const s = ch.shots[shotIdx];
    const shot = ctx.settings.reducedMotion ? { ...s, path: undefined, from: s.path ? s.path[s.path.length - 1] : s.to || s.from, to: s.path ? s.path[s.path.length - 1] : s.to || s.from } : s;
    cam.play(shot, () => { if (shotIdx < ch.shots.length - 1) { shotIdx++; playShot(); } });
  }
  function leaveChapter() { const ch = chapters[idx]; try { ch.end?.(); } catch (e) { console.warn(e); } }

  function speak(text) {
    if (!ctx.settings.tourSpeech) return;
    try {
      if (services.audio?.voice) services.audio.voice(text, { tts: true, speaker: 'Tour' });
      else if (window.speechSynthesis && window.SpeechSynthesisUtterance) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = 0.98; speechSynthesis.speak(u); }
    } catch { /* speech is optional */ }
  }
  function showCaption(c) {
    const el = ui.querySelector('.cap');
    el.innerHTML = `${esc(c.text)}${c.sim ? ' ' + SIM : ''}${c.cite ? `<span class="cite">${esc(c.cite)}</span>` : ''}`;
    speak(c.text);
  }

  function update(dt) {
    if (!active) return;
    if (!hud.panelOpen) input.enabled = false;
    if (paused) return;
    const ch = chapters[idx];
    elapsed += dt;
    const ci = Math.min(ch.captions.length - 1, Math.floor(elapsed / ch.dur * ch.captions.length));
    if (ci !== capIdx) { capIdx = ci; showCaption(ch.captions[ci]); }
    /* survey count-up */
    const big = ch.side === 'survey' && ui.querySelector('.survey .big');
    if (big) { const target = +big.dataset.count; big.textContent = Math.min(target, target * Math.min(1, elapsed / 3)).toFixed(2); }
    const total = chapters.reduce((a, c) => a + c.dur, 0), before = chapters.slice(0, idx).reduce((a, c) => a + c.dur, 0);
    ui.querySelector('.prog i').style.width = ((before + Math.min(elapsed, ch.dur)) / total * 100).toFixed(2) + '%';
    if (elapsed >= ch.dur + 0.6) { if (idx < chapters.length - 1) go(idx + 1); else stop(); }
  }

  function start(n = 1) {
    if (active) { go(n - 1); return; }
    E.attract?.exit?.(); E.insight?.endShow?.();
    if (hud.panelOpen) hud.closePanel();
    if (!cam.begin()) { hud.toast('Camera busy', { kind: 'warn' }); return; }
    active = true; paused = false;
    saved.hidden = hud.hidden; saved.context = input.context; saved.lock = input.wantsLock;
    const w = services.weather?.get?.(); saved.weather = w?.id || null; saved.hour = w?.hour ?? null;
    hud.setHidden(true); input.context = 'tour'; input.enabled = false; input.wantsLock = false; input.unlock();
    if (!ui) buildUI(); ui.hidden = false; ui.querySelector('.paused').hidden = true;
    enterChapter(Math.max(0, Math.min(chapters.length - 1, n - 1)));
    bus.emit('exhibit:tour', { on: true });
  }
  function stop() {
    if (!active) return;
    leaveChapter();
    active = false; cam.end(true);
    try { window.speechSynthesis?.cancel(); } catch { /* none */ }
    if (ui) ui.hidden = true;
    hud.setHidden(saved.hidden); input.context = saved.context === 'tour' ? 'walk' : saved.context; input.enabled = true; input.wantsLock = saved.lock;
    if (saved.weather && services.weather?.set) { try { services.weather.set(saved.weather, { instant: true }); if (saved.hour != null) services.weather.setClock?.(saved.hour); } catch (e) { console.warn(e); } }
    bus.emit('exhibit:tour', { on: false });
  }
  function go(i) {
    if (!active) return;
    if (i < 0) i = 0;
    if (i >= chapters.length) { stop(); return; }
    leaveChapter(); if (paused) pause(false); enterChapter(i);
  }
  function pause(p = !paused) { paused = p; cam.paused = p; if (ui) ui.querySelector('.paused').hidden = !p; try { p ? speechSynthesis?.pause() : speechSynthesis?.resume(); } catch { /* none */ } }

  /* presenter keys — only consumed while the tour runs */
  const when = (fn) => () => { if (!active) return false; fn(); return true; };
  input.onKey('Space', when(() => pause()), 'any', 90);
  input.onKey('ArrowRight', when(() => go(idx + 1)), 'any', 90);
  input.onKey('ArrowLeft', when(() => go(idx - 1)), 'any', 90);
  input.onKey('Escape', () => { if (!active || hud.panelOpen) return false; stop(); return true; }, 'any', 90);
  let digits = '', digitTimer = 0;
  for (let d = 0; d <= 9; d++) {
    for (const code of [`Digit${d}`, `Numpad${d}`]) input.onKey(code, when(() => {
      digits += d; clearTimeout(digitTimer);
      const jump = () => { const n = parseInt(digits, 10); digits = ''; if (n >= 1 && n <= chapters.length) go(n - 1); };
      if (digits.length >= 2 || parseInt(digits + '0', 10) > chapters.length) jump(); else digitTimer = setTimeout(jump, 600);
    }), 'any', 90);
  }
  ctx.addUpdate('exhibit:tour', update);

  return { start, stop, go, pause, chapters, get active() { return active; }, get chapter() { return active ? idx + 1 : 0; }, get paused() { return paused; } };
}
