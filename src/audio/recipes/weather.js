/* Ambience beds (loops) — also auditioned in the Sound Test as amb:<name>.
   Each returns {tick?, set?(param, v)} with continuous sources tracked by the engine.
   'level' style params are 0..1 and are applied by ambience.js through handle.setVolume. */
const L = (bus, fn, ref = 4) => ({ kind: 'loop', bus, ref, fn });

export const AMBIENCE = {
  'amb:windRumble': L('ambience', (K, out, t) => { const n = K.noise('brown', t); n.connect(K.gain(0.5, K.filter('lowpass', 140, 0.7, out))); }),
  'amb:windWhoosh': L('ambience', (K, out, t) => {
    const n = K.noise('pink', t); const bp = K.filter('bandpass', 650, 0.6); n.connect(bp); const g = K.gain(0.35, out); bp.connect(g);
    K.lfo(bp.frequency, 0.07, 260, t); K.lfo(g.gain, 0.11, 0.15, t);
  }),
  'amb:windWhistle': L('ambience', (K, out, t) => {
    const n = K.noise('white', t);
    [[1250, 0.09], [1730, 0.13], [2210, 0.05]].forEach(([f, r], i) => { const bp = K.filter('bandpass', f, 28); n.connect(bp); const g = K.gain(0.5, out); bp.connect(g); K.lfo(bp.frequency, r, f * 0.06, t); K.lfo(g.gain, r * 1.7 + i * 0.05, 0.4, t); });
  }),
  'amb:leaves': L('nature', (K, out, t) => {
    const n = K.noise('white', t); const hp = K.filter('highpass', 2600, 0.7); n.connect(hp); const g = K.gain(0.12, out); hp.connect(g);
    K.lfo(g.gain, 2.3, 0.05, t); K.lfo(g.gain, 0.37, 0.05, t);                        // fine neem-like rustle
    const p = K.noise('pink', t); const bp = K.filter('bandpass', 1100, 1.2); p.connect(bp); const g2 = K.gain(0.08, out); bp.connect(g2); K.lfo(g2.gain, 0.6, 0.06, t); // soft broadleaf
    return { next: t, tick(K2, from, to) { while (this.next < to) { const tt = Math.max(from, this.next); K2.ping(tt, out, [900 + K2.r() * 700, 2100 + K2.r() * 900], { d: 0.03, peak: 0.05 + K2.r() * 0.05, Q: 6 }); this.next += 0.08 + K2.r() * 0.5; } } }; // palm / bamboo clacks
  }),
  'amb:rain': L('ambience', (K, out, t) => {
    const n = K.noise('white', t); n.connect(K.gain(0.18, K.filter('highpass', 1800, 0.5, out)));
    const p = K.noise('pink', t); p.connect(K.gain(0.22, K.filter('bandpass', 900, 0.6, out)));
    return { next: t, tick(K2, from, to) { while (this.next < to) { const tt = Math.max(from, this.next); K2.burst(tt, out, { type: 'bandpass', f: 2500 + K2.r() * 4000, Q: 4, d: 0.008, peak: 0.08 + K2.r() * 0.1 }); this.next += 0.01 + K2.r() * 0.05; } } }; // drops on leaves
  }, 6),
  'amb:rainCanopy': L('ambience', (K, out, t) => {
    const b = K.noise('brown', t); b.connect(K.gain(0.35, K.filter('lowpass', 380, 1, out)));
    return { next: t, tick(K2, from, to) { while (this.next < to) { const tt = Math.max(from, this.next); K2.ping(tt, out, [520 + K2.r() * 300, 1300 + K2.r() * 500], { d: 0.05, peak: 0.05 + K2.r() * 0.08, Q: 7 }); this.next += 0.012 + K2.r() * 0.04; } } }; // drumming on the steel roof
  }, 8),
  'amb:rainRoof': L('ambience', (K, out, t) => {   // heard from indoors: muffled roof + ticks on glass
    const b = K.noise('pink', t); b.connect(K.gain(0.25, K.filter('lowpass', 500, 0.7, out)));
    return { next: t, tick(K2, from, to) { while (this.next < to) { const tt = Math.max(from, this.next); K2.ping(tt, out, [3800 + K2.r() * 2400], { d: 0.015, peak: 0.04, Q: 10 }); this.next += 0.03 + K2.r() * 0.15; } } };
  }, 8),
  'amb:drips': L('nature', (K, out, t) => ({ next: t + 0.3, tick(K2, from, to) { while (this.next < to) { const tt = Math.max(from, this.next); const f = 900 + K2.r() * 1400; const g = K2.perc(tt, 0.001, 0.05, 0.12, out); const o = K2.osc('sine', f, tt, tt + 0.08); o.frequency.exponentialRampToValueAtTime(f * 2.2, tt + 0.04); o.connect(g); this.next += 0.15 + K2.r() * 1.2; } } }), 3),
  'amb:cicadas': L('nature', (K, out, t) => {
    const n = K.noise('white', t); const bp = K.filter('bandpass', 5200, 6); n.connect(bp); const pulse = K.gain(0.5); bp.connect(pulse);
    K.lfo(pulse.gain, 165, 0.5, t, null, 'square');                                   // tymbal buzz pulses
    const sw = K.gain(0.4, out); pulse.connect(sw); K.lfo(sw.gain, 0.065, 0.35, t);   // long swells
    const bp2 = K.filter('bandpass', 6400, 8); n.connect(bp2); const p2 = K.gain(0.3); bp2.connect(p2); K.lfo(p2.gain, 210, 0.3, t, null, 'square'); p2.connect(K.gain(0.25, out));
  }, 10),
  'amb:crickets': L('nature', (K, out, t, o) => ({   // o.cpm chirps/min (Dolbear, approximate); set('cpm')
    next: t, cpm: o.cpm || 140, voices: [0, 0.37, 0.71].map((ph, i) => ({ ph, f: 4300 + i * 260 })),
    set(k, v) { if (k === 'cpm') this.cpm = v; },
    tick(K2, from, to) {
      const period = 60 / this.cpm;
      while (this.next < to) {
        for (const v of this.voices) { const tt = Math.max(from, this.next + v.ph * period); for (let p = 0; p < 3; p++) { const g = K2.asr(tt + p * 0.026, 0.003, 0.012, 0.004, 0.07, out); K2.osc('sine', v.f, tt + p * 0.026, tt + p * 0.026 + 0.022).connect(g); } }
        this.next += period;
      }
    },
  }), 10),
  'amb:frogs': L('nature', (K, out, t) => ({ next: t + 0.5, tick(K2, from, to) { while (this.next < to) { const tt = Math.max(from, this.next); const f = 260 + K2.r() * 280, n = 2 + Math.floor(K2.r() * 4);
    for (let i = 0; i < n; i++) K2.tone(tt + i * 0.12, out, { f: [[0, f], [0.08, f * 0.9]], a: [[0, 0], [0.01, 0.15], [0.07, 0.1], [0.09, 0]], harm: [1, 0.7, 0.5, 0.3, 0.2], am: { rate: 70, depth: 0.6 }, formants: [[f * 2, 4, 1], [1400, 5, 0.6]], dry: 0.4 });
    this.next += 0.6 + K2.r() * 2.2; } } }), 10),
  'amb:traffic': L('city', (K, out, t) => {
    const b = K.noise('brown', t); b.connect(K.gain(0.6, K.filter('lowpass', 260, 0.7, out)));
    const p = K.noise('pink', t); const bp = K.filter('bandpass', 900, 0.5); p.connect(bp); const g = K.gain(0.1, out); bp.connect(g); K.lfo(g.gain, 0.05, 0.06, t);
    const tyre = K.noise('white', t); const hp = K.filter('bandpass', 2500, 0.6); tyre.connect(hp); const g2 = K.gain(0.04, out); hp.connect(g2); K.lfo(g2.gain, 0.13, 0.03, t);
  }, 30),
  'amb:murmur': L('city', (K, out, t) => ({   // crowd walla: overlapping formant babble, unintelligible by design
    next: t, tick(K2, from, to) { while (this.next < to) { const tt = Math.max(from, this.next); babble(K2, tt, out, 0.6 + K2.r() * 1.2, 0.035 + K2.r() * 0.03, 100 + K2.r() * 130); this.next += 0.25 + K2.r() * 0.6; } },
  }), 6),
  'amb:lake': L('nature', (K, out, t) => ({ next: t, tick(K2, from, to) { while (this.next < to) { const tt = Math.max(from, this.next);
    K2.burst(tt, out, { type: 'lowpass', f: 500 + K2.r() * 400, a: 0.08, d: 0.5, peak: 0.12, kind: 'brown' });
    K2.burst(tt + 0.05, out, { type: 'bandpass', f: 1200 + K2.r() * 900, Q: 2, a: 0.03, d: 0.2, peak: 0.05 });
    this.next += 0.7 + K2.r() * 1.3; } } }), 3),
  'amb:waterfall': L('nature', (K, out, t) => {
    const w = K.noise('white', t); w.connect(K.gain(0.15, K.filter('bandpass', 2500, 0.5, out)));
    const p = K.noise('pink', t); p.connect(K.gain(0.3, K.filter('lowpass', 700, 0.7, out)));
  }, 4),
  'amb:fridge': L('forecourt', (K, out, t) => { const o = K.osc(K.wave([1, 0.6, 0.3, 0.1]), 100, t); o.connect(K.gain(0.03, out)); const n = K.noise('pink', t); n.connect(K.gain(0.03, K.filter('lowpass', 700, 0.7, out))); }, 3),
};

