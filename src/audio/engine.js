/* AUDIO ENGINE — mixer, buses, spatial voices, occlusion, reverb zones, Doppler,
   voice cap and the lookahead scheduler. No AudioContext exists until the first
   user gesture (pointerdown / keydown / touchstart); until then every call is a
   silent no-op and loop handles are kept pending, then realised on unlock.

   Graph:  voice gain → [HRTF panner → bus occlusion LP (open|building|tunnel)] → bus gain
           bus gain → master  (music: bus gain → duck → master);  bus gain → send → reverb A/B → master
           master → limiter (DynamicsCompressor) → ceiling gain (−1 dB) → analyser → destination */
import { makeKit } from './recipes/kit.js';
import { resolve } from './recipes/index.js';
import { enclosureAt, reverbZoneAt, occlusionCutoff, dopplerFactor } from './spatial.js';
import { mulberry32, hashStr } from '../core/rng.js';

export const BUS_NAMES = ['music', 'ambience', 'nature', 'animals', 'forecourt', 'city', 'player', 'ui', 'voice'];
const SPATIAL = ['ambience', 'nature', 'animals', 'forecourt', 'city', 'player', 'voice'];
const SEND = { ambience: 0.1, nature: 0.22, animals: 0.28, forecourt: 0.3, city: 0.12, player: 0.32, voice: 0.18, ui: 0, music: 0 };
const ENC = ['open', 'building', 'tunnel'];
const encKey = (e) => e || 'open';
export const VOICE_CAP = 32, LOOP_CAP = 18;

/* reverb zone recipes: rt60 (s), damping LP (Hz), wet level, early reflection pattern */
export const ZONES = {
  canopy:   { rt: 1.3, lp: 5000, wet: 0.22, er: [0.011, 0.023, 0.041], erG: 0.5, label: 'Canopy (steel soffit, open sides)' },
  cafe:     { rt: 0.75, lp: 6500, wet: 0.2, er: [0.007, 0.013, 0.019], erG: 0.35, label: 'VIBE café (soft furnishing)' },
  store:    { rt: 0.65, lp: 6000, wet: 0.17, er: [0.006, 0.015], erG: 0.3, label: 'Shop Stop (shelving)' },
  washroom: { rt: 1.5, lp: 10000, wet: 0.3, er: [0.004, 0.009, 0.014, 0.02], erG: 0.6, label: 'Washroom tiles' },
  tunnel:   { rt: 2.1, lp: 4200, wet: 0.36, er: [0.009, 0.018, 0.027, 0.036, 0.045], erG: 0.55, label: 'AutoWash tunnel (flutter echo)' },
  park:     { rt: 2.4, lp: 2400, wet: 0.1, er: [0.08, 0.17], erG: 0.2, label: 'Open park (distant trees)' },
  open:     { rt: 0.9, lp: 3000, wet: 0.09, er: [0.06], erG: 0.3, label: 'Open forecourt (building slap)' },
};

export function makeIR(ac, zone) {
  const z = ZONES[zone] || ZONES.open, sr = ac.sampleRate, len = Math.round(sr * Math.min(3, z.rt * 1.15));
  const b = ac.createBuffer(2, len, sr), r = mulberry32(hashStr('ir|' + zone));
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c); let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr, env = Math.exp(-6.9 * t / z.rt);
      const a = Math.min(0.95, 1 - Math.exp(-2 * Math.PI * z.lp * Math.exp(-t * 1.5) / sr));   // gets darker with time
      lp += a * ((r() * 2 - 1) - lp); d[i] = lp * env * Math.min(1, t / 0.004);
    }
    for (const e of z.er) { const i = Math.round((e + c * 0.0013) * sr); if (i < len) d[i] += z.erG * (r() < 0.5 ? -1 : 1); }
    if (zone === 'tunnel') for (let k = 1; k * 0.03 < z.rt; k++) { const i = Math.round(k * 0.03 * sr) + c * 7; if (i < len) d[i] += 0.3 * Math.exp(-k * 0.03 * 3); }
    let s = 0; for (let i = 0; i < len; i++) s += d[i] * d[i]; const n = 1 / Math.sqrt(s || 1) * 0.9; for (let i = 0; i < len; i++) d[i] *= n;
  }
  return b;
}

