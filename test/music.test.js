import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCALES, MOODS, scaleForHour, autoMood, moodParams, degreeToMidi, inScale, tanpuraPattern, padChord,
  createMelody, longestRepeat, cricketChirpsPerMin, estimateTempC, PHRASE_MIN, PHRASE_MAX, NGRAM } from '../src/sim/music.js';
import { enclosureAt, reverbZoneAt, dopplerFactor, occlusionCutoff, distanceGain } from '../src/audio/spatial.js';
import { fft, welch, dominantFreq, envelopeRate } from '../src/audio/dsp.js';

test('scales are sorted, inside one octave and start on the tonic', () => {
  for (const [id, s] of Object.entries(SCALES)) {
    assert.equal(s.steps[0], 0, id);
    for (let i = 1; i < s.steps.length; i++) assert.ok(s.steps[i] > s.steps[i - 1] && s.steps[i] < 12, id);
    assert.ok(!/raga/i.test(s.label) || /not/i.test(s.label), 'never claims a raga');
  }
});

test('time of day → scale colours cover the whole day', () => {
  const seen = new Set();
  for (let h = 0; h < 24; h += 0.25) { const s = scaleForHour(h); assert.ok(SCALES[s], `${h}`); seen.add(s); }
  assert.equal(scaleForHour(6), 'dawn'); assert.equal(scaleForHour(17), 'golden'); assert.equal(scaleForHour(23), 'night');
  assert.equal(seen.size, Object.keys(SCALES).length);
});

test('moods: auto selection, rain makes it lighter, golden warmer', () => {
  assert.equal(autoMood({ inCafe: true, driving: true }), 'cafe');
  assert.equal(autoMood({ driving: true }), 'drive');
  assert.equal(autoMood({ night: 0.9 }), 'night');
  assert.equal(autoMood({}), 'calm');
  for (const m of Object.keys(MOODS)) {
    const dry = moodParams(m), wet = moodParams(m, { rain: 1 });
    assert.ok(wet.density < dry.density); assert.ok(wet.perc <= dry.perc);
    assert.ok(moodParams(m, { golden: 1 }).warmth > dry.warmth);
    assert.ok(dry.bpm >= 50 && dry.bpm <= 70, 'free tempo feel 50–70 bpm');
  }
});

test('degree mapping and drone / pad helpers stay in the scale', () => {
  const st = SCALES.morning.steps;
  assert.equal(degreeToMidi(st, 50, 0), 50); assert.equal(degreeToMidi(st, 50, 5), 62); assert.equal(degreeToMidi(st, 50, -1), 47);
  for (const s of Object.values(SCALES)) {
    for (const x of tanpuraPattern(s.steps)) assert.ok(inScale(s.steps, 0, x));
    for (const x of padChord(s.steps, 1)) assert.ok(inScale(s.steps, 0, x));
  }
});

test('Markov melody: scale membership and phrase lengths', () => {
  for (const [id, s] of Object.entries(SCALES)) {
    const mel = createMelody('t-' + id);
    for (let p = 0; p < 120; p++) {
      const { notes, rest } = mel.phrase({ density: (p % 10) / 10 });
      assert.ok(notes.length >= PHRASE_MIN && notes.length <= PHRASE_MAX, `len ${notes.length}`);
      assert.ok(rest > 0);
      for (const n of notes) { assert.ok(inScale(s.steps, 50, degreeToMidi(s.steps, 50, n.deg))); assert.ok(n.dur > 0); assert.ok(n.vel > 0 && n.vel <= 1); }
      const last = notes[notes.length - 1]; assert.ok(last.dur >= 2, 'phrase ends on a long note');
    }
  }
});

test('Markov melody: no audible loops (no repeated phrase, no repeated 8-note window)', () => {
  const mel = createMelody('loops');
  const stream = [], sigs = [];
  for (let p = 0; p < 400; p++) {
    const { notes } = mel.phrase({ density: 0.6 });
    const sig = notes.map(n => n.deg + ':' + n.dur).join(',');
    assert.ok(!sigs.slice(-64).includes(sig), `phrase ${p} repeats a recent phrase`);
    sigs.push(sig); stream.push(...notes);
  }
  // inside any 600-note window no NGRAM-long window repeats
  for (let start = 0; start + 600 <= stream.length; start += 150) assert.ok(longestRepeat(stream.slice(start, start + 600)) < NGRAM);
});

