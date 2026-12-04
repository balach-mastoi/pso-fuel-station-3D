/* DISPENSE STATE MACHINE — pure (no DOM, no THREE), tested in test/dispense.test.js.

   idle → static (hand on the static pad) → lift (nozzle out of the boot, display
   resets) → zeroCheck (0.00 shown for 2 s with "Check zero") → grade → preset →
   nozzleIn (nozzle in the filler neck) → flowing → presetReached | autoShutoff |
   stopped → hangup (nozzle back in the boot) → totaliser → receipt → idle

   Emergency stop from any state goes to 'estop' (displays STOP) until reset().
   Each transition calls onEvent(type, payload) with flat payloads. */
import { toPaisa, reading, mlForAmount } from './meter.js';

export const STATES = ['idle', 'static', 'lift', 'zeroCheck', 'grade', 'preset', 'nozzleIn', 'flowing',
  'presetReached', 'autoShutoff', 'stopped', 'hangup', 'totaliser', 'receipt', 'estop'];
export const ZERO_CHECK_S = 2.0;
export const FLOW = {
  car: { lpm: 37.5, min: 35, max: 40 },     // litres per minute at full trigger
  moto: { lpm: 14, min: 12, max: 16 },      // bike tanks fill slower to avoid splash-back
  shaheen: { lpm: 30, min: 25, max: 35 },
};
export const RAMP_S = 0.8;                  // soft-start / soft-stop of the pump motor
export const MOTO_PRESETS = [200, 300, 500, 1000];   // common small rupee presets for bikes

