/* PLATE & CUSTOMER RECOGNITION (WS4.2, §1 rule 6) — pure, no DOM, no THREE.
   - Every plate is INVENTED in a Sindh-like format (three letters, dash, four
     digits, e.g. HRA-4821). Prefixes are chosen so they do not mirror a real
     registration series list; nothing here encodes a real plate.
   - A personalised greeting is produced ONLY for simulated customers who opted
     in through the PSO app or a Fuelink card. Opted-out profiles never store a
     name at all, and every read/message path re-checks optedIn, so a name can
     not leak (tested in test/recognition.test.js).
   - First names come from a curated list of very common, non-identifying
     Pakistani first names (C1 review list). No surnames, no faces.
   - A read takes 0.4–0.9 s (simulated ANPR latency) with a confidence 0.90–0.995. */

export const PLATE_PREFIXES = ['HRA', 'HRB', 'HRD', 'HRK', 'HRQ', 'BHR', 'BKT', 'QSM', 'LTF', 'TDA', 'JMS', 'KTR'];
export const MOTO_PREFIXES = ['HMA', 'HMC', 'HMQ'];
export const FIRST_NAMES = [
  ['Sana', 'ثنا'], ['Ahmed', 'احمد'], ['Ali', 'علی'], ['Ayesha', 'عائشہ'], ['Fatima', 'فاطمہ'], ['Bilal', 'بلال'],
  ['Hina', 'حنا'], ['Usman', 'عثمان'], ['Zainab', 'زینب'], ['Imran', 'عمران'], ['Sara', 'سارہ'], ['Kamran', 'کامران'],
  ['Nadia', 'نادیہ'], ['Faraz', 'فراز'], ['Rabia', 'رابعہ'], ['Hamza', 'حمزہ'], ['Mehwish', 'مہوش'], ['Asad', 'اسد'],
  ['Saima', 'صائمہ'], ['Danish', 'دانش'],
];
export const VEHICLE_TYPES = ['hatchback', 'sedan', 'suv', 'pickup', 'motorcycle', 'rickshaw', 'van', 'ev'];
export const COLOURS = ['white', 'silver', 'black', 'grey', 'red', 'maroon', 'blue', 'green', 'beige'];
export const FAVOURITES = [
  { id: 'karak', en: 'karak chai', ur: 'کڑک چائے' }, { id: 'doodhpatti', en: 'doodh patti', ur: 'دودھ پتی' },
  { id: 'parathaRoll', en: 'paratha roll', ur: 'پراٹھا رول' }, { id: 'cappuccino', en: 'cappuccino', ur: 'کیپوچینو' },
  { id: 'samosa', en: 'samosa pack', ur: 'سموسے' }, { id: 'lassi', en: 'sweet lassi', ur: 'میٹھی لسی' },
];
export const STATION = {
  en: 'PSO Hyderabad Flagship', ur: 'پی ایس او حیدرآباد فلیگ شپ', sd: 'پي ايس او حيدرآباد فليگ شپ اسٽيشن',
};
export const PRIVACY = { en: 'Plate recognition in use · data kept 24 h · opt out in the app', ur: 'نمبر پلیٹ کی شناخت جاری · ڈیٹا ۲۴ گھنٹے · ایپ میں آپٹ آؤٹ کریں' };
export const READ_TIME = { min: 0.4, max: 0.9 };
export const ROAD_SAFETY = [
  { en: 'Seat belts on, every seat — drive safe.', ur: 'ہر سیٹ پر سیٹ بیلٹ — محفوظ سفر' },
  { en: 'Helmet on, strap fastened — ride safe.', ur: 'ہیلمٹ پہنیں، اسٹریپ باندھیں' },
  { en: 'Give way to pedestrians at the exit.', ur: 'باہر نکلتے ہوئے پیدل چلنے والوں کو راستہ دیں' },
];

/* tiny seeded generator (mulberry32) so the module is deterministic standalone */
export function seeded(seed = 7) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];

