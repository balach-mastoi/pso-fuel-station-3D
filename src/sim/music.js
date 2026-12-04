/* MUSIC THEORY + SEEDED MARKOV MELODY (pure: no Web Audio, no DOM, no THREE).
   Used by src/audio/music.js (the generative score) and tested in test/music.test.js.

   The scale "colours" follow the time-of-day conventions of Hindustani music in a
   loose, inspired way (brighter / flat-second colours at dawn, lydian warmth at
   dusk, minor pentatonics at night). They are NOT authentic ragas and are never
   labelled as such in the UI. */
import { mulberry32, hashStr } from '../core/rng.js';

/* steps are semitones above the tonic (Sa) inside one octave */
export const SCALES = {
  dawn:    { steps: [0, 1, 4, 7, 8],        label: 'Dawn — flat-second / flat-sixth pentatonic colour' },
  morning: { steps: [0, 2, 4, 7, 9],        label: 'Morning — bright major pentatonic' },
  noon:    { steps: [0, 2, 5, 7, 9],        label: 'Noon — open suspended pentatonic' },
  golden:  { steps: [0, 2, 4, 7, 9, 11],    label: 'Golden hour — warm major hexatonic' },
  dusk:    { steps: [0, 2, 4, 6, 7, 9, 11], label: 'Dusk — lydian (raised fourth) colour' },
  night:   { steps: [0, 3, 5, 7, 10],       label: 'Night — minor pentatonic' },
  deep:    { steps: [0, 2, 3, 7, 8],        label: 'Late night — dark pentatonic' },
};

/* moods: tempo is a loose "feel" (free tempo), density = probability weight of
   melodic activity, inst = melody instrument weights, perc = light percussion */
export const MOODS = {
  calm:  { bpm: 58, density: 0.55, pad: 1.0, drone: 0.8, perc: 0,   inst: { flute: 0.35, piano: 0.35, handpan: 0.2, rabab: 0.1 } },
  cafe:  { bpm: 66, density: 0.7,  pad: 0.6, drone: 0.5, perc: 1,   inst: { piano: 0.4, rabab: 0.3, handpan: 0.2, flute: 0.1 } },
  drive: { bpm: 70, density: 0.75, pad: 0.8, drone: 0.6, perc: 0.4, inst: { rabab: 0.4, piano: 0.3, handpan: 0.2, flute: 0.1 } },
  night: { bpm: 50, density: 0.4,  pad: 1.0, drone: 1.0, perc: 0,   inst: { flute: 0.45, handpan: 0.3, piano: 0.25, rabab: 0 } },
};
export const MOOD_IDS = Object.keys(MOODS);

/* hour (0..24, local) → scale id */
export function scaleForHour(h) {
  h = ((h % 24) + 24) % 24;
  if (h >= 4.5 && h < 7) return 'dawn';
  if (h >= 7 && h < 11) return 'morning';
  if (h >= 11 && h < 15.5) return 'noon';
  if (h >= 15.5 && h < 18.5) return 'golden';
  if (h >= 18.5 && h < 21) return 'dusk';
  if (h >= 21 || h < 1.5) return 'night';
  return 'deep';
}

/* the effective mood for 'auto' */
export function autoMood({ inCafe = false, driving = false, night = 0 } = {}) {
  if (inCafe) return 'cafe';
  if (driving) return 'drive';
  if (night > 0.6) return 'night';
  return 'calm';
}

/* resolved musical parameters for a moment: mood, rain (0..1), golden (0..1) */
export function moodParams(mood, { rain = 0, golden = 0 } = {}) {
  const m = MOODS[mood] || MOODS.calm;
  return {
    bpm: m.bpm, pad: m.pad, drone: m.drone,
    density: m.density * (1 - 0.35 * rain),           // lighter in rain
    perc: m.perc * (1 - 0.6 * rain),
    warmth: Math.min(1, 0.3 + 0.7 * golden),           // warmer at golden hour (pad filter, added 6th)
    brightness: 1 - 0.3 * rain,
    inst: m.inst,
  };
}

export const midiToHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

/* scale degree index (may be negative / beyond length) → midi note */
export function degreeToMidi(steps, tonic, deg) {
  const n = steps.length;
  const oct = Math.floor(deg / n);
  const i = deg - oct * n;
  return tonic + 12 * oct + steps[i];
}
export function inScale(steps, tonic, midi) { return steps.includes((((midi - tonic) % 12) + 12) % 12); }

