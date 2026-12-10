import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MOVES, framesFor } from '../src/lib/moves.ts';
import { mirror, poseAt, SIT } from '../src/lib/pose.ts';
import { buildReminders } from '../src/lib/reminders.ts';
import { buildRoutine, buildSteps, daySeed, routineSeconds, singleMoveRoutine } from '../src/lib/routine.ts';
import { encouragement, sessionsInWeek, weekDots, weekStart } from '../src/lib/stats.ts';
import { DEFAULT_SETTINGS, type Session } from '../src/lib/types.ts';

const S = DEFAULT_SETTINGS;

test('動きのデータが揃っている', () => {
  const ids = new Set(MOVES.map((m) => m.id));
  assert.equal(ids.size, MOVES.length);
  for (const m of MOVES) {
    assert.ok(m.frames.length >= 1, m.id);
    if (m.gentle) assert.ok(ids.has(m.gentle), `${m.id} の代わり ${m.gentle} がない`);
    if (m.sided) assert.ok(m.cue.includes('{side}') || m.id === 'knee-lift', `${m.id} は左右の言い分けが必要`);
    for (const p of framesFor(m)) for (const [x, y] of Object.values(p)) assert.ok(x >= 0 && x <= 100 && y >= 0 && y <= 110, m.id);
  }
});

test('効能をうたう表現を使っていない', () => {
  const ng = /治|改善|矯正|解消|治療|効く|痛みが(取|消)/;
  for (const m of MOVES) for (const t of [m.name, m.cue, m.mid ?? '', m.tip]) assert.ok(!ng.test(t), `${m.id}: ${t}`);
});

test('1分・3分・5分のおすすめが時間内に収まる', () => {
  for (const min of [1, 3, 5]) {
    for (let n = 0; n < 30; n++) {
      const r = buildRoutine(S, min, daySeed(new Date(2026, 11, 1 + n), min, 0));
      const sec = routineSeconds(r);
      assert.ok(r.length > 0);
      assert.ok(sec <= min * 60 + 10, `${min}分で${sec}秒`);
      assert.ok(sec >= min * 60 * 0.6, `${min}分で${sec}秒は短すぎ`);
    }
  }
});

test('同じ日・同じ回なら同じ内容、別の日は変わる', () => {
  const a = buildRoutine(S, 3, daySeed(new Date(2026, 11, 10), 3, 0));
  const b = buildRoutine(S, 3, daySeed(new Date(2026, 11, 10), 3, 0));
  assert.deepEqual(a, b);
  const days = new Set(Array.from({ length: 7 }, (_, i) => JSON.stringify(buildRoutine(S, 3, daySeed(new Date(2026, 11, 10 + i), 3, 0)))));
  assert.ok(days.size > 1);
});

test('こっそりモードでは立つ動き・目立つ動きが出ない', () => {
  const q = { ...S, quietMode: true };
  for (let n = 0; n < 20; n++) {
    for (const seg of buildRoutine(q, 5, n)) {
      const m = MOVES.find((x) => x.id === seg.moveId)!;
      assert.ok(m.quiet && m.posture === 'sit', m.id);
    }
  }
});

test('非表示にした動きは出ない', () => {
  const h = { ...S, hiddenMoves: ['neck-tilt', 'shrug'] };
  for (let n = 0; n < 20; n++) for (const seg of buildRoutine(h, 5, n)) assert.ok(!h.hiddenMoves.includes(seg.moveId));
});

test('左右ある動きは右→左の順で、準備時間は説明を読み終えられる長さ', () => {
  const steps = buildSteps(singleMoveRoutine('neck-tilt'));
  assert.equal(steps.length, 4);
  assert.match(steps[0].say, /右側から/);
  assert.equal(steps[2].say, '反対側、左です。');
  assert.ok(steps[0].seconds >= Math.ceil(steps[0].say.length / 8));
  assert.ok(!steps[0].say.includes('{side}'));
});

test('ポーズの補間と左右反転', () => {
  assert.deepEqual(mirror(mirror(SIT)), SIT);
  const frames = framesFor(MOVES.find((m) => m.id === 'neck-tilt')!);
  assert.deepEqual(poseAt(frames, 'hold', 0), frames[0]);
  const held = poseAt(frames, 'hold', 2);
  assert.ok(Math.abs(held.head[0] - frames[1].head[0]) < 0.01);
});

const sess = (iso: string): Session => ({ id: iso, at: iso, seconds: 60, moveIds: [], completed: true });

test('週は月曜はじまりで数える', () => {
  const now = new Date(2026, 11, 10, 12); // 水曜
  assert.equal(weekStart(now).getDate(), 7);
  const list = [sess(new Date(2026, 11, 6, 20).toISOString()), sess(new Date(2026, 11, 7, 9).toISOString()), sess(new Date(2026, 11, 9, 9).toISOString())];
  assert.equal(sessionsInWeek(list, now).length, 2);
  assert.deepEqual(weekDots(list, now), [true, false, true, false, false, false, false]);
  assert.match(encouragement(0, 5), /1回目/);
  assert.match(encouragement(5, 5), /達成/);
});

