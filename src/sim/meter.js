/* METER MODEL — pure, paisa-exact. The dispenser meters in whole millilitres;
   the rate is held in whole paisa per litre. Every amount anywhere in the game
   (TFT, seven-segment backup, receipt, mini-task) comes from amountPaisa(), so
   display, receipt and the price board always agree to the paisa:

     amount (PKR) = round(litres × rate × 100) / 100      (litres at mL precision)

   No DOM, no THREE. */

export const toPaisa = (rupees) => Math.round(rupees * 100);

/* integer maths: ml × paisa/L / 1000, rounded half-up */
/* volume is metered to the microlitre (ml may carry 3 decimals), so every
   preset amount is reachable exactly: 1 µL at PKR 400/L is 0.04 paisa */
export const ul = (ml) => Math.round(ml * 1000);
export function amountPaisa(ml, ratePaisa) {
  return Math.floor((ul(ml) * ratePaisa + 500000) / 1000000);
}

/* the smallest volume (mL) whose amount reaches the preset amount — the
   dispenser stops there, so the final amount equals the preset exactly */
export function mlForAmount(presetPaisa, ratePaisa) {
  let u = Math.ceil(presetPaisa * 1e6 / ratePaisa) - 600;
  if (u < 0) u = 0;
  while (amountPaisa(u / 1000, ratePaisa) < presetPaisa) u++;
  return u / 1000;
}

export function fmtPKR(paisa) {
  const neg = paisa < 0; paisa = Math.abs(paisa);
  const r = Math.floor(paisa / 100), p = paisa % 100;
  return (neg ? '-' : '') + r.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + String(p).padStart(2, '0');
}
/* litres shown with 2 decimals, truncated like a real register (never shows more than delivered) */
export function fmtLitres(ml) { const cl = Math.floor(ul(ml) / 10000); return Math.floor(cl / 100) + '.' + String(cl % 100).padStart(2, '0'); }
export function fmtRate(ratePaisa) { return fmtPKR(ratePaisa).replace(/,/g, ''); }

/* full reading object used by displays and receipts */
export function reading(ml, ratePaisa) {
  ml = Math.max(0, ul(ml) / 1000);
  const a = amountPaisa(ml, ratePaisa);
  return { ml, litres: ml / 1000, amountPaisa: a, amount: a / 100, ratePaisa, rate: ratePaisa / 100,
    text: { amount: fmtPKR(a), litres: fmtLitres(ml), rate: fmtRate(ratePaisa) } };
}

/* the check the "Receipt check" mini-task and the tests perform */
export function consistent(ml, ratePaisa, shownAmount) {
  return amountPaisa(ml, ratePaisa) === Math.round(shownAmount * 100);
}
