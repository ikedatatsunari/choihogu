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

import { trialReminderAt } from '../src/lib/trial-offer.ts';

test('無料体験のお知らせは、はじめた5日後（終わる2日前）の同じ時刻', () => {
  const at = trialReminderAt(new Date(2026, 11, 18, 14, 30));
  assert.equal(at.getDate(), 23);
  assert.equal(at.getHours(), 14);
  assert.equal(at.getMinutes(), 30);
});

test('夜遅く・朝早くにはじめたら、10時〜21時におさめる', () => {
  const late = trialReminderAt(new Date(2026, 11, 18, 23, 10));
  assert.equal(late.getDate(), 23);
  assert.equal(late.getHours(), 20);
  const early = trialReminderAt(new Date(2026, 11, 18, 6, 0));
  assert.equal(early.getDate(), 23);
  assert.equal(early.getHours(), 10);
});
