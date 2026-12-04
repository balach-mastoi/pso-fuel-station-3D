/* LOYALTY (concept, SIMULATED) — pure. Points rules and tiers for the PSO app /
   Fuelink mock. Base rule: 1 point per PKR 100 of fuel, 2 points per PKR 100 in
   the VIBE café / Shop Stop (non-fuel retail is what the station wants to grow),
   multiplied by the tier. 100 points = PKR 50 of redemption value. */

export const TIERS = [
  { id: 'blue', en: 'Blue', ur: 'بلیو', min: 0, mult: 1, color: '#12509E' },
  { id: 'silver', en: 'Silver', ur: 'سلور', min: 1000, mult: 1.25, color: '#9aa4b1' },
  { id: 'gold', en: 'Gold', ur: 'گولڈ', min: 3000, mult: 1.5, color: '#d8b25a' },
  { id: 'platinum', en: 'Platinum', ur: 'پلاٹینم', min: 8000, mult: 2, color: '#e7ecf3' },
];
export const RULES = { fuelPer100: 1, shopPer100: 2, washBonus: 25, evPer10kWh: 5, feedbackBonus: 10, redeemValue: 0.5 };

/* tier from lifetime points (not the spendable balance) */
export function tierFor(lifetime) {
  let t = TIERS[0]; for (const x of TIERS) if (lifetime >= x.min) t = x; return t;
}
export function nextTier(lifetime) { return TIERS.find(x => x.min > lifetime) || null; }
export function pointsForFuel(amountPKR, lifetime = 0) { return Math.floor(Math.max(0, amountPKR) / 100 * RULES.fuelPer100 * tierFor(lifetime).mult); }
export function pointsForShop(amountPKR, lifetime = 0) { return Math.floor(Math.max(0, amountPKR) / 100 * RULES.shopPer100 * tierFor(lifetime).mult); }
export function redeemValuePKR(points) { return Math.floor(Math.max(0, points) * RULES.redeemValue); }

export function createWallet(balance = 0, lifetime = balance) {
  const history = [];
  const w = {
    get balance() { return balance; }, get lifetime() { return lifetime; },
    get tier() { return tierFor(lifetime); },
    earn(points, reason = '') { const p = Math.max(0, Math.floor(points)); balance += p; lifetime += p; history.push({ p, reason }); return p; },
    earnFuel(amount, reason = 'fuel') { return w.earn(pointsForFuel(amount, lifetime), reason); },
    earnShop(amount, reason = 'shop') { return w.earn(pointsForShop(amount, lifetime), reason); },
    redeem(points) { const p = Math.floor(points); if (p <= 0 || p > balance) return 0; balance -= p; history.push({ p: -p, reason: 'redeem' }); return redeemValuePKR(p); },
    history,
  };
  return w;
}
