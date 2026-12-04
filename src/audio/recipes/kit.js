/* SYNTH KIT — context-agnostic helpers shared by every recipe. A kit is made per
   BaseAudioContext (live AudioContext or OfflineAudioContext), so every recipe
   renders the same way online and in offline checks.
   Sources created by a recipe are pushed into K.cur (set by the engine) so that
   rate changes and Doppler can drive their .detune together. */
import { mulberry32, hashStr } from '../../core/rng.js';

const bufCache = new Map();   // `${sr}|key` → AudioBuffer (buffers are shareable across contexts of one rate)

export function makeKit(ac) {
  const sr = ac.sampleRate;
  const rnd = mulberry32(hashStr('audio-kit'));
  const K = { ac, sr, cur: null, r: rnd };

  /* cached generated buffers */
  K.buffer = (key, seconds, fill, channels = 1) => {
    const k = sr + '|' + key; let b = bufCache.get(k);
    if (!b) { b = ac.createBuffer(channels, Math.max(1, Math.round(seconds * sr)), sr); for (let c = 0; c < channels; c++) fill(b.getChannelData(c), sr, c); bufCache.set(k, b); }
    return b;
  };
  const r0 = mulberry32(hashStr('noise'));
  K.white = K.buffer('white', 2.5, (d) => { for (let i = 0; i < d.length; i++) d[i] = r0() * 2 - 1; });
  K.pink = K.buffer('pink', 4, (d) => {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < d.length; i++) { const w = r0() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898; d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926; }
  });
  K.brown = K.buffer('brown', 4, (d) => { let l = 0; for (let i = 0; i < d.length; i++) { l = (l + 0.02 * (r0() * 2 - 1)) / 1.02; d[i] = l * 3.5; } });

  const track = (s) => { if (K.cur) { K.cur.push(s); if (K.cur.length > 48) K.cur.splice(0, K.cur.length - 48); } return s; };
  K.gain = (v = 1, dest) => { const g = ac.createGain(); g.gain.value = v; if (dest) g.connect(dest); return g; };
  K.filter = (type, f, Q = 0.707, dest) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = Q; if (dest) b.connect(dest); return b; };
  K.osc = (type, f, t0, t1, dest) => {
    const o = ac.createOscillator();
    if (typeof type === 'string') o.type = type; else o.setPeriodicWave(type);
    o.frequency.value = f; if (dest) o.connect(dest); o.start(t0); if (t1 != null) o.stop(t1); return track(o);
  };
  K.noise = (kind = 'white', t0, t1, dest, { rate = 1, loop = true } = {}) => {
    const s = ac.createBufferSource(); s.buffer = K[kind] || K.white; s.loop = loop; s.playbackRate.value = rate;
    if (dest) s.connect(dest); const off = rnd() * (s.buffer.duration - 0.05); s.start(t0, off); if (t1 != null) s.stop(t1); return track(s);
  };
  K.play = (buf, t0, dest, { rate = 1, t1 } = {}) => { const s = ac.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate; if (dest) s.connect(dest); s.start(t0); if (t1 != null) s.stop(t1); return track(s); };
  const waves = new Map();
  /* PeriodicWave from harmonic amplitudes [h1, h2, ...] */
  K.wave = (harm) => { const key = harm.join(','); let w = waves.get(key); if (!w) { const re = new Float32Array(harm.length + 1), im = new Float32Array(harm.length + 1); harm.forEach((a, i) => { im[i + 1] = a; }); w = ac.createPeriodicWave(re, im); waves.set(key, w); } return w; };

  /* envelope: pts = [[dt, value], ...] linear ramps from t (first point is set) */
  K.lin = (p, t, pts) => { p.cancelScheduledValues(t); p.setValueAtTime(pts[0][1], t + pts[0][0]); for (let i = 1; i < pts.length; i++) p.linearRampToValueAtTime(pts[i][1], t + pts[i][0]); };
  K.exp = (p, t, pts) => { p.cancelScheduledValues(t); p.setValueAtTime(Math.max(1e-4, pts[0][1]), t + pts[0][0]); for (let i = 1; i < pts.length; i++) p.exponentialRampToValueAtTime(Math.max(1e-4, pts[i][1]), t + pts[i][0]); };
  /* percussive envelope on a new gain node: attack a, decay to 0 in d (exponential-ish) */
  K.perc = (t, a, d, peak, dest) => { const g = K.gain(0, dest); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(0, t + a, d / 4); return g; };
  /* attack–sustain–release gain */
  K.asr = (t, a, s, rl, peak, dest) => { const g = K.gain(0, dest); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setValueAtTime(peak, t + a + s); g.gain.linearRampToValueAtTime(0, t + a + s + rl); return g; };

  /* LFO into a param: returns osc */
  K.lfo = (param, rate, depth, t0, t1, type = 'sine') => { const o = K.osc(type, rate, t0, t1); const g = K.gain(depth, param); o.connect(g); return o; };

  /* ---- generic voiced tone: the building block for birds and animals ----
     o = { f: [[dt,Hz],...], a: [[dt,amp],...], harm:[..] | type, fm:{rate,depth}, am:{rate,depth},
           formants:[[Hz,Q,gain],...] (parallel bandpasses), noise: mix 0..1 (bandpassed at f·noiseMul),
           jitter: Hz of rough FM, lp: lowpass Hz } */
  K.tone = (t, dest, o) => {
    const end = t + o.a[o.a.length - 1][0] + 0.02;
    const env = K.gain(0); K.lin(env.gain, t, o.a);
    let post = env;
    if (o.lp) { const lp = K.filter('lowpass', o.lp, 0.7); env.connect(lp); post = lp; }
    if (o.formants) { const sum = K.gain(1, dest); for (const [ff, q, g] of o.formants) { const b = K.filter('bandpass', ff, q); post.connect(b); b.connect(K.gain(g, sum)); } if (o.dry) post.connect(K.gain(o.dry, sum)); }
    else post.connect(dest);
    const src = K.osc(o.harm ? K.wave(o.harm) : (o.type || 'sine'), o.f[0][1], t, end);
    K.lin(src.frequency, t, o.f);
    let into = env;
    if (o.am) { const amg = K.gain(1 - o.am.depth, env); amg.gain.value = 1 - o.am.depth; const l = K.osc(o.am.type || 'sine', o.am.rate, t, end); l.connect(K.gain(o.am.depth, amg.gain)); into = amg; }
    src.connect(K.gain(1 - (o.noise || 0), into));
    if (o.fm) K.lfo(src.frequency, o.fm.rate, o.fm.depth, t, end);
    if (o.jitter) { const n = K.noise('white', t, end); const lp = K.filter('lowpass', 120); n.connect(lp); lp.connect(K.gain(o.jitter, src.frequency)); }
    if (o.noise) {
      const n = K.noise(o.noiseKind || 'white', t, end); const bp = K.filter('bandpass', o.f[0][1] * (o.noiseMul || 1), o.noiseQ || 3);
      n.connect(bp); bp.connect(K.gain(o.noise * 3, into));
      if (o.noiseFollow !== false) K.lin(bp.frequency, t, o.f.map(([d, v]) => [d, v * (o.noiseMul || 1)]));
    }
    return end - t;
  };

  /* filtered noise burst: o = {type, f, Q, a, d, peak, kind, f1 (sweep target)} */
  K.burst = (t, dest, o) => {
    const dur = (o.a || 0.002) + (o.d || 0.05) * 1.6;
    const n = K.noise(o.kind || 'white', t, t + dur + 0.05, null, { rate: o.rate || 1 });
    const f = K.filter(o.type || 'bandpass', o.f || 2000, o.Q || 1);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + dur);
    n.connect(f); f.connect(K.perc(t, o.a || 0.002, o.d || 0.05, o.peak ?? 0.5, dest));
    return dur;
  };
  /* metallic ping (resonator bank excited by a click) */
  K.ping = (t, dest, freqs, { d = 0.15, peak = 0.3, Q = 30 } = {}) => {
    const n = K.noise('white', t, t + 0.02); const exc = K.perc(t, 0.0005, 0.006, 1);
    n.connect(exc); const out = K.perc(t, 0.001, d, peak, dest);
    for (const f of freqs) { const b = K.filter('bandpass', f, Q); exc.connect(b); b.connect(out); }
    return d * 1.6;
  };
  /* low thump: sine pitch drop */
  K.thump = (t, dest, f0 = 120, f1 = 50, d = 0.12, peak = 0.6) => {
    const g = K.perc(t, 0.002, d, peak, dest); const o = K.osc('sine', f0, t, t + d * 2); o.frequency.exponentialRampToValueAtTime(f1, t + d); o.connect(g); return d * 2;
  };
  return K;
}

