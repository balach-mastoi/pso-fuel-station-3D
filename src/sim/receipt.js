/* THERMAL RECEIPT — pure formatter (no DOM, no THREE). Tested in test/receipt.test.js.
   The forecourt module draws the returned lines onto a canvas (paper-feed
   animation and the close-up panel). All amounts come from meter.js. */
import { reading, fmtPKR, fmtRate } from './meter.js';

export const STATION = {
  brand: 'PAKISTAN STATE OIL',
  name: 'PSO Hyderabad Flagship',
  address: ['Plot 14-C (fictional), Autobahn Road', 'Hyderabad, Sindh'],
  ntn: 'NTN 0000000-0 (SIMULATED)',
  helpline: 'PSO Helpline 0800-03000',
};
export const PAYMENTS = ['Cash', 'Card', 'Raast QR', 'Fuelink', 'DIGICASH'];
export const WIDTH = 34;   // characters per line on a 58 mm roll

const pad2 = (n) => String(n).padStart(2, '0');
/* local wall-clock in Pakistan time (UTC+5) regardless of the machine zone */
export function pkTime(ms) {
  const d = new Date(ms + 5 * 3600e3);
  return { y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), s: d.getUTCSeconds() };
}
export function hash32(str) { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }

/* FBR-style POS invoice number (format only — SIMULATED, not a real FBR id) */
export function invoiceNo(seq, ms) {
  const t = pkTime(ms);
  return `SIM-${String(t.y).slice(2)}${pad2(t.mo)}${pad2(t.d)}-H7A-${String(seq).padStart(6, '0')}`;
}
/* loyalty points: 1 point per PKR 100 (SIMULATED rule, Fuelink/app members only) */
export function pointsFor(amountPaisa, member) { return member ? Math.floor(amountPaisa / 10000) : 0; }

/* sale: { ml, ratePaisa | rate, grade, gradeName } */
export function buildReceipt({ sale, mpd = 1, nozzle = 1, side = 'W', when = Date.UTC(2026, 11, 4, 14, 30), payment = 'Cash',
  member = false, attendant = 'Imran', seq = 1, vehicle = '' } = {}) {
  const ratePaisa = sale.ratePaisa ?? Math.round(sale.rate * 100);
  const r = reading(sale.ml, ratePaisa);
  const t = pkTime(when);
  const pay = PAYMENTS.includes(payment) ? payment : 'Cash';
  const inv = invoiceNo(seq, when);
  return {
    station: STATION,
    date: `${pad2(t.d)}/${pad2(t.mo)}/${t.y}`, time: `${pad2(t.h)}:${pad2(t.mi)}:${pad2(t.s)}`,
    mpd, nozzle, side, grade: sale.grade, gradeName: sale.gradeName || sale.grade,
    ml: r.ml, litres: r.text.litres, rate: r.text.rate, amount: r.text.amount, amountPaisa: r.amountPaisa,
    payment: pay, points: pointsFor(r.amountPaisa, member || pay === 'Fuelink'), attendant, vehicle,
    invoice: inv, simulated: true,
    qrSeed: hash32(`${inv}|${r.amountPaisa}|${mpd}`),
  };
}

const line = (l, r = '') => { const gap = Math.max(1, WIDTH - l.length - r.length); return (l + ' '.repeat(gap) + r).slice(0, Math.max(WIDTH, l.length + r.length + 1)); };
const center = (s) => { const p = Math.max(0, Math.floor((WIDTH - s.length) / 2)); return ' '.repeat(p) + s; };
export const RULE = '-'.repeat(WIDTH);

/* monospace lines for the canvas renderer; {logo:true} marks where the roundel goes */
export function formatReceipt(R) {
  const out = [];
  out.push({ logo: true });
  out.push(center(R.station.brand));
  out.push(center(R.station.name));
  for (const a of R.station.address) out.push(center(a));
  out.push(center(R.station.ntn));
  out.push(RULE);
  out.push(line('Date ' + R.date, 'Time ' + R.time));
  out.push(line(`MPD ${R.mpd}  Nozzle ${R.nozzle}${R.side}`, R.vehicle));
  out.push(RULE);
  out.push(R.gradeName.toUpperCase());
  out.push(line('Volume (L)', R.litres));
  out.push(line('Rate (PKR/L)', R.rate));
  out.push(line('AMOUNT (PKR)', R.amount));
  out.push(RULE);
  out.push(line('Paid by', R.payment));
  out.push(line('Points earned', String(R.points)));
  out.push(line('Served by', R.attendant));
  out.push(RULE);
  out.push('Invoice ' + R.invoice);
  out.push(center('** SIMULATED — not a tax invoice **'));
  out.push({ qr: R.qrSeed });
  out.push(center('Scan for e-receipt & 10 s feedback'));
  out.push(center(R.station.helpline));
  out.push(center('Shukriya! Drive safe.'));
  return out;
}

/* receipt-check mini-task: compare receipt vs dispenser display vs price board */
export function checkReceipt(R, display, boardRate) {
  const issues = [];
  if (display && display.amount !== R.amount) issues.push('amount differs from dispenser display');
  if (display && display.litres !== R.litres) issues.push('litres differ from dispenser display');
  if (boardRate != null && fmtRate(Math.round(boardRate * 100)) !== R.rate) issues.push('rate differs from price board');
  const recomputed = fmtPKR(reading(R.ml, Math.round(parseFloat(R.rate) * 100)).amountPaisa);
  if (recomputed !== R.amount) issues.push('litres × rate does not equal amount');
  return { ok: issues.length === 0, issues };
}
