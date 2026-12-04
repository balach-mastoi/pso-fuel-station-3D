/* CUSTOMER JOURNEY — pure state machine, planning and statistics (no THREE, no
   DOM). Tested in test/journey.test.js. The driving itself lives in
   src/traffic/; it calls advance() as the car reaches each step and the
   traffic module emits `journey:step {id, step}` on the bus.

   Canonical steps (every NPC customer passes all ten, in order):
     decide → recognise → lane → queue → pump → fuel → pay → extras → exit → merge
   'queue' is passed even with zero wait; 'extras' even when the customer has
   none (it is then a zero-length step); for EV customers 'pump' is the
   charging bay and 'fuel' the charging session.

   All rates below are SIMULATED model assumptions unless a capstone stat id is
   named; see docs/TRAFFIC_AND_PEOPLE.md (Simulation models). */

export const STEPS = ['decide', 'recognise', 'lane', 'queue', 'pump', 'fuel', 'pay', 'extras', 'exit', 'merge'];
export const STEP_LABEL = {
  decide: 'Decides to stop', recognise: 'Recognised at IN gantry', lane: 'Lane guidance', queue: 'Queue',
  pump: 'At the pump', fuel: 'Fuelling', pay: 'Payment & receipt', extras: 'Extras', exit: 'OUT gantry', merge: 'Merges into traffic',
};

/* Model constants (SIMULATED). Tuned so the median forecourt dwell
   (IN gantry → OUT gantry) of fuel-only car visits ≈ capstone forecourtSeconds (200 s). */
export const MODEL = {
  pumpMedianS: { car: 112, fast: 80, shaheen: 118, moto: 62, ev: 260 },   // engine off → drive away (excl. queue)
  pumpSigma: 0.28,               // log-normal spread
  greetS: 6, payS: { cash: 22, card: 26, raast: 16, fuelink: 12, digicash: 14, prepaid: 4 },
  driveInS: 34, driveOutS: 30,   // typical on-site driving (measured in the build)
  /* payment mix (SIMULATED; the capstone has no payment-share question) */
  payMix: [['cash', 0.46], ['card', 0.18], ['raast', 0.16], ['fuelink', 0.10], ['digicash', 0.10]],
};

/* the share inputs that come from the capstone survey (ctx.capstone.stats ids) */
export const CAPSTONE_INPUTS = ['vehCar', 'vehMotorcycle', 'vehRickshaw', 'female', 'digitalFastLane', 'digitalApp', 'wantCarWindow', 'storeEveryTrip', 'forecourtSeconds'];

const pct = (stats, id, dflt) => { const s = stats && stats[id]; return s && typeof s.value === 'number' ? s.value / 100 : dflt; };

/* weighted pick from [[value, weight], ...] */
export function weighted(list, r) {
  let tot = 0; for (const [, w] of list) tot += w;
  let x = r * tot;
  for (const [v, w] of list) { if ((x -= w) <= 0) return v; }
  return list[list.length - 1][0];
}

/* log-normal sample with the given median and sigma (uses two uniforms) */
export function lognormal(median, sigma, r1, r2) {
  const u = Math.max(1e-9, r1), v = r2;
  const g = Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185307 * v);
  return median * Math.exp(sigma * g);
}

/* Plan a customer: vehicle, purpose, lane kind, grade, preset, payment and
   extras. rng: () => [0,1). stats: ctx.capstone.stats (optional). force: partial
   overrides for "Show me" demos ({kind:'moto'} etc.). */
