/* SATIETY + TRUST MODEL (pure). Welfare rules (§1 rule 7):
   - only species-appropriate foods are accepted (ducks: grain or lettuce,
     never bread; horses, rabbits, guinea pigs, goats: carrot or hay; parrots:
     seed; deer: pellets; dogs: a dog treat);
   - an animal that is full refuses more, gently, with a note about overfeeding;
   - shy animals must trust the visitor before they come close;
   - petting never forces anything: a shy or tired animal can walk away. */

export const FOODS = {
  grain:   { name: 'Duck & bird grain', icon: '🌾' },
  lettuce: { name: 'Lettuce leaves', icon: '🥬' },
  carrot:  { name: 'Carrot', icon: '🥕' },
  hay:     { name: 'Hay', icon: '🌿' },
  seed:    { name: 'Parrot seed mix', icon: '🌻' },
  pellets: { name: 'Deer pellets', icon: '🟤' },
  treat:   { name: 'Dog treat', icon: '🦴' },
};

/* diet per feeding class; classes absent here are watch-only (keepers feed them) */
export const DIET = {
  duck: ['grain', 'lettuce'], swan: ['grain', 'lettuce'], peafowl: ['grain'],
  horse: ['carrot', 'hay'], rabbit: ['carrot', 'hay'], guineaPig: ['hay', 'carrot'], goat: ['hay', 'carrot'],
  parrot: ['seed'], deer: ['pellets'], dog: ['treat'],
};

/* why a food is wrong — specific notes where a common mistake exists */
const WRONG = {
  bread: 'Bread fills birds up without nourishing them and can make them ill — grain or lettuce is the kind choice.',
  chocolate: 'Chocolate is toxic to dogs and many animals.',
};

export const SATIETY_FULL = 0.85;
export const PORTION = { grain: 0.12, lettuce: 0.1, carrot: 0.14, hay: 0.12, seed: 0.1, pellets: 0.12, treat: 0.18 };

export function createFeeder(spec = {}) {
  return {
    feedClass: spec.feedClass || null,
    sat: spec.sat ?? 0.35,                     // 0 hungry .. 1 completely full
    trust: spec.trust ?? 0.5,                  // 0 wary .. 1 bonded
    needTrust: spec.needTrust ?? 0.2,          // trust needed to approach a hand
    hungerPerHour: spec.hungerPerHour ?? 0.25,
    fedToday: 0, maxPerVisit: spec.maxPerVisit ?? 4, sinceFed: 999,
  };
}

export function foodsFor(feedClass) { return DIET[feedClass] ? DIET[feedClass].slice() : []; }

/* time passes: digestion; dtSim in seconds of simulated time */
export function tick(F, dtSim) {
  F.sat = Math.max(0, F.sat - F.hungerPerHour * dtSim / 3600);
  F.sinceFed += dtSim;
  if (F.sinceFed > 1800) F.fedToday = 0;                 // the per-visit allowance resets after 30 min
  return F;
}

/* can this food be offered at all? */
export function check(F, food) {
  if (!F.feedClass || !DIET[F.feedClass]) return { ok: false, code: 'watch', reason: 'This animal is fed by the park keepers only — please just watch and enjoy.' };
  if (!DIET[F.feedClass].includes(food)) {
    const ok = DIET[F.feedClass].map(f => FOODS[f]?.name.toLowerCase() || f).join(' or ');
    return { ok: false, code: 'wrong-food', reason: (WRONG[food] ? WRONG[food] + ' ' : '') + `Offer ${ok} instead.` };
  }
  if (F.trust < F.needTrust) return { ok: false, code: 'shy', reason: 'Still a little shy — stand calmly and let them come to you.' };
  if (F.sat >= SATIETY_FULL || F.fedToday >= F.maxPerVisit) return { ok: false, code: 'full', reason: 'Already full! Overfeeding is unhealthy — let them rest and digest.' };
  return { ok: true, code: 'ok', reason: '' };
}

export function feed(F, food) {
  const c = check(F, food);
  if (!c.ok) { if (c.code === 'full') F.trust = Math.min(1, F.trust + 0.01); return c; }
  F.sat = Math.min(1, F.sat + (PORTION[food] || 0.1));
  F.fedToday++; F.sinceFed = 0;
  F.trust = Math.min(1, F.trust + 0.08);
  return { ok: true, code: 'ok', reason: '', sat: F.sat };
}

/* temperaments: 'affectionate' 'playful' 'calm' 'independent' 'shy' */
export const PET_RESPONSES = ['lean', 'wag', 'purr', 'nuzzle', 'earsBack', 'walkAway'];

/* petting response by temperament and trust; `strokes` = how long they have been stroked (s)
   `kind`: 'dog' | 'cat' | 'horse' | 'other' */
export function pet(F, temperament, kind = 'other', strokes = 1, roll = 0.5) {
  if (F.trust < 0.15 || (temperament === 'shy' && F.trust < 0.35)) {
    F.trust = Math.min(1, F.trust + 0.02);
    return roll < 0.5 ? 'earsBack' : 'walkAway';
  }
  if (temperament === 'independent' && strokes > 6) return 'walkAway';       // enough for now
  if (strokes > 14) return 'walkAway';
  F.trust = Math.min(1, F.trust + 0.04);
  if (kind === 'cat') return temperament === 'independent' && roll < 0.3 ? 'earsBack' : 'purr';
  if (kind === 'dog') return temperament === 'calm' ? 'lean' : 'wag';
  if (kind === 'horse') return 'nuzzle';
  return temperament === 'shy' ? 'earsBack' : 'lean';
}

/* approach willingness: how close an animal will come to a visitor holding food */
export function approachDistance(F) {
  if (F.trust < F.needTrust) return Infinity;
  return 0.6 + (1 - F.trust) * 1.4;
}
