/* GENERATIVE SCORE (R11) — soft pad, felt-piano, bansuri-like flute (breath + vibrato),
   tanpura-like drone, rabab-like plucks (Karplus–Strong), handpan bells and light café
   percussion, driven by the seeded Markov melody in src/sim/music.js.
   OFF by default; key U and Options → Audio toggle it. Moods: calm, cafe (auto inside
   VIBE), drive, night; 'auto' picks one. Lighter in rain, warmer at golden hour.
   The scheduler is the engine's 10 Hz lookahead timer, which keeps running (with a
   longer lookahead) when the tab is hidden. Raga-inspired colours only — never
   claimed as authentic ragas. */
import { SCALES, MOODS, scaleForHour, autoMood, moodParams, degreeToMidi, tanpuraPattern, padChord, createMelody, midiToHz, weighted, longestRepeat } from '../sim/music.js';
import { makeKit, ksBuffer, additiveBuffer, tanpuraBuffer } from './recipes/kit.js';
import { mulberry32, hashStr } from '../core/rng.js';
import { levels } from './dsp.js';

const TONIC = 50;    // D3 = Sa
const pianoPartials = (() => { const B = 0.00035, p = []; for (let n = 1; n <= 10; n++) p.push([n * Math.sqrt(1 + B * n * n), 1 / Math.pow(n, 1.6), 3.2 / (1 + 0.55 * n)]); return p; })();
const PAN_PARTIALS = [[1, 1, 2.6], [2, 0.45, 1.6], [2.98, 0.28, 1.0], [4.07, 0.07, 0.4]];

