import test from 'node:test';
import assert from 'node:assert/strict';
import { createOrderBook, MENU, CATEGORIES, COMBOS, comboLines, cartTotal, linePrice, itemById, receiptLines, CHANNELS } from '../src/sim/orders.js';

test('menu has the eight categories, every item belongs to one and has a positive SIMULATED price', () => {
  assert.deepEqual(CATEGORIES.map(c => c.en), ['Hot Beverages', 'Cold Drinks', 'Fresh Bites', 'Grab & Go', 'Snacks', 'Car Care', 'Motorcycle Essentials', 'PSO Lubricants']);
  for (const c of CATEGORIES) assert.ok(MENU.some(m => m.cat === c.id), c.id);
  for (const m of MENU) { assert.ok(CATEGORIES.find(c => c.id === m.cat)); assert.ok(m.price > 0); assert.ok(m.ur); }
  const lubes = MENU.filter(m => m.cat === 'lubes').map(m => m.brand);
  assert.ok(lubes.includes('Carient') && lubes.includes('Blaze 4T') && lubes.includes('DEO'));
});

test('customisation changes price; combos discount', () => {
  const base = linePrice({ kind: 'item', id: 'karak', qty: 1, options: { sugar: 'regular', strength: 'regular', size: 'M' } });
  const big = linePrice({ kind: 'item', id: 'karak', qty: 1, options: { sugar: 'regular', strength: 'karak', size: 'L' } });
  assert.equal(base, 180); assert.equal(big, 180 + 20 + 70);
  const lines = comboLines('fuelCarient');
  assert.equal(lines.length, 2); assert.equal(lines[0].kind, 'fuel');
  assert.ok(cartTotal(lines).total < 5000 + itemById('carient4l').price);
  assert.ok(COMBOS.some(c => c.id === 'fuelSnack'));
});

test('full lifecycle with events: kiosk order to counter, car order to car', () => {
  const ev = [];
  const book = createOrderBook({ emit: (t, p) => ev.push([t, p]) });
  const o = book.create({ items: ['karak', 'samosa'], channel: 'kiosk', pay: 'card' });
  assert.match(o.number, /^K-\d+$/);
  assert.equal(o.status, 'paid');
  assert.ok(o.etaAt > 0);
  const car = book.create({ items: [{ id: 'parathaRoll', options: { spice: 'hot' } }], channel: 'lane-kiosk', plate: 'HRA-4821', bay: { x: -4, z: -30 }, pay: 'raast' });
  const seen = new Set();
  for (let i = 0; i < 2000; i++) { book.tick(0.5); seen.add(o.status); seen.add(car.status); }
  assert.equal(o.status, 'delivered'); assert.equal(car.status, 'delivered');
  for (const s of ['received', 'preparing', 'ready', 'atCounter', 'outToCar']) assert.ok(seen.has(s) || ev.some(e => e[1].status === s), s);
  assert.deepEqual(car.history.map(h => h.s), ['created', 'paid', 'received', 'preparing', 'ready', 'outToCar', 'delivered']);
  assert.ok(ev.some(e => e[0] === 'order:placed'));
  assert.equal(ev.filter(e => e[0] === 'order:delivered').length, 2);
  for (const [, p] of ev) for (const v of Object.values(p)) assert.ok(v == null || typeof v !== 'object', 'flat payloads');
  const st = book.stats(); assert.equal(st.delivered, 2); assert.equal(st.toCar, 1); assert.equal(st.byChannel.kiosk, 1); assert.ok(st.simulated);
});

test('cash at window: unpaid until hand-over; external runner delivers', () => {
  let ext = true;
  const book = createOrderBook({ externalDelivery: () => ext });
  const o = book.create({ items: ['lassi'], channel: 'drive-thru', pay: 'cash', bay: { x: 32, z: 10 } });
  assert.equal(o.paid, false); assert.equal(o.status, 'received');
  for (let i = 0; i < 400 && o.status !== 'ready'; i++) book.tick(0.5);
  assert.equal(o.status, 'ready');
  book.tick(10); assert.equal(o.status, 'ready', 'waits for runner');
  assert.ok(book.pickup(o.id)); assert.equal(o.status, 'outToCar');
  book.tick(60); assert.equal(o.status, 'outToCar');
  assert.ok(book.deliver(o.id)); assert.equal(o.status, 'delivered'); assert.equal(o.paid, true);
  ext = false;
});

test('every channel works and pickup numbers are unique', () => {
  const book = createOrderBook();
  const nums = new Set();
  for (const c of CHANNELS) for (let i = 0; i < 3; i++) nums.add(book.create({ items: ['water'], channel: c }).number);
  assert.equal(nums.size, CHANNELS.length * 3);
  assert.throws(() => book.create({ items: ['water'], channel: 'fax' }));
  assert.throws(() => book.create({ items: [], channel: 'app' }));
});

test('QR offer applies once and appears on the receipt', () => {
  const book = createOrderBook();
  book.setOffer({ kind: 'chai', pct: 0.3, title: 'Chai 30 % off' });
  const a = book.create({ items: ['karak'], channel: 'app' });
  assert.equal(a.discount, 54); assert.ok(receiptLines(a).some(l => l.includes('Chai 30 % off')));
  const b = book.create({ items: ['karak'], channel: 'app' });
  assert.equal(b.discount, 0); assert.equal(book.activeOffer, null);
  book.setOffer({ kind: 'carient', pct: 0.15, title: 'Carient bundle' });
  const c = book.create({ items: [...comboLines('fuelCarient')], channel: 'kiosk' });
  assert.ok(c.discount > 0);
});
