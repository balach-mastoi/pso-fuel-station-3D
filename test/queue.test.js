import test from 'node:test';
import assert from 'node:assert/strict';
import { createLaneQueue, chooseLane, expectedWait, engineOff, queueGap } from '../src/sim/queue.js';

const lane = (id) => createLaneQueue({ id, slots: [{ id: 'front', s: 20, pump: true }, { id: 'rear', s: 15, pump: true }, { id: 'w1', s: 9 }, { id: 'w2', s: 3 }] });

test('first car goes to the front pump, the next to the rear pump, then waiting slots', () => {
  const q = lane('L1');
  assert.equal(q.join('a'), 0); assert.equal(q.join('b'), 1); assert.equal(q.join('c'), 2); assert.equal(q.join('d'), 3);
  assert.equal(q.join('e'), -1, 'full'); assert.equal(q.canJoin(), false);
});

test('no overtaking: a car behind a served car waits; creeps when the slot frees', () => {
  const q = lane('L1');
  q.join('a'); q.join('b'); q.join('c');
  q.arrived('a'); q.pin('a'); q.arrived('b'); q.pin('b');
  assert.equal(q.pathClear('b'), false, 'b blocked by a');
  q.leave('a');                       // a drives off
  assert.equal(q.slotOf('b').id, 'rear', 'b pinned while served');
  assert.equal(q.slotOf('c').id, 'w1', 'c cannot pass b');
  assert.equal(q.pathClear('b'), true);
  q.unpin('b'); q.leave('b');
  assert.equal(q.slotOf('c').id, 'front', 'c creeps to the free front pump');
});

test('joining after a gap fills behind the rearmost car (no jumping the queue)', () => {
  const q = lane('L1');
  q.join('a'); q.join('b'); q.pin('a'); q.pin('b');
  q.leave('a');
  assert.equal(q.join('c'), 2, 'c joins behind b, not at the empty front');
});

test('lane choice prefers the shortest expected wait and respects full lanes', () => {
  const A = lane('A'), B = lane('B');
  A.join('1'); A.join('2'); A.join('3');
  let r = 0; const rng = () => (r = (r + 0.37) % 1);
  assert.equal(chooseLane([A, B], { rng }).id, 'B');
  B.join('4'); B.join('5'); B.join('6'); B.join('7'); A.join('8');
  assert.equal(chooseLane([A, B], { rng }), null);
  assert.ok(expectedWait(A) > 0);
});

test('external block (player at a pump) is respected and released', () => {
  const q = lane('L');
  assert.ok(q.block(0));
  assert.equal(q.join('a'), 1);
  q.unblock(0);
  assert.equal(q.slotOf('a').id, 'front');
});

test('engine-off and spacing rules', () => {
  assert.equal(engineOff(20), false); assert.equal(engineOff(90), true);
  assert.ok(queueGap(10) > queueGap(4));
});
