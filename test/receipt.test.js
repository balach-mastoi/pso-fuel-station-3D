import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildReceipt, formatReceipt, checkReceipt, invoiceNo, PAYMENTS, WIDTH } from '../src/sim/receipt.js';
import { reading } from '../src/sim/meter.js';

const sale = { ml: 9678, ratePaisa: 31000, grade: 'premier', gradeName: 'Premier Euro 5' };

test('receipt carries every required field', () => {
  const R = buildReceipt({ sale, mpd: 3, nozzle: 1, side: 'E', payment: 'Raast QR', attendant: 'Imran', seq: 42, when: Date.UTC(2026, 11, 4, 9, 5, 7) });
  assert.equal(R.station.name, 'PSO Hyderabad Flagship');
  assert.match(R.station.address.join(' '), /Plot 14-C \(fictional\), Autobahn Road/);
  assert.match(R.station.address.join(' '), /Hyderabad/);
  assert.equal(R.date, '04/12/2026'); assert.equal(R.time, '14:05:07');   // PKT = UTC+5
  assert.equal(R.litres, '9.67'); assert.equal(R.rate, '310.00');
  assert.equal(R.amount, reading(9678, 31000).text.amount);
  assert.equal(R.amount, '3,000.18');
  assert.equal(R.payment, 'Raast QR');
  assert.match(R.invoice, /^SIM-261204-H7A-000042$/);
  assert.ok(R.simulated); assert.ok(Number.isInteger(R.qrSeed));
  const text = formatReceipt(R).filter(l => typeof l === 'string').join('\n');
  for (const s of ['PAKISTAN STATE OIL', 'PSO Hyderabad Flagship', 'MPD 3', 'Nozzle 1E', 'PREMIER EURO 5', '9.67', '310.00', '3,000.18', 'Raast QR', 'Imran', 'SIMULATED', 'Points earned'])
    assert.ok(text.includes(s), 'missing ' + s);
  assert.ok(formatReceipt(R).some(l => l.logo)); assert.ok(formatReceipt(R).some(l => l.qr));
  for (const l of formatReceipt(R)) if (typeof l === 'string') assert.ok(l.length <= WIDTH + 2, 'too wide: ' + l);
});

test('all payment methods accepted, unknown falls back to Cash, points rule', () => {
  for (const p of PAYMENTS) assert.equal(buildReceipt({ sale, payment: p }).payment, p);
  assert.equal(buildReceipt({ sale, payment: 'Barter' }).payment, 'Cash');
  assert.equal(buildReceipt({ sale, payment: 'Fuelink' }).points, 30);
  assert.equal(buildReceipt({ sale, payment: 'Cash' }).points, 0);
});

test('receipt check finds mismatches', () => {
  const R = buildReceipt({ sale });
  const disp = reading(9678, 31000).text;
  assert.ok(checkReceipt(R, disp, 310).ok);
  assert.equal(checkReceipt(R, { ...disp, amount: '3,010.18' }, 310).ok, false);
  assert.equal(checkReceipt(R, disp, 311).ok, false);
  assert.equal(invoiceNo(7, Date.UTC(2026, 0, 1, 20)), 'SIM-260102-H7A-000007');
});