export function createScore(K, out, { seed = 'hyderabad', state }) {
  const r = mulberry32(hashStr(seed + '|score'));
  const mel = createMelody(seed);
  const mix = K.gain(0.9, out);
  const S = { nextDrone: 0, nextPad: 0, nextMel: 0, nextPerc: 0, droneI: 0, phrases: 0, notes: 0, stream: [], scale: 'morning', mood: 'calm', record: false };
  const inst = { piano: K.gain(1, mix), rabab: K.gain(1, mix), handpan: K.gain(1, mix), flute: K.gain(1, mix), pad: K.gain(1, mix), drone: K.gain(1, mix), perc: K.gain(1, mix) };
  const felt = K.filter('lowpass', 2600, 0.6, mix); inst.piano.disconnect(); inst.piano.connect(felt);
  const body = K.filter('peaking', 1150, 2.5); body.gain.value = 5; inst.rabab.disconnect(); inst.rabab.connect(body); body.connect(mix);

  S.reset = (t) => { S.nextDrone = t + 0.1; S.nextPad = t + 0.05; S.nextMel = t + 4 + r() * 3; S.nextPerc = t + 6; };
  const jitter = (x) => x * (0.93 + r() * 0.14);   // free-tempo rubato

  /* ---- instruments (each schedules at absolute time t) ---- */
  const I = {
    drone(t, midi, lvl) { const g = K.gain(lvl * 0.16, inst.drone); K.play(tanpuraBuffer(K, midiToHz(midi), 5), t, g); },
    pad(t, chord, len, P) {
      const g = K.gain(0, inst.pad), lp = K.filter('lowpass', 500 + 900 * P.brightness - 260 * P.warmth, 0.9, g);
      K.lin(g.gain, t, [[0, 0], [6, 0.05 * P.pad], [len - 8, 0.05 * P.pad], [len, 0]]);
      K.lfo(lp.frequency, 0.05 + r() * 0.03, 160, t, t + len);
      for (const s of chord) { const f = midiToHz(TONIC + s); for (const [type, det, lv] of [['triangle', -6, 0.7], ['triangle', 6, 0.7], ['sawtooth', 0, 0.18]]) { const o = K.osc(type, f, t, t + len + 0.1); o.detune.value = det; o.connect(K.gain(lv, lp)); } }
    },
    piano(t, midi, v) { const g = K.gain(v * 0.3, inst.piano); K.play(additiveBuffer(K, 'piano', midiToHz(midi), 4, pianoPartials, { attack: 0.004, thump: 0.25 }), t, g); },
    rabab(t, midi, v) { const g = K.gain(v * 0.28, inst.rabab); K.play(ksBuffer(K, 'rabab', midiToHz(midi), 2.4, { decay: 0.994, bright: 0.85, seed: 3 }), t, g); },
    handpan(t, midi, v) { const g = K.gain(v * 0.26, inst.handpan); K.play(additiveBuffer(K, 'handpan', midiToHz(midi), 5, PAN_PARTIALS, { attack: 0.003 }), t, g); },
    /* one legato flute line per phrase: glides (meend), delayed vibrato, breath noise */
    flute(t, notes, beat) {
      let tt = t; const total = notes.reduce((a, n) => a + n.dur * beat, 0) + 0.4;
      const f0 = midiToHz(notes[0].midi), o = K.osc(K.wave([1, 0.14, 0.05, 0.02]), f0, t, t + total + 0.3);
      const amp = K.gain(0, inst.flute); o.connect(amp);
      const vib = K.osc('sine', 5.2, t, t + total + 0.3), vg = K.gain(0, o.detune); vib.connect(vg);
      const br = K.noise('pink', t, t + total + 0.3), bp = K.filter('bandpass', f0 * 2, 1.6), bg = K.gain(0, inst.flute); br.connect(bp); bp.connect(bg);
      o.frequency.setValueAtTime(f0, t); amp.gain.setValueAtTime(0, t); bg.gain.setValueAtTime(0, t); vg.gain.setValueAtTime(0, t);
      for (const n of notes) {
        const d = n.dur * beat, f = midiToHz(n.midi), a = 0.11 * n.vel;
        o.frequency.setTargetAtTime(f, tt, 0.035); bp.frequency.setTargetAtTime(f * 2, tt, 0.035);
        amp.gain.setTargetAtTime(a * 0.55, tt, 0.02); amp.gain.setTargetAtTime(a, tt + 0.05, 0.12);
        bg.gain.setTargetAtTime(0.06 * n.vel, tt, 0.01); bg.gain.setTargetAtTime(0.012, tt + 0.08, 0.1);   // chiff then breath
        vg.gain.setTargetAtTime(0, tt, 0.05); if (d > 0.5) vg.gain.setTargetAtTime(14, tt + Math.min(0.45, d * 0.4), 0.2);
        amp.gain.setTargetAtTime(a * 0.8, tt + d * 0.85, 0.05);
        tt += d;
      }
      amp.gain.setTargetAtTime(0, tt, 0.15); bg.gain.setTargetAtTime(0, tt, 0.1);
    },
    perc(t, beat, lvl) {
      K.thump(t, inst.perc, 92, 52, 0.22, 0.2 * lvl); K.burst(t, inst.perc, { type: 'bandpass', f: 900, Q: 1, d: 0.05, peak: 0.04 * lvl });
      for (let b = 0; b < 4; b++) { const tb = t + (b + 0.5) * beat; K.burst(tb, inst.perc, { type: 'highpass', f: 6500, a: 0.012, d: 0.05, peak: 0.035 * lvl }); }
      if (r() < 0.5) K.thump(t + 2.5 * beat, inst.perc, 110, 60, 0.15, 0.1 * lvl);
    },
  };
  S.inst = I;

  S.schedule = (from, until) => {
    const st = state(), P = moodParams(st.mood, st);
    S.mood = st.mood; S.scale = st.mood === 'night' ? (scaleForHour(st.hour) === 'deep' ? 'deep' : 'night') : scaleForHour(st.hour);
    const steps = SCALES[S.scale].steps, beat = 60 / P.bpm, hi = Math.round(steps.length * 1.4);
    // tanpura-like drone: 4 plucks per cycle, gentle rubato
    while (S.nextDrone < until) {
      const pat = tanpuraPattern(steps), i = S.droneI++ % 4;
      I.drone(Math.max(from, S.nextDrone), TONIC - 12 + pat[i], P.drone);
      S.nextDrone += i === 3 ? jitter(beat * 2.6) : jitter(beat * 1.3);
    }
    // pad chords, overlapping by 6 s
    while (S.nextPad < until) { const len = 20 + r() * 10; I.pad(Math.max(from, S.nextPad), padChord(steps, P.warmth), len, P); S.nextPad += len - 6; }
    // melody phrases from the Markov chain
    while (S.nextMel < until) {
      const t = Math.max(from, S.nextMel);
      if (r() > P.density + 0.25) { S.nextMel = t + jitter(beat * 6); continue; }           // breathing space
      const { notes, rest } = mel.phrase({ density: P.density, range: [-2, hi] });
      const name = weighted(r(), P.inst);
      const base = name === 'rabab' ? TONIC : TONIC + 12;
      const ns = notes.map(n => ({ ...n, midi: degreeToMidi(steps, base, n.deg) }));
      if (S.record) S.stream.push(...notes);
      S.phrases++; S.notes += ns.length; S.lastInst = name;
      if (name === 'flute') I.flute(t, ns, beat);
      else { let tt = t; for (const n of ns) { I[name](tt, n.midi, n.vel); if (name === 'piano' && n.dur >= 2 && r() < 0.5) I.piano(tt, n.midi - 12, n.vel * 0.5); tt += jitter(n.dur * beat); } }
      S.nextMel = t + ns.reduce((a, n) => a + n.dur * beat, 0) + rest * beat;
    }
    while (S.nextPerc < until) { const t = Math.max(from, S.nextPerc); if (P.perc > 0.05) I.perc(t, beat, P.perc); S.nextPerc = t + 4 * beat; }
  };
  S.audition = (what, t) => {
    const steps = SCALES[S.scale].steps, m = (d) => degreeToMidi(steps, TONIC + 12, d), P = moodParams('calm');
    if (what === 'pad') I.pad(t, padChord(steps, 0.8), 9, P);
    else if (what === 'drone') { const p = tanpuraPattern(steps); p.forEach((x, i) => I.drone(t + i * 1.2, TONIC - 12 + x, 1)); }
    else if (what === 'flute') I.flute(t, [0, 1, 2, 1, 3, 2, 0].map((d, i) => ({ midi: m(d), dur: i === 6 ? 3 : 1, vel: 0.8 })), 0.9);
    else if (what === 'perc') { I.perc(t, 0.9, 1); I.perc(t + 3.6, 0.9, 1); }
    else if (I[what]) [0, 2, 1, 3, 4, 2, 0].forEach((d, i) => I[what](t + i * 0.6, what === 'rabab' ? m(d) - 12 : m(d), 0.8));
  };
  return S;
}

