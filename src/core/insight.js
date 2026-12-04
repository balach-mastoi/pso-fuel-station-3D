/* Capstone Insight registry: features register a card id at a world position.
   The exhibit layer renders the card (key I) and the floating "i" markers. */
export function createInsight() {
  const spots = [];
  return {
    spots,
    /* { id: cardId, x, y, z, radius=8 } — cardId must exist in src/exhibit/cards.js */
    add(spot) { spots.push({ radius: 8, y: 2.5, ...spot }); },
    nearest(x, z) { let b = null, bd = Infinity; for (const s of spots) { const d = Math.hypot(s.x - x, s.z - z); if (d < s.radius && d < bd) { bd = d; b = s; } } return b; },
  };
}