export function makePlate(r, type = 'sedan') {
  const pre = type === 'motorcycle' ? pick(r, MOTO_PREFIXES) : pick(r, PLATE_PREFIXES);
  return `${pre}-${String(1000 + Math.floor(r() * 9000)).padStart(4, '0')}`;
}
export const PLATE_RE = /^[A-Z]{3}-\d{4}$/;
export function isInventedPlate(p) { return PLATE_RE.test(p) && (PLATE_PREFIXES.includes(p.slice(0, 3)) || MOTO_PREFIXES.includes(p.slice(0, 3))); }

/* registry of simulated customers; ~optInRate of them opted in */
export function createRegistry({ rng = seeded(41), count = 60, optInRate = 0.45, hoursNow = 0 } = {}) {
  const byPlate = new Map();
  const r = rng;
  function addProfile(spec = {}) {
    const type = spec.type || pick(r, VEHICLE_TYPES);
    let plate = spec.plate || makePlate(r, type);
    while (!spec.plate && byPlate.has(plate)) plate = makePlate(r, type);
    const optedIn = spec.optedIn ?? (r() < optInRate);
    const p = { plate, type, colour: spec.colour || pick(r, COLOURS), optedIn };
    if (optedIn) {
      const [en, ur] = spec.name ? [spec.name, spec.nameUr || spec.name] : pick(r, FIRST_NAMES);
      const fav = spec.favourite ? FAVOURITES.find(f => f.id === spec.favourite) || FAVOURITES[0] : pick(r, FAVOURITES);
      Object.assign(p, {
        name: en, nameUr: ur, visits: spec.visits ?? 2 + Math.floor(r() * 60), favourite: fav,
        points: spec.points ?? Math.round(100 + r() * 2400), lastServiceDays: spec.lastServiceDays ?? Math.floor(r() * 200),
        complaint: spec.complaint !== undefined ? spec.complaint : (r() < 0.12 ? { id: 'C-' + (2000 + Math.floor(r() * 900)), status: r() < 0.5 ? 'open' : 'answered', openedHrsAgo: +(r() * 20).toFixed(1) } : null),
        prefersShaheen: spec.prefersShaheen ?? false, isPlayer: !!spec.isPlayer, pso_oil: spec.pso_oil ?? r() < 0.43,
      });
    }
    byPlate.set(plate, p);
    return p;
  }
  for (let i = 0; i < count; i++) addProfile();
  return {
    byPlate, addProfile,
    get(plate) { return byPlate.get(plate) || null; },
    optOut(plate) { const p = byPlate.get(plate); if (!p) return; byPlate.set(plate, { plate: p.plate, type: p.type, colour: p.colour, optedIn: false }); },
    sample(optedIn, rr = r) { const a = [...byPlate.values()].filter(p => p.optedIn === optedIn && !p.isPlayer); return a.length ? pick(rr, a) : null; },
    hoursNow,
  };
}

/* one plate read. vehicle: { id, plate?, type?, colour?, isPlayer? } */
export function readPlate(registry, vehicle = {}, gate = 'in', { rng = seeded(3), playerName = 'Guest' } = {}) {
  let prof = vehicle.plate ? registry.get(vehicle.plate) : null;
  if (!prof && vehicle.isPlayer) prof = registry.addProfile({ plate: vehicle.plate, type: vehicle.type || 'sedan', colour: vehicle.colour, optedIn: true, name: playerName || 'Guest', visits: 1, points: 250, lastServiceDays: 120, complaint: null, isPlayer: true, favourite: 'karak' });
  if (prof && prof.isPlayer && prof.optedIn) { prof.name = playerName || 'Guest'; prof.nameUr = prof.name; }
  if (!prof) prof = registry.addProfile({ plate: vehicle.plate, type: vehicle.type, colour: vehicle.colour, optedIn: vehicle.optedIn, name: vehicle.optedIn ? vehicle.name : undefined });
  const base = {
    vehicleId: vehicle.id ?? null, plate: prof.plate, type: vehicle.type || prof.type, colour: vehicle.colour || prof.colour, gate,
    readTime: +(READ_TIME.min + rng() * (READ_TIME.max - READ_TIME.min)).toFixed(2),
    confidence: +(0.9 + rng() * 0.095).toFixed(3), optedIn: !!prof.optedIn,
  };
  if (!prof.optedIn) return base;               // never add personal fields for opted-out
  return { ...base, name: prof.name, nameUr: prof.nameUr, visits: prof.visits, favourite: prof.favourite.en, favouriteUr: prof.favourite.ur, favouriteId: prof.favourite.id,
    points: prof.points, lastServiceDays: prof.lastServiceDays, serviceDue: prof.lastServiceDays > 90, complaint: prof.complaint ? { ...prof.complaint } : null,
    prefersShaheen: prof.prefersShaheen, isPlayer: prof.isPlayer, psoOil: prof.pso_oil };
}

