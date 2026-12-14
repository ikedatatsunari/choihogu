import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOVES } from '../src/lib/moves.ts';
import { buildGuide } from '../src/lib/guides.ts';

test('読み上げ文は、句点・読点で区切られ、1区切りが長すぎない', () => {
  const texts = [...MOVES.flatMap((m) => [m.cue, m.mid].filter(Boolean) as string[]), ...buildGuide('breath').map((s) => s.say), ...buildGuide('eyes').map((s) => s.say), ...buildGuide('shutdown').map((s) => s.say)];
  for (const t of texts) {
    for (const part of t.replace(/\{side\}/g, '右').split(/[、。]/)) {
      assert.ok(part.length <= 24, `長すぎる区切り: 「${part}」 in ${t}`);
    }
  }
});

import { buildSteps, GAP_SECONDS } from '../src/lib/routine.ts';

test('2つ目以降の動きの前には、余韻の間がある', () => {
  const steps = buildSteps([
    { moveId: 'neck-tilt', side: 'right', seconds: 20 },
    { moveId: 'neck-tilt', side: 'left', seconds: 20 },
    { moveId: 'shrug', side: null, seconds: 30 },
  ]);
  const preps = steps.filter((s) => s.kind === 'prep');
  assert.equal(preps[0].lead, 0);
  assert.ok(preps.slice(1).every((p) => p.lead === GAP_SECONDS && p.seconds >= GAP_SECONDS + 3));
});

test('くり返す動きには、短いかけ声がある', () => {
  for (const m of MOVES.filter((x) => x.motion === 'loop')) {
    assert.ok(m.beats?.up || m.words?.length, m.id);
    for (const w of [m.beats?.up, m.beats?.down, ...(m.words ?? [])].filter(Boolean) as string[]) assert.ok(w.length <= 6, w);
  }
});
