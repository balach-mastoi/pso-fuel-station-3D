import test from 'node:test';
import assert from 'node:assert/strict';
import { createRegistry, readPlate, entryMessage, exitMessage, makePlate, isInventedPlate, seeded, FIRST_NAMES, READ_TIME, PRIVACY, createReadGate, recommendLane } from '../src/sim/recognition.js';

const NAMES = FIRST_NAMES.flat();

test('plates are invented Sindh-style AAA-NNNN', () => {
  const r = seeded(5);
  for (let i = 0; i < 500; i++) { const p = makePlate(r, i % 5 ? 'sedan' : 'motorcycle'); assert.ok(isInventedPlate(p), p); }
});

test('read takes 0.4-0.9 s and carries type and colour', () => {
  const reg = createRegistry({ rng: seeded(1) });
  const r = seeded(2);
  for (const p of reg.byPlate.keys()) {
    const rd = readPlate(reg, { id: 1, plate: p }, 'in', { rng: r });
    assert.ok(rd.readTime >= READ_TIME.min && rd.readTime <= READ_TIME.max);
    assert.ok(rd.type && rd.colour && rd.confidence >= 0.9 && rd.confidence < 1);
  }
});

test('opted-in profile gets a personalised welcome with name, points and favourite', () => {
  const reg = createRegistry({ rng: seeded(9), count: 0 });
  reg.addProfile({ plate: 'HRA-4821', type: 'sedan', optedIn: true, name: 'Sana', nameUr: 'ثنا', visits: 12, points: 1240, favourite: 'karak', complaint: null, lastServiceDays: 20 });
  const rd = readPlate(reg, { id: 7, plate: 'HRA-4821' }, 'in');
  const m = entryMessage(rd, { laneStatus: { 1: 'busy', 2: 'busy', 3: 'free', 4: 'free' } });
  assert.equal(m.kind, 'personal');
  assert.equal(m.en[0], 'Assalam-o-Alaikum, Sana!');
  assert.ok(m.en.join(' ').includes('Lane 3 is free — no wait.'));
  assert.ok(m.en.join(' ').includes('karak chai') && m.en.join(' ').includes('1,240 Fuelink points'));
  assert.ok(m.ur[0].includes('ثنا'));
  assert.ok(m.sd && m.privacy === PRIVACY);
  const ex = exitMessage(rd, { amount: 4850, litres: 17.2, grade: 'premier', points: 48 });
  assert.ok(ex.en[0] === 'Shukriya, Sana!' && ex.en[1] === 'PKR 4,850 · 17.2 L Premier · +48 points');
});

test('opted-out profiles NEVER leak a name, in reads or in any message', () => {
  const reg = createRegistry({ rng: seeded(77), count: 300, optInRate: 0.5 });
  let outs = 0;
  for (const p of [...reg.byPlate.values()]) {
    if (p.optedIn) continue; outs++;
    assert.equal(p.name, undefined, 'opted-out profile stores no name');
    const rd = readPlate(reg, { id: 1, plate: p.plate }, 'in');
    assert.equal(rd.optedIn, false); assert.equal(rd.name, undefined);
    const blob = JSON.stringify([rd, entryMessage(rd, {}), exitMessage(rd, { amount: 2000, litres: 7.5, grade: 'premier' })]);
    for (const n of NAMES) assert.ok(!new RegExp(`\\b${n}\\b`).test(blob) && !blob.includes(n), `leaked ${n}`);
    assert.ok(entryMessage(rd, {}).en[0].startsWith('Welcome to PSO'));
  }
  assert.ok(outs > 50);
  // opting out an opted-in profile removes its personal data
  const inP = [...reg.byPlate.values()].find(p => p.optedIn);
  reg.optOut(inP.plate);
  const rd = readPlate(reg, { plate: inP.plate }, 'out');
  assert.equal(rd.name, undefined); assert.equal(exitMessage(rd, {}).name, null);
});

test('player car greets with the player name (default Guest)', () => {
  const reg = createRegistry({ rng: seeded(4), count: 5 });
  const rd = readPlate(reg, { id: 'player', isPlayer: true, plate: 'HRK-1001' }, 'in', { playerName: 'Zara' });
  assert.equal(entryMessage(rd, {}).en[0], 'Assalam-o-Alaikum, Zara!');
  const g = readPlate(createRegistry({ count: 0 }), { id: 'player', isPlayer: true }, 'in', {});
  assert.equal(g.name, 'Guest');
});

test('exactly one read per vehicle per gate pass', () => {
  const g = createReadGate(25);
  assert.equal(g.shouldRead('v1', 'in', 0), true);
  assert.equal(g.shouldRead('v1', 'in', 3), false);
  assert.equal(g.shouldRead('v1', 'out', 4), true);
  assert.equal(g.shouldRead('v1', 'in', 40), true);
});

test('lane recommendation respects vehicle type', () => {
  assert.equal(recommendLane({ type: 'motorcycle' }, {}).id, 'M');
  assert.equal(recommendLane({ type: 'sedan' }, { 2: 'busy' }).id, 3);
  assert.equal(recommendLane({ type: 'sedan', optedIn: true, prefersShaheen: true }, {}).id, 'S');
});
