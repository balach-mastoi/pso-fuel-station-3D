/* ORDER PIPELINE (WS8.1) — pure, no DOM, no THREE.
   One pipeline for every channel: kiosk, lane-kiosk, app, counter, drive-thru,
   companion. Lifecycle:
     created → paid → received → preparing → ready → outToCar | atCounter → delivered
   (cash at window skips "paid": payment is taken on hand-over).
   Every change emits an event through the `emit(type, payload)` callback the
   host passes in (the game wires it to the bus: order:placed, order:status,
   order:delivered). Payloads are flat primitives.
   All prices are PKR and SIMULATED (illustrative, not PSO price lists).
   Item names are invented except PSO sub-brands (VIBE, Shop Stop, Carient,
   Blaze 4T, DEO). Times are game seconds. */

export const SIMULATED = true;

export const CATEGORIES = [
  { id: 'hot', en: 'Hot Beverages', ur: 'گرم مشروبات', icon: 'chai' },
  { id: 'cold', en: 'Cold Drinks', ur: 'ٹھنڈے مشروبات', icon: 'cold' },
  { id: 'fresh', en: 'Fresh Bites', ur: 'تازہ کھانے', icon: 'paratha' },
  { id: 'grab', en: 'Grab & Go', ur: 'گریب اینڈ گو', icon: 'sandwich' },
  { id: 'snacks', en: 'Snacks', ur: 'اسنیکس', icon: 'chips' },
  { id: 'carcare', en: 'Car Care', ur: 'کار کیئر', icon: 'wiper' },
  { id: 'moto', en: 'Motorcycle Essentials', ur: 'موٹر سائیکل ضروریات', icon: 'helmet' },
  { id: 'lubes', en: 'PSO Lubricants', ur: 'پی ایس او لبریکنٹس', icon: 'oil' },
];

