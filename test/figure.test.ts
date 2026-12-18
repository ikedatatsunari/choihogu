import assert from 'node:assert/strict';
import { test } from 'node:test';

import { figureShape } from '../src/lib/figure-shape.ts';
import { MOVES, framesFor } from '../src/lib/moves.ts';
import { mirror, poseAt } from '../src/lib/pose.ts';

test('人物イラスト：すべての動きの各コマで形が作れる（数値が壊れない）', () => {
  for (const m of MOVES) {
    for (const p of [...framesFor(m), ...framesFor(m).map(mirror)]) {
      const f = figureShape(p);
      for (const [k, d] of Object.entries(f)) {
        assert.ok(!/NaN|Infinity/.test(d), `${m.id} ${k}`);
        if (['legs', 'arms', 'torso', 'head', 'hair', 'hands'].includes(k)) assert.ok(d.startsWith('M'), `${m.id} ${k}`);
      }
    }
  }
});

test('人物イラスト：動きの途中（補間したポーズ）でも形が作れる', () => {
  for (const m of MOVES) {
    const fr = framesFor(m);
    for (const sec of [0, 0.7, 1.3, 2.9, 6.1]) {
      const f = figureShape(poseAt(fr, m.motion, sec, m.segs, !!m.glide));
      assert.ok(!/NaN/.test(Object.values(f).join('')), m.id);
    }
  }
});

test('人物イラスト：前屈で頭が下がると顔を描かず後頭部を見せる', () => {
  const m = MOVES.find((x) => x.id === 'forward-fold');
  assert.ok(m);
  const fr = framesFor(m);
  const f = figureShape(fr[fr.length - 1]);
  assert.equal(f.eyes, '');
  const up = figureShape(fr[0]);
  assert.notEqual(up.eyes, '');
});
