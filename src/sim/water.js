/* Rainwater harvesting + wash-water recycling model (pure). SIMULATED.

   Honest assumptions for Hyderabad, Sindh (documented in docs/SIM_MODELS.md):
   - Annual rainfall ≈ 170 mm (range 150–200), mostly in a few July–August
     monsoon events; many months have none. So rain is a small, lumpy source.
   - Clean catchment only: building roof (≈1 340 m²) + main canopy roof
     (≈1 800 m²). Forecourt run-off goes to the oil–water interceptor, never
     to harvesting (§3.4). Run-off coefficient 0.8 (metal/membrane roofs).
   - First-flush diverter discards the first 2 mm of each rain event.
   - Storage tank 30 m³.
   - AutoWash: ~150 L per car (tunnel with high-pressure jets); the reclaim
     plant (settling tanks, oil separator, filtration) recycles ≈ 70 % of it.
     Fresh make-up comes from the rain tank first, then the mains.
   So most of the fresh water saved comes from recycling, not from rain. */

export const HYD = { annualRainMm: 170, catchmentM2: 1340 + 1800, runoff: 0.8, firstFlushMm: 2, tankL: 30000, washL: 150, reclaim: 0.70, washesPerDay: 60 };

/* rain intensity 0..1 (weather.rain) → mm per hour (heavy monsoon ≈ 25 mm/h) */
export function rainMmPerHour(intensity) { const i = Math.max(0, Math.min(1, intensity || 0)); return i * i * 25 + (i > 0.02 ? i * 2 : 0); }

export function createWater(opt = {}) {
  const P = { ...HYD, ...opt };
  const S = {
    P,
    tank: opt.tank0 ?? P.tankL * 0.35,     // litres in storage
    event: 0,                             // mm fallen in the current event (for the first flush)
    dry: 0,                               // hours since rain stopped
    day: { harvested: 0, diverted: 0, overflow: 0, washes: 0, washUsed: 0, reused: 0, fromTank: 0, fromMains: 0 },
    /* advance dtH hours with rain intensity 0..1 */
    step(dtH, rain) {
      const mm = rainMmPerHour(rain) * dtH;
      if (mm > 0) {
        S.dry = 0;
        let eff = mm;
        if (S.event < P.firstFlushMm) { const div = Math.min(eff, P.firstFlushMm - S.event); eff -= div; S.day.diverted += div * P.catchmentM2 * P.runoff; }
        S.event += mm;
        const litres = eff * P.catchmentM2 * P.runoff;     // 1 mm on 1 m² = 1 L
        const room = P.tankL - S.tank, inL = Math.min(room, litres);
        S.tank += inL; S.day.harvested += inL; S.day.overflow += litres - inL;
      } else {
        S.dry += dtH; if (S.dry > 6) S.event = 0;          // a new event after 6 dry hours
      }
      return S;
    },
    /* one car washed: `litres` total; reclaimed share is recycled, rest is fresh make-up */
    wash(litres = P.washL, reclaimed = litres * P.reclaim) {
      const fresh = Math.max(0, litres - reclaimed);
      const fromTank = Math.min(S.tank, fresh); S.tank -= fromTank;
      S.day.washes++; S.day.washUsed += litres; S.day.reused += reclaimed; S.day.fromTank += fromTank; S.day.fromMains += fresh - fromTank;
      return { fresh, fromTank, fromMains: fresh - fromTank };
    },
    level() { return S.tank / P.tankL; },
    /* % of wash water that did NOT come from the mains */
    pctSaved() { return S.day.washUsed > 0 ? (S.day.washUsed - S.day.fromMains) / S.day.washUsed * 100 : 0; },
    /* share of the saving credited to recycling vs rain */
    savingSplit() { const sv = S.day.reused + S.day.fromTank; return sv > 0 ? { recycling: S.day.reused / sv, rain: S.day.fromTank / sv } : { recycling: 0, rain: 0 }; },
    newDay() { S.day = { harvested: 0, diverted: 0, overflow: 0, washes: 0, washUsed: 0, reused: 0, fromTank: 0, fromMains: 0 }; },
  };
  return S;
}

/* long-run yearly estimate (litres) */
export function annualEstimate(P = HYD) {
  const harvest = Math.max(0, P.annualRainMm - 12 * P.firstFlushMm) * P.catchmentM2 * P.runoff; // ~12 events/yr
  const washUse = P.washL * P.washesPerDay * 365;
  const recycled = washUse * P.reclaim;
  const rainUsed = Math.min(harvest, washUse - recycled);
  return { harvest, washUse, recycled, rainUsed, pctSaved: (recycled + rainUsed) / washUse * 100, rainShareOfSaving: rainUsed / (recycled + rainUsed) };
}