/* custom: which option groups apply. prep: seconds to make. */
export const MENU = [
  { id: 'karak', cat: 'hot', en: 'VIBE Karak Chai', ur: 'وائب کڑک چائے', price: 180, icon: 'chai', prep: 95, custom: ['sugar', 'strength', 'size'], tag: 'Bestseller' },
  { id: 'doodhpatti', cat: 'hot', en: 'Doodh Patti', ur: 'دودھ پتی', price: 170, icon: 'chai', prep: 100, custom: ['sugar', 'strength', 'size'] },
  { id: 'kashmiri', cat: 'hot', en: 'Kashmiri Pink Tea', ur: 'کشمیری چائے', price: 260, icon: 'pinktea', prep: 120, custom: ['sugar', 'size'] },
  { id: 'cappuccino', cat: 'hot', en: 'VIBE Cappuccino', ur: 'کیپوچینو', price: 420, icon: 'coffee', prep: 110, custom: ['sugar', 'size'] },
  { id: 'greentea', cat: 'hot', en: 'Green Tea (Kahwa)', ur: 'قہوہ', price: 150, icon: 'kahwa', prep: 60, custom: ['sugar', 'size'] },
  { id: 'lassi', cat: 'cold', en: 'Sweet Lassi', ur: 'میٹھی لسی', price: 220, icon: 'lassi', prep: 70, custom: ['sugar', 'size'] },
  { id: 'iced', cat: 'cold', en: 'Iced Karak Latte', ur: 'آئسڈ کڑک لاٹے', price: 380, icon: 'iced', prep: 90, custom: ['sugar', 'size'] },
  { id: 'limesoda', cat: 'cold', en: 'Fresh Lime Soda', ur: 'لائم سوڈا', price: 200, icon: 'lime', prep: 50, custom: ['sugar', 'size'] },
  { id: 'water', cat: 'cold', en: 'Mineral Water 1.5 L', ur: 'منرل واٹر', price: 120, icon: 'water', prep: 10, custom: [] },
  { id: 'parathaRoll', cat: 'fresh', en: 'Chicken Paratha Roll', ur: 'چکن پراٹھا رول', price: 480, icon: 'roll', prep: 210, custom: ['spice'] },
  { id: 'anda', cat: 'fresh', en: 'Anda Paratha', ur: 'انڈا پراٹھا', price: 320, icon: 'paratha', prep: 180, custom: ['spice'] },
  { id: 'bunkebab', cat: 'fresh', en: 'Bun Kebab', ur: 'بن کباب', price: 300, icon: 'burger', prep: 170, custom: ['spice'] },
  { id: 'clubSandwich', cat: 'grab', en: 'Club Sandwich', ur: 'کلب سینڈوچ', price: 450, icon: 'sandwich', prep: 25, custom: [] },
  { id: 'samosa', cat: 'grab', en: 'Samosa Pack (3)', ur: 'سموسے (۳)', price: 210, icon: 'samosa', prep: 20, custom: ['spice'] },
  { id: 'fruitCup', cat: 'grab', en: 'Fruit Chaat Cup', ur: 'فروٹ چاٹ', price: 260, icon: 'fruit', prep: 15, custom: ['spice'] },
  { id: 'nimko', cat: 'snacks', en: 'Hyderabadi Nimko', ur: 'حیدرآبادی نمکو', price: 150, icon: 'chips', prep: 8, custom: [] },
  { id: 'biscuits', cat: 'snacks', en: 'Tea Biscuits', ur: 'بسکٹ', price: 90, icon: 'biscuit', prep: 8, custom: [] },
  { id: 'chikki', cat: 'snacks', en: 'Peanut Chikki', ur: 'مونگ پھلی چکی', price: 110, icon: 'bar', prep: 8, custom: [] },
  { id: 'washer', cat: 'carcare', en: 'Screen Wash 1 L', ur: 'اسکرین واش', price: 450, icon: 'bottle', prep: 15, custom: [] },
  { id: 'wipers', cat: 'carcare', en: 'Wiper Blades (pair)', ur: 'وائپر بلیڈ', price: 1650, icon: 'wiper', prep: 20, custom: [] },
  { id: 'tyreGauge', cat: 'carcare', en: 'Tyre Pressure Gauge', ur: 'ٹائر گیج', price: 950, icon: 'gauge', prep: 15, custom: [] },
  { id: 'helmetVisor', cat: 'moto', en: 'Clear Helmet Visor', ur: 'ہیلمٹ وائزر', price: 1200, icon: 'helmet', prep: 20, custom: [] },
  { id: 'chainLube', cat: 'moto', en: 'Chain Lube Spray', ur: 'چین لیوب', price: 650, icon: 'spray', prep: 15, custom: [] },
  { id: 'rainCape', cat: 'moto', en: 'Rider Rain Cape', ur: 'رین کیپ', price: 900, icon: 'cape', prep: 15, custom: [] },
  { id: 'carient4l', cat: 'lubes', en: 'Carient Ultra 4 L', ur: 'کیریئنٹ الٹرا ۴ لیٹر', price: 6950, icon: 'oil', prep: 20, custom: [], brand: 'Carient' },
  { id: 'carient1l', cat: 'lubes', en: 'Carient 1 L top-up', ur: 'کیریئنٹ ۱ لیٹر', price: 1890, icon: 'oil', prep: 20, custom: [], brand: 'Carient' },
  { id: 'blaze4t', cat: 'lubes', en: 'Blaze 4T 0.7 L', ur: 'بلیز فور ٹی', price: 1250, icon: 'oilMoto', prep: 20, custom: [], brand: 'Blaze 4T' },
  { id: 'deo', cat: 'lubes', en: 'DEO Diesel Engine Oil 4 L', ur: 'ڈی ای او ۴ لیٹر', price: 7400, icon: 'oilDiesel', prep: 20, custom: [], brand: 'DEO' },
];

export const OPTIONS = {
  sugar: { en: 'Sugar', ur: 'چینی', choices: [
    { id: 'none', en: 'No sugar', ur: 'بغیر چینی', d: 0 }, { id: 'less', en: 'Less', ur: 'کم', d: 0 },
    { id: 'regular', en: 'Regular', ur: 'عام', d: 0, def: true }, { id: 'extra', en: 'Extra', ur: 'زیادہ', d: 0 }] },
  strength: { en: 'Strength', ur: 'پتی', choices: [
    { id: 'light', en: 'Light', ur: 'ہلکی', d: 0 }, { id: 'regular', en: 'Regular', ur: 'عام', d: 0, def: true },
    { id: 'karak', en: 'Extra karak', ur: 'کڑک', d: 20 }] },
  spice: { en: 'Spice', ur: 'مرچ', choices: [
    { id: 'mild', en: 'Mild', ur: 'ہلکی', d: 0 }, { id: 'medium', en: 'Medium', ur: 'درمیانی', d: 0, def: true },
    { id: 'hot', en: 'Hot', ur: 'تیز', d: 0 }] },
  size: { en: 'Size', ur: 'سائز', choices: [
    { id: 'S', en: 'Small', ur: 'چھوٹا', d: -20 }, { id: 'M', en: 'Regular', ur: 'درمیانہ', d: 0, def: true },
    { id: 'L', en: 'Large', ur: 'بڑا', d: 70 }] },
};

