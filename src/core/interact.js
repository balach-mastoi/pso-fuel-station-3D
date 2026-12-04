/* Interaction registry. Anything usable registers here; the player system
   finds the best candidate (in range, roughly in view) and shows its prompt
   near the crosshair: "E — Lift nozzle". */
export function createInteract() {
  const items = new Set();
  return {
    items,
    /* spec: { id, pos:{x,y,z} | getPos(), radius=2.2, label: string|()=>string, key:'E',
               enabled?: ()=>bool, onUse(ctx), modes?: ['walk','drive'] , insight?: cardId } */
    add(spec) { const it = { radius: 2.2, key: 'E', modes: ['walk'], ...spec }; items.add(it); return () => items.delete(it); },
    remove(it) { items.delete(it); },
    find(px, py, pz, fx, fz, mode = 'walk') {
      let best = null, bestScore = Infinity;
      for (const it of items) {
        if (it.modes && !it.modes.includes(mode)) continue;
        if (it.enabled && !it.enabled()) continue;
        const p = it.getPos ? it.getPos() : it.pos;
        const dx = p.x - px, dz = p.z - pz, dy = (p.y ?? py) - py;
        const d = Math.hypot(dx, dz);
        if (d > it.radius || Math.abs(dy) > 2.5) continue;
        const facing = d < 0.6 ? 1 : (dx * fx + dz * fz) / d;
        if (facing < 0.35) continue;
        const score = d * (1.6 - facing);
        if (score < bestScore) { bestScore = score; best = it; }
      }
      return best;
    },
  };
}
