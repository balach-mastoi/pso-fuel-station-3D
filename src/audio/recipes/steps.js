/* Footsteps by surface: step:<paver|asphalt|grass|gravel|tile|wood|wet|hoof>.
   o.rate varies pitch, o.weight (0.5..2) scales body. Each call varies slightly. */
const S = (fn) => ({ kind: 'shot', bus: 'player', ref: 1.5, fn });
export const STEPS = {
  paver: S((K, out, t, o) => { const v = 0.85 + K.r() * 0.3; K.burst(t, out, { type: 'bandpass', f: 1300 * v, Q: 1.2, d: 0.035, peak: 0.28 }); K.thump(t, out, 110 * v, 60, 0.04, 0.25 * (o.weight || 1)); return 0.12; }),
  asphalt: S((K, out, t, o) => { const v = 0.85 + K.r() * 0.3; K.burst(t, out, { type: 'highpass', f: 2200 * v, d: 0.03, peak: 0.16 }); K.burst(t + 0.005, out, { type: 'bandpass', f: 700 * v, Q: 1, d: 0.03, peak: 0.12 }); K.thump(t, out, 95, 55, 0.035, 0.2 * (o.weight || 1)); return 0.1; }),
  grass: S((K, out, t) => { const v = 0.8 + K.r() * 0.4; K.burst(t, out, { type: 'highpass', f: 2800 * v, a: 0.015, d: 0.09, peak: 0.08, kind: 'white' }); K.burst(t + 0.02, out, { type: 'bandpass', f: 600, Q: 0.8, a: 0.01, d: 0.06, peak: 0.05, kind: 'pink' }); return 0.2; }),
  gravel: S((K, out, t) => { for (let i = 0; i < 9; i++) K.burst(t + K.r() * 0.11, out, { type: 'bandpass', f: 2200 + K.r() * 2600, Q: 3, d: 0.012, peak: 0.12 + K.r() * 0.1 }); K.burst(t, out, { type: 'lowpass', f: 600, d: 0.06, peak: 0.12, kind: 'brown' }); return 0.2; }),
  tile: S((K, out, t, o) => { const v = 0.9 + K.r() * 0.2; K.ping(t, out, [2400 * v, 3900 * v], { d: 0.05, peak: 0.2, Q: 12 }); K.burst(t, out, { type: 'highpass', f: 3000, d: 0.012, peak: 0.25 }); K.thump(t, out, 140, 70, 0.03, 0.15 * (o.weight || 1)); return 0.12; }),
  wood: S((K, out, t, o) => { const v = 0.9 + K.r() * 0.2; K.ping(t, out, [310 * v, 720 * v, 1500 * v], { d: 0.09, peak: 0.35, Q: 9 }); K.burst(t, out, { type: 'bandpass', f: 1800, d: 0.015, peak: 0.12 }); K.thump(t, out, 120, 70, 0.05, 0.2 * (o.weight || 1)); return 0.18; }),
  wet: S((K, out, t) => { K.burst(t, out, { type: 'bandpass', f: 1200, Q: 1, d: 0.03, peak: 0.18 }); K.burst(t + 0.01, out, { type: 'highpass', f: 2500, f1: 5000, a: 0.005, d: 0.13, peak: 0.12 }); for (let i = 0; i < 3; i++) K.burst(t + 0.03 + K.r() * 0.08, out, { type: 'bandpass', f: 3000 + K.r() * 3000, Q: 6, d: 0.01, peak: 0.05 }); return 0.22; }),
  hoof: S((K, out, t, o) => {
    const v = (0.9 + K.r() * 0.2) / Math.sqrt(o.size || 1), surf = o.surface || 'paver';
    const soft = surf === 'grass' || surf === 'soil';
    for (const s of [0, 0.055]) {
      if (soft) { K.thump(t + s, out, 90 * v, 45, 0.07, 0.4); K.burst(t + s, out, { type: 'lowpass', f: 500, d: 0.05, peak: 0.15, kind: 'brown' }); }
      else { K.ping(t + s, out, [880 * v, 1650 * v, 2400 * v], { d: 0.06, peak: 0.35, Q: 8 }); K.thump(t + s, out, 160 * v, 70, 0.05, 0.35); }
    }
    return 0.25;
  }),
};