/* Fuel grades for prepay lines (prices SIMULATED; the forecourt module's
   prices win when it exists — pass them in via opts.fuelPrices). */
export const FUEL = {
  premier: { en: 'Premier (petrol)', ur: 'پریمیئر', price: 265.6 },
  hioctane: { en: 'Hi-Octane', ur: 'ہائی آکٹین', price: 289.4 },
  diesel: { en: 'Hi-Speed Diesel', ur: 'ڈیزل', price: 276.8 },
};

export const COMBOS = [
  { id: 'fuelSnack', en: 'Fuel + Snack', ur: 'فیول + اسنیک', fuel: 3000, grade: 'premier', item: 'samosa', off: 0.25,
    blurb: 'Prepay PKR 3,000 fuel, samosas 25 % off' },
  { id: 'fuelChai', en: 'Fuel + Karak Chai', ur: 'فیول + کڑک چائے', fuel: 2000, grade: 'premier', item: 'karak', off: 0.5,
    blurb: 'Prepay PKR 2,000 fuel, chai half price' },
  { id: 'fuelCarient', en: 'Fuel + Carient', ur: 'فیول + کیریئنٹ', fuel: 5000, grade: 'premier', item: 'carient4l', off: 0.12,
    blurb: 'Prepay PKR 5,000 fuel, Carient Ultra 4 L 12 % off' },
];

export const CHANNELS = ['kiosk', 'lane-kiosk', 'app', 'counter', 'drive-thru', 'companion'];
const PREFIX = { kiosk: 'K', 'lane-kiosk': 'L', app: 'A', counter: 'C', 'drive-thru': 'D', companion: 'P' };
export const PAY = {
  card: { en: 'Card', ur: 'کارڈ', instant: true },
  raast: { en: 'Raast QR', ur: 'راست کیو آر', instant: true },
  fuelink: { en: 'Fuelink', ur: 'فیولنک', instant: true },
  digicash: { en: 'DIGICASH', ur: 'ڈیجی کیش', instant: true },
  cash: { en: 'Cash at window', ur: 'کھڑکی پر نقد', instant: false },
};
export const STATUS = ['created', 'paid', 'received', 'preparing', 'ready', 'outToCar', 'atCounter', 'delivered', 'cancelled'];
export const STATUS_LABEL = {
  created: { en: 'Order created', ur: 'آرڈر بن گیا' }, paid: { en: 'Paid', ur: 'ادائیگی ہو گئی' },
  received: { en: 'Received by VIBE', ur: 'موصول' }, preparing: { en: 'Preparing', ur: 'تیار ہو رہا ہے' },
  ready: { en: 'Ready', ur: 'تیار' }, outToCar: { en: 'Out to your car', ur: 'آپ کی گاڑی کی طرف' },
  atCounter: { en: 'Ready at counter', ur: 'کاؤنٹر پر تیار' }, delivered: { en: 'Delivered — Shukriya!', ur: 'پہنچا دیا — شکریہ!' },
  cancelled: { en: 'Cancelled', ur: 'منسوخ' },
};

export const itemById = (id) => MENU.find(m => m.id === id) || null;
export function defaultOptions(item) {
  const o = {}; for (const g of item.custom || []) o[g] = OPTIONS[g].choices.find(c => c.def).id; return o;
}
/* price of one configured line */
export function linePrice(line, fuelPrices) {
  if (line.kind === 'fuel') return Math.round(line.amount);
  const it = itemById(line.id); if (!it) return 0;
  let p = it.price;
  for (const [g, v] of Object.entries(line.options || {})) { const c = OPTIONS[g]?.choices.find(x => x.id === v); if (c) p += c.d; }
  p = Math.max(0, p) * (line.qty || 1);
  if (line.off) p = p * (1 - line.off);
  void fuelPrices;
  return Math.round(p);
}
/* expand a combo into cart lines */
export function comboLines(comboId) {
  const c = COMBOS.find(x => x.id === comboId); if (!c) return [];
  const it = itemById(c.item);
  return [
    { kind: 'fuel', grade: c.grade, amount: c.fuel, qty: 1, combo: c.id },
    { kind: 'item', id: c.item, qty: 1, options: defaultOptions(it), off: c.off, combo: c.id },
  ];
}
export function cartTotal(lines, offer = null) {
  const sub = lines.reduce((s, l) => s + linePrice(l), 0);
  let discount = 0;
  if (offer) discount = offerDiscount(offer, lines);
  return { subtotal: sub, discount, total: Math.max(0, sub - discount) };
}
export function offerDiscount(offer, lines) {
  if (!offer) return 0;
  const sum = (pred) => lines.filter(pred).reduce((s, l) => s + linePrice(l), 0);
  if (offer.kind === 'carient') return Math.round(sum(l => itemById(l.id)?.brand === 'Carient') * offer.pct);
  if (offer.kind === 'chai') return Math.round(sum(l => itemById(l.id)?.cat === 'hot') * offer.pct);
  if (offer.kind === 'raast') return Math.round(Math.min(offer.cap || 300, sum(() => true) * offer.pct));
  return 0;
}
export function describeLine(l, lang = 'en') {
  if (l.kind === 'fuel') return `${FUEL[l.grade]?.[lang] || l.grade} · PKR ${fmt(l.amount)} prepay`;
  const it = itemById(l.id); if (!it) return l.id;
  const opts = Object.entries(l.options || {}).map(([g, v]) => OPTIONS[g]?.choices.find(c => c.id === v)?.[lang]).filter(Boolean);
  return `${(l.qty || 1) > 1 ? l.qty + '× ' : ''}${it[lang] || it.en}${opts.length ? ' (' + opts.join(', ') + ')' : ''}`;
}
export const fmt = (n) => Math.round(n).toLocaleString('en-US');

