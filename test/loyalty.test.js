import test from 'node:test';
import assert from 'node:assert/strict';
import { tierFor, nextTier, pointsForFuel, pointsForShop, createWallet, TIERS, redeemValuePKR } from '../src/sim/loyalty.js';

test('base rule: PKR 4,850 of fuel earns 48 points', () => { assert.equal(pointsForFuel(4850), 48); });
test('shop earns double, tiers multiply', () => {
  assert.equal(pointsForShop(1000), 20);
  assert.equal(pointsForFuel(1000, 3500), 15);
  assert.equal(tierFor(0).id, 'blue'); assert.equal(tierFor(1000).id, 'silver'); assert.equal(tierFor(9000).id, 'platinum');
  assert.equal(nextTier(1500).id, 'gold'); assert.equal(nextTier(99999), null);
  for (let i = 1; i < TIERS.length; i++) assert.ok(TIERS[i].min > TIERS[i - 1].min && TIERS[i].mult > TIERS[i - 1].mult);
});
test('wallet earns, redeems, never goes negative', () => {
  const w = createWallet(100);
  w.earnFuel(4850); assert.equal(w.balance, 148);
  assert.equal(w.redeem(1000), 0); assert.equal(w.balance, 148);
  assert.equal(w.redeem(100), redeemValuePKR(100)); assert.equal(w.balance, 48);
  assert.equal(w.lifetime, 148);
});