test('リマインドは仕事の日・時間帯だけ、ほぐした直後は鳴らさない', () => {
  const now = new Date(2026, 11, 10, 11, 30); // 水曜 11:30
  const r = buildReminders(S, [], now);
  assert.ok(r.length > 0 && r.length <= 60);
  for (const x of r) {
    assert.ok([1, 2, 3, 4, 5].includes(x.at.getDay()));
    assert.ok(x.at.getHours() >= 10 && x.at.getHours() <= 18);
    assert.ok(x.at > now);
  }
  assert.equal(r[0].at.getHours(), 12);
  const justDone = buildReminders(S, [sess(new Date(2026, 11, 10, 11, 29).toISOString())], now);
  assert.equal(justDone[0].at.getHours(), 14);
  assert.deepEqual(buildReminders({ ...S, reminders: { ...S.reminders, enabled: false } }, [], now), []);
});

test('1年分・設定の組み合わせ全部で、おすすめが空にならず時間内に収まる', () => {
  const combos = [
    { ...S },
    { ...S, quietMode: true },
    { ...S, allowStanding: false },
    { ...S, areas: ['eyes' as const] },
    { ...S, areas: [] },
    { ...S, hiddenMoves: MOVES.filter((m) => m.id !== 'breath' && m.id !== 'shrug').map((m) => m.id) },
  ];
  for (const c of combos) {
    for (let d = 0; d < 365; d++) {
      for (const min of [1, 3, 5]) {
        const r = buildRoutine(c, min, daySeed(new Date(2027, 0, 1 + d), min, d % 3));
        assert.ok(r.length > 0, JSON.stringify({ d, min }));
        assert.ok(routineSeconds(r) <= min * 60 + 30, `${min}分で${routineSeconds(r)}秒`);
        const steps = buildSteps(r);
        const wall = steps.reduce((a, x) => a + x.seconds, 0);
        assert.ok(wall <= min * 60 * 1.6 + 20, `実時間が長すぎる ${wall}秒`);
      }
    }
  }
});

test('すべての動きが、いずれかのおすすめに登場する', () => {
  const seen = new Set<string>();
  for (let n = 0; n < 500; n++) for (const seg of buildRoutine(S, 5, n)) seen.add(seg.moveId);
  for (const m of MOVES) assert.ok(seen.has(m.id), `${m.id} が一度も出ない`);
});

test('準備時間は長い説明でも12秒まで、読み上げ文に記号の置き忘れがない', () => {
  for (const m of MOVES) {
    for (const st of buildSteps(singleMoveRoutine(m.id)).filter((x) => x.kind === 'prep')) {
      assert.ok(st.seconds <= 12 && st.seconds >= 3);
      assert.ok(!/[{}]/.test(st.say), st.say);
    }
  }
});

test('リマインドの上限と間隔', () => {
  const now = new Date(2026, 11, 7, 0, 0);
  for (const intervalMin of [60, 90, 120, 180]) {
    const s2 = { ...S, reminders: { ...S.reminders, intervalMin, startHour: 8, endHour: 22, weekdays: [0, 1, 2, 3, 4, 5, 6] } };
    const r = buildReminders(s2, [], now);
    assert.ok(r.length <= 60);
    for (let i = 1; i < r.length; i++) assert.ok(r[i].at > r[i - 1].at);
  }
  assert.deepEqual(buildReminders({ ...S, reminders: { ...S.reminders, startHour: 18, endHour: 10 } }, [], now), []);
  for (const x of buildReminders(S, [], now)) assert.ok(!/治|改善|解消/.test(x.title + x.body));
});

test('マイメニューの整形と分割', async () => {
  const { normalizeCustom, customSegments, MAX_CUSTOM_MOVES } = await import('../src/lib/plus.ts');
  const n = normalizeCustom({ id: 'a', name: '  ', moveIds: ['neck-tilt', 'nope', ...Array(20).fill('shrug')] });
  assert.equal(n.name, 'マイメニュー');
  assert.equal(n.moveIds.length, MAX_CUSTOM_MOVES);
  assert.ok(!n.moveIds.includes('nope'));
  const segs = customSegments({ id: 'b', name: 'x', moveIds: ['neck-tilt', 'shrug'] });
  assert.deepEqual(segs.map((x) => x.side), ['right', 'left', null]);
});

test('10分メニューも組める', () => {
  for (let d = 0; d < 60; d++) {
    const r = buildRoutine(S, 10, d);
    assert.ok(routineSeconds(r) >= 360 && routineSeconds(r) <= 610, `${routineSeconds(r)}`);
  }
});