/* ---------------- the order book ---------------- */
/* opts: { emit(type,payload), externalDelivery(): bool  (true when a runner NPC
   will call deliver()), now: start time, fuelPrices } */
export function createOrderBook(opts = {}) {
  const emit = opts.emit || (() => {});
  const orders = new Map();
  const seq = Object.fromEntries(CHANNELS.map((c, i) => [c, 100 + i * 7]));
  let nextId = 1, now = opts.now || 0;
  let activeOffer = null;
  const T = { paidToReceived: 2, receivedToPreparing: 5, readyToHandover: 6, counterCollect: 45, walkFallback: 40, runnerTimeout: 120 };

  function load() { return [...orders.values()].filter(o => o.status === 'preparing' || o.status === 'received').length; }
  function eta(lines) {
    const preps = lines.filter(l => l.kind !== 'fuel').map(l => itemById(l.id)?.prep || 30);
    if (!preps.length) return 0;
    const base = Math.max(...preps) + (preps.length - 1) * 15;
    return Math.round(base + load() * 25 + T.paidToReceived + T.receivedToPreparing);
  }
  function setStatus(o, s, extra = {}) {
    o.status = s; o.history.push({ s, t: now }); o.statusAt = now;
    emit('order:status', { id: o.id, number: o.number, status: s, channel: o.channel, plate: o.plate || '', bayX: o.bay?.x ?? null, bayZ: o.bay?.z ?? null, eta: Math.max(0, Math.round(o.etaAt - now)), ...extra });
    if (s === 'delivered') emit('order:delivered', { id: o.id, number: o.number, channel: o.channel, plate: o.plate || '', toCar: !!o.bay, total: o.total, waited: Math.round(now - o.createdAt) });
  }
  const book = {
    T,
    get activeOffer() { return activeOffer; },
    setOffer(offer) { activeOffer = offer || null; emit('offer:unlocked', offer ? { kind: offer.kind, title: offer.title } : { kind: 'none' }); },
    create({ items = [], channel = 'kiosk', plate = '', bay = null, pay = 'card', customer = '', offer } = {}) {
      if (!CHANNELS.includes(channel)) throw new Error('unknown channel ' + channel);
      const lines = items.map(l => (typeof l === 'string' ? { kind: 'item', id: l, qty: 1, options: defaultOptions(itemById(l) || { custom: [] }) } : { kind: 'item', qty: 1, ...l }))
        .filter(l => l.kind === 'fuel' || itemById(l.id));
      if (!lines.length) throw new Error('empty order');
      const useOffer = offer === undefined ? activeOffer : offer;
      const totals = cartTotal(lines, useOffer);
      const number = `${PREFIX[channel]}-${++seq[channel]}`;
      const o = {
        id: nextId++, number, channel, plate: plate || '', bay: bay ? { x: bay.x, z: bay.z } : null, pay: PAY[pay] ? pay : 'card',
        customer: customer || '', lines, subtotal: totals.subtotal, discount: totals.discount, total: totals.total,
        offer: totals.discount > 0 && useOffer ? { kind: useOffer.kind, title: useOffer.title } : null,
        status: 'created', createdAt: now, statusAt: now, history: [{ s: 'created', t: now }], etaAt: now + eta(lines),
        paid: false, simulated: true, runner: null,
      };
      if (o.offer) activeOffer = null;            // single-use
      orders.set(o.id, o);
      emit('order:placed', { id: o.id, number, channel, total: o.total, items: lines.length, plate: o.plate, toCar: !!o.bay, pay: o.pay, eta: Math.round(o.etaAt - now) });
      setStatus(o, 'created');
      if (PAY[o.pay].instant) book.pay(o.id);
      else { o.payDue = true; setStatus(o, 'received'); }
      return o;
    },
    pay(id) {
      const o = orders.get(id); if (!o || o.paid || o.status === 'cancelled') return false;
      o.paid = true; o.payDue = false;
      if (o.status === 'created') setStatus(o, 'paid');
      return true;
    },
    cancel(id) { const o = orders.get(id); if (!o || ['ready', 'outToCar', 'atCounter', 'delivered'].includes(o.status)) return false; setStatus(o, 'cancelled'); return true; },
    /* runner NPC hooks (C8) */
    pickup(id, runner = 'runner') { const o = orders.get(id); if (!o || o.status !== 'ready') return false; o.runner = runner; setStatus(o, o.bay ? 'outToCar' : 'atCounter'); return true; },
    deliver(id) {
      const o = orders.get(id); if (!o || o.status === 'delivered' || o.status === 'cancelled') return false;
      if (o.payDue) { o.paid = true; o.payDue = false; }
      setStatus(o, 'delivered'); return true;
    },
    tick(dt) {
      now += dt;
      for (const o of orders.values()) {
        const age = now - o.statusAt;
        switch (o.status) {
          case 'paid': if (age >= T.paidToReceived) setStatus(o, 'received'); break;
          case 'received': if (age >= T.receivedToPreparing) setStatus(o, 'preparing'); break;
          case 'preparing': if (now >= o.etaAt - T.readyToHandover * 0.5 || !o.lines.some(l => l.kind !== 'fuel')) setStatus(o, 'ready'); break;
          case 'ready': if (age >= T.readyToHandover && !(opts.externalDelivery && opts.externalDelivery() && o.bay)) setStatus(o, o.bay ? 'outToCar' : 'atCounter');
            else if (age >= T.runnerTimeout) setStatus(o, o.bay ? 'outToCar' : 'atCounter'); break;
          case 'outToCar': {
            const ext = opts.externalDelivery && opts.externalDelivery() && o.runner;
            if ((!ext && age >= (o.walkTime || T.walkFallback)) || age >= T.runnerTimeout) book.deliver(o.id);
            break;
          }
          case 'atCounter': if (age >= T.counterCollect) book.deliver(o.id); break;
          default: break;
        }
      }
    },
    get now() { return now; },
    get(id) { return orders.get(id) || null; },
    byNumber(n) { return [...orders.values()].find(o => o.number === n) || null; },
    list(filter) { const a = [...orders.values()]; return filter ? a.filter(filter) : a; },
    progress(o) {
      const order = ['created', 'paid', 'received', 'preparing', 'ready', o.bay ? 'outToCar' : 'atCounter', 'delivered'];
      const i = Math.max(0, order.indexOf(o.status));
      return i / (order.length - 1);
    },
    stats() {
      const all = [...orders.values()].filter(o => o.status !== 'cancelled');
      const byChannel = Object.fromEntries(CHANNELS.map(c => [c, all.filter(o => o.channel === c).length]));
      const done = all.filter(o => o.status === 'delivered');
      const waits = done.map(o => o.history.at(-1).t - o.createdAt).sort((a, b) => a - b);
      return {
        total: all.length, open: all.length - done.length, delivered: done.length, toCar: done.filter(o => o.bay).length,
        byChannel, revenue: all.reduce((s, o) => s + o.total, 0), medianWait: waits.length ? Math.round(waits[waits.length >> 1]) : 0,
        simulated: true,
      };
    },
  };
  return book;
}

/* digital receipt text for an order (lines, offer, totals) */
export function receiptLines(o, lang = 'en') {
  const out = [`PSO Hyderabad Flagship · ${o.number}`];
  for (const l of o.lines) out.push(`${describeLine(l, lang)}  PKR ${fmt(linePrice(l))}`);
  if (o.offer) out.push(`Offer: ${o.offer.title}  −PKR ${fmt(o.discount)}`);
  out.push(`Total PKR ${fmt(o.total)} · ${PAY[o.pay].en}${o.payDue ? ' (due)' : ''} · SIMULATED`);
  return out;
}
