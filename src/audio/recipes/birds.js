/* BIRDS (R10) — species-specific synthesis: harmonics, FM/AM, formants, pitch
   contours and phrase timing. bird:<species>, options {pos, volume, size, n (repeats), excite 0..1}.
   `range` = expected dominant-frequency band (Hz) used by the offline spectral check.
   Ranges are approximations from general field-guide descriptions and published
   spectrograms; they still need checking by C1 (see docs/AUDIO_DESIGN.md). */

const B = (range, desc, fn, ref = 4) => ({ kind: 'shot', bus: 'nature', ref, fn, range, desc });
const pure = [1, 0.08, 0.03];
const hooty = [1, 0.25, 0.08, 0.03];

export const BIRDS = {
  koel: B([700, 2000], 'Asian koel — rising "ko-EL", repeated in accelerating, climbing bouts', (K, out, t, o) => {
    const n = o.n || 5 + Math.floor(K.r() * 4); let tt = t, gap = 0.75, f = 800 + K.r() * 60;
    for (let i = 0; i < n; i++) {
      K.tone(tt, out, { f: [[0, f], [0.1, f * 1.02]], a: [[0, 0], [0.02, 0.3], [0.1, 0.25], [0.13, 0]], harm: pure, noise: 0.03 });
      K.tone(tt + 0.17, out, { f: [[0, f * 1.05], [0.22, f * 1.38], [0.3, f * 1.42]], a: [[0, 0], [0.03, 0.35], [0.26, 0.3], [0.32, 0]], harm: pure, noise: 0.03, fm: { rate: 18, depth: 6 } });
      tt += 0.5 + gap; gap *= 0.78; f *= 1.035;
    }
    return tt - t + 0.3;
  }, 5),
  cuckoo: B([450, 800], 'Common cuckoo — falling two-note "cu-ckoo", a soft minor-third drop', (K, out, t, o) => {
    const n = o.n || 3 + Math.floor(K.r() * 4); const f = 660 + K.r() * 30;
    for (let i = 0; i < n; i++) {
      const tt = t + i * 1.05;
      K.tone(tt, out, { f: [[0, f * 1.02], [0.14, f]], a: [[0, 0], [0.025, 0.35], [0.12, 0.3], [0.16, 0]], harm: hooty, formants: [[f, 3, 1]], dry: 0.6 });
      K.tone(tt + 0.24, out, { f: [[0, f * 0.84], [0.28, f * 0.8]], a: [[0, 0], [0.03, 0.32], [0.24, 0.26], [0.32, 0]], harm: hooty, formants: [[f * 0.82, 3, 1]], dry: 0.6 });
    }
    return n * 1.05 + 0.3;
  }, 5),
  hawkCuckoo: B([1000, 3000], 'Common hawk-cuckoo — shrill three-note "brain-fe-ver", climbing to a frenzy', (K, out, t, o) => {
    const n = o.n || 4 + Math.floor(K.r() * 3); let f = 1250, tt = t;
    for (let i = 0; i < n; i++) {
      [[0, 0.22, 1], [0.27, 0.13, 1.12], [0.44, 0.3, 1.25]].forEach(([s, d, m]) => K.tone(tt + s, out, { f: [[0, f * m], [d, f * m * 1.04]], a: [[0, 0], [0.02, 0.3], [d - 0.03, 0.28], [d, 0]], harm: pure, noise: 0.02 }));
      tt += 1.1 - i * 0.05; f *= 1.06;
    }
    return tt - t + 0.2;
  }, 5),
  parakeet: B([1500, 5500], 'Rose-ringed parakeet — harsh, grating "kee-ak" screeches in quick series', (K, out, t, o) => {
    const n = o.n || 2 + Math.floor(K.r() * 4);
    for (let i = 0; i < n; i++) { const tt = t + i * (0.22 + K.r() * 0.08), f = 2600 + K.r() * 500;
      K.tone(tt, out, { f: [[0, f], [0.05, f * 1.15], [0.15, f * 0.85]], a: [[0, 0], [0.01, 0.25], [0.12, 0.2], [0.16, 0]], type: 'sawtooth', jitter: 400, formants: [[3000, 2, 1], [4400, 3, 0.5]], lp: 7000 }); }
    return n * 0.3 + 0.2;
  }, 5),
  crow: B([500, 2500], 'House crow — flat, nasal "kaaw" in ones to threes', (K, out, t, o) => {
    const n = o.n || 1 + Math.floor(K.r() * 3);
    for (let i = 0; i < n; i++) { const tt = t + i * 0.55, f = 560 + K.r() * 80;
      K.tone(tt, out, { f: [[0, f], [0.12, f * 1.06], [0.32, f * 0.92]], a: [[0, 0], [0.02, 0.3], [0.28, 0.25], [0.34, 0]], type: 'sawtooth', jitter: 90, formants: [[1250, 4, 1], [2100, 5, 0.5], [700, 3, 0.4]] }); }
    return n * 0.55 + 0.2;
  }, 6),
  myna: B([800, 4500], 'Common myna — varied gurgles, clicks, whistles and "chake-chake"', (K, out, t) => {
    let tt = t; const n = 5 + Math.floor(K.r() * 6);
    for (let i = 0; i < n; i++) {
      const k = K.r();
      if (k < 0.35) { const f = 1400 + K.r() * 1800; K.tone(tt, out, { f: [[0, f], [0.12, f * (0.7 + K.r() * 0.7)]], a: [[0, 0], [0.01, 0.22], [0.1, 0.18], [0.13, 0]], harm: pure }); tt += 0.18; }
      else if (k < 0.65) { const f = 1100 + K.r() * 500; K.tone(tt, out, { f: [[0, f], [0.08, f * 0.9]], a: [[0, 0], [0.008, 0.22], [0.07, 0.15], [0.09, 0]], type: 'sawtooth', jitter: 250, formants: [[1800, 3, 1], [3000, 4, 0.5]] }); tt += 0.14; }
      else { const f = 900 + K.r() * 400; K.tone(tt, out, { f: [[0, f], [0.2, f * 1.3]], a: [[0, 0], [0.02, 0.18], [0.18, 0.12], [0.22, 0]], harm: [1, 0.5, 0.3], am: { rate: 35, depth: 0.7 } }); tt += 0.28; }
      tt += K.r() * 0.12;
    }
    return tt - t + 0.2;
  }, 4),
  bulbul: B([1200, 4000], 'Red-vented bulbul — cheery, liquid "be-care-ful" phrases', (K, out, t) => {
    const fs = [[1700, 2100], [2300, 2000], [1900, 2600], [2500, 2200]]; let tt = t; const n = 3 + Math.floor(K.r() * 2);
    for (let i = 0; i < n; i++) { const [a, b] = fs[i % 4]; const s = 0.9 + K.r() * 0.2; K.tone(tt, out, { f: [[0, a * s], [0.06, (a + b) / 2 * s * 1.05], [0.13, b * s]], a: [[0, 0], [0.015, 0.25], [0.11, 0.2], [0.14, 0]], harm: pure }); tt += 0.17 + K.r() * 0.05; }
    return tt - t + 0.2;
  }, 4),
  magpieRobin: B([1500, 6000], 'Oriental magpie-robin — rich, varied whistled song', (K, out, t) => {
    let tt = t; const n = 6 + Math.floor(K.r() * 5);
    for (let i = 0; i < n; i++) { const f = 2000 + K.r() * 2500, d = 0.08 + K.r() * 0.18, up = K.r() < 0.5;
      K.tone(tt, out, { f: [[0, f], [d * 0.5, f * (up ? 1.2 : 0.85)], [d, f * (up ? 1.05 : 0.95)]], a: [[0, 0], [0.012, 0.22], [d - 0.02, 0.18], [d, 0]], harm: pure, fm: K.r() < 0.3 ? { rate: 40, depth: 120 } : null });
      tt += d + 0.04 + K.r() * 0.1; }
    return tt - t + 0.2;
  }, 4),
  sparrow: B([2500, 6500], 'House sparrow — repeated "chilp" chirps', (K, out, t, o) => {
    const n = o.n || 3 + Math.floor(K.r() * 5);
    for (let i = 0; i < n; i++) { const tt = t + i * (0.2 + K.r() * 0.15), f = 3600 + K.r() * 600;
      K.tone(tt, out, { f: [[0, f * 0.85], [0.025, f * 1.1], [0.07, f * 0.9]], a: [[0, 0], [0.008, 0.22], [0.06, 0.16], [0.08, 0]], harm: [1, 0.35, 0.1], noise: 0.08 }); }
    return n * 0.32 + 0.2;
  }, 3),
  dove: B([300, 800], 'Laughing dove — soft bubbling "coo-coo-coo-oo-oo"', (K, out, t) => {
    const n = 5 + Math.floor(K.r() * 3); const f = 470 + K.r() * 40; const shape = [1, 1.05, 1.1, 1.05, 0.95, 0.92, 0.9, 0.9];
    for (let i = 0; i < n; i++) { const tt = t + i * 0.2; K.tone(tt, out, { f: [[0, f * shape[i] * 0.97], [0.12, f * shape[i]]], a: [[0, 0], [0.03, 0.3], [0.11, 0.22], [0.16, 0]], harm: hooty, formants: [[f, 2.5, 1]], dry: 0.5 }); }
    return n * 0.2 + 0.3;
  }, 3),
  hoopoe: B([350, 800], 'Eurasian hoopoe — soft, far-carrying "oop-oop-oop"', (K, out, t) => {
    const f = 520 + K.r() * 40, reps = 2 + Math.floor(K.r() * 2); let tt = t;
    for (let r = 0; r < reps; r++) { for (let i = 0; i < 3; i++) { K.tone(tt + i * 0.21, out, { f: [[0, f * 0.97], [0.1, f]], a: [[0, 0], [0.02, 0.35], [0.09, 0.28], [0.12, 0]], harm: hooty, formants: [[f, 3, 1]], dry: 0.5 }); } tt += 1.2; }
    return tt - t;
  }, 5),
  peafowl: B([400, 1500], 'Indian peafowl — loud, wailing "may-AWE", repeated', (K, out, t, o) => {
    const n = o.n || 2 + Math.floor(K.r() * 3); const s = 1 / Math.sqrt(o.size || 1);
    for (let i = 0; i < n; i++) { const tt = t + i * 0.95, f = 560 * s;
      K.tone(tt, out, { f: [[0, f], [0.18, f * 1.6], [0.5, f * 1.5], [0.62, f * 1.2]], a: [[0, 0], [0.04, 0.4], [0.5, 0.35], [0.64, 0]], type: 'sawtooth', jitter: 60, formants: [[900, 3, 1], [1700, 4, 0.5], [2600, 5, 0.2]], fm: { rate: 9, depth: 18 } }); }
    return n * 0.95 + 0.3;
  }, 10),
  owlet: B([900, 3500], 'Spotted owlet — harsh, chattering "chirurr-chirurr" at dusk', (K, out, t) => {
    const n = 3 + Math.floor(K.r() * 4); let tt = t;
    for (let i = 0; i < n; i++) { const f = 1500 + K.r() * 500; K.tone(tt, out, { f: [[0, f], [0.08, f * 1.1], [0.25, f * 0.8]], a: [[0, 0], [0.02, 0.22], [0.22, 0.18], [0.27, 0]], type: 'sawtooth', am: { rate: 28, depth: 0.8 }, formants: [[2000, 3, 1], [3200, 4, 0.4]], jitter: 150 }); tt += 0.33 + K.r() * 0.1; }
    return tt - t + 0.2;
  }, 4),
  kite: B([1500, 4500], 'Black kite — whinnying whistle "ewe-wir-r-r-r"', (K, out, t) => {
    const f = 3000 + K.r() * 200;
    K.tone(t, out, { f: [[0, f * 0.85], [0.25, f * 1.05], [0.4, f]], a: [[0, 0], [0.04, 0.25], [0.36, 0.22], [0.42, 0]], harm: pure });
    K.tone(t + 0.45, out, { f: [[0, f], [1.1, f * 0.72]], a: [[0, 0], [0.03, 0.22], [1.0, 0.12], [1.15, 0]], harm: pure, am: { rate: 14, depth: 0.85 } });
    return 1.7;
  }, 12),
  pigeon: B([200, 700], 'Rock pigeon — throaty "coo-roo-c\'too-coo"', (K, out, t) => {
    const f = 330 + K.r() * 40; let tt = t;
    [[0.25, 1, 1.1], [0.45, 1.15, 0.95], [0.18, 1.05, 1.1], [0.5, 1.1, 0.9]].forEach(([d, a, b]) => { K.tone(tt, out, { f: [[0, f * a], [d, f * b]], a: [[0, 0], [0.04, 0.3], [d - 0.05, 0.25], [d, 0]], harm: [1, 0.5, 0.25, 0.1], am: { rate: 22, depth: 0.35 }, formants: [[f * 1.1, 2, 1]], dry: 0.5 }); tt += d + 0.07; });
    return tt - t + 0.2;
  }, 3),
  duck: B([400, 2500], 'Duck — nasal "quack", a falling series', (K, out, t, o) => quack(K, out, t, o), 5),
  swan: B([300, 1500], 'Swan — trumpeting nasal honk, often paired', (K, out, t, o) => honk(K, out, t, o), 8),
  egret: B([300, 1500], 'Cattle egret — low, harsh croak', (K, out, t) => { K.tone(t, out, { f: [[0, 420], [0.2, 380]], a: [[0, 0], [0.02, 0.3], [0.18, 0.2], [0.22, 0]], type: 'sawtooth', jitter: 120, formants: [[800, 3, 1], [1400, 4, 0.5]] }); return 0.4; }, 5),
};

