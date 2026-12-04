import test from 'node:test';
import assert from 'node:assert/strict';
import { createFeeder, check, feed, tick, pet, foodsFor, approachDistance, DIET, SATIETY_FULL } from '../src/sim/satiety.js';

test('ducks get grain or lettuce, never bread', () => {
  const F = createFeeder({ feedClass: 'duck', trust: 0.6 });
  assert.deepEqual(foodsFor('duck').sort(), ['grain', 'lettuce']);
  const r = feed(F, 'bread'); assert.equal(r.ok, false); assert.equal(r.code, 'wrong-food'); assert.match(r.reason, /Bread/);
  assert.equal(feed(F, 'grain').ok, true);
  assert.equal(feed(F, 'lettuce').ok, true);
});

test('species-appropriate food table', () => {
  for (const k of ['horse', 'rabbit', 'goat']) for (const f of ['carrot', 'hay']) assert.ok(DIET[k].includes(f));
  assert.deepEqual(DIET.parrot, ['seed']); assert.deepEqual(DIET.deer, ['pellets']); assert.deepEqual(DIET.dog, ['treat']);
  for (const k in DIET) assert.ok(!DIET[k].includes('bread'));
  const horse = createFeeder({ feedClass: 'horse', trust: 0.6 });
  assert.equal(feed(horse, 'seed').code, 'wrong-food');
});

test('overfeeding is refused gently, then allowed again after digestion', () => {
  const F = createFeeder({ feedClass: 'horse', trust: 0.8, sat: 0.3, maxPerVisit: 99 });
  let n = 0; while (feed(F, 'carrot').ok) n++;
  assert.ok(n >= 3 && n < 10);
  const r = feed(F, 'carrot'); assert.equal(r.code, 'full'); assert.match(r.reason, /Overfeeding/);
  assert.ok(F.sat >= SATIETY_FULL && F.sat <= 1);
  tick(F, 3600 * 2); assert.equal(check(F, 'carrot').ok, true);
});

test('per-visit allowance', () => {
  const F = createFeeder({ feedClass: 'dog', trust: 0.9, sat: 0, maxPerVisit: 2 });
  assert.ok(feed(F, 'treat').ok); assert.ok(feed(F, 'treat').ok); assert.equal(feed(F, 'treat').code, 'full');
  tick(F, 1900); assert.ok(feed(F, 'treat').ok);
});

test('shy animals need trust first; watch-only animals cannot be fed', () => {
  const deer = createFeeder({ feedClass: 'deer', trust: 0.1, needTrust: 0.3 });
  assert.equal(feed(deer, 'pellets').code, 'shy'); assert.equal(approachDistance(deer), Infinity);
  deer.trust = 0.5; assert.ok(feed(deer, 'pellets').ok); assert.ok(approachDistance(deer) < 2);
  const bop = createFeeder({ feedClass: null }); assert.equal(check(bop, 'seed').code, 'watch');
});

test('petting responses by temperament and trust', () => {
  assert.equal(pet(createFeeder({ trust: 0.8 }), 'affectionate', 'dog'), 'wag');
  assert.equal(pet(createFeeder({ trust: 0.8 }), 'calm', 'dog'), 'lean');
  assert.equal(pet(createFeeder({ trust: 0.8 }), 'calm', 'cat'), 'purr');
  assert.equal(pet(createFeeder({ trust: 0.8 }), 'calm', 'horse'), 'nuzzle');
  assert.ok(['earsBack', 'walkAway'].includes(pet(createFeeder({ trust: 0.2 }), 'shy', 'other')));
  assert.equal(pet(createFeeder({ trust: 0.9 }), 'independent', 'cat', 8), 'walkAway');
  const F = createFeeder({ trust: 0.5 }); pet(F, 'calm', 'dog'); assert.ok(F.trust > 0.5);
});
