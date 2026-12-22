// 夏時間が終わる週（1週間が169時間）でも、週の最後の1時間の記録を数える
import assert from 'node:assert/strict';
import { test } from 'node:test';

test('夏時間が終わる週でも、日曜の夜の記録を今週に数える', async () => {
  const before = process.env.TZ;
  process.env.TZ = 'America/New_York';
  try {
    const { sessionsInWeek, weekDots } = await import('../src/lib/stats.ts');
    // 2026-11-01（日）の朝に時計が1時間戻る。その日の 23:30 にほぐした
    const at = new Date(2026, 10, 1, 23, 30);
    const now = new Date(2026, 10, 1, 23, 45);
    const sessions = [{ id: 'a', at: at.toISOString(), seconds: 60, moveIds: ['shrug'], completed: true }];
    assert.equal(sessionsInWeek(sessions as never, now).length, 1);
    assert.deepEqual(weekDots(sessions as never, now), [false, false, false, false, false, false, true]);
  } finally {
    process.env.TZ = before;
  }
});
