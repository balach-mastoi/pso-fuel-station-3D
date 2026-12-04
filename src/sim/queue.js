/* FORECOURT LANE QUEUES — pure (no THREE, no DOM), tested in test/queue.test.js.

   Every fuelling lane is a one-way stub with ordered slots, front first:
     [ pumpFront, pumpRear, wait1, wait2, ... ]
   A car can only reach a slot if every slot between its current position and
   that slot is free (no overtaking inside a lane). Cars being served are
   pinned; waiting cars "creep" forward to the most-forward reachable free slot.

   createLaneQueue({ id, slots:[{id, s, pump}] })  s = distance along the lane
   join(carId)        → slot index assigned (rearmost free behind the last car) or -1 if full
   leave(carId)       → frees the car's slot
   target(carId)      → slot the car should drive to now (creeping)
   arrived(carId)     → mark car parked at its target slot
   pin/unpin(carId)   → while served the car does not move
   load()             → occupied slot count; free() → free slots count
   chooseLane(lanes, opts) picks the lane with the lowest expected wait. */

export function createLaneQueue({ id, slots, kind = 'car' }) {
  const S = slots.map((s, i) => ({ ...s, i, car: null }));
  const cars = new Map();   // carId -> { slot, target, pinned, joinedAt }
  const Q = {
    id, kind, slots: S, cars,
    get length() { return cars.size; },
    load() { return S.filter(s => s.car != null).length; },
    free() { return S.length - Q.load(); },
    /* index of the rearmost occupied slot (or -1) */
    rearmost() { let r = -1; for (const s of S) if (s.car != null) r = s.i; return r; },
    canJoin() { return Q.rearmost() < S.length - 1; },
    join(carId, t = 0) {
      if (cars.has(carId)) return cars.get(carId).slot;
      const r = Q.rearmost();
      const i = r + 1;
      if (i >= S.length) return -1;
      S[i].car = carId;
      cars.set(carId, { slot: i, pinned: false, parked: false, joinedAt: t });
      Q.creep();
      return cars.get(carId).slot;
    },
    leave(carId) {
      const c = cars.get(carId); if (!c) return false;
      if (S[c.slot].car === carId) S[c.slot].car = null;
      cars.delete(carId);
      Q.creep();
      return true;
    },
    /* move unpinned cars forward through free, unobstructed slots (front first) */
    creep() {
      for (const s of S) {
        if (s.car == null) continue;
        const c = cars.get(s.car); if (!c || c.pinned) continue;
        let j = s.i;
        while (j - 1 >= 0 && S[j - 1].car == null) j--;
        if (j !== s.i) { S[j].car = s.car; s.car = null; c.slot = j; c.parked = false; }
      }
    },
    slotOf(carId) { const c = cars.get(carId); return c ? S[c.slot] : null; },
    target(carId) { return Q.slotOf(carId); },
    arrived(carId) { const c = cars.get(carId); if (c) c.parked = true; return c ? S[c.slot] : null; },
    atPump(carId) { const s = Q.slotOf(carId); const c = cars.get(carId); return !!(s && s.pump && c && c.parked); },
    pin(carId) { const c = cars.get(carId); if (c) c.pinned = true; },
    unpin(carId) { const c = cars.get(carId); if (c) c.pinned = false; },
    /* a car may leave its pump only if all slots in front of it are free */
    pathClear(carId) { const c = cars.get(carId); if (!c) return true; for (let i = 0; i < c.slot; i++) if (S[i].car != null) return false; return true; },
    /* cars ahead (front-side) of this car */
    ahead(carId) { const c = cars.get(carId); if (!c) return 0; let n = 0; for (let i = 0; i < c.slot; i++) if (S[i].car != null) n++; return n; },
    /* externally occupied pump (e.g. the player parked there) */
    block(slotIndex, who = 'external') { if (S[slotIndex] && S[slotIndex].car == null) { S[slotIndex].car = who; return true; } return false; },
    unblock(slotIndex, who = 'external') { if (S[slotIndex] && S[slotIndex].car === who) { S[slotIndex].car = null; Q.creep(); return true; } return false; },
  };
  return Q;
}

/* expected wait in seconds given a mean service time per car and pumps per lane */
export function expectedWait(q, serviceS = 130) {
  const pumps = q.slots.filter(s => s.pump).length || 1;
  const n = q.load();
  return Math.max(0, (n - pumps + 1)) * serviceS / pumps;
}

/* Lane choice: lowest expected wait; ties broken by distance (opts.prefer
   list order) then by a random number from the caller's seeded rng. */
export function chooseLane(lanes, { serviceS = 130, rng = Math.random, prefer = null } = {}) {
  let best = null, bestScore = Infinity;
  for (const q of lanes) {
    if (!q.canJoin()) continue;
    let score = expectedWait(q, serviceS) + q.load() * 4 + rng() * 6;
    if (prefer && prefer.includes(q.id)) score -= 8;
    if (score < bestScore) { bestScore = score; best = q; }
  }
  return best;
}

/* Engine-off rule (realistic in Pakistan's heat and fuel prices): a waiting
   driver switches off when the expected wait exceeds the threshold. */
export function engineOff(waitS, threshold = 45) { return waitS > threshold; }

/* Spacing of a stopped queue: bumper gap grows slightly with vehicle size. */
export function queueGap(lenAhead = 4.2) { return 1.0 + 0.08 * lenAhead; }