export function planCustomer(rng, stats = null, force = {}) {
  const pCar = pct(stats, 'vehCar', 0.63), pMoto = pct(stats, 'vehMotorcycle', 0.25), pRick = pct(stats, 'vehRickshaw', 0.07);
  const vclass = force.vclass || weighted([['car', pCar], ['moto', pMoto], ['rickshaw', pRick], ['commercial', Math.max(0.02, 1 - pCar - pMoto - pRick)]], rng());
  let vehicle;
  if (vclass === 'car') vehicle = weighted([['hatchback', 0.30], ['compactSedan', 0.24], ['midSedan', 0.16], ['suv', 0.12], ['minivan', 0.08], ['pickup', 0.07], ['ambulanceNo', 0]], rng());
  else if (vclass === 'moto') vehicle = weighted([['moto70', 0.62], ['moto125', 0.22], ['scooter', 0.10], ['escooty', 0.06]], rng());
  else if (vclass === 'rickshaw') vehicle = weighted([['rickshaw', 0.75], ['chingchi', 0.25]], rng());
  else vehicle = weighted([['coaster', 0.35], ['pickup', 0.4], ['waterTanker', 0.25]], rng());
  if (force.vehicle) vehicle = force.vehicle;

  /* driver gender: the survey sample was 61 % female (stat 'female'); on the
     road far fewer women drive, so the survey share is scaled down for
     drivers (SIMULATED assumption: car 0.35×, motorcycle 0.12× incl. e-scooty riders) */
  const female = pct(stats, 'female', 0.61);
  const isMoto = /moto|scoot/.test(vehicle);
  const pFemaleDriver = vehicle === 'escooty' ? 0.5 : isMoto ? female * 0.12 : vclass === 'car' ? female * 0.35 : 0.02;
  const gender = force.gender || (rng() < pFemaleDriver ? 'f' : 'm');

  let kind;
  if (force.kind) kind = force.kind;
  else if (vehicle === 'escooty' && rng() < 0.5) kind = 'ev';
  else if (isMoto) kind = 'moto';
  else if (vclass === 'car' && rng() < 0.05) kind = 'ev';
  else if (gender === 'f' && vclass === 'car' && rng() < 0.6) kind = 'shaheen';
  else if (vclass === 'car' && rng() < pct(stats, 'digitalFastLane', 0.219) * 0.6) kind = 'fast';
  else kind = 'car';
  if (kind === 'ev' && !force.vehicle && !isMoto) vehicle = weighted([['hatchback', 0.5], ['suv', 0.3], ['compactSedan', 0.2]], rng());

  const diesel = /pickup|coaster|waterTanker|bus|truck/.test(vehicle) && rng() < 0.8;
  const grade = diesel ? 'diesel' : (rng() < (vclass === 'car' ? 0.16 : 0.04) ? 'hioctane' : 'premier');
  let preset;
  if (isMoto || vclass === 'rickshaw') preset = { type: 'amount', value: weighted([[200, 0.2], [300, 0.25], [500, 0.35], [1000, 0.2]], rng()) };
  else preset = weighted([['full', 0.35], ['a1000', 0.15], ['a2000', 0.22], ['a3000', 0.13], ['l10', 0.15]], rng());
  if (typeof preset === 'string') preset = preset === 'full' ? null : preset[0] === 'a' ? { type: 'amount', value: +preset.slice(1) } : { type: 'litres', value: +preset.slice(1) };

  const pay = kind === 'fast' ? 'prepaid' : weighted(MODEL.payMix, rng());
  /* extras: car-window snack (capstone wantCarWindow 9 %), walk-in to the
     shop/café (storeEveryTrip 14 % + occasional washroom), AutoWash */
  let extra = 'none';
  const xr = rng();
  const pWin = pct(stats, 'wantCarWindow', 0.09), pWalk = pct(stats, 'storeEveryTrip', 0.14);
  if (kind === 'ev') extra = xr < 0.5 ? 'walkIn' : 'none';
  else if (!isMoto && xr < pWin) extra = 'carWindow';
  else if (xr < pWin + pWalk) extra = isMoto ? 'none' : 'walkIn';
  else if (!isMoto && vclass === 'car' && xr < pWin + pWalk + 0.05) extra = 'wash';
  if (force.extra) extra = force.extra;
  const channel = extra === 'carWindow' ? (rng() < pct(stats, 'digitalApp', 0.302) / (pct(stats, 'digitalApp', 0.302) + 0.3) ? 'app' : 'lane-kiosk') : null;
  const walkTo = extra === 'walkIn' ? weighted([['vibe', 0.45], ['shopStop', 0.35], ['washrooms', 0.2]], rng()) : null;
  const helmet = isMoto && rng() < 0.55;
  const median = MODEL.pumpMedianS[kind] || MODEL.pumpMedianS.car;
  const pumpS = Math.max(35, lognormal(median, MODEL.pumpSigma, rng(), rng()));
  const passengers = isMoto ? (rng() < 0.3 ? 1 : 0) : vclass === 'car' ? weighted([[0, 0.5], [1, 0.3], [2, 0.15], [3, 0.05]], rng()) : 0;
  return { vehicle, vclass, kind, gender, grade, preset, pay, extra, channel, walkTo, helmet, pumpS, passengers, fuelOnly: extra === 'none' && kind !== 'ev' };
}