export function createDispense({ id = 1, kind = 'car', grades = [], totaliser = 0, onEvent = () => {}, flowLpm } = {}) {
  const flowCfg = FLOW[kind] || FLOW.car;
  const D = {
    id, kind, state: 'idle', t: 0, grade: null, ratePaisa: 0, preset: null,
    ml: 0, targetMl: Infinity, tankSpaceMl: Infinity, flow: 0, lpm: flowLpm || flowCfg.lpm,
    totaliserMl: Math.round(totaliser * 1000), staticAt: -1, lastSale: null, history: [], estopFrom: null,
    get reading() { return reading(D.ml, D.ratePaisa); },
    get display() {
      if (D.state === 'estop') return { mode: 'stop', prompt: 'STOP', ...D.reading };
      if (D.state === 'zeroCheck') return { mode: 'zero', prompt: 'Check zero', ...reading(0, D.ratePaisa) };
      if (D.state === 'idle' || D.state === 'static') return { mode: 'idle', ...(D.lastSale ? D.lastSale.reading : reading(0, D.ratePaisa)) };
      return { mode: D.state, ...D.reading };
    },
  };
  const emit = (type, extra = {}) => onEvent(type, { id: D.id, kind: D.kind, state: D.state, ...extra });
  const go = (s) => { D.state = s; D.t = 0; D.history.push(s); };
  const need = (...s) => s.includes(D.state);

  D.touchStatic = () => {
    if (!need('idle', 'static')) return false;
    go('static'); D.staticAt = D.history.length; emit('pump:static');
    return true;
  };
  D.lift = () => {
    if (!need('static')) return false;                   // static pad must be touched first
    D.ml = 0; D.flow = 0; D.preset = null; D.targetMl = Infinity; D.lastSale = null;
    go('lift'); emit('pump:lift');
    go('zeroCheck'); emit('pump:zero', { amount: 0, litres: 0 });
    return true;
  };
  D.selectGrade = (gradeId) => {
    if (!need('grade', 'preset')) return false;
    const g = grades.find(x => x.id === gradeId) || grades[0];
    if (!g) return false;
    D.grade = g; D.ratePaisa = toPaisa(g.rate);
    go('preset');
    return true;
  };
  /* preset: {type:'amount', value: PKR} | {type:'litres', value: L} | null (fill up) */
  D.setPreset = (p) => {
    if (!need('preset')) return false;
    D.preset = p && p.value > 0 ? { type: p.type, value: p.value } : null;
    if (!D.preset) D.targetMl = Infinity;
    else if (D.preset.type === 'amount') D.targetMl = mlForAmount(toPaisa(D.preset.value), D.ratePaisa);
    else D.targetMl = Math.round(D.preset.value * 1000);
    return true;
  };
  /* nozzle into the filler neck; tankSpace in litres (auto shut-off point) */
  D.insertNozzle = (tankSpaceL = Infinity) => {
    if (need('preset')) D.setPreset(D.preset);
    if (!need('preset')) return false;
    D.tankSpaceMl = Number.isFinite(tankSpaceL) ? Math.round(tankSpaceL * 1000) : Infinity;
    go('nozzleIn');
    return true;
  };
  D.trigger = () => {
    if (!need('nozzleIn')) return false;
    go('flowing'); emit('pump:start', { grade: D.grade.id, rate: D.ratePaisa / 100 });
    return true;
  };
  /* manual release of the trigger */
  D.release = () => {
    if (!need('flowing')) return false;
    D.flow = 0; go('stopped'); emit('pump:stop', { reason: 'released', ...flat() });
    return true;
  };
  D.hangup = () => {
    if (!need('presetReached', 'autoShutoff', 'stopped')) return false;
    go('hangup'); emit('pump:hangup', flat());
    D.totaliserMl += D.ml;
    const r = D.reading;
    D.lastSale = { id: D.id, grade: D.grade.id, gradeName: D.grade.name, reading: r, ml: r.ml, litres: r.litres,
      amount: r.amount, amountPaisa: r.amountPaisa, rate: r.rate, preset: D.preset, end: D.history[D.history.length - 2],
      totaliser: D.totaliserMl / 1000 };
    go('totaliser');
    return true;
  };
  D.emergencyStop = (on = true) => {
    if (on) { if (D.state !== 'estop') { D.estopFrom = D.state; D.flow = 0; go('estop'); emit('safety:estop', { on: 1 }); } return true; }
    if (D.state !== 'estop') return false;
    D.estopFrom = null; D.ml = 0; go('idle'); emit('safety:estop', { on: 0 });
    return true;
  };
  D.reset = () => D.emergencyStop(false);

  /* advance time (seconds) */
  D.update = (dt) => {
    D.t += dt;
    switch (D.state) {
      case 'zeroCheck':
        if (D.t >= ZERO_CHECK_S) go('grade');
        break;
      case 'flowing': {
        D.flow = Math.min(1, D.flow + dt / RAMP_S);
        const stopMl = Math.min(D.targetMl, D.tankSpaceMl);
        // soft-stop the last ~0.3 L of a preset like a real two-stage valve
        const near = stopMl - D.ml < 300 ? 0.35 : 1;
        D.ml = Math.min(stopMl, Math.round((D.ml + D.lpm / 60 * 1000 * dt * D.flow * near) * 1000) / 1000);
        if (D.ml >= stopMl) {
          D.ml = stopMl; D.flow = 0;
          const auto = D.tankSpaceMl <= D.targetMl;
          go(auto ? 'autoShutoff' : 'presetReached');
          emit('pump:stop', { reason: auto ? 'autoShutoff' : 'preset', ...flat() });
        }
        break;
      }
      case 'totaliser':
        if (D.t >= 0.6) { go('receipt'); emit('receipt:ready', { amount: D.lastSale.amount, litres: D.lastSale.litres }); }
        break;
      case 'receipt':
        if (D.t >= 2.0) go('idle');
        break;
      default: break;
    }
    return D.state;
  };
  function flat() { const r = D.reading; return { litres: r.litres, amount: r.amount, grade: D.grade?.id || '' }; }
  return D;
}

/* full scripted run used by tests and by headless checks */
export function simulate(d, { grade, preset = null, tankSpace = 40, dt = 0.1, maxT = 600 } = {}) {
  d.touchStatic(); d.lift();
  let t = 0;
  while (d.state === 'zeroCheck' && t < maxT) { d.update(dt); t += dt; }
  d.selectGrade(grade); d.setPreset(preset); d.insertNozzle(tankSpace); d.trigger();
  while (d.state === 'flowing' && t < maxT) { d.update(dt); t += dt; }
  d.hangup();
  while (d.state !== 'idle' && t < maxT) { d.update(dt); t += dt; }
  return { sale: d.lastSale, seconds: t };
}