/* lane recommendation from forecourt laneStatus {1:'free'|'busy',...,M,S} */
export function recommendLane(read, laneStatus = {}) {
  if (read.type === 'motorcycle') return { id: 'M', en: 'the motorcycle lane', ur: 'موٹر سائیکل لین', free: laneStatus.M !== 'busy' };
  if (read.type === 'ev') return { id: 'EV', en: 'the EV Hub', ur: 'ای وی ہب', free: true };
  if (read.optedIn && read.prefersShaheen) return { id: 'S', en: 'PSO Shaheen', ur: 'پی ایس او شاہین', free: laneStatus.S !== 'busy' };
  for (const n of [2, 3, 4, 1]) if ((laneStatus[n] ?? 'free') === 'free') return { id: n, en: `Lane ${n}`, ur: `لین ${n}`, free: true };
  return { id: 3, en: 'Lane 3', ur: 'لین 3', free: false };
}

/* capstone-driven offer (stats = capstone.stats; numbers only from there) */
export function chooseOffer(read, stats = {}) {
  const s = (k) => stats[k]?.value;
  if (read.optedIn && read.serviceDue && read.type !== 'motorcycle') {
    return { kind: 'carient', en: `Oil change due — Fuel + Carient bundle today`, ur: 'تیل بدلنے کا وقت — فیول + کیریئنٹ پیکج', statKey: 'competitorOil', stat: s('competitorOil') };
  }
  if (read.type === 'motorcycle') return { kind: 'helmet', en: 'Free helmet-visor clean at the motorcycle island', ur: 'ہیلمٹ وائزر کی مفت صفائی', statKey: 'vehMotorcycle', stat: s('vehMotorcycle') };
  if (read.optedIn) return { kind: 'chai', en: `Your ${read.favourite} delivered to your window`, ur: `آپ کی ${read.favouriteUr} کھڑکی پر`, statKey: 'noLeaveVehicle', stat: s('noLeaveVehicle') };
  return { kind: 'qr', en: 'Scan the QR on your island for today\'s pump offer', ur: 'آج کی آفر کے لیے آئی لینڈ پر کیو آر اسکین کریں', statKey: 'digitalQR', stat: s('digitalQR') };
}

const fmt = (n) => Math.round(n).toLocaleString('en-US');

