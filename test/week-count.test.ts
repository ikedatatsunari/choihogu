import { test } from 'node:test';
import assert from 'node:assert/strict';
import { goalStreak, sessionsInWeek, weekDots } from '../src/lib/stats.ts';
import type { Session } from '../src/lib/types.ts';

const now = new Date(2026, 11, 23, 12); // 水曜
const at = (d: number) => new Date(2026, 11, d, 10).toISOString();
const done: Session = { id: 'a', at: at(21), seconds: 40, moveIds: ['shrug'], completed: true };
const partial: Session = { id: 'b', at: at(22), seconds: 60, moveIds: ['shrug'], completed: false };

// ウィジェットも sessionsInWeek と weekDots で回数と印を出す
test('途中までの回は、週の回数・曜日の印・連続週に数えない', () => {
  const sessions = [done, partial];
  assert.equal(sessionsInWeek(sessions, now).length, 1);
  // 月曜だけ印がつき、途中までの火曜にはつかない
  assert.deepEqual(weekDots(sessions, now).slice(0, 3), [true, false, false]);
  assert.equal(goalStreak([partial], now, 1).weeks, 0);
  assert.equal(goalStreak([done], now, 1).weeks, 1);
});