export function quack(K, out, t, o = {}) {
  const n = o.n || 3 + Math.floor(K.r() * 3); const s = 1 / Math.sqrt(o.size || 1);
  for (let i = 0; i < n; i++) { const tt = t + i * 0.23, f = (300 - i * 14) * s, d = 0.16 - i * 0.012, a = 0.32 * (1 - i * 0.12);
    K.tone(tt, out, { f: [[0, f * 1.1], [0.04, f], [d, f * 0.85]], a: [[0, 0], [0.01, a], [d - 0.03, a * 0.7], [d, 0]], type: 'sawtooth', formants: [[1000 * s, 5, 1], [1700 * s, 6, 0.7], [2600, 6, 0.3]], jitter: 30 }); }
  return n * 0.23 + 0.2;
}
export function honk(K, out, t, o = {}) {
  const n = o.n || 2; const s = 1 / Math.sqrt(o.size || 1);
  for (let i = 0; i < n; i++) { const tt = t + i * 0.42, f = 440 * s * (i % 2 ? 0.94 : 1);
    K.tone(tt, out, { f: [[0, f * 0.95], [0.06, f], [0.3, f * 0.97]], a: [[0, 0], [0.03, 0.35], [0.27, 0.28], [0.32, 0]], type: 'sawtooth', formants: [[900 * s, 4, 1], [1300 * s, 5, 0.6]], lp: 3000 }); }
  return n * 0.42 + 0.2;
}

