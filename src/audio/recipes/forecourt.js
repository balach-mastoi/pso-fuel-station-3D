/* Forecourt, shop, café, wash, AutoCare, EV and vehicle sounds.
   Shot recipes: (K, out, t, o) → duration (s). Loop recipes: (K, out, t, o) → {tick?(K, from, to)}
   whose continuous sources are tracked by the engine and stopped on handle.stop(). */

const shot = (bus, fn, ref = 2) => ({ kind: 'shot', bus, ref, fn });
const loop = (bus, fn, ref = 2) => ({ kind: 'loop', bus, ref, fn });

export const FORECOURT = {
  nozzleLift: shot('forecourt', (K, out, t) => {
    K.ping(t, out, [1830, 3210, 5120, 7400], { d: 0.12, peak: 0.25 });
    K.burst(t + 0.01, out, { type: 'bandpass', f: 1400, f1: 700, Q: 2, d: 0.18, peak: 0.12, kind: 'pink' }); // holster scrape
    K.thump(t, out, 180, 70, 0.06, 0.3);
    return 0.4;
  }),
  nozzleClick: shot('forecourt', (K, out, t) => { K.burst(t, out, { type: 'highpass', f: 3000, d: 0.008, peak: 0.6 }); K.ping(t, out, [4100, 6300], { d: 0.04, peak: 0.2 }); return 0.1; }),
  autoShutoff: shot('forecourt', (K, out, t) => {
    K.ping(t, out, [620, 1420, 2650], { d: 0.18, peak: 0.35, Q: 18 }); K.thump(t, out, 140, 60, 0.08, 0.5);
    K.burst(t + 0.02, out, { type: 'bandpass', f: 500, f1: 220, Q: 4, d: 0.25, peak: 0.08, kind: 'brown' }); // gurgle stop
    return 0.5;
  }),
  pumpHum: loop('forecourt', (K, out, t) => {
    const g = K.gain(0, out); g.gain.setTargetAtTime(1, t, 0.3);
    const w = K.osc(K.wave([1, 0.5, 0.35, 0.12, 0.06]), 100, t); const lp = K.filter('lowpass', 900, 0.7, g); w.connect(K.gain(0.12, lp));
    K.lfo(w.frequency, 0.31, 0.6, t);
    const fl = K.noise('pink', t); const bp = K.filter('bandpass', 420, 0.8, g); fl.connect(K.gain(0.12, bp)); // fuel flow
  }, 1.5),
  receiptPrinter: shot('forecourt', (K, out, t) => {
    const g = K.gain(0.16, out); const sq = K.osc('square', 880, t, t + 1.3); const bp = K.filter('bandpass', 1800, 3, g); sq.connect(bp);
    K.lin(g.gain, t, [[0, 0], [0.02, 0.16], [1.2, 0.16], [1.3, 0]]);
    K.lfo(g.gain, 26, 0.08, t, t + 1.3, 'square');                                   // stepper motor steps
    K.burst(t + 1.4, out, { type: 'highpass', f: 2500, d: 0.18, peak: 0.25 });          // tear
    return 1.7;
  }),
  kioskBeep: shot('ui', (K, out, t) => { const g = K.asr(t, 0.005, 0.07, 0.03, 0.22, out); K.osc('sine', 1600, t, t + 0.12).connect(g); return 0.15; }),
  scannerBeep: shot('forecourt', (K, out, t) => { const g = K.asr(t, 0.003, 0.09, 0.02, 0.12, out); const o = K.osc('square', 2400, t, t + 0.12); o.connect(K.filter('lowpass', 4000, 0.7, g)); return 0.14; }),
  cashDrawer: shot('forecourt', (K, out, t) => {
    K.burst(t, out, { type: 'bandpass', f: 2200, f1: 600, Q: 1.5, d: 0.22, peak: 0.25 });
    K.ping(t + 0.24, out, [940, 2170, 3320], { d: 0.16, peak: 0.35 }); K.thump(t + 0.24, out, 160, 60, 0.07, 0.4);
    for (let i = 0; i < 5; i++) K.ping(t + 0.27 + i * 0.045 + K.r() * 0.03, out, [5200 + K.r() * 1800, 7600 + K.r() * 900], { d: 0.06, peak: 0.08, Q: 40 });
    return 0.7;
  }),
  espresso: shot('forecourt', (K, out, t) => {
    const g = K.asr(t, 0.2, 4.5, 0.6, 0.12, out); const v = K.osc('square', 50, t, t + 5.5); v.connect(K.filter('lowpass', 260, 2, g)); // vibratory pump
    const tr = K.asr(t + 1.2, 0.8, 3.5, 0.8, 0.12, out); const n = K.noise('pink', t + 1.2, t + 6.5); const bp = K.filter('bandpass', 1300, 4, tr); n.connect(bp);
    K.lfo(bp.frequency, 7, 400, t + 1.2, t + 6.5);
    return 6.6;
  }, 2),
  steamWand: shot('forecourt', (K, out, t) => {
    const g = K.asr(t, 0.15, 3.2, 0.4, 0.18, out); const n = K.noise('white', t, t + 4); n.connect(K.filter('highpass', 3500, 0.7, g));
    const sc = K.asr(t + 0.4, 0.4, 2.4, 0.4, 0.035, out); const o = K.osc('sine', 1450, t + 0.4, t + 3.8); K.lfo(o.frequency, 0.8, 140, t + 0.4, t + 3.8); o.connect(sc);
    const gu = K.asr(t + 0.3, 0.3, 2.6, 0.4, 0.08, out); const b = K.noise('brown', t + 0.3, t + 3.8); const bp = K.filter('bandpass', 450, 3, gu); b.connect(bp); K.lfo(bp.frequency, 11, 200, t + 0.3, t + 3.8);
    return 4.2;
  }),
  grinder: shot('forecourt', (K, out, t) => {
    const g = K.asr(t, 0.25, 2, 0.5, 0.12, out); const m = K.osc('sawtooth', 120, t, t + 3); K.lin(m.frequency, t, [[0, 60], [0.3, 190], [2.25, 185], [2.8, 70]]);
    m.connect(K.filter('bandpass', 900, 1.2, g));
    const c = K.asr(t + 0.1, 0.1, 2, 0.4, 0.14, out); const n = K.noise('white', t, t + 3); const bp = K.filter('bandpass', 3200, 1.5, c); n.connect(bp); K.lfo(c.gain, 33, 0.07, t, t + 3, 'square');
    return 3;
  }),
  chaiPour: shot('forecourt', (K, out, t) => {
    const g = K.asr(t, 0.1, 1.6, 0.25, 0.2, out); const n = K.noise('pink', t, t + 2.1); const bp = K.filter('bandpass', 500, 6, g); n.connect(bp);
    K.exp(bp.frequency, t, [[0, 420], [1.8, 1500]]); K.lfo(bp.frequency, 13, 60, t, t + 2.1);
    K.ping(t + 2.05, out, [3100, 4700, 6900], { d: 0.25, peak: 0.1 }); // spoon clink
    return 2.4;
  }),
  washBrushes: loop('forecourt', (K, out, t) => {
    const g = K.gain(0, out); g.gain.setTargetAtTime(1, t, 0.4);
    const m = K.osc('sawtooth', 48, t); m.connect(K.gain(0.05, K.filter('lowpass', 200, 1, g)));
    const n = K.noise('pink', t); const lp = K.filter('lowpass', 1400, 0.7); n.connect(lp); const slap = K.gain(0.08, g); lp.connect(slap);
    K.lfo(slap.gain, 3.1, 0.07, t);                                       // brush strip slaps
    const w = K.noise('white', t); w.connect(K.gain(0.03, K.filter('highpass', 4000, 0.7, g)));  // spray
  }, 3),
  washJets: loop('forecourt', (K, out, t) => {
    const g = K.gain(0, out); g.gain.setTargetAtTime(1, t, 0.3);
    const n = K.noise('white', t); const bp = K.filter('bandpass', 3000, 0.6); n.connect(bp); const a = K.gain(0.16, g); bp.connect(a); K.lfo(a.gain, 1.7, 0.05, t);
    const sp = K.noise('pink', t); sp.connect(K.gain(0.08, K.filter('bandpass', 900, 1.5, g)));
  }, 3),
  dryer: loop('forecourt', (K, out, t) => {
    const g = K.gain(0, out); g.gain.setTargetAtTime(1, t, 0.8);
    const n = K.noise('pink', t); n.connect(K.gain(0.3, K.filter('lowpass', 1600, 0.7, g)));
    const w = K.osc('sawtooth', 410, t); w.connect(K.gain(0.012, K.filter('bandpass', 820, 5, g))); K.lfo(w.frequency, 0.2, 4, t);
  }, 4),
  compressor: loop('forecourt', (K, out, t) => {
    const g = K.gain(0, out); g.gain.setTargetAtTime(1, t, 0.5);
    const p = K.osc('square', 21, t); const lp = K.filter('lowpass', 140, 2); p.connect(lp); lp.connect(K.gain(0.25, g));     // piston thumps
    const m = K.osc(K.wave([1, 0.4, 0.2]), 148, t); m.connect(K.gain(0.03, g));
    const n = K.noise('brown', t); n.connect(K.gain(0.12, K.filter('bandpass', 300, 1, g)));
  }, 2.5),
  impactWrench: shot('forecourt', (K, out, t) => {
    for (let b = 0; b < 2; b++) {
      const t0 = t + b * 1.1, d = 0.6 + 0.2 * b;
      const g = K.asr(t0, 0.02, d, 0.05, 0.22, out); const n = K.noise('white', t0, t0 + d + 0.1); const bp = K.filter('bandpass', 2600, 2.5); n.connect(bp);
      const am = K.gain(0.5, g); bp.connect(am); K.lfo(am.gain, 24, 0.5, t0, t0 + d + 0.1, 'square');
      const air = K.noise('white', t0, t0 + d + 0.1); air.connect(K.gain(0.15, K.filter('highpass', 6000, 0.7, g)));
    }
    return 2.2;
  }, 2.5),
  staticTick: shot('forecourt', (K, out, t) => { K.burst(t, out, { type: 'highpass', f: 6000, d: 0.004, peak: 0.4 }); return 0.05; }, 0.6),
  horn: shot('city', (K, out, t, o) => {
    const d = o.dur || 0.55; const g = K.asr(t, 0.01, d, 0.04, 0.12, out);
    const f = K.filter('bandpass', 1400, 1.2); f.connect(g); const lp = K.filter('lowpass', 3500, 0.7); lp.connect(f);
    K.osc('square', 415, t, t + d + 0.1).connect(lp); K.osc('square', 498, t, t + d + 0.1).connect(lp);
    return d + 0.1;
  }, 4),
  hornTap: shot('city', (K, out, t) => {
    for (const s of [0, 0.2]) { const g = K.asr(t + s, 0.005, 0.08, 0.02, 0.1, out); const lp = K.filter('bandpass', 1300, 1.2, g); K.osc('square', 430, t + s, t + s + 0.12).connect(lp); K.osc('square', 512, t + s, t + s + 0.12).connect(lp); }
    return 0.4;
  }, 4),
  engineIdle: loop('city', (K, out, t, o) => {
    const g = K.gain(0, out); g.gain.setTargetAtTime(1, t, 0.2);
    const f = 27 * (o.rpm || 1);                         // 4-cyl idle ≈ 800 rpm → 26.7 firings/s; setRate scales rpm
    const s = K.osc('sawtooth', f, t); s.connect(K.gain(0.16, K.filter('lowpass', 320, 1.5, g)));
    const h = K.osc('sawtooth', f * 2, t); h.connect(K.gain(0.05, K.filter('bandpass', 700, 2, g)));
    const n = K.noise('brown', t); const ng = K.gain(0.06, g); n.connect(K.filter('lowpass', 500, 0.7, ng)); K.lfo(ng.gain, f / 2, 0.05, t);
  }, 3),
  indicator: loop('city', (K, out, t) => ({
    next: t,
    tick(K2, from, to) { while (this.next < to) { const tt = Math.max(this.next, from); K2.ping(tt, out, [1900, 3700], { d: 0.03, peak: 0.25, Q: 15 }); K2.ping(tt + 0.33, out, [1500, 2900], { d: 0.03, peak: 0.18, Q: 15 }); this.next += 0.66; } },
  }), 1),
  doorChime: shot('forecourt', (K, out, t) => {
    for (const [s, f] of [[0, 659.3], [0.45, 523.3]]) { const g = K.perc(t + s, 0.003, 1.6, 0.14, out); K.osc('sine', f, t + s, t + s + 2).connect(g); K.osc('sine', f * 2.76, t + s, t + s + 0.8).connect(K.gain(0.15, g)); }
    return 2.3;
  }),
  chillerOpen: shot('forecourt', (K, out, t) => {
    K.burst(t, out, { type: 'lowpass', f: 400, d: 0.08, peak: 0.4, kind: 'brown' });          // seal pop
    K.ping(t + 0.05, out, [2400, 4100, 5900], { d: 0.2, peak: 0.08, Q: 25 });                 // glass bottles
    const g = K.asr(t + 0.1, 0.4, 1.2, 0.6, 0.06, out); K.osc(K.wave([1, 0.5, 0.2]), 100, t + 0.1, t + 2.4).connect(g); // fan swell
    return 2.4;
  }),
  handDryer: shot('forecourt', (K, out, t, o) => {
    const d = o.dur || 3; const g = K.asr(t, 0.25, d, 0.5, 0.25, out); const n = K.noise('white', t, t + d + 0.8); n.connect(K.filter('bandpass', 2200, 0.6, g));
    const w = K.osc('sawtooth', 620, t, t + d + 0.8); w.connect(K.gain(0.05, K.filter('bandpass', 1240, 8, g)));
    return d + 0.8;
  }),
  tap: loop('forecourt', (K, out, t) => {
    const g = K.gain(0, out); g.gain.setTargetAtTime(1, t, 0.1);
    const n = K.noise('white', t); const bp = K.filter('bandpass', 2600, 1.2); n.connect(bp); const a = K.gain(0.12, g); bp.connect(a); K.lfo(a.gain, 9, 0.04, t);
    const p = K.noise('pink', t); p.connect(K.gain(0.08, K.filter('bandpass', 700, 2, g)));
  }, 1),
  evPlug: shot('forecourt', (K, out, t) => { K.thump(t, out, 150, 70, 0.07, 0.5); K.ping(t, out, [880, 2100, 3900], { d: 0.12, peak: 0.25 }); K.ping(t + 0.18, out, [3300, 5100], { d: 0.05, peak: 0.25 }); return 0.4; }),
  evChime: shot('ui', (K, out, t) => { [523.3, 659.3, 784].forEach((f, i) => { const g = K.perc(t + i * 0.14, 0.004, 0.9, 0.12, out); K.osc('sine', f, t + i * 0.14, t + i * 0.14 + 1.2).connect(g); K.osc('sine', f * 2, t + i * 0.14, t + i * 0.14 + 0.5).connect(K.gain(0.2, g)); }); return 1.6; }),
  alarmSoft: shot('ui', (K, out, t) => { for (let i = 0; i < 4; i++) { const f = i % 2 ? 660 : 880; const g = K.asr(t + i * 0.5, 0.04, 0.32, 0.1, 0.12, out); K.osc('sine', f, t + i * 0.5, t + i * 0.5 + 0.5).connect(g); } return 2.1; }),
  droneRotor: loop('player', (K, out, t) => {
    const g = K.gain(0, out); g.gain.setTargetAtTime(1, t, 0.3);
    [178, 181.5, 184, 176.3].forEach((f, i) => { const o = K.osc('sawtooth', f, t); o.connect(K.gain(0.03, K.filter('bandpass', f * 2, 2, g))); K.lfo(o.frequency, 0.4 + i * 0.13, 1.5, t); });
    const n = K.noise('white', t); n.connect(K.gain(0.06, K.filter('highpass', 2500, 0.7, g)));
  }, 2),
  splash: shot('nature', (K, out, t, o) => {
    const s = o.size || 1;
    K.burst(t, out, { type: 'bandpass', f: 2400 / s, f1: 600 / s, Q: 0.7, a: 0.003, d: 0.35 * s, peak: 0.5 });
    for (let i = 0; i < 6; i++) { const tt = t + 0.05 + K.r() * 0.4 * s; const f = 600 + K.r() * 1400; const g = K.perc(tt, 0.002, 0.05, 0.06, out); const b = K.osc('sine', f, tt, tt + 0.08); b.frequency.exponentialRampToValueAtTime(f * 1.8, tt + 0.05); b.connect(g); }
    return 0.8 * s;
  }, 3),
  uiClick: shot('ui', (K, out, t) => { const g = K.perc(t, 0.001, 0.025, 0.2, out); K.osc('sine', 2100, t, t + 0.05).connect(g); return 0.06; }),
  uiOpen: shot('ui', (K, out, t) => { const g = K.perc(t, 0.01, 0.25, 0.1, out); K.osc('sine', 660, t, t + 0.4).connect(g); const g2 = K.perc(t + 0.07, 0.01, 0.3, 0.09, out); K.osc('sine', 990, t + 0.07, t + 0.45).connect(g2); return 0.5; }),
  camShutter: shot('ui', (K, out, t) => { K.ping(t, out, [3000, 5200], { d: 0.03, peak: 0.3 }); K.burst(t, out, { type: 'bandpass', f: 2500, d: 0.02, peak: 0.3 }); K.ping(t + 0.09, out, [2600, 4400], { d: 0.035, peak: 0.25 }); K.burst(t + 0.09, out, { type: 'bandpass', f: 2000, d: 0.025, peak: 0.25 }); return 0.2; }),
  thunder: shot('ambience', (K, out, t, o) => {
    const dist = o.dist ?? 1500; const near = dist < 600;
    const lpF = Math.max(160, 6000 / (1 + dist / 250));
    const lp = K.filter('lowpass', lpF, 0.6, out);
    if (near) K.burst(t, lp, { type: 'highpass', f: 800, a: 0.001, d: 0.25, peak: 0.6 });   // crack
    const len = 5 + Math.min(5, dist / 800);
    const g = K.gain(0, lp); const n = K.noise('brown', t, t + len + 0.5); n.connect(g);
    const pts = [[0, 0], [0.15, near ? 0.9 : 0.4]]; let tt = 0.15;
    while (tt < len - 0.5) { tt += 0.2 + K.r() * 0.7; pts.push([tt, (0.15 + K.r() * 0.7) * Math.exp(-tt / (len * 0.45))]); }
    pts.push([len, 0]); K.lin(g.gain, t, pts);
    return len + 0.5;
  }, 50),
};
