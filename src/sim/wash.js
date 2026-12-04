/* AutoWash stage machine (pure; no DOM, no THREE). Port of V1's AutoWash
   state machine idea, reworked for a conveyor tunnel: the car rides the
   conveyor at a constant speed, and the stage is the arch it is under.
   Timed stages (PAY, FINISH) bracket the conveyor run.

   Positions are metres along the tunnel from the entry door (0) to the exit
   door (LENGTH). Water: litres per second per stage, split into fresh and
   reclaimed (recycled) water — most stages run on reclaimed water; the
   spot-free rinse uses fresh RO water. Assumptions in docs/SIM_MODELS.md. */

export const TUNNEL_LENGTH = 27;
export const STAGES = [
  { id: 'PAY',     label: 'Payment',               kind: 'timed', dur: 3 },
  { id: 'ENTER',   label: 'Load onto conveyor',    kind: 'conveyor', from: -4, to: 1.5 },
  { id: 'PRESOAK', label: 'Pre-soak arch',         kind: 'conveyor', from: 1.5, to: 4.5, lps: 0.9, reuse: 0.85, spray: 0.6 },
  { id: 'HPJETS',  label: 'High-pressure jets',    kind: 'conveyor', from: 4.5, to: 7.5, lps: 1.6, reuse: 0.85, spray: 1 },
  { id: 'FOAM',    label: 'Triple-foam curtains',  kind: 'conveyor', from: 7.5, to: 11, lps: 0.5, reuse: 0.5, foam: 1 },
  { id: 'BRUSH',   label: 'Soft-cloth brushes',    kind: 'conveyor', from: 11, to: 16.5, lps: 1.1, reuse: 0.9, brush: 1 },
  { id: 'WAX',     label: 'Wax arch',              kind: 'conveyor', from: 16.5, to: 19, lps: 0.4, reuse: 0.0, spray: 0.4 },
  { id: 'RINSE',   label: 'Spot-free rinse',       kind: 'conveyor', from: 19, to: 21.5, lps: 0.8, reuse: 0.0, spray: 0.8 },
  { id: 'DRY',     label: 'Air-blade dryer',       kind: 'conveyor', from: 21.5, to: 26, blow: 1 },
  { id: 'EXIT',    label: 'Exit',                  kind: 'conveyor', from: 26, to: 31 },
  { id: 'FINISH',  label: 'Hand finish',           kind: 'timed', dur: 6 },
];
export const STAGE_IDS = STAGES.map(s => s.id);

export function createWash({ speed = 0.55, stages = STAGES } = {}) {
  const W = {
    state: 'IDLE', index: -1, pos: stages[1].from, t: 0, stageT: 0,
    used: 0, reused: 0, fresh: 0, cycles: 0, totalUsed: 0, totalReused: 0,
    get stage() { return W.index >= 0 ? stages[W.index] : null; },
    get running() { return W.index >= 0; },
    /* overall progress 0..1 */
    get progress() {
      if (W.index < 0) return 0;
      const s = stages[W.index]; const p = s.kind === 'timed' ? Math.min(1, W.stageT / s.dur) : Math.min(1, (W.pos - s.from) / (s.to - s.from));
      return (W.index + Math.max(0, p)) / stages.length;
    },
    start() {
      if (W.index >= 0) return false;
      W.index = 0; W.state = stages[0].id; W.stageT = 0; W.t = 0; W.pos = stages[1].from; W.used = 0; W.reused = 0; W.fresh = 0;
      return true;
    },
    /* advance; returns an array of {type:'stage'|'done', id} events */
    update(dt) {
      const ev = [];
      if (W.index < 0) return ev;
      W.t += dt; W.stageT += dt;
      let s = stages[W.index];
      if (s.kind === 'conveyor') {
        W.pos += speed * dt;
        if (s.lps) { const l = s.lps * dt; W.used += l; W.reused += l * (s.reuse || 0); W.fresh += l * (1 - (s.reuse || 0)); }
      }
      let guard = 0;
      while (guard++ < stages.length) {
        s = stages[W.index];
        const done = s.kind === 'timed' ? W.stageT >= s.dur : W.pos >= s.to;
        if (!done) break;
        W.index++; W.stageT = 0;
        if (W.index >= stages.length) {
          W.cycles++; W.totalUsed += W.used; W.totalReused += W.reused;
          W.index = -1; W.state = 'IDLE'; ev.push({ type: 'done', id: 'DONE' }); return ev;
        }
        W.state = stages[W.index].id; ev.push({ type: 'stage', id: W.state, index: W.index });
      }
      return ev;
    },
    /* effect levels for the renderer (targets; the renderer smooths them) */
    effects() {
      const s = W.stage || {};
      return { spray: s.spray || 0, foam: s.foam || 0, brush: s.brush || 0, blow: s.blow || 0, wax: s.id === 'WAX' ? 1 : 0, rinse: s.id === 'RINSE' ? 1 : 0, presoak: s.id === 'PRESOAK' ? 1 : 0, hp: s.id === 'HPJETS' ? 1 : 0 };
    },
    /* estimated seconds left */
    remaining() {
      if (W.index < 0) return 0;
      let r = 0;
      for (let i = W.index; i < stages.length; i++) {
        const s = stages[i];
        if (s.kind === 'timed') r += i === W.index ? Math.max(0, s.dur - W.stageT) : s.dur;
        else r += (s.to - (i === W.index ? W.pos : s.from)) / speed;
      }
      return r;
    },
    reusePct() { return W.used > 0 ? W.reused / W.used * 100 : 0; },
  };
  return W;
}

/* litres a full cycle uses (for docs/tests and the water model) */
export function cycleWater(speed = 0.55, stages = STAGES) {
  let used = 0, reused = 0;
  for (const s of stages) if (s.kind === 'conveyor' && s.lps) { const t = (s.to - s.from) / speed; used += s.lps * t; reused += s.lps * t * (s.reuse || 0); }
  return { used, reused, fresh: used - reused };
}
