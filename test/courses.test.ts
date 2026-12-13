import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COURSES, completeDay, courseSegments, doneToday, nextDay } from '../src/lib/courses.ts';
import { routineSeconds } from '../src/lib/routine.ts';
import { DEFAULT_SETTINGS } from '../src/lib/types.ts';

test('どのコースも、毎日のメニューが作れて長さが分数に近い', () => {
  for (const c of COURSES) {
    assert.equal(c.minutes.length, c.days, c.id);
    for (let d = 1; d <= c.days; d++) {
      const segs = courseSegments(c, d, DEFAULT_SETTINGS);
      assert.ok(segs.length > 0, `${c.id} ${d}`);
      assert.ok(routineSeconds(segs) <= c.minutes[d - 1] * 60 + 20, `${c.id} ${d}`);
    }
    // 同じ日は同じメニュー
    assert.deepEqual(courseSegments(c, 3, DEFAULT_SETTINGS), courseSegments(c, 3, DEFAULT_SETTINGS));
  }
});

test('コースは1日ずつ順に進み、最後まで行くと終わる', () => {
  const c = COURSES[0];
  let p = { id: c.id, startedAt: '2026-12-01T00:00:00Z', done: [] as number[] };
  const now = new Date(2026, 11, 13, 10);
  assert.equal(nextDay(c, p), 1);
  assert.equal(completeDay(c, p, 2, now), p);
  p = completeDay(c, p, 1, now);
  assert.equal(nextDay(c, p), 2);
  assert.ok(doneToday(p, new Date(2026, 11, 13, 22)));
  assert.ok(!doneToday(p, new Date(2026, 11, 14, 8)));
  for (let d = 2; d <= c.days; d++) p = completeDay(c, p, d, now);
  assert.equal(nextDay(c, p), null);
});

test('コースの文に効能表現がない', () => {
  for (const c of COURSES) assert.ok(!/治|改善|矯正|解消|効く|効果/.test(c.title + c.sub), c.id);
});