/* ---- controller bound to the live engine ---- */
export function createMusic(ctx, E) {
  const settings = ctx.settings;
  let score = null, mixG = null, fadingUntil = 0;
  const M = {
    on: !!settings.music, mood: settings.musicMood || 'auto',
    get state() { return { on: M.on, mood: M.mood, effective: effMood(), scale: score?.scale || null, label: score ? SCALES[score.scale].label : '' }; },
    toggle(force) { set(typeof force === 'boolean' ? force : !M.on); return M.on; },
    setMood(m) { if (m !== 'auto' && !MOODS[m]) return; M.mood = m; settings.musicMood = m; ctx.saveSettings?.(); emit(); },
    audition(what) { E.unlock(); E.whenReady(() => { ensure(); score.audition(what, E.ac.currentTime + 0.05); }); },
  };
  function effMood() {
    if (M.mood !== 'auto') return M.mood;
    return autoMood({ inCafe: E.listener.zone === 'cafe', driving: ['drive', 'ride'].includes(ctx.services.player?.mode), night: ctx.U.uNight.value });
  }
  function worldState() {
    const w = ctx.services.weather?.get?.() || {};
    const hour = w.hour ?? 10, rain = Math.max(w.rain ?? 0, ctx.U.uRain.value || 0);
    const golden = Math.max(0, 1 - Math.abs(hour - 17.4) / 1.4);
    return { hour, rain: Math.min(1, rain), golden, mood: effMood() };
  }
  function ensure() {
    if (score) return;
    mixG = E.K.gain(0, E.buses.music.g);
    score = createScore(E.K, mixG, { seed: (new URLSearchParams(location.search).get('seed') || 'hyderabad'), state: worldState });
    E.schedulers.push((t, until) => { if (M.on || t < fadingUntil) score.schedule(t, until); });
  }
  function set(on) {
    M.on = on; settings.music = on; ctx.saveSettings?.();
    if (on) E.unlock();
    E.whenReady(() => {
      ensure(); const t = E.ac.currentTime;
      mixG.gain.cancelScheduledValues(t);
      if (M.on) { if (mixG.gain.value < 0.05) score.reset(t); mixG.gain.setTargetAtTime(1, t, 1.2); }
      else { mixG.gain.setTargetAtTime(0, t, 0.9); fadingUntil = t + 4; }
    });
    emit();
  }
  function emit() { ctx.hud?.status?.({ music: M.on }); const s = M.state; ctx.bus.emit('music:state', { on: s.on, mood: s.mood, effective: s.effective, scale: s.scale }); }
  ctx.input?.onKey?.('KeyU', () => { M.toggle(); ctx.hud?.toast?.(M.on ? '♪ Music on — ' + labelMood(M.state.effective) : 'Music off', { kind: 'info', ms: 1800 }); return true; }, 'any');
  let lastEff = null;
  ctx.addUpdate('audio-music-mood', () => { if (!M.on) return; const e = effMood(); if (e !== lastEff) { lastEff = e; emit(); } }, 1);
  E.whenReady(() => { if (M.on) set(true); });
  emit();
  return M;
}
export const labelMood = (m) => ({ calm: 'Calm', cafe: 'Café', drive: 'Drive', night: 'Night', auto: 'Auto' }[m] || m);

