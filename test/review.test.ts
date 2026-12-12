import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shouldAskReview } from '../src/lib/review-rule.ts';

const now = new Date('2026-12-12T12:00:00Z');
test('レビュー依頼は「すっきり」かつ3回以上で、120日に1回まで', () => {
  assert.equal(shouldAskReview(3, 3, null, now), true);
  assert.equal(shouldAskReview(2, 3, null, now), false);
  assert.equal(shouldAskReview(10, 2, null, now), false);
  assert.equal(shouldAskReview(10, undefined, null, now), false);
  assert.equal(shouldAskReview(10, 3, '2026-11-01T00:00:00Z', now), false);
  assert.equal(shouldAskReview(10, 3, '2026-07-01T00:00:00Z', now), true);
});