/* names other agents might use → canonical species */
export const BIRD_ALIASES = {
  asiankoel: 'koel', koel: 'koel', commoncuckoo: 'cuckoo', cuckoo: 'cuckoo', hawkcuckoo: 'hawkCuckoo', commonhawkcuckoo: 'hawkCuckoo', brainfever: 'hawkCuckoo',
  parakeet: 'parakeet', roseringedparakeet: 'parakeet', parrot: 'parakeet', crow: 'crow', housecrow: 'crow', myna: 'myna', commonmyna: 'myna', mynah: 'myna',
  bulbul: 'bulbul', redventedbulbul: 'bulbul', magpierobin: 'magpieRobin', robin: 'magpieRobin', orientalmagpierobin: 'magpieRobin',
  sparrow: 'sparrow', housesparrow: 'sparrow', dove: 'dove', laughingdove: 'dove', hoopoe: 'hoopoe', peafowl: 'peafowl', peacock: 'peafowl', peahen: 'peafowl',
  owlet: 'owlet', spottedowlet: 'owlet', owl: 'owlet', kite: 'kite', blackkite: 'kite', pigeon: 'pigeon', rockpigeon: 'pigeon', pigeons: 'pigeon',
  duck: 'duck', ducks: 'duck', mallard: 'duck', swan: 'swan', swans: 'swan', egret: 'egret', cattleegret: 'egret', egrets: 'egret',
};
