import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fmtDuration, postureMonth, postureRecent, rateDiff, summarize, type PostureLog } from '../src/lib/posture-stats.ts';

const log = (d: Date, sec: number, okSec: number, alerts = 0): PostureLog => ({ at: d.toISOString(), sec, okSec, alerts });

test('キープ率と1時間あたりのお知らせ', () => {
  const s = summarize([log(new Date(2026, 11, 1, 10), 1800, 1350, 2), log(new Date(2026, 11, 2, 10), 1800, 1530, 1)]);
  assert.equal(s.rate, 80);
  assert.equal(s.alertsPerHour, 3);
  assert.equal(summarize([]).rate, null);
});

test('月の集計・週ごと・先月との差', () => {
  const logs = [
    log(new Date(2026, 10, 20, 9), 3600, 2160), // 11月 60%
    log(new Date(2026, 11, 1, 9), 3600, 2520), // 12月1週 70%
    log(new Date(2026, 11, 29, 9), 3600, 3240), // 12月5週 90%
  ];
  const dec = postureMonth(logs, 2026, 11);
  const nov = postureMonth(logs, 2026, 10);
  assert.equal(dec.rate, 80);
  assert.equal(dec.days, 2);
  assert.equal(dec.weeks.length, 5);
  assert.equal(dec.weeks[0].rate, 70);
  assert.equal(dec.weeks[4].rate, 90);
  assert.equal(rateDiff(dec, nov), 20);
});

test('今日と直近7日', () => {
  const now = new Date(2026, 11, 14, 15);
  const r = postureRecent([log(new Date(2026, 11, 14, 9), 600, 300), log(new Date(2026, 11, 8, 9), 600, 600), log(new Date(2026, 11, 7, 9), 600, 0)], now);
  assert.equal(r.today.rate, 50);
  assert.equal(r.week.rate, 75);
  assert.equal(fmtDuration(83 * 60), '1時間23分');
  assert.equal(fmtDuration(12 * 60), '12分');
});
