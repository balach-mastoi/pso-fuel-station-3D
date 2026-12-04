/* Minimal real QR encoder (byte mode, error-correction level L, versions 1–5,
   mask 0) — used only for the companion-phone URL so a real phone can scan it.
   Algorithm after the ISO/IEC 18004 reference (structure as in Nayuki's
   public-domain-style explanation). Returns a boolean matrix [row][col]. */
const CAP = [0, 19, 34, 55, 80, 108];       // data codewords, level L
const ECC = [0, 7, 10, 15, 20, 26];         // ec codewords (one block)
const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30]];

function gmul(x, y) { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z & 0xff; }
function rsDivisor(deg) { const r = new Array(deg).fill(0); r[deg - 1] = 1; let root = 1;
  for (let i = 0; i < deg; i++) { for (let j = 0; j < r.length; j++) { r[j] = gmul(r[j], root); if (j + 1 < r.length) r[j] ^= r[j + 1]; } root = gmul(root, 2); } return r; }
function rsRemainder(data, div) { const r = div.map(() => 0); for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= gmul(c, f); }); } return r; }

export function encodeQR(text) {
  const bytes = [...new TextEncoder().encode(text)];
  let ver = 1; while (ver <= 5 && bytes.length + 2 > CAP[ver]) ver++;
  if (ver > 5) throw new Error('QR text too long');
  const bits = []; const push = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1); };
  push(4, 4); push(bytes.length, 8); for (const b of bytes) push(b, 8);
  const capBits = CAP[ver] * 8; push(0, Math.min(4, capBits - bits.length)); while (bits.length % 8) bits.push(0);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let p = 0xEC; data.length < CAP[ver]; p ^= 0xEC ^ 0x11) data.push(p);
  const all = data.concat(rsRemainder(data, rsDivisor(ECC[ver])));
  const size = ver * 4 + 17;
  const mod = Array.from({ length: size }, () => new Array(size).fill(false));
  const fn = Array.from({ length: size }, () => new Array(size).fill(false));
  const set = (x, y, d) => { mod[y][x] = d; fn[y][x] = true; };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  const finder = (cx, cy) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= size || y >= size) continue; const d = Math.max(Math.abs(dx), Math.abs(dy)); set(x, y, d !== 2 && d !== 4); } };
  finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
  const al = ALIGN[ver];
  for (const ay of al) for (const ax of al) { if ((ax === 6 && ay === 6) || (ax === 6 && ay === al[al.length - 1]) || (ax === al[al.length - 1] && ay === 6)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }
  // format bits (level L = 1, mask 0)
  const fd = (1 << 3) | 0; let rem = fd; for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  const fb = ((fd << 10) | rem) ^ 0x5412; const gb = (i) => ((fb >>> i) & 1) === 1;
  for (let i = 0; i <= 5; i++) set(8, i, gb(i));
  set(8, 7, gb(6)); set(8, 8, gb(7)); set(7, 8, gb(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, gb(i));
  for (let i = 0; i < 8; i++) set(size - 1 - i, 8, gb(i));
  for (let i = 8; i < 15; i++) set(8, size - 15 + i, gb(i));
  set(8, size - 8, true);
  // codewords, zig-zag
  let i = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
      const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - vert : vert;
      if (!fn[y][x] && i < all.length * 8) { mod[y][x] = ((all[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++; }
    }
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fn[y][x] && (x + y) % 2 === 0) mod[y][x] = !mod[y][x];
  return mod;
}
export function drawRealQR(x, text, X, Y, S) {
  const m = encodeQR(text); const n = m.length, q = 4, c = S / (n + q * 2);
  x.fillStyle = '#fff'; x.fillRect(X, Y, S, S); x.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (m[r][k]) x.fillRect(Math.floor(X + (k + q) * c), Math.floor(Y + (r + q) * c), Math.ceil(c), Math.ceil(c));
}