export function createEngine(ctx) {
  const settings = ctx.settings;
  const E = {
    ac: null, K: null, ready: false, buses: {}, voices: [], loops: [], schedulers: [], onReady: [],
    listener: { x: 0, y: 1.6, z: 0, enc: null, zone: 'open' }, listenerCam: null, hrtf: ctx.tier?.id !== 'low', lookahead: 0.35,
    stats: { shots: 0, loops: 0, dropped: 0, peakVoices: 0 },
  };
  const now = () => E.ac ? E.ac.currentTime : 0;

  /* ---------- unlock on first gesture ---------- */
  const gestures = ['pointerdown', 'keydown', 'touchstart', 'mousedown'];
  function unlock() {
    if (E.ac) { if (E.ac.state === 'suspended' && !document.hidden) E.ac.resume().catch(() => {}); return E.ready; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { ctx.fallback?.('Web Audio unavailable — silent'); gestures.forEach(g => removeEventListener(g, unlock, true)); return false; }
    try { E.ac = new AC({ latencyHint: 'interactive' }); } catch { return false; }
    buildGraph(); E.K = makeKit(E.ac); E.ready = true;
    E.ac.resume?.().catch(() => {});
    gestures.forEach(g => removeEventListener(g, unlock, true));
    for (const fn of E.onReady.splice(0)) { try { fn(); } catch (e) { console.warn('[audio]', e); } }
    for (const h of E.loops) if (!h.v && !h.stopped) wake(h);
    setInterval(tick, 100);                                          // ≤ 10 Hz lookahead scheduler
    return true;
  }
  gestures.forEach(g => addEventListener(g, unlock, { capture: true, passive: true }));
  E.unlock = unlock;
  E.whenReady = (fn) => { if (E.ready) fn(); else E.onReady.push(fn); };

  function buildGraph() {
    const ac = E.ac;
    const master = ac.createGain();
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 3; lim.ratio.value = 16; lim.attack.value = 0.002; lim.release.value = 0.22;
    const ceil = ac.createGain(); ceil.gain.value = 0.89;                // −1 dBFS ceiling after the limiter
    const an = ac.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = 0.2;
    master.connect(lim); lim.connect(ceil); ceil.connect(an); an.connect(ac.destination);
    E.master = master; E.limiter = lim; E.analyser = an;
    const rvIn = ac.createGain(), rvOut = ac.createGain(); rvOut.gain.value = ZONES.open.wet; rvOut.connect(master);
    const conv = [ac.createConvolver(), ac.createConvolver()], cg = [ac.createGain(), ac.createGain()];
    conv.forEach((c, i) => { c.normalize = false; rvIn.connect(c); c.connect(cg[i]); cg[i].connect(rvOut); cg[i].gain.value = i ? 0 : 1; });
    conv[0].buffer = makeIR(ac, 'open');
    E.rv = { rvIn, rvOut, conv, cg, active: 0, zone: 'open', irs: new Map([['open', conv[0].buffer]]) };
    for (const n of BUS_NAMES) {
      const g = ac.createGain(); let out = g;
      if (n === 'music') { const duck = ac.createGain(); g.connect(duck); duck.connect(master); E.duck = duck; out = duck; } else g.connect(master);
      const send = ac.createGain(); send.gain.value = SEND[n]; g.connect(send); send.connect(rvIn);
      const paths = {};
      if (SPATIAL.includes(n)) for (const k of ENC) { const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.5; lp.frequency.value = occlusionCutoff(null, k === 'open' ? null : k); lp.connect(g); paths[k] = lp; }
      E.buses[n] = { g, send, paths, out };
    }
    applyVolumes();
  }

  /* ---------- volumes (settings.volume, live) ---------- */
  let volKey = '';
  function applyVolumes(force) {
    if (!E.ready) return;
    const v = settings.volume || {}, key = JSON.stringify(v) + settings.calm;
    if (!force && key === volKey) return; volKey = key;
    const t = now();
    E.master.gain.setTargetAtTime(clamp01(v.master ?? 0.8), t, 0.05);
    for (const n of BUS_NAMES) { let x = clamp01(v[n] ?? 0.8); if (settings.calm && (n === 'city' || n === 'forecourt')) x *= 0.55; E.buses[n].g.gain.setTargetAtTime(x, t, 0.05); }
  }
  E.applyVolumes = applyVolumes;

  /* ---------- voices ---------- */
  let vid = 0;
  function makeVoice(recipe, name, o) {
    const ac = E.ac, busName = BUS_NAMES.includes(o.bus) ? o.bus : recipe.bus, bus = E.buses[busName] || E.buses.ui;
    const g = ac.createGain(); g.gain.value = o.volume ?? 1;
    const v = { id: ++vid, name, recipe, bus, busName, gain: g, panner: null, path: null, sources: [], pos: null, rate: o.rate || 1, dop: 1, vr: 0, prevD: -1, end: Infinity, dead: 0, obj: null, cents: 0 };
    if (o.pos && bus.paths.open) {
      const p = ac.createPanner(); p.panningModel = E.hrtf ? 'HRTF' : 'equalpower'; p.distanceModel = 'inverse';
      p.refDistance = o.ref || recipe.ref || 2; p.rolloffFactor = o.rolloff ?? 1; p.maxDistance = 2000;
      g.connect(p); v.panner = p; setVoicePos(v, o.pos);
    } else g.connect(bus.g);
    return v;
  }
  function setVoicePos(v, p) {
    const pos = v.pos || (v.pos = { x: 0, y: 0, z: 0 });
    pos.x = p.x ?? 0; pos.y = p.y ?? 1; pos.z = p.z ?? 0;
    const pn = v.panner; if (!pn) return;
    if (pn.positionX) { pn.positionX.value = pos.x; pn.positionY.value = pos.y; pn.positionZ.value = pos.z; } else pn.setPosition(pos.x, pos.y, pos.z);
    const path = v.bus.paths[encKey(enclosureAt(pos.x, pos.z, pos.y))];
    if (path !== v.path) { if (v.path) { try { pn.disconnect(); } catch { /* */ } } pn.connect(path); v.path = path; }
  }
  function applyPitch(v, t) {
    const c = 1200 * Math.log2(v.rate * v.dop);
    if (Math.abs(c - v.cents) < 1.5) return; v.cents = c;
    for (const s of v.sources) { try { s.detune.setTargetAtTime(c, t, 0.04); } catch { /* ended */ } }
  }
  function killVoice(v, fade = 0.12) {
    if (v.dead) return; const t = now(); v.dead = t + fade * 4 + 0.1;
    try { v.gain.gain.cancelScheduledValues(t); v.gain.gain.setTargetAtTime(0, t, fade); } catch { /* */ }
    for (const s of v.sources) { try { s.stop(t + fade * 4); } catch { /* */ } }
  }
  function freeVoice(v) { try { v.gain.disconnect(); } catch { /* */ } if (v.panner) { try { v.panner.disconnect(); } catch { /* */ } } v.sources.length = 0; }
  const dist2 = (p) => { const L = E.listener, dx = p.x - L.x, dy = (p.y ?? 1) - L.y, dz = p.z - L.z; return dx * dx + dy * dy + dz * dz; };
  const activeCount = () => { let n = 0; for (const v of E.voices) if (!v.dead) n++; return n; };

  /* play(name, {pos, volume, rate, delay, bus, ref, dist, ...recipe options}) */
  E.play = (name, o = {}) => {
    if (!E.ready || E.ac.state === 'closed') return null;
    const recipe = resolve(name, o); if (!recipe) return null;
    if (o.pos) { const ref = o.ref || recipe.ref || 2; if (dist2(o.pos) > Math.pow(Math.max(45, ref * 40), 2)) return null; }   // inaudible: skip
    if (activeCount() >= VOICE_CAP) {
      let old = null; for (const v of E.voices) if (!v.dead && v.recipe.kind === 'shot' && !v.loopHandle && (!old || v.start < old.start)) old = v;
      if (!old) { E.stats.dropped++; return null; } killVoice(old, 0.03); E.stats.dropped++;
    }
    const v = makeVoice(recipe, name, o), K = E.K, t = now() + 0.015 + Math.max(0, o.delay || 0);
    v.start = t; K.cur = v.sources;
    try {
      if (recipe.kind === 'shot') { const d = recipe.fn(K, v.gain, t, o); v.end = t + (d || 1) + 0.4; }
      else { v.obj = recipe.fn(K, v.gain, t, o) || null; const d = o.dur || 2.5; v.end = t + d + 0.6; v.gain.gain.setValueAtTime(o.volume ?? 1, t + d); v.gain.gain.linearRampToValueAtTime(0, t + d + 0.4); for (const s of v.sources) { try { s.stop(t + d + 0.5); } catch { /* */ } } }
    } catch (e) { console.warn('[audio] recipe', name, e); K.cur = null; freeVoice(v); return null; }
    K.cur = null;
    if (v.rate !== 1) applyPitch(v, t);
    E.voices.push(v); E.stats.shots++; E.stats.peakVoices = Math.max(E.stats.peakVoices, activeCount());
    return { stop: () => killVoice(v, 0.05) };
  };

  /* loop(name, {pos, volume, rate, doppler}) → handle (works before unlock and for unknown names) */
  E.loop = (name, o = {}) => {
    const h = {
      name, o: { ...o, pos: o.pos ? { x: o.pos.x, y: o.pos.y ?? 1, z: o.pos.z } : null }, v: null, stopped: false, vol: o.volume ?? 1, rate: o.rate || 1, params: {},
      stop() { if (h.stopped) return; h.stopped = true; if (h.v) { killVoice(h.v, 0.15); h.v = null; } const i = E.loops.indexOf(h); if (i >= 0) E.loops.splice(i, 1); },
      setPos(p) { if (!p) return; const q = h.o.pos || (h.o.pos = { x: 0, y: 1, z: 0 }); q.x = p.x; q.y = p.y ?? q.y; q.z = p.z; if (h.v && h.v.panner) setVoicePos(h.v, q); },
      setVolume(x) { h.vol = x; if (h.v && !h.v.dead) h.v.gain.gain.setTargetAtTime(x, now(), 0.08); },
      setRate(r) { h.rate = r; if (h.v) { h.v.rate = r; applyPitch(h.v, now()); } },
      set(k, val) { h.params[k] = val; h.v?.obj?.set?.(k, val); },
      get active() { return !!(h.v && !h.v.dead); },
    };
    if (!resolve(name, o)) { h.stopped = true; return h; }
    E.loops.push(h);
    if (E.ready && withinCull(h)) wake(h);
    return h;
  };
  const cullD = (h) => Math.max(40, (h.o.ref || resolve(h.name, h.o)?.ref || 2) * 30);
  const withinCull = (h) => !h.o.pos || dist2(h.o.pos) < cullD(h) ** 2;
  function wake(h) {
    const recipe = resolve(h.name, h.o); if (!recipe || h.v) return;
    const v = makeVoice(recipe, h.name, { ...h.o, volume: 0 }), K = E.K, t = now() + 0.02;
    v.loopHandle = h; v.start = t; v.rate = h.rate; K.cur = v.sources;
    try {
      if (recipe.kind === 'loop') v.obj = recipe.fn(K, v.gain, t, h.o) || null;
      else v.obj = { next: t, tick(K2, from, to) { while (this.next < to) { const d = recipe.fn(K2, v.gain, Math.max(from, this.next), h.o); this.next = Math.max(from, this.next) + (h.o.interval || (d + 0.3 + K2.r() * 0.6)); } } };
    } catch (e) { console.warn('[audio] loop', h.name, e); K.cur = null; freeVoice(v); h.stopped = true; return; }
    K.cur = null;
    for (const k in h.params) v.obj?.set?.(k, h.params[k]);
    v.gain.gain.setTargetAtTime(h.vol, t, 0.15);
    if (v.rate !== 1) applyPitch(v, t);
    h.v = v; E.voices.push(v); E.stats.loops++;
  }
  function sleep(h) { if (h.v) { killVoice(h.v, 0.2); h.v = null; } }

  /* ---------- listener (every frame), zones (5 Hz), Doppler (15 Hz) ---------- */
  let zoneAcc = 0, dopAcc = 0;
  E.frame = (dt) => {
    if (!E.ready) return;
    const cam = E.listenerCam || ctx.R?.activeCamera || ctx.camera; if (!cam) return;
    const e = cam.matrixWorld.elements, L = E.ac.listener, Lp = E.listener;
    Lp.x = e[12]; Lp.y = e[13]; Lp.z = e[14];
    if (L.positionX) {
      L.positionX.value = e[12]; L.positionY.value = e[13]; L.positionZ.value = e[14];
      L.forwardX.value = -e[8]; L.forwardY.value = -e[9]; L.forwardZ.value = -e[10]; L.upX.value = e[4]; L.upY.value = e[5]; L.upZ.value = e[6];
    } else { L.setPosition(e[12], e[13], e[14]); L.setOrientation(-e[8], -e[9], -e[10], e[4], e[5], e[6]); }
    zoneAcc += dt; dopAcc += dt;
    if (zoneAcc > 0.2) { zoneAcc = 0; updateZones(); }
    if (dopAcc > 0.066) { doppler(dopAcc); dopAcc = 0; }
  };
  function updateZones() {
    const L = E.listener, enc = enclosureAt(L.x, L.z, L.y), zone = reverbZoneAt(L.x, L.z, L.y), t = now();
    if (enc !== L.enc || L.encInit !== true) {
      L.enc = enc; L.encInit = true;
      for (const n of SPATIAL) for (const k of ENC) E.buses[n].paths[k].frequency.setTargetAtTime(occlusionCutoff(enc, k === 'open' ? null : k), t, 0.12);
    }
    if (zone !== E.rv.zone) setZone(zone);
  }
  function setZone(zone) {
    const R = E.rv, t = now(); R.zone = zone; E.listener.zone = zone;
    let ir = R.irs.get(zone); if (!ir) { ir = makeIR(E.ac, zone); R.irs.set(zone, ir); }
    const nxt = 1 - R.active; R.conv[nxt].buffer = ir;
    R.cg[nxt].gain.setTargetAtTime(1, t, 0.25); R.cg[R.active].gain.setTargetAtTime(0, t, 0.25); R.active = nxt;
    R.rvOut.gain.setTargetAtTime(ZONES[zone].wet, t, 0.3);
  }
  E.setZone = setZone;
  function doppler(dt) {
    const t = now();
    for (const v of E.voices) {
      if (v.dead || !v.panner || !v.loopHandle || v.loopHandle.o.doppler === false) continue;
      const d = Math.sqrt(dist2(v.pos));
      if (v.prevD >= 0) {
        let vr = (d - v.prevD) / dt; if (Math.abs(vr) > 90) vr = 0;           // teleports / camera cuts
        v.vr += (vr - v.vr) * Math.min(1, dt * 6);
        v.dop = dopplerFactor(Math.abs(v.vr) < 0.5 ? 0 : v.vr); applyPitch(v, t);
      }
      v.prevD = d;
    }
  }

  /* ---------- scheduler (setInterval 10 Hz; keeps running when the tab is hidden) ---------- */
  let n = 0;
  function tick() {
    if (!E.ready) return;
    const t = now(); E.lookahead = document.hidden ? 3.2 : 0.35; const until = t + E.lookahead, K = E.K;
    for (const v of E.voices) if (!v.dead && v.obj && v.obj.tick) { K.cur = v.sources; try { v.obj.tick(K, t + 0.02, until); } catch (e) { console.warn('[audio] tick', v.name, e); v.obj = null; } }
    K.cur = null;
    for (const s of E.schedulers) { try { s(t, until); } catch (e) { console.warn('[audio] scheduler', e); } }
    // reap finished voices
    for (let i = E.voices.length - 1; i >= 0; i--) { const v = E.voices[i]; if ((v.dead && t > v.dead) || (!v.loopHandle && t > v.end)) { freeVoice(v); E.voices.splice(i, 1); } }
    if (++n % 3 === 0) cull();
    if (n % 10 === 0) applyVolumes();
  }
  E.tick = tick;
  function cull() {
    // nearest positional loops win; non-positional are always on
    const want = [];
    for (const h of E.loops) if (!h.stopped && withinCull(h)) want.push(h);
    want.sort((a, b) => (a.o.pos ? dist2(a.o.pos) : -1) - (b.o.pos ? dist2(b.o.pos) : -1));
    const keep = new Set(want.slice(0, LOOP_CAP));
    for (const h of E.loops) { if (keep.has(h)) { if (!h.v) wake(h); } else if (h.v) sleep(h); }
  }

  /* ---------- offline rendering (checks, Sound Test) ---------- */
  E.renderOffline = async (name, { dur = 3, sr = 44100, opts = {} } = {}) => {
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!OAC) return null;
    const oac = new OAC(1, Math.round(dur * sr), sr), K = makeKit(oac), out = K.gain(0.9, oac.destination);
    const recipe = resolve(name, opts); if (!recipe) return null;
    if (recipe.kind === 'shot') recipe.fn(K, out, 0.05, opts);
    else { const obj = recipe.fn(K, out, 0.05, opts); obj?.tick?.(K, 0.05, dur); }
    const buf = await oac.startRendering();
    return buf.getChannelData(0);
  };

  E.duckFor = (seconds, amount = 0.35) => {
    if (!E.ready) return; const t = now(), d = E.duck.gain;
    d.cancelScheduledValues(t); d.setTargetAtTime(amount, t, 0.15); d.setTargetAtTime(1, t + seconds, 0.6);
  };
  E.activeVoices = activeCount;
  return E;
}
const clamp01 = (x) => Math.max(0, Math.min(1, +x || 0));