/* ---- offline render of the score through the music bus + master limiter ---- */
export async function renderMusicOffline({ seconds = 600, sr = 44100, seed = 'offline', volume = 0.5 * 0.8 } = {}) {
  const OAC = window.OfflineAudioContext; const oac = new OAC(2, Math.round(seconds * sr), sr), K = makeKit(oac);
  const lim = oac.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 3; lim.ratio.value = 16; lim.attack.value = 0.002; lim.release.value = 0.22;
  const ceil = oac.createGain(); ceil.gain.value = 0.89; lim.connect(ceil); ceil.connect(oac.destination);
  const g = K.gain(volume, lim);
  const moods = ['calm', 'cafe', 'drive', 'night'];
  let simT = 0;
  const state = () => ({ hour: (5 + simT / seconds * 24) % 24, rain: (simT % 300) > 240 ? 0.8 : 0, golden: 0, mood: moods[Math.floor(simT / (seconds / 4)) % 4] });
  const score = createScore(K, g, { seed, state }); score.record = true; score.reset(0);
  const STEP = 5; const t0 = performance.now();
  score.schedule(0, STEP + 1);
  for (let s = STEP; s < seconds; s += STEP) oac.suspend(s).then(() => { simT = s; score.schedule(s, s + STEP + 1); oac.resume(); });
  const buf = await oac.startRendering();
  const L = buf.getChannelData(0), R = buf.getChannelData(1);
  const lv = levels(L), rv = levels(R);
  return { seconds, sr, ms: Math.round(performance.now() - t0), peakDb: Math.max(lv.peakDb, rv.peakDb), rmsDb: +((lv.rmsDb + rv.rmsDb) / 2).toFixed(2), dcL: lv.dc, dcR: rv.dc,
    phrases: score.phrases, notes: score.notes, longestRepeat: longestRepeat(score.stream, 24), mono: L };
}