/* entry (welcome) screen content */
export function entryMessage(read, env = {}) {
  const lane = recommendLane(read, env.laneStatus || {});
  const offer = chooseOffer(read, env.stats || {});
  const laneTxt = lane.free ? `${lane.en} is free — no wait.` : `${lane.en} — short queue, about a minute.`;
  if (read.optedIn) {
    const back = read.visits > 1 ? 'Welcome back to' : 'Welcome to';
    const en = [`Assalam-o-Alaikum, ${read.name}!`, `${back} ${STATION.en}.`, laneTxt,
      `Your usual ${read.favourite} can be ready at your window.`, `${fmt(read.points)} Fuelink points.`];
    if (read.complaint && read.complaint.status === 'open') en.push(`Your ticket ${read.complaint.id} is being handled.`);
    const ur = [`السلام علیکم، ${read.nameUr}!`, `${STATION.ur} میں ${read.visits > 1 ? 'دوبارہ ' : ''}خوش آمدید`,
      lane.free ? `${lane.ur} خالی ہے — کوئی انتظار نہیں` : `${lane.ur} — مختصر قطار`, `آپ کی ${read.favouriteUr} کھڑکی پر تیار ہو سکتی ہے`];
    return { kind: 'personal', gate: 'in', name: read.name, lane: lane.id, en, ur, sd: STATION.sd, offer, privacy: PRIVACY };
  }
  const en = [`Welcome to PSO — ${lane.free ? `${lane.en} is free.` : `${lane.en}, short queue.`}`, 'Order from your car with the PSO app.'];
  const ur = ['پی ایس او میں خوش آمدید', lane.free ? `${lane.ur} خالی ہے` : `${lane.ur} — مختصر قطار`, 'پی ایس او ایپ سے گاڑی میں بیٹھے آرڈر کریں'];
  return { kind: 'generic', gate: 'in', name: null, lane: lane.id, en, ur, sd: STATION.sd, offer, privacy: PRIVACY };
}

/* exit (farewell) screen content. visit: {amount, litres, grade, points, helmet, forecast} */
export function exitMessage(read, visit = {}) {
  const safety = read.type === 'motorcycle' ? ROAD_SAFETY[1] : ROAD_SAFETY[0];
  const gradeName = { premier: 'Premier', hioctane: 'Hi-Octane', diesel: 'Diesel' }[visit.grade] || visit.grade || 'Premier';
  const bill = visit.amount ? `PKR ${fmt(visit.amount)} · ${(+visit.litres || 0).toFixed(1)} L ${gradeName}` : '';
  const forecast = visit.forecast || '';
  if (read.optedIn) {
    const pts = visit.points ?? Math.floor((visit.amount || 0) / 100);
    const en = [`Shukriya, ${read.name}!`, [bill, pts ? `+${pts} points` : ''].filter(Boolean).join(' · ')];
    if (visit.helmet) en.push('Your helmet\'s been cleaned — ride safe.');
    if (forecast) en.push(forecast);
    en.push('Rate today\'s visit: scan the QR or tap in the app.');
    let complaint = null;
    if (read.complaint) {
      complaint = { id: read.complaint.id, status: read.complaint.status, clock: Math.max(0, 24 - read.complaint.openedHrsAgo) };
      en.push(read.complaint.status === 'open' ? `Ticket ${read.complaint.id}: in progress · ${complaint.clock.toFixed(1)} h left on the 24 h clock` : `Ticket ${read.complaint.id}: answered — thank you for telling us.`);
    }
    const ur = [`شکریہ، ${read.nameUr}!`, 'اللہ حافظ — محفوظ سفر', safety.ur];
    return { kind: 'personal', gate: 'out', name: read.name, en: en.filter(Boolean), ur, safety, complaint, sd: STATION.sd, privacy: PRIVACY };
  }
  const en = ['Shukriya for visiting PSO!', bill, forecast, 'Rate today\'s visit: scan the QR.'].filter(Boolean);
  const ur = ['پی ایس او آنے کا شکریہ', 'اللہ حافظ — محفوظ سفر', safety.ur];
  return { kind: 'generic', gate: 'out', name: null, en, ur, safety, complaint: null, sd: STATION.sd, privacy: PRIVACY };
}

/* one read per vehicle per gate pass: dedupe window in seconds */
export function createReadGate(windowS = 25) {
  const last = new Map();
  return {
    shouldRead(vehicleKey, gate, t) {
      const k = vehicleKey + '|' + gate; const prev = last.get(k);
      if (prev != null && t - prev < windowS) return false;
      last.set(k, t); return true;
    },
  };
}