/* ---- pre-computed instrument buffers (Float32 synthesis, cached per rate) ---- */
export function ksBuffer(K, key, hz, seconds, { decay = 0.996, bright = 0.5, seed = 1 } = {}) {
  return K.buffer(`ks|${key}|${hz.toFixed(2)}`, seconds, (d, sr) => {
    const N = Math.max(2, Math.round(sr / hz)); const line = new Float32Array(N); const r = mulberry32(seed + N);
    for (let i = 0; i < N; i++) line[i] = (r() * 2 - 1);
    // pre-filter for brightness
    for (let p = 0; p < (1 - bright) * 4; p++) for (let i = 1; i < N; i++) line[i] = 0.5 * (line[i] + line[i - 1]);
    let idx = 0, prev = 0;
    for (let i = 0; i < d.length; i++) { const cur = line[idx]; const nx = decay * (0.5 * (cur + prev)); prev = cur; line[idx] = nx; d[i] = cur; idx = (idx + 1) % N; }
    let m = 0; for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i])); const s = 0.8 / (m || 1); for (let i = 0; i < d.length; i++) d[i] *= s;
    for (let i = 0; i < 64; i++) d[i] *= i / 64; for (let i = 1; i <= 256; i++) d[d.length - i] *= (i - 1) / 256;
  });
}
/* additive buffer: partials [[ratio, amp, decaySeconds], ...] with optional attack and moving formant */
export function additiveBuffer(K, key, hz, seconds, partials, { attack = 0.005, swell = 0, thump = 0 } = {}) {
  return K.buffer(`add|${key}|${hz.toFixed(2)}`, seconds, (d, sr) => {
    for (const [ratio, amp, dec, phase = 0] of partials) {
      const f = hz * ratio; if (f > sr * 0.45) continue;
      const w = 2 * Math.PI * f / sr, k = Math.exp(-1 / (dec * sr)); let e = amp;
      for (let i = 0; i < d.length; i++) { d[i] += e * Math.sin(w * i + phase); e *= k; }
    }
    if (thump) { const r = mulberry32(7); let lp = 0; for (let i = 0; i < Math.min(d.length, sr * 0.06); i++) { lp += 0.05 * ((r() * 2 - 1) - lp); d[i] += thump * lp * Math.exp(-i / (sr * 0.012)); } }
    const na = Math.max(1, Math.round(attack * sr)); for (let i = 0; i < na && i < d.length; i++) d[i] *= i / na;
    if (swell) { for (let i = 0; i < d.length; i++) d[i] *= 1 - swell + swell * Math.min(1, i / (sr * 0.8)); }
    let m = 0; for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i])); const s = 0.8 / (m || 1); for (let i = 0; i < d.length; i++) d[i] *= s;
    for (let i = 1; i <= 512 && i < d.length; i++) d[d.length - i] *= (i - 1) / 512;
  });
}
/* tanpura-like: rich partials whose emphasis sweeps upward over time (the jawari shimmer) */
export function tanpuraBuffer(K, hz, seconds = 5) {
  return K.buffer(`tanpura|${hz.toFixed(2)}`, seconds, (d, sr) => {
    const H = 24;
    for (let h = 1; h <= H; h++) {
      const f = hz * h * (1 + 0.0002 * h); if (f > sr * 0.45) break;
      const w = 2 * Math.PI * f / sr, base = 1 / Math.pow(h, 0.9), dec = 3.2 / (1 + 0.05 * h);
      const peakT = 0.15 + h * 0.07;              // later harmonics bloom later
      for (let i = 0; i < d.length; i++) {
        const t = i / sr; const bloom = Math.exp(-Math.pow((t - peakT) / (0.6 + 0.03 * h), 2));
        d[i] += base * (0.35 + 0.9 * bloom) * Math.exp(-t / dec) * Math.sin(w * i + h);
      }
    }
    const na = Math.round(0.01 * sr); for (let i = 0; i < na; i++) d[i] *= i / na;
    let m = 0; for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i])); const s = 0.8 / (m || 1); for (let i = 0; i < d.length; i++) d[i] *= s;
    for (let i = 1; i <= 2048; i++) d[d.length - i] *= (i - 1) / 2048;
  });
}