/* tanpura-like drone cycle: Pa (fifth) or Ma (fourth) if there is no fifth,
   Sa', Sa', Sa (low). Returns semitone offsets from the tonic. */
export function tanpuraPattern(steps) {
  const first = steps.includes(7) ? 7 : steps.includes(5) ? 5 : steps[Math.floor(steps.length / 2)];
  return [first, 12, 12, 0];
}

/* pad chord: tonic, fifth-ish and a colour tone from the scale; warmth adds the 6th/7th */
export function padChord(steps, warmth = 0.3) {
  const fifth = steps.includes(7) ? 7 : steps.includes(5) ? 5 : steps[2];
  const colour = steps.includes(4) ? 4 : steps.includes(3) ? 3 : steps[1];
  const out = [0, fifth, 12 + colour];
  if (warmth > 0.6) { const six = steps.includes(9) ? 9 : steps.includes(11) ? 11 : steps.includes(10) ? 10 : null; if (six != null) out.push(12 + six); }
  return out;
}

/* weighted pick with a 0..1 random */
export function weighted(r, table) {
  let tot = 0; for (const k in table) tot += table[k];
  let x = r * tot;
  for (const k in table) { x -= table[k]; if (x <= 0) return k; }
  return Object.keys(table)[0];
}

/* ---- Markov melody ----
   State = (degree movement). Interval weights favour stepwise motion with
   occasional leaps; a soft "gravity" pulls the line back to the middle of the
   range; phrases end on the tonic or the fifth with a long note. Rhythm is a
   second small Markov chain over durations in beats. A history of phrase
   signatures and of 8-note windows prevents audible loops. */
const INTERVALS = [-3, -2, -1, 0, 1, 2, 3];
const IW = [0.05, 0.14, 0.3, 0.06, 0.3, 0.12, 0.03];
const DURS = [0.5, 1, 1.5, 2, 3];
const DUR_T = {           // previous duration → next duration weights
  0.5: [0.35, 0.35, 0.1, 0.15, 0.05],
  1:   [0.2, 0.35, 0.15, 0.2, 0.1],
  1.5: [0.4, 0.3, 0.05, 0.15, 0.1],
  2:   [0.25, 0.35, 0.1, 0.15, 0.15],
  3:   [0.25, 0.4, 0.15, 0.15, 0.05],
};
export const PHRASE_MIN = 3, PHRASE_MAX = 9, NGRAM = 8;

