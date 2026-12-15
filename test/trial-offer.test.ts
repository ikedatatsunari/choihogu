import assert from 'node:assert/strict';
import { test } from 'node:test';

import { shouldOfferTrial } from '../src/lib/trial-offer.ts';

const now = new Date('2026-12-20T10:00:00+09:00');
const daysAgo = (d: number) => new Date(now.getTime() - d * 86400000).toISOString();

test('Plus の人には出さない', () => {
  assert.equal(shouldOfferTrial(10, true, undefined, 0, now), false);
});
test('1回目のほぐし後は出さない（初回は設定の最後で案内済み）', () => {
  assert.equal(shouldOfferTrial(1, false, undefined, 0, now), false);
  assert.equal(shouldOfferTrial(2, false, undefined, 0, now), true);
});
test('前回から5日あける', () => {
  assert.equal(shouldOfferTrial(5, false, daysAgo(4), 1, now), false);
  assert.equal(shouldOfferTrial(5, false, daysAgo(5), 1, now), true);
});
test('合計4回まで', () => {
  assert.equal(shouldOfferTrial(30, false, daysAgo(30), 4, now), false);
});