/* the state machine */
export function createJourney(id, plan = {}, t0 = 0) {
  const J = {
    id, plan, step: null, index: -1, t0, tStep: t0, history: [], done: false,
    get next() { return STEPS[J.index + 1] || null; },
    /* move to `step`; it must be the next one. Returns true on success. */
    advance(step, t) {
      if (J.done) return false;
      if (step !== STEPS[J.index + 1]) return false;
      J.index++; J.step = step; J.tStep = t; J.history.push({ step, t });
      if (step === 'merge') J.done = true;
      return true;
    },
    /* advance through any missing steps up to `step` (used when a step has no
       physical duration, e.g. zero-length queue). */
    advanceTo(step, t) {
      const k = STEPS.indexOf(step); if (k < 0 || k <= J.index) return false;
      while (J.index < k) J.advance(STEPS[J.index + 1], t);
      return true;
    },
    elapsed(t) { return t - J.t0; },
    stepElapsed(t) { return t - J.tStep; },
    complete() { return J.done && J.history.length === STEPS.length; },
    timeOf(step) { const h = J.history.find(x => x.step === step); return h ? h.t : null; },
    /* forecourt dwell: IN gantry (recognise) → OUT gantry (exit) */
    dwell() { const a = J.timeOf('recognise'), b = J.timeOf('exit'); return a != null && b != null ? b - a : null; },
  };
  return J;
}

export function median(a) {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y); const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/* Aggregate statistics (all SIMULATED). now / t in simulated seconds. */
export function createJourneyStats() {
  const done = [];      // {kind, extra, dwell, fuelOnly, tExit, channel, vclass}
  const orders = [];    // {t, channel}
  const S = {
    done, started: 0, deliveries: 0, t0: null,
    start(t) { S.started++; if (S.t0 == null) S.t0 = t; },
    finish(j, t) {
      if (S.t0 == null) S.t0 = t;
      const p = j.plan || {};
      done.push({ kind: p.kind, extra: p.extra, vclass: p.vclass, dwell: j.dwell(), fuelOnly: !!p.fuelOnly, tExit: t, complete: j.complete() });
    },
    order(channel, t) { orders.push({ channel, t }); },
    delivered() { S.deliveries++; },
    summary(t, queues = {}) {
      const hours = Math.max(1 / 60, (t - (S.t0 ?? t)) / 3600);
      const window = done.filter(d => t - d.tExit <= 3600);
      const span = Math.min(hours, 1);
      const fuelOnly = done.filter(d => d.fuelOnly && d.vclass !== 'moto' && d.dwell != null).map(d => d.dwell);
      const allDwell = done.filter(d => d.dwell != null).map(d => d.dwell);
      const n = done.length || 1;
      const byChannel = {};
      for (const o of orders) byChannel[o.channel] = (byChannel[o.channel] || 0) + 1;
      for (const k in byChannel) byChannel[k] = +(byChannel[k] / hours).toFixed(1);
      return {
        simulated: true,
        completed: done.length, started: S.started,
        vehiclesPerHour: Math.round(window.length / span),
        medianDwell: Math.round(median(fuelOnly.length ? fuelOnly : allDwell)),
        medianDwellAll: Math.round(median(allDwell)),
        queuePerIsland: queues,
        ordersPerHour: byChannel,
        attachRate: +(done.filter(d => d.extra && d.extra !== 'none').length / n).toFixed(3),
        carWindowDeliveries: S.deliveries,
        fastLaneShare: +(done.filter(d => d.kind === 'fast').length / n).toFixed(3),
        shaheenUse: done.filter(d => d.kind === 'shaheen').length,
        evUse: done.filter(d => d.kind === 'ev').length,
        motoShare: +(done.filter(d => d.kind === 'moto').length / n).toFixed(3),
      };
    },
  };
  return S;
}

/* Arrival rate (customers per hour) by hour of day and weather — SIMULATED
   profile: morning office rush, a lull after lunch, the busy evening. */
export function arrivalsPerHour(hour, rain = 0, calm = false) {
  const h = ((hour % 24) + 24) % 24;
  const prof = [0.18, 0.12, 0.1, 0.1, 0.14, 0.3, 0.55, 0.85, 1.0, 0.9, 0.75, 0.7, 0.72, 0.66, 0.6, 0.66, 0.8, 0.95, 1.0, 0.96, 0.85, 0.7, 0.5, 0.3];
  const i = Math.floor(h), f = h - i;
  const base = prof[i] * (1 - f) + prof[(i + 1) % 24] * f;
  return 70 * base * (1 - 0.35 * Math.min(1, rain)) * (calm ? 0.5 : 1);
}

/* road density factor 0..1 for the dual carriageway */
export function roadDensity(hour, rain = 0, calm = false) {
  return Math.max(0.12, arrivalsPerHour(hour, 0, false) / 70) * (1 - 0.25 * Math.min(1, rain)) * (calm ? 0.5 : 1);
}
