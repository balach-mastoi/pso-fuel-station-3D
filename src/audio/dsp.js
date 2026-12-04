/* Pure DSP helpers for offline checks and the Sound Test spectrogram. */
export function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ur = re[i + k], ui = im[i + k];
        const vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}
const hannCache = new Map();
export function hann(n) { let w = hannCache.get(n); if (!w) { w = new Float64Array(n); for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (n - 1)); hannCache.set(n, w); } return w; }

/* frames of magnitude spectra (for spectrograms) */
export function stft(x, n = 1024, hop = 256) {
  const w = hann(n), frames = [], re = new Float64Array(n), im = new Float64Array(n);
  for (let s = 0; s + n <= x.length; s += hop) {
    for (let i = 0; i < n; i++) { re[i] = x[s + i] * w[i]; im[i] = 0; }
    fft(re, im);
    const m = new Float32Array(n / 2 + 1); for (let k = 0; k <= n / 2; k++) m[k] = Math.hypot(re[k], im[k]);
    frames.push(m);
  }
  return frames;
}
/* Welch-averaged power spectrum */
export function welch(x, sr, n = 2048) {
  const frames = stft(x, n, n / 2), mag = new Float64Array(n / 2 + 1);
  for (const f of frames) for (let k = 0; k <= n / 2; k++) mag[k] += f[k] * f[k];
  return { mag, binHz: sr / n };
}
export function dominantFreq(x, sr, minHz = 20) {
  const n = x.length >= 4096 ? 4096 : 1024;
  const { mag, binHz } = welch(x, sr, n);
  let best = 0, bi = 0; for (let k = Math.ceil(minHz / binHz); k < mag.length; k++) if (mag[k] > best) { best = mag[k]; bi = k; }
  // parabolic interpolation
  if (bi > 0 && bi < mag.length - 1) { const a = mag[bi - 1], b = mag[bi], c = mag[bi + 1]; const p = 0.5 * (a - c) / (a - 2 * b + c || 1); return (bi + p) * binHz; }
  return bi * binHz;
}
/* spectral centroid (Hz) */
export function centroid(x, sr) { const { mag, binHz } = welch(x, sr, 2048); let s = 0, w = 0; for (let k = 1; k < mag.length; k++) { s += k * binHz * mag[k]; w += mag[k]; } return w ? s / w : 0; }
/* dominant amplitude-modulation rate (Hz) of the envelope, 5..80 Hz (purrs, trills) */
export function envelopeRate(x, sr, lo = 5, hi = 80) {
  const dec = Math.max(1, Math.floor(sr / 1000)), m = Math.floor(x.length / dec), e = new Float64Array(m);
  for (let i = 0; i < m; i++) { let s = 0; for (let j = 0; j < dec; j++) s += Math.abs(x[i * dec + j]); e[i] = s / dec; }
  // smooth + remove mean
  let mean = 0; for (let i = 0; i < m; i++) mean += e[i]; mean /= m || 1; for (let i = 0; i < m; i++) e[i] -= mean;
  const esr = sr / dec; let best = -Infinity, bl = 0;
  for (let lag = Math.floor(esr / hi); lag <= Math.ceil(esr / lo); lag++) { let s = 0; for (let i = 0; i + lag < m; i++) s += e[i] * e[i + lag]; s /= (m - lag); if (s > best) { best = s; bl = lag; } }
  return bl ? esr / bl : 0;
}
export function levels(x) {
  let peak = 0, sum = 0, sq = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i]; const a = v < 0 ? -v : v; if (a > peak) peak = a; sum += v; sq += v * v; }
  const db = (v) => v > 0 ? 20 * Math.log10(v) : -Infinity;
  return { peakDb: +db(peak).toFixed(2), rmsDb: +db(Math.sqrt(sq / (x.length || 1))).toFixed(2), dc: +(sum / (x.length || 1)).toExponential(2) };
}
