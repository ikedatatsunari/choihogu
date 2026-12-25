import assert from 'node:assert/strict';
import { test } from 'node:test';

import { figureShape, HEAD_R } from '../src/lib/figure-shape.ts';
import { MOVES, framesFor, layersFor } from '../src/lib/moves.ts';
import { layerAt, lerpPose, mirror, poseAt } from '../src/lib/pose.ts';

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

/** アプリの絵の枠（Figure.tsx の viewBox "0 -6 100 116"） */
const TOP = -6;

/** 動きの途中を細かく（コマとコマのあいだを 0.1 刻みで）。左右両方 */
function* samples() {
  for (const m of MOVES) {
    for (const fr of [framesFor(m), framesFor(m).map(mirror)]) {
      const n = fr.length;
      const pairs = n === 1 ? [[0, 0]] : m.motion === 'hold' ? fr.slice(0, -1).map((_, i) => [i, i + 1]) : fr.map((_, i) => [i, (i + 1) % n]);
      for (const [i, j] of pairs) for (let t = 0; t <= 1.0001; t += 0.1) yield { m, p: lerpPose(fr[i], fr[j], t) };
    }
  }
}

test('人物イラスト：どの動きも、動きの途中まで含めて手や腕が絵の枠の上や横で切れない', () => {
  for (const { m, p } of samples()) {
    const top = Math.min(p.haL[1] - 3.7, p.haR[1] - 3.7, p.elL[1] - 4.75, p.elR[1] - 4.75, p.head[1] - HEAD_R * 1.35);
    assert.ok(top >= TOP, `${m.id} 上 ${top}`);
    for (const x of [p.haL[0], p.haR[0], p.elL[0], p.elR[0]]) assert.ok(x - 4.75 >= 0 && x + 4.75 <= 100, `${m.id} 横 ${x}`);
  }
});

test('人物イラスト：腕を上げ下げする途中で、手が顔の前を通らない（肩・ひじを中心に外側を回す）', () => {
  for (const id of ['reach-up', 'stand-reach', 'p-arm-raise', 'side-bend']) {
    for (const { m, p } of samples()) {
      if (m.id !== id) continue;
      for (const h of [p.haL, p.haR]) {
        const d = Math.hypot(h[0] - p.head[0], h[1] - p.head[1]);
        // 手の中心が顔の下半分（あご・ほお）に入らない
        assert.ok(!(d < HEAD_R && h[1] > p.head[1]), `${id} 手 ${h} 頭 ${p.head}`);
      }
    }
  }
});

test('人物イラスト：背中で手を組む動きは腕を胴の後ろに、目を覆う・前で組む動きは顔の前に描く', () => {
  const at = (id: string) => {
    const m = MOVES.find((x) => x.id === id)!;
    const fr = framesFor(m);
    // 最後のコマへ移りきったところ（hold は2秒で移る。loop は1コマ目から2コマ目へ移りきる時刻）
    const sec = m.motion === 'hold' ? 3 : (m.segs?.[0] ?? 2) * 0.99;
    const layer = layerAt(layersFor(m), fr.length, m.motion, sec, m.segs, !!m.glide);
    return figureShape(poseAt(fr, m.motion, sec, m.segs, !!m.glide), layer);
  };
  const back = at('p-hands-back');
  assert.ok(back.armsBack.startsWith('M') && back.arms === '' && back.armsOver === '');
  for (const id of ['eye-rest', 'cat']) {
    const f = at(id);
    assert.ok(f.armsOver.startsWith('M') && f.arms === '', id);
  }
  // ふつうの動きは今までどおり（胴の前・顔の後ろ）
  const f = at('shrug');
  assert.ok(f.arms.startsWith('M') && f.armsBack === '' && f.armsOver === '');
});