test('Markov melody is deterministic per seed and differs across seeds', () => {
  const a = createMelody('x'), b = createMelody('x'), c = createMelody('y');
  const pa = JSON.stringify([a.phrase(), a.phrase()]), pb = JSON.stringify([b.phrase(), b.phrase()]), pc = JSON.stringify([c.phrase(), c.phrase()]);
  assert.equal(pa, pb); assert.notEqual(pa, pc);
});

test('insects: crickets chirp faster when warmer (approximate)', () => {
  assert.ok(cricketChirpsPerMin(30) > cricketChirpsPerMin(20));
  assert.ok(Math.abs(cricketChirpsPerMin(25) - 148) < 1);
  assert.ok(estimateTempC(15) > estimateTempC(4)); assert.ok(estimateTempC(15, 1) < estimateTempC(15, 0));
});

/* ---- audio spatial helpers on synthetic geometry ---- */
test('enclosures and reverb zones', () => {
  assert.equal(enclosureAt(0, 10, 1.6), 'building');
  assert.equal(enclosureAt(0, 10, 9), null, 'above the roof is outside');
  assert.equal(enclosureAt(-75, -26, 1.6), 'tunnel');
  assert.equal(enclosureAt(0, -30, 1.6), null);
  assert.equal(reverbZoneAt(0, 10, 1.6), 'cafe');
  assert.equal(reverbZoneAt(-20, 10, 1.6), 'store');
  assert.equal(reverbZoneAt(17, 10, 1.6), 'washroom');
  assert.equal(reverbZoneAt(-75, -26, 1.6), 'tunnel');
  assert.equal(reverbZoneAt(0, -30, 1.6), 'canopy');
  assert.equal(reverbZoneAt(0, -30, 12), 'open');
  assert.equal(reverbZoneAt(0, 55, 1.6), 'park');
});

test('occlusion: same enclosure is clear, different enclosures are muffled', () => {
  assert.ok(occlusionCutoff(null, null) > 15000);
  assert.ok(occlusionCutoff('building', 'building') > 15000);
  assert.ok(occlusionCutoff(null, 'building') < 1500);
  assert.ok(occlusionCutoff('tunnel', 'building') < occlusionCutoff(null, 'building'));
});

test('Doppler: approaching raises pitch, receding lowers, clamped', () => {
  assert.ok(dopplerFactor(-20) > 1); assert.ok(dopplerFactor(20) < 1);
  assert.equal(dopplerFactor(0), 1);
  assert.ok(dopplerFactor(-1000) <= 1.25 && dopplerFactor(1000) >= 0.8);
  // 72 km/h passing car ≈ ±6 % (≈ a semitone)
  assert.ok(Math.abs(dopplerFactor(-20) - 343 / 323) < 1e-9);
});

test('distance gain follows the inverse model', () => {
  assert.equal(distanceGain(1, 2), 1); assert.ok(Math.abs(distanceGain(20, 2) - 0.1) < 1e-9);
  assert.ok(distanceGain(40, 2) < distanceGain(20, 2));
});

test('DSP: FFT, Welch dominant frequency and envelope periodicity', () => {
  const sr = 8000, n = 8000, x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = Math.sin(2 * Math.PI * 1000 * i / sr) + 0.3 * Math.sin(2 * Math.PI * 300 * i / sr);
  const re = new Float64Array(16), im = new Float64Array(16); re[1] = 1; fft(re, im); assert.ok(Math.abs(Math.hypot(re[3], im[3]) - 1) < 1e-9);
  const { mag } = welch(x, sr, 1024); assert.ok(mag.length === 513);
  assert.ok(Math.abs(dominantFreq(x, sr) - 1000) < 10);
  const y = new Float32Array(n); for (let i = 0; i < n; i++) y[i] = (Math.sin(2 * Math.PI * 25 * i / sr) > 0.3 ? 1 : 0) * Math.sin(2 * Math.PI * 600 * i / sr);
  assert.ok(Math.abs(envelopeRate(y, sr) - 25) < 2);
});
