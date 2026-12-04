/* ANIMALS (R17) — animal:<species>:<call>, options {pos, volume, size (≈0.5..2), mood: 'calm'|'happy'|'alert'|'annoyed'}.
   Pitch falls with size (∝ size^-0.5) and rises a little when alert/excited; volume rises when alert.
   Dog breeds are species ids (chow, husky, corgi, pug, retriever, beagle, shepherd); animal:dog:<call>
   with {breed} also works. `range` = expected dominant-frequency band (Hz) for the offline check;
   `envRate` = expected amplitude-modulation rate (Hz) for pulsed calls (purr). Approximate, see doc. */
import { quack, honk } from './birds.js';

const moodK = (o) => ({ alert: [1.12, 1.3], annoyed: [0.95, 1.2], happy: [1.06, 1.05], calm: [1, 0.9] }[o.mood] || [1, 1]);
const sz = (o) => 1 / Math.sqrt(o.size || 1);

/* generic bark: glottal saw with a fast pitch fall, formants scaled by body size */
function bark(K, out, t, o, { f0, dur, form, rough = 0, peak = 0.4, rise = 1.15, lp = 5000 }) {
  const [pm, vm] = moodK(o); const s = sz(o); const f = f0 * s * pm;
  K.tone(t, out, { f: [[0, f * 0.9], [dur * 0.25, f * rise], [dur, f * 0.75]], a: [[0, 0], [0.008, peak * vm], [dur * 0.5, peak * 0.6 * vm], [dur, 0]],
    type: 'sawtooth', formants: form.map(([ff, q, g]) => [ff * s, q, g]), dry: 0.15, noise: 0.25 + rough * 0.3, noiseMul: 2.2, noiseQ: 1, jitter: 20 + rough * 80, am: rough ? { rate: 38, depth: 0.5 * rough } : null, lp });
  return dur;
}
const repeat = (n, gap, fn) => (K, out, t, o) => { const c = o.n || n; let d = 0; for (let i = 0; i < c; i++) d = i * gap + fn(K, out, t + i * gap + K.r() * 0.04, o); return d + 0.1; };

const A = (range, desc, fn, ref = 3, extra = {}) => ({ kind: 'shot', bus: 'animals', ref, fn, range, desc, ...extra });

