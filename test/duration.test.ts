import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOVES } from '../src/lib/moves.ts';
import { buildRoutine, isCompleted, playSeconds, type Slot } from '../src/lib/routine.ts';
import { DEFAULT_SETTINGS, type Area, type Settings } from '../src/lib/types.ts';

const SLOTS: Slot[] = ['morning', 'noon', 'evening', 'other'];
const RATES = [0.85, 1, 1.15];
const AREAS: Area[][] = [[], ['neck', 'shoulder'], ['back', 'waist', 'legs'], ['eyes']];

/** 速さ・時間帯・部位・こっそりモード・Plus の組み合わせを変えた200通り */
function cases(min: number): { s: Settings; seed: number; slot: Slot; plus: boolean }[] {
  return Array.from({ length: 200 }, (_, i) => ({
    s: { ...DEFAULT_SETTINGS, voiceRate: RATES[i % 3], areas: AREAS[(i >> 2) % 4], quietMode: i % 5 === 0, allowStanding: i % 7 !== 0 },
    seed: 20261223 + i * 37,
    slot: SLOTS[i % 4],
    // 10分は Plus だけ
    plus: min === 10 || i % 2 === 0,
  }));
}

for (const min of [1, 3, 5, 10]) {
  test(`${min}分のおすすめは、説明と間を含めた再生時間が${min}分の±10%に収まる（200通り）`, () => {
    for (const c of cases(min)) {
      const r = buildRoutine(c.s, min, c.seed, c.slot, c.plus);
      const t = playSeconds(r, c.s.voiceRate);
      assert.ok(t >= min * 60 * 0.9 && t <= min * 60 * 1.1, `${min}分で${t}秒 ${JSON.stringify({ seed: c.seed, slot: c.slot, rate: c.s.voiceRate })}`);
    }
  });
}

test('ほかの動きを全部隠しても、深呼吸は2回続かない', () => {
  const s = { ...DEFAULT_SETTINGS, hiddenMoves: MOVES.filter((m) => m.id !== 'breath').map((m) => m.id) };
  for (const min of [1, 3, 5]) {
    const r = buildRoutine(s, min, 1);
    assert.deepEqual(r.map((x) => x.moveId), ['breath']);
  }
});

test('予定の半分以上動いた回だけ、終わったことにする', () => {
  assert.equal(isCompleted(0, 40), false);
  assert.equal(isCompleted(19, 40), false);
  assert.equal(isCompleted(20, 40), true);
  assert.equal(isCompleted(0, 0), false);
});
