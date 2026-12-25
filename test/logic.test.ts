import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FRAME_TOP } from '../src/lib/figure-shape.ts';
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
    // 絵の枠は、人の絵（y=0〜110）の上に余白がある
    for (const p of framesFor(m)) for (const [x, y] of Object.values(p)) assert.ok(x >= 0 && x <= 100 && y >= FRAME_TOP && y <= 110, m.id);
  }
});

test('効能をうたう表現を使っていない', () => {
  const ng = /治|改善|矯正|解消|治療|効く|痛みが(取|消)|むくみ|疲れ|固まった/;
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
  assert.equal(steps[2].say, '続いて、左側です。');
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
  for (const m of MOVES.filter((x) => !x.plus)) assert.ok(seen.has(m.id), `${m.id} が一度も出ない`);
  for (const m of MOVES.filter((x) => x.plus)) assert.ok(!seen.has(m.id), `${m.id} が無料版に出る`);
  const plusSeen = new Set<string>();
  for (let n = 0; n < 500; n++) for (const seg of buildRoutine(S, 5, n, 'other', true)) plusSeen.add(seg.moveId);
  for (const m of MOVES) assert.ok(plusSeen.has(m.id), `${m.id} が Plus で一度も出ない`);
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
import { breakEnd, busyRange, focusOnDay, focusPhase, workEnd } from '../src/lib/focus.ts';
import { buildGuide, guideSeconds } from '../src/lib/guides.ts';
import { bestGoalStreak, goalStreak, monthCells, monthSummary } from '../src/lib/stats.ts';
import type { FocusBlock } from '../src/lib/types.ts';

test('集中タイマー：作業→休憩→終了の状態と、今日の集中回数', () => {
  const b: FocusBlock = { id: 'a', startedAt: new Date(2026, 11, 11, 10, 0).toISOString(), workMin: 25, breakMin: 5 };
  const t = (h: number, m: number) => new Date(2026, 11, 11, h, m).getTime();
  assert.equal(focusPhase([], t(10, 0)).phase, 'idle');
  const w = focusPhase([b], t(10, 10));
  assert.equal(w.phase, 'work');
  assert.equal(w.phase === 'work' && w.left, 15 * 60);
  assert.equal(focusPhase([b], t(10, 27)).phase, 'break');
  assert.equal(focusPhase([b], t(10, 31)).phase, 'idle');
  assert.equal(breakEnd(b) - workEnd(b), 5 * 60_000);
  assert.equal(focusOnDay([b], new Date(2026, 11, 11), t(10, 20)).count, 0, '終わる前は数えない');
  assert.equal(focusOnDay([b], new Date(2026, 11, 11), t(10, 26)).minutes, 25);
  const stopped = { ...b, stoppedAt: new Date(2026, 11, 11, 10, 5).toISOString() };
  assert.equal(focusPhase([stopped], t(10, 6)).phase, 'idle');
  assert.equal(focusOnDay([stopped], new Date(2026, 11, 11), t(11, 0)).count, 0, '途中でやめたら数えない');
  const skippedBreak = { ...b, stoppedAt: new Date(2026, 11, 11, 10, 26).toISOString() };
  assert.equal(focusOnDay([skippedBreak], new Date(2026, 11, 11), t(11, 0)).count, 1, '休憩を切り上げても集中は数える');
});

test('集中中・休憩中はリマインドを鳴らさない', () => {
  const now = new Date(2026, 11, 14, 11, 30); // 月曜
  const b: FocusBlock = { id: 'a', startedAt: now.toISOString(), workMin: 25, breakMin: 5 };
  const busy = busyRange([b], now.getTime());
  assert.ok(busy);
  const r = buildReminders({ ...S, reminders: { ...S.reminders, intervalMin: 15 } }, [], now, 1, busy);
  for (const x of r) assert.ok(x.at.getTime() >= busy![1] || x.at.getTime() < busy![0]);
  assert.ok(!r.some((x) => x.at.getHours() === 11 && x.at.getMinutes() === 45));
  assert.ok(r.some((x) => x.at.getHours() === 12 && x.at.getMinutes() === 0));
});

test('呼吸・目の休憩ガイドは1分前後で、読み上げが時間内に収まり、効能表現がない', () => {
  const ng = /治|改善|矯正|解消|治療|効く|回復|視力/;
  for (const kind of ['breath', 'eyes'] as const) {
    for (const rate of [0.8, 1, 1.2]) {
      const g = buildGuide(kind, rate);
      const sec = guideSeconds(g);
      assert.ok(sec >= 45 && sec <= 75, `${kind} ${rate}: ${sec}秒`);
      for (const st of g) {
        assert.ok(st.say.length / (7 * rate) <= st.seconds, `${kind}: ${st.say}`);
        assert.ok(!ng.test(st.say + st.label + (st.hint ?? '')), st.say);
      }
    }
  }
});

test('週目標の連続達成：今週未達でも先週までの連続は残る', () => {
  const at = (y: number, m: number, d: number) => ({ id: `${y}${m}${d}`, at: new Date(y, m, d, 12).toISOString(), seconds: 60, moveIds: [], completed: true });
  // 2026-11-23(月)の週, 11-30の週 に2回ずつ、12-07の週に1回
  const ss: Session[] = [at(2026, 10, 23), at(2026, 10, 24), at(2026, 10, 30), at(2026, 11, 1), at(2026, 11, 8)];
  const now = new Date(2026, 11, 9);
  assert.deepEqual(goalStreak(ss, now, 2), { weeks: 2, thisWeekDone: false });
  assert.deepEqual(goalStreak([...ss, at(2026, 11, 9)], now, 2), { weeks: 3, thisWeekDone: true });
  assert.equal(goalStreak(ss, new Date(2026, 11, 16), 2).weeks, 0, '先週未達なら途切れる');
  assert.equal(bestGoalStreak(ss, 2), 2);
  assert.equal(bestGoalStreak([], 2), 0);
});

test('月カレンダーのマスと月の集計', () => {
  const c = monthCells(2026, 11); // 2026年12月1日は火曜
  assert.equal(c.length % 7, 0);
  assert.equal(c[0], null);
  assert.equal(c[1], 1);
  assert.equal(c.filter((x) => x).length, 31);
  const ss: Session[] = [
    { id: '1', at: new Date(2026, 11, 3, 9).toISOString(), seconds: 60, moveIds: [], completed: true },
    { id: '2', at: new Date(2026, 11, 3, 15).toISOString(), seconds: 90, moveIds: [], completed: true, kind: 'breath' },
    { id: '3', at: new Date(2026, 10, 30, 9).toISOString(), seconds: 60, moveIds: [], completed: true },
  ];
  assert.deepEqual(monthSummary(ss, 2026, 11), { days: 1, count: 2, minutes: 3 });
});

test('時間帯で出やすい動きが変わり、どの時間帯でも時間内に収まる', async () => {
  const { slotOf } = await import('../src/lib/routine.ts');
  assert.equal(slotOf(new Date(2026, 11, 11, 8, 30)), 'morning');
  assert.equal(slotOf(new Date(2026, 11, 11, 13, 0)), 'noon');
  assert.equal(slotOf(new Date(2026, 11, 11, 18, 0)), 'evening');
  assert.equal(slotOf(new Date(2026, 11, 11, 11, 30)), 'other');
  const count = (slot: 'morning' | 'evening', area: string) => {
    let n = 0;
    for (let d = 0; d < 200; d++) for (const seg of buildRoutine(S, 3, d, slot)) if (MOVES.find((m) => m.id === seg.moveId)!.areas.includes(area as never)) n++;
    return n;
  };
  assert.ok(count('morning', 'legs') > count('evening', 'legs'));
  assert.ok(count('evening', 'eyes') > count('morning', 'eyes'));
  for (const slot of ['morning', 'noon', 'evening', 'other'] as const) {
    for (const q of [false, true]) {
      for (let d = 0; d < 50; d++) {
        const r = buildRoutine({ ...S, quietMode: q }, 1, d, slot);
        assert.ok(r.length > 0 && routineSeconds(r) <= 70, `${slot} ${routineSeconds(r)}`);
      }
    }
  }
});

test('すっきりした動きの集計', async () => {
  const { feelByMove } = await import('../src/lib/stats.ts');
  const mk = (i: number, ids: string[], feel?: 1 | 2 | 3): Session => ({ id: String(i), at: new Date(2026, 11, i + 1).toISOString(), seconds: 60, moveIds: ids, completed: true, feel });
  const ss = [mk(0, ['shrug', 'twist'], 3), mk(1, ['shrug'], 3), mk(2, ['shrug', 'twist'], 2), mk(3, ['twist'], 1), mk(4, ['cat'], 3), mk(5, ['shrug'])];
  const r = feelByMove(ss);
  assert.deepEqual(r.map((x) => x.moveId), ['shrug', 'twist'], '評価3回未満の cat は出ない');
  assert.equal(r[0].good, 2);
  assert.equal(r[0].rated, 3);
});

test('いちばん自然な日本語の声を選ぶ', async () => {
  const { pickBestVoice } = await import('../src/lib/voice-pick.ts');
  const v = (identifier: string, language = 'ja-JP', quality = 'Default') => ({ identifier, name: identifier.split('.').pop()!, language, quality });
  const list = [
    v('com.apple.voice.compact.ja-JP.Kyoko'),
    v('com.apple.eloquence.ja-JP.Grandma'),
    v('com.apple.voice.enhanced.ja-JP.Otoya', 'ja-JP', 'Enhanced'),
    v('com.apple.voice.premium.en-US.Zoe', 'en-US', 'Enhanced'),
  ];
  assert.equal(pickBestVoice(list)?.identifier, 'com.apple.voice.enhanced.ja-JP.Otoya');
  assert.equal(pickBestVoice([...list, v('com.apple.voice.premium.ja-JP.Kyoko', 'ja-JP', 'Enhanced')])?.identifier, 'com.apple.voice.premium.ja-JP.Kyoko');
  assert.equal(pickBestVoice([list[1]]), undefined, '遊び用の声は使わない');
});

test('声の表示名は品質の表記が重ならない', async () => {
  const { displayName } = await import('../src/lib/voice-pick.ts');
  assert.equal(displayName({ identifier: 'com.apple.voice.enhanced.ja-JP.Kyoko', name: 'Kyoko (拡張)', language: 'ja-JP', quality: 'Enhanced' }), 'Kyoko（拡張）');
  assert.equal(displayName({ identifier: 'com.apple.voice.enhanced.ja-JP.Otoya', name: 'Otoya（Enhanced）', language: 'ja-JP', quality: 'Enhanced' }), 'Otoya（拡張）');
  assert.equal(displayName({ identifier: 'com.apple.voice.compact.ja-JP.Kyoko', name: 'Kyoko', language: 'ja-JP', quality: 'Default' }), 'Kyoko');
});

test('気づきリマインダー：仕事の時間帯だけ、種類を順番に、リマインドと重ならず、上限内', async () => {
  const { buildNudges, MAX_NUDGES } = await import('../src/lib/nudges.ts');
  const now = new Date(2026, 11, 14, 8, 0); // 月曜
  const st = { ...S, nudges: { enabled: true, kinds: ['eyes', 'jaw', 'posture'] as ('eyes' | 'jaw' | 'posture')[], intervalMin: 30, shutdown: true } };
  const list = buildNudges(st, now);
  assert.ok(list.length > 0 && list.length <= MAX_NUDGES);
  for (const n of list) {
    const h = n.at.getHours() + n.at.getMinutes() / 60;
    assert.ok(h >= S.reminders.startHour && h <= S.reminders.endHour, `${n.at}`);
    assert.ok([1, 2, 3, 4, 5].includes(n.at.getDay()));
    assert.ok(!/治|改善|矯正|解消|治療|効く|予防/.test(n.title + n.body), n.title);
  }
  const shut = list.filter((n) => n.route === 'guide-shutdown');
  assert.ok(shut.length >= 1 && shut.every((n) => n.at.getHours() === S.reminders.endHour && n.at.getMinutes() === 0));
  // いつものリマインド（2時間おき）とは10分以上ずらす
  for (const n of list) {
    if (n.route === 'guide-shutdown') continue;
    const min = n.at.getHours() * 60 + n.at.getMinutes();
    for (let m = S.reminders.startHour * 60 + S.reminders.intervalMin; m <= S.reminders.endHour * 60; m += S.reminders.intervalMin) assert.ok(Math.abs(m - min) >= 10);
  }
  assert.equal(buildNudges({ ...st, nudges: { ...st.nudges, enabled: false, shutdown: false } }, now).length, 0);
  assert.ok(buildNudges({ ...st, nudges: { ...st.nudges, kinds: ['jaw'] } }, now).filter((n) => n.route !== 'guide-shutdown').every((n) => /歯|あご|口元/.test(n.title + n.body)));
});

test('終業ルーティンは2〜4分で、読み上げが時間内に収まり、効能表現がない', async () => {
  const { buildGuide, guideSeconds } = await import('../src/lib/guides.ts');
  for (const rate of [0.85, 1, 1.15]) {
    const g = buildGuide('shutdown', rate);
    const sec = guideSeconds(g);
    assert.ok(sec >= 120 && sec <= 240, `${sec}`);
    for (const st of g) {
      assert.ok(st.say.length / (7 * rate) <= st.seconds, st.say);
      assert.ok(!/治|改善|矯正|解消|治療|効く/.test(st.say + (st.hint ?? '')), st.say);
    }
  }
});

test('月間レポートの集計', async () => {
  const { monthReport } = await import('../src/lib/stats.ts');
  const mk = (d: number, h: number, extra: Partial<Session> = {}): Session => ({ id: `${d}${h}`, at: new Date(2026, 11, d, h).toISOString(), seconds: 60, moveIds: ['shrug'], completed: true, ...extra });
  const ss = [mk(1, 9), mk(1, 13, { feel: 3 }), mk(2, 18, { kind: 'shutdown', moveIds: [] }), mk(7, 20, { kind: 'eyes', moveIds: [], feel: 1 }), { ...mk(30, 9), at: new Date(2026, 10, 30, 9).toISOString() }];
  const r = monthReport(ss, 2026, 11);
  assert.equal(r.count, 4);
  assert.equal(r.days, 3);
  assert.deepEqual(r.bySlot, [1, 1, 1, 1]);
  assert.deepEqual(r.byKind, { stretch: 2, breath: 0, eyes: 1, shutdown: 1 });
  assert.deepEqual(r.feel, { good: 1, ok: 0, meh: 1 });
  assert.deepEqual(r.topMoves, [{ moveId: 'shrug', count: 2 }]);
  assert.equal(r.byWeekday[0], 1, '12/7は月曜');
});
test('くり返す動きの合図：動き出す拍は高い音、戻す拍は低い音', async () => {
  const { loopCue } = await import('../src/lib/cues.ts');
  const shrug = MOVES.find((m) => m.id === 'shrug')!;
  assert.deepEqual(loopCue(shrug.frames, 0.5), { beat: 0, cue: 'up', target: 1 });
  assert.deepEqual(loopCue(shrug.frames, 2.1), { beat: 1, cue: 'down', target: 0 });
  assert.deepEqual(loopCue(shrug.frames, 4.0), { beat: 2, cue: 'up', target: 1 });
  // 深呼吸は4秒吸って6秒吐く
  const breath = MOVES.find((m) => m.id === 'breath')!;
  assert.deepEqual([0, 3.9, 4.1, 9.9, 10.1].map((t) => loopCue(breath.frames, t, breath.segs).cue), ['up', 'up', 'down', 'down', 'up']);
  // 目を上下左右：4方向を順に
  const eye = MOVES.find((m) => m.id === 'p-eye-move')!;
  assert.deepEqual([0, 2.5, 5, 7.5].map((t) => eye.words![loopCue(eye.frames, t, eye.segs).target]), ['した', 'みぎ', 'ひだり', 'うえ']);
  const turn = MOVES.find((m) => m.id === 'neck-turn')!; // 正面→左→正面→右
  assert.deepEqual([0, 2, 4, 6].map((t) => loopCue(turn.frames, t).cue), ['up', 'down', 'up', 'down']);
  const roll = MOVES.find((m) => m.id === 'shoulder-roll')!;
  const lap = Array.from({ length: roll.frames.length * 2 }, (_, i) => loopCue(roll.frames, i * 2).cue).filter(Boolean);
  assert.equal(lap.length, 2, '回す動きは1周に1回');
  for (const m of MOVES.filter((x) => x.motion === 'loop' && x.frames.length > 1)) {
    const cues = Array.from({ length: 8 }, (_, i) => loopCue(m.frames, i * 2, m.segs).cue);
    if (m.words) continue;
    assert.ok(cues.some((c) => c === 'up'), m.id);
  }
});

test('お知らせの時間帯は分単位で指定できる', () => {
  const now = new Date(2026, 11, 14, 7, 0); // 月曜
  const s2 = { ...S, reminders: { ...S.reminders, enabled: true, weekdays: [1], startHour: 9 + 25 / 60, endHour: 12 + 40 / 60, intervalMin: 60 } };
  const list = buildReminders(s2, [], now, 1);
  assert.deepEqual(list.map((x) => `${x.at.getHours()}:${x.at.getMinutes()}`), ['10:25', '11:25', '12:25']);
});