const DOGS = {
  chow:      { bark: A([150, 1000], 'Chow Chow — deep, gruff "rough" bark', repeat(2, 0.42, (K, out, t, o) => bark(K, out, t, o, { f0: 170, dur: 0.26, rough: 1, form: [[420, 3, 1], [900, 4, 0.6], [2000, 4, 0.2]], peak: 0.45, lp: 2500 })), 5),
               growl: A([80, 600], 'Chow Chow — low growl', (K, out, t, o) => { K.tone(t, out, { f: [[0, 95 * sz(o)], [1.2, 88 * sz(o)]], a: [[0, 0], [0.15, 0.35], [1.0, 0.3], [1.25, 0]], type: 'sawtooth', am: { rate: 32, depth: 0.7 }, jitter: 15, formants: [[350, 3, 1], [800, 4, 0.4]], dry: 0.2 }); return 1.3; }, 3) },
  husky:     { howl: A([250, 1200], 'Husky — long rising-falling howl', (K, out, t, o) => { const s = sz(o); K.tone(t, out, { f: [[0, 380 * s], [0.6, 620 * s], [2.0, 640 * s], [2.8, 480 * s]], a: [[0, 0], [0.3, 0.35], [2.4, 0.3], [2.9, 0]], harm: [1, 0.3, 0.12, 0.05], fm: { rate: 5, depth: 8 }, formants: [[700 * s, 3, 1], [1300 * s, 4, 0.3]], dry: 0.5 }); return 3; }, 8),
               talk: A([250, 1500], 'Husky — "talking" woo-woo-rrr', (K, out, t, o) => { const s = sz(o); let tt = t; [[0.3, 420, 560], [0.25, 520, 400], [0.45, 380, 600]].forEach(([d, a, b]) => { K.tone(tt, out, { f: [[0, a * s], [d * 0.6, b * s], [d, b * s * 0.9]], a: [[0, 0], [0.03, 0.3], [d - 0.04, 0.25], [d, 0]], harm: [1, 0.4, 0.2, 0.08], formants: [[650 * s, 3, 1], [1100 * s, 4, 0.5]], dry: 0.4, am: { rate: 18, depth: 0.25 } }); tt += d + 0.06; }); return tt - t; }, 4),
               bark: A([250, 1500], 'Husky — rare, light bark', repeat(1, 0.4, (K, out, t, o) => bark(K, out, t, o, { f0: 360, dur: 0.2, form: [[700, 3, 1], [1500, 4, 0.5]] })), 4) },
  corgi:     { bark: A([400, 2500], 'Corgi — sharp, high bark in quick series', repeat(3, 0.24, (K, out, t, o) => bark(K, out, t, o, { f0: 560, dur: 0.13, form: [[1100, 3, 1], [2300, 4, 0.6]], rise: 1.25, peak: 0.4 })), 4) },
  pug:       { snort: A([80, 1500], 'Pug — snorts and snuffles', (K, out, t, o) => { for (let i = 0; i < 3; i++) { const tt = t + i * 0.32; K.tone(tt, out, { f: [[0, 120], [0.18, 90]], a: [[0, 0], [0.02, 0.35], [0.15, 0.2], [0.2, 0]], type: 'sawtooth', noise: 0.75, noiseKind: 'pink', noiseMul: 4, noiseQ: 0.7, am: { rate: 34, depth: 0.8 }, lp: 1600 }); } return 1.1; }, 2),
               bark: A([300, 2000], 'Pug — small, wheezy bark', repeat(2, 0.3, (K, out, t, o) => bark(K, out, t, o, { f0: 430, dur: 0.15, rough: 0.6, form: [[900, 3, 1], [1900, 4, 0.4]] })), 3) },
  retriever: { bark: A([150, 1000], 'Retriever — soft, rounded "woof"', repeat(1, 0.5, (K, out, t, o) => bark(K, out, t, o, { f0: 230, dur: 0.28, form: [[480, 3, 1], [950, 4, 0.4]], peak: 0.35, lp: 1800, rise: 1.08 })), 5),
               whine: A([500, 2000], 'Retriever — hopeful whine', (K, out, t, o) => { K.tone(t, out, { f: [[0, 900 * sz(o)], [0.4, 1250 * sz(o)], [0.9, 1000 * sz(o)]], a: [[0, 0], [0.08, 0.15], [0.8, 0.12], [0.95, 0]], harm: pure2(), fm: { rate: 7, depth: 25 } }); return 1; }, 3) },
  beagle:    { bay: A([250, 1200], 'Beagle — baying "a-rooo" with a pitch break', (K, out, t, o) => { const s = sz(o); K.tone(t, out, { f: [[0, 420 * s], [0.12, 560 * s], [0.18, 470 * s], [0.9, 440 * s], [1.1, 360 * s]], a: [[0, 0], [0.03, 0.38], [0.9, 0.3], [1.15, 0]], type: 'sawtooth', fm: { rate: 6, depth: 10 }, formants: [[700 * s, 4, 1], [1100 * s, 4, 0.5], [2400 * s, 5, 0.15]], dry: 0.1, lp: 3500 }); return 1.2; }, 8),
               bark: A([250, 1500], 'Beagle — bark', repeat(2, 0.35, (K, out, t, o) => bark(K, out, t, o, { f0: 380, dur: 0.17, form: [[750, 3, 1], [1600, 4, 0.5]] })), 5) },
  shepherd:  { bark: A([200, 1500], 'German Shepherd — alert double bark', repeat(2, 0.3, (K, out, t, o) => bark(K, out, t, o, { f0: 330, dur: 0.18, rough: 0.3, form: [[620, 3, 1], [1300, 4, 0.6], [2600, 5, 0.2]], peak: 0.45 })), 6) },
};
function pure2() { return [1, 0.1, 0.03]; }
DOGS.chow.default = 'bark'; DOGS.husky.default = 'howl'; DOGS.corgi.default = 'bark'; DOGS.pug.default = 'snort'; DOGS.retriever.default = 'bark'; DOGS.beagle.default = 'bay'; DOGS.shepherd.default = 'bark';