/* procedural murmur: glottal sawtooth through two moving vowel formants. Never speech. */
export const VOWELS = [[730, 1090], [530, 1840], [270, 2290], [570, 840], [300, 870], [660, 1720]];
export function babble(K, t, out, dur, peak = 0.06, f0 = 140) {
  const g = K.gain(0, out), src = K.osc('sawtooth', f0, t, t + dur + 0.1);
  const lp = K.filter('lowpass', 3200, 0.7); src.connect(lp);
  const f1 = K.filter('bandpass', 600, 6), f2 = K.filter('bandpass', 1500, 8); lp.connect(f1); lp.connect(f2);
  f1.connect(g); f2.connect(K.gain(0.6, g));
  const syl = 0.12 + K.r() * 0.08; const pts = [[0, 0]];
  for (let s = 0; s < dur; s += syl) {
    const v = VOWELS[Math.floor(K.r() * VOWELS.length)];
    f1.frequency.setTargetAtTime(v[0] * (f0 / 140) ** 0.2, t + s, 0.02); f2.frequency.setTargetAtTime(v[1] * (f0 / 140) ** 0.2, t + s, 0.025);
    pts.push([s + syl * 0.3, peak * (0.6 + 0.4 * K.r())], [s + syl * 0.92, peak * 0.15]);
    src.frequency.setTargetAtTime(f0 * (0.9 + 0.25 * K.r()), t + s, 0.04);
  }
  pts.push([dur, 0]); K.lin(g.gain, t, pts);
  const n = K.noise('white', t, t + dur + 0.1); const hp = K.filter('highpass', 4000, 0.7); n.connect(hp); const ng = K.gain(0, out); hp.connect(ng);
  K.lin(ng.gain, t, pts.map(([d, v]) => [d, v * 0.15]));
  return dur;
}
