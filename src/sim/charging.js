/* EV charging session model (pure). SIMULATED.
   Power = min(charger kW, vehicle max kW) × taper(SoC). Constant power to
   ~80 % SoC (DC) / ~95 % (AC), then a linear taper to ~12 % of peak at 100 %
   — the familiar "fast to 80, slow after" curve. Tariffs are illustrative. */

export const TARIFF = { dc: 79, ac: 56 };               // PKR / kWh — SIMULATED
export const CHARGERS = {
  dc: { kw: 60, kind: 'dc', knee: 0.8 },
  dc120: { kw: 120, kind: 'dc', knee: 0.8 },
  ac: { kw: 7.4, kind: 'ac', knee: 0.95 },
  scooty: { kw: 1.2, kind: 'ac', knee: 0.9 },
};
export const VEHICLES = {
  hatch:  { name: 'city hatchback', kWh: 40, maxDc: 50, maxAc: 7.4 },
  sedan:  { name: 'sedan', kWh: 60, maxDc: 100, maxAc: 11 },
  suv:    { name: 'SUV', kWh: 80, maxDc: 120, maxAc: 11 },
  scooty: { name: 'e-scooty', kWh: 2.0, maxDc: 0, maxAc: 1.2 },
};

export function taper(soc, knee = 0.8, floor = 0.12) {
  if (soc <= knee) return 1;
  const f = Math.min(1, (soc - knee) / (1 - knee));
  return 1 - (1 - floor) * f;
}
export function powerKw(charger, veh, soc) {
  const peak = Math.min(charger.kw, charger.kind === 'dc' ? veh.maxDc || veh.maxAc : veh.maxAc);
  const ramp = soc < 0.05 ? 0.6 + soc * 8 : 1;               // short ramp-up at very low SoC
  return peak * taper(soc, charger.knee) * ramp;
}

export function createSession({ charger = CHARGERS.dc, vehicle = VEHICLES.sedan, soc0 = 0.2, target = 0.8, tariff } = {}) {
  const rate = tariff ?? (charger.kind === 'dc' ? TARIFF.dc : TARIFF.ac);
  const S = {
    charger, vehicle, soc: soc0, soc0, target, kWh: 0, secs: 0, done: false, rate,
    get kw() { return S.done ? 0 : powerKw(charger, vehicle, S.soc); },
    get pkr() { return S.kWh * rate; },
    step(dt) {
      if (S.done) return S;
      let left = dt;
      while (left > 0) {
        const h = Math.min(left, 5);                          // integrate in ≤5 s steps
        const e = powerKw(charger, vehicle, S.soc) * h / 3600 * 0.93;  // 93 % charging efficiency into the pack
        S.soc = Math.min(1, S.soc + e / vehicle.kWh);
        S.kWh += e / 0.93; S.secs += h; left -= h;
        if (S.soc >= S.target) { S.soc = S.target; S.done = true; break; }
      }
      return S;
    },
    /* minutes to target, by integrating the curve from the current SoC */
    minutesLeft() { return S.done ? 0 : timeTo(charger, vehicle, S.soc, S.target) / 60; },
  };
  return S;
}

/* seconds to charge from a to b */
export function timeTo(charger, veh, a, b) {
  let s = a, t = 0;
  while (s < b - 1e-6 && t < 72 * 3600) {
    const p = powerKw(charger, veh, s); const ds = Math.max(1e-5, p * 10 / 3600 * 0.93 / veh.kWh);
    s += ds; t += 10;
  }
  return t;
}