export const ANIMALS = {
  ...DOGS,
  cat: {
    default: 'meow',
    meow: A([300, 1600], 'Cat — "mi-aow" with opening formants', (K, out, t, o) => { const s = sz(o), [pm, vm] = moodK(o); const f = 560 * s * pm;
      K.tone(t, out, { f: [[0, f * 0.9], [0.25, f * 1.3], [0.7, f * 0.8]], a: [[0, 0], [0.05, 0.3 * vm], [0.6, 0.22 * vm], [0.75, 0]], harm: [1, 0.6, 0.4, 0.25, 0.15, 0.08], formants: [[700, 4, 1], [1100, 4, 0.7], [2500, 5, 0.3]], dry: 0.2, fm: { rate: 6, depth: 6 } });
      return 0.8; }, 2),
    chirp: A([500, 2500], 'Cat — short rising chirp', (K, out, t, o) => { const f = 750 * sz(o); K.tone(t, out, { f: [[0, f], [0.1, f * 1.5]], a: [[0, 0], [0.01, 0.25], [0.09, 0.2], [0.12, 0]], harm: [1, 0.4, 0.15] }); return 0.15; }, 2),
    trill: A([400, 2000], 'Cat — rolled trill (brrrp)', (K, out, t, o) => { const f = 520 * sz(o); K.tone(t, out, { f: [[0, f], [0.35, f * 1.35]], a: [[0, 0], [0.03, 0.25], [0.3, 0.2], [0.4, 0]], harm: [1, 0.5, 0.2], am: { rate: 28, depth: 0.9 }, formants: [[900, 3, 1]], dry: 0.5 }); return 0.45; }, 2),
    purr: A([20, 600], 'Cat — ~25 Hz purr pulses, inhale and exhale', (K, out, t) => {
      const g = K.gain(0, out); K.lin(g.gain, t, [[0, 0], [0.2, 0.5], [1.4, 0.45], [1.6, 0.15], [1.8, 0.4], [3.1, 0.4], [3.4, 0]]);
      const pulse = K.gain(0.5, g); K.lfo(pulse.gain, 25, 0.5, t, t + 3.5, 'sawtooth'); // 0..1 pulses at 25 Hz
      const n = K.noise('pink', t, t + 3.5); n.connect(K.filter('lowpass', 420, 1, pulse));
      K.osc('sine', 50, t, t + 3.5).connect(K.gain(0.25, pulse));
      return 3.5;
    }, 0.8, { envRate: [20, 30] }),
  },
  horse: {
    default: 'whinny',
    whinny: A([300, 2500], 'Horse — whinny: high start, fast tremolo, falling', (K, out, t, o) => { const s = sz(o); K.tone(t, out, { f: [[0, 900 * s], [0.25, 1100 * s], [1.2, 520 * s], [1.5, 420 * s]], a: [[0, 0], [0.05, 0.4], [1.2, 0.3], [1.55, 0]], type: 'sawtooth', am: { rate: 11, depth: 0.55 }, fm: { rate: 11, depth: 60 * s }, formants: [[1000 * s, 3, 1], [2000 * s, 4, 0.5]], dry: 0.15, lp: 4500 }); return 1.6; }, 8),
    nicker: A([60, 400], 'Horse — low, soft nicker', (K, out, t, o) => { const s = sz(o); K.tone(t, out, { f: [[0, 140 * s], [0.8, 115 * s]], a: [[0, 0], [0.05, 0.4], [0.7, 0.3], [0.85, 0]], type: 'sawtooth', am: { rate: 14, depth: 0.85 }, formants: [[260 * s, 2, 1], [600 * s, 3, 0.3]], dry: 0.1, lp: 900 }); return 0.9; }, 3),
    snort: A([100, 2000], 'Horse — fluttering snort', (K, out, t) => { K.burst(t, out, { type: 'bandpass', f: 700, Q: 0.6, a: 0.02, d: 0.45, peak: 0.6, kind: 'pink' }); const g = K.asr(t, 0.02, 0.35, 0.1, 0.25, out); const n = K.noise('white', t, t + 0.5); n.connect(K.filter('bandpass', 1100, 1.5, g)); K.lfo(g.gain, 42, 0.2, t, t + 0.5, 'square'); return 0.6; }, 4),
  },
  deer: {
    default: 'bleat',
    bleat: A([200, 1000], 'Deer — short nasal bleat', (K, out, t, o) => { const f = 380 * sz(o) * moodK(o)[0]; K.tone(t, out, { f: [[0, f], [0.1, f * 1.15], [0.45, f * 0.85]], a: [[0, 0], [0.03, 0.3], [0.38, 0.22], [0.48, 0]], harm: [1, 0.5, 0.35, 0.2, 0.1], formants: [[700, 4, 1], [1600, 5, 0.4]], dry: 0.3, fm: { rate: 8, depth: 10 } }); return 0.5; }, 4),
    mew: A([500, 1600], 'Fawn — high, thin mew', (K, out, t, o) => { const f = 920 * sz(o); K.tone(t, out, { f: [[0, f * 1.05], [0.35, f * 0.85]], a: [[0, 0], [0.03, 0.22], [0.3, 0.16], [0.38, 0]], harm: [1, 0.3, 0.1] }); return 0.4; }, 3),
  },
  fawn: { default: 'mew' },
  parrot: {
    default: 'squawk',
    squawk: A([1000, 4500], 'Parrot — loud squawk', (K, out, t, o) => { const f = 1700 * sz(o); K.tone(t, out, { f: [[0, f], [0.08, f * 1.3], [0.3, f * 0.9]], a: [[0, 0], [0.01, 0.35], [0.26, 0.25], [0.32, 0]], type: 'sawtooth', jitter: 350, formants: [[2400, 2, 1], [3600, 3, 0.5]], lp: 7000 }); return 0.35; }, 5),
    whistle: A([1500, 4000], 'Parrot — two-tone whistle', (K, out, t) => { K.tone(t, out, { f: [[0, 1800], [0.25, 2900]], a: [[0, 0], [0.02, 0.25], [0.23, 0.22], [0.27, 0]], harm: [1, 0.05] }); K.tone(t + 0.35, out, { f: [[0, 2900], [0.15, 2500], [0.4, 1600]], a: [[0, 0], [0.02, 0.25], [0.37, 0.18], [0.42, 0]], harm: [1, 0.05] }); return 0.8; }, 4),
    mimic: A([300, 3000], 'Parrot — simple mimicry (two whistled, vowel-like syllables; not a real voice)', (K, out, t) => { [[0, 'e', 480], [0.32, 'o', 430]].forEach(([s, v, f]) => { const F = v === 'e' ? [[530, 6, 1], [1840, 7, 0.8]] : [[570, 6, 1], [840, 7, 0.8]]; K.tone(t + s, out, { f: [[0, f], [0.25, f * (v === 'o' ? 0.85 : 1.05)]], a: [[0, 0], [0.03, 0.3], [0.22, 0.25], [0.28, 0]], type: 'sawtooth', formants: F, dry: 0.05 }); }); return 0.65; }, 4),
  },
  peafowl: { default: 'call' },
  duck: { default: 'quack', quack: A([400, 2500], 'Duck — quack series', (K, out, t, o) => quack(K, out, t, o), 5) },
  swan: { default: 'honk', honk: A([300, 1500], 'Swan — honk', (K, out, t, o) => honk(K, out, t, o), 8) },
  goat: { default: 'bleat', bleat: A([150, 1500], 'Goat — tremulous "meh-eh-eh" bleat', (K, out, t, o) => { const f = 310 * sz(o) * moodK(o)[0]; K.tone(t, out, { f: [[0, f], [0.15, f * 1.1], [0.8, f * 0.95]], a: [[0, 0], [0.04, 0.35], [0.7, 0.28], [0.85, 0]], type: 'sawtooth', am: { rate: 8, depth: 0.6 }, fm: { rate: 8, depth: 14 }, formants: [[600, 4, 1], [1800, 5, 0.5], [2600, 6, 0.2]], dry: 0.1, lp: 4000 }); return 0.9; }, 5) },
  rabbit: { default: 'thump', thump: A([30, 250], 'Rabbit — hind-foot thump', (K, out, t) => { K.thump(t, out, 75, 38, 0.09, 0.8); K.burst(t, out, { type: 'lowpass', f: 300, d: 0.03, peak: 0.25, kind: 'brown' }); return 0.25; }, 2) },
};
/* the peafowl's call is shared with the bird recipe (resolved by the registry) */

export const ANIMAL_ALIASES = {
  chowchow: 'chow', chow: 'chow', husky: 'husky', siberianhusky: 'husky', corgi: 'corgi', pug: 'pug', retriever: 'retriever', goldenretriever: 'retriever', labrador: 'retriever',
  beagle: 'beagle', germanshepherd: 'shepherd', shepherd: 'shepherd', gsd: 'shepherd', cat: 'cat', kitten: 'cat', horse: 'horse', pony: 'horse', deer: 'deer', fawn: 'fawn',
  parrot: 'parrot', macaw: 'parrot', peafowl: 'peafowl', peacock: 'peafowl', peahen: 'peafowl', duck: 'duck', swan: 'swan', goat: 'goat', rabbit: 'rabbit', bunny: 'rabbit',
};
export const DOG_BREEDS = ['chow', 'husky', 'corgi', 'pug', 'retriever', 'beagle', 'shepherd'];