export function createMelody(seed = 'music', { historyNotes = 600, historyPhrases = 64 } = {}) {
  const r = mulberry32(hashStr(String(seed) + '|melody'));
  const pickIdx = (w) => { let x = r(), i = 0; const tot = w.reduce((a, b) => a + b, 0); x *= tot; for (; i < w.length; i++) { x -= w[i]; if (x <= 0) return i; } return w.length - 1; };
  const phraseHist = [];
  const notes = [];          // recent symbol stream for n-gram checks
  const grams = new Map();   // ngram key → count (inside the window)
  let deg = 0, dur = 1, count = 0;

  const sym = (n) => `${n.deg}:${n.dur}`;
  const gramKeyAt = (arr, end) => { let k = ''; for (let i = end - NGRAM + 1; i <= end; i++) k += sym(arr[i]) + ','; return k; };

  function generate(n, lo, hi) {
    const out = [];
    let d = deg, du = dur;
    for (let i = 0; i < n; i++) {
      const last = i === n - 1;
      if (last) {
        // cadence: nearest tonic or fifth-ish degree (index 0 or mid) in range
        const span = Math.max(3, Math.floor((hi - lo) / 2));
        const targets = [0, -span + (span % 1)].concat([lo <= -5 ? -5 : 0]);
        d = targets.reduce((best, t) => Math.abs(t - d) < Math.abs(best - d) ? t : best, 0);
        du = r() < 0.6 ? 3 : 2;
      } else {
        const w = IW.slice();
        const mid = (lo + hi) / 2;
        for (let k = 0; k < w.length; k++) { const nd = d + INTERVALS[k]; if (nd < lo || nd > hi) w[k] = 0; else w[k] *= Math.exp(-Math.abs(nd - mid) * 0.12); }
        d += INTERVALS[pickIdx(w)];
        du = DURS[pickIdx(DUR_T[du] || DUR_T[1])];
      }
      out.push({ deg: d, dur: du, vel: +(0.55 + 0.35 * r()).toFixed(3) });
    }
    return out;
  }

  function conflicts(ph) {
    const sig = ph.map(sym).join(',');
    if (phraseHist.includes(sig)) return true;
    const tmp = notes.slice(-NGRAM + 1).concat(ph);
    for (let e = NGRAM - 1; e < tmp.length; e++) if (e >= NGRAM - 1 && grams.has(gramKeyAt(tmp, e))) return true;
    // also inside the phrase itself
    const seen = new Set();
    for (let e = NGRAM - 1; e < tmp.length; e++) { const k = gramKeyAt(tmp, e); if (seen.has(k)) return true; seen.add(k); }
    return false;
  }

  function commit(ph) {
    phraseHist.push(ph.map(sym).join(',')); if (phraseHist.length > historyPhrases) phraseHist.shift();
    for (const n of ph) {
      notes.push(n);
      if (notes.length >= NGRAM) { const k = gramKeyAt(notes, notes.length - 1); grams.set(k, (grams.get(k) || 0) + 1); }
      if (notes.length > historyNotes) {
        // drop the oldest n-gram from the window
        const k = gramKeyAt(notes, NGRAM - 1); const c = grams.get(k); if (c > 1) grams.set(k, c - 1); else grams.delete(k);
        notes.shift();
      }
    }
    const lastN = ph[ph.length - 1]; deg = lastN.deg; dur = lastN.dur;
  }

  return {
    /* returns { notes:[{deg,dur,vel}], rest } — rest in beats after the phrase */
    phrase({ density = 0.55, range = [-2, 7] } = {}) {
      const [lo, hi] = range;
      const n = PHRASE_MIN + Math.min(PHRASE_MAX - PHRASE_MIN, Math.floor(r() * (PHRASE_MAX - PHRASE_MIN + 1) * (0.6 + 0.6 * density)));
      let ph = generate(n, lo, hi);
      for (let tries = 0; tries < 12 && conflicts(ph); tries++) {
        // mutate: re-roll a random interior note, then (after a few tries) the whole phrase
        if (tries < 6) { const i = Math.floor(r() * Math.max(1, ph.length - 1)); ph[i] = { ...ph[i], deg: Math.max(lo, Math.min(hi, ph[i].deg + (r() < 0.5 ? -1 : 1))), dur: DURS[Math.floor(r() * DURS.length)] }; }
        else ph = generate(n, lo, hi);
      }
      if (conflicts(ph)) { // last resort: lengthen a note by a unique dotted value (always breaks exact repeats)
        const i = Math.floor(r() * ph.length); ph[i] = { ...ph[i], dur: ph[i].dur + 0.25 * (1 + (count % 7)) };
      }
      commit(ph); count++;
      const rest = (4 + r() * 8) * (1.3 - density);          // long sparse gaps
      return { notes: ph, rest: +rest.toFixed(3) };
    },
    get count() { return count; },
    rand: r,
  };
}

/* helper for tests / offline checks: longest exact repeated window (deg:dur) in a stream */
export function longestRepeat(stream, maxLen = 24) {
  const s = stream.map(n => `${n.deg}:${n.dur}`);
  let best = 0;
  for (let L = 2; L <= maxLen; L++) {
    const seen = new Set(); let found = false;
    for (let i = 0; i + L <= s.length; i++) { const k = s.slice(i, i + L).join(','); if (seen.has(k)) { found = true; break; } seen.add(k); }
    if (found) best = L; else break;
  }
  return best;
}

/* crickets: Dolbear's law (approximate, snowy tree cricket) → chirps per minute.
   N = 7.2·T(°C) − 32, clamped. Labelled approximate in the UI/doc. */
export function cricketChirpsPerMin(tempC) { return Math.max(20, Math.min(220, 7.2 * tempC - 32)); }

/* very rough Hyderabad (Sindh) air temperature estimate (°C) from hour and rain,
   used only to drive insects. Labelled approximate. */
export function estimateTempC(hour, rain = 0, cloud = 0) {
  const diurnal = Math.cos(((hour - 15) / 24) * Math.PI * 2);     // peak ~15:00
  return 29 + 8 * diurnal - 6 * rain - 2 * cloud;
}
