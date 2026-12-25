import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FRAME_TOP, figureShape, HAND_R, HEAD_R } from '../src/lib/figure-shape.ts';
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

test('人物イラスト：どの動きも、行き・止まり・戻り・呼吸の揺れまで、線の太さを含めて絵の枠の内側に収まる', () => {
  // Figure.tsx の線の太さ：袖のふち 9.5（丸い端）、手は半径 3.1 にふち 1.2、髪は頭の中心から約 12.4×HS とふち 1
  const SLEEVE = 9.5 / 2;
  const HS = HEAD_R / 8.6;
  const MARGIN = 0.3;
  for (const m of MOVES) {
    const segs = m.segs ?? [2];
    const n = framesFor(m).length;
    let cycle = 0;
    for (let j = 0; j < n; j++) cycle += segs[j % segs.length] || 2;
    const end = m.motion === 'hold' ? 9 : cycle * 2;
    for (const fr of [framesFor(m), framesFor(m).map(mirror)]) {
      for (let sec = 0; sec <= end; sec += 0.01) {
        const p = poseAt(fr, m.motion, sec, m.segs, !!m.glide);
        const arm = [p.shL, p.elL, p.haL, p.shR, p.elR, p.haR];
        const top = Math.min(...arm.map((q) => q[1] - SLEEVE), p.haL[1] - HAND_R - 0.6, p.haR[1] - HAND_R - 0.6, p.head[1] - 12.4 * HS - 0.5);
        assert.ok(top >= FRAME_TOP + MARGIN, `${m.id} ${sec.toFixed(2)}秒 上 ${top.toFixed(2)}`);
        for (const q of arm) assert.ok(q[0] - SLEEVE >= 0 && q[0] + SLEEVE <= 100, `${m.id} ${sec.toFixed(2)}秒 横 ${q[0]}`);
      }
    }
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

test('人物イラスト：背中で手を組む動きは腕を胴の後ろに、目を覆う動きは顔の前に描く', () => {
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
  const eye = at('eye-rest');
  assert.ok(eye.armsOver.startsWith('M') && eye.arms === '');
  // ふつうの動きは今までどおり（胴の前・顔の後ろ）
  const f = at('shrug');
  assert.ok(f.arms.startsWith('M') && f.armsBack === '' && f.armsOver === '');
});

test('人物イラスト：背中で手を組む動きは、手が胴から離れているあいだに前後を切り替える', () => {
  const m = MOVES.find((x) => x.id === 'p-hands-back')!;
  const fr = framesFor(m);
  let prev = layerAt(layersFor(m), fr.length, m.motion, 0, m.segs, false);
  for (let sec = 0; sec <= 2.5; sec += 0.02) {
    const layer = layerAt(layersFor(m), fr.length, m.motion, sec, m.segs, false);
    if (layer !== prev) {
      const p = poseAt(fr, m.motion, sec, m.segs, false);
      // 胴の左右のふち（肩の内側から腰のふちへ）より外に、手の円がある
      const edgeL = 40 + ((p.haL[1] - 31) / 30) * 3.5;
      assert.ok(p.haL[0] + HAND_R < edgeL && p.haR[0] - HAND_R > 100 - edgeL, `切り替え ${sec} ${p.haL} ${p.haR}`);
    }
    prev = layer;
  }
  assert.equal(prev, 'back');
});

test('人物イラスト：両手が重なるときは1つの形に描き、輪郭が透けて重ならない', () => {
  let overlapped = 0;
  for (const { m, p } of samples()) {
    const d = Math.hypot(p.haL[0] - p.haR[0], p.haL[1] - p.haR[1]);
    if (d >= HAND_R * 2) continue;
    overlapped++;
    const f = figureShape(p, 'front');
    assert.equal(f.hands.split('M').length - 1, 1, `${m.id} ${d}`);
  }
  assert.ok(overlapped > 0);
});

test('人物イラスト：顔の前に描く腕は、手と前腕だけが顔にかかり、肩から上腕は顔にかからない', () => {
  for (const { m, p } of samples()) {
    if (!(m.layers ?? []).includes('over')) continue;
    for (const [s, e] of [[p.shL, p.elL], [p.shR, p.elR]] as const) {
      const dx = e[0] - s[0];
      const dy = e[1] - s[1];
      const t = Math.max(0, Math.min(1, ((p.head[0] - s[0]) * dx + (p.head[1] - s[1]) * dy) / (dx * dx + dy * dy || 1)));
      const d = Math.hypot(s[0] + dx * t - p.head[0], s[1] + dy * t - p.head[1]);
      assert.ok(d >= HEAD_R + 4.75, `${m.id} 上腕 ${d}`);
    }
  }
});

test('人物イラスト：腕を動かす途中で、手が肩へ折りたたまれない', () => {
  for (const m of MOVES) {
    for (const fr of [framesFor(m), framesFor(m).map(mirror)]) {
      const n = fr.length;
      const pairs = m.motion === 'hold' ? fr.slice(0, -1).map((_, i) => [i, i + 1]) : fr.map((_, i) => [i, (i + 1) % n]);
      for (const [i, j] of pairs) {
        for (const [sh, ha] of [['shL', 'haL'], ['shR', 'haR']] as const) {
          const reach = (p: typeof fr[0]) => Math.hypot(p[ha][0] - p[sh][0], p[ha][1] - p[sh][1]);
          const lo = Math.min(reach(fr[i]), reach(fr[j]));
          for (let t = 0; t <= 1.0001; t += 0.1) assert.ok(reach(lerpPose(fr[i], fr[j], t)) >= Math.min(lo * 0.8, lo - 1), `${m.id} ${sh} t=${t.toFixed(1)} ${reach(lerpPose(fr[i], fr[j], t)).toFixed(2)} ${lo.toFixed(2)}`);
        }
      }
    }
  }
});

test('人物イラスト：手を下ろしている姿勢では、肩と上腕が顔にかからない', () => {
  for (const { m, p } of samples()) {
    if (p.head[1] > p.neck[1] - 3) continue; // 前屈で後頭部だけ見えるときは顔がない
    // 首を横やななめに倒す動きは、頭が肩に近づく（手前に出る）のが正しい形
    if (Math.abs(p.head[0] - (p.shL[0] + p.shR[0]) / 2) > 2) continue;
    const chin = p.head[1] + HEAD_R;
    // 前屈の途中で、あごが肩より下へもぐるときは、頭が肩の手前にあるのが正しい重なり
    if (chin > Math.min(p.shL[1], p.shR[1])) continue;
    if (p.haL[1] < chin || p.haR[1] < chin) continue;
    for (const [s, e] of [[p.shL, p.elL], [p.shR, p.elR]] as const) {
      const dx = e[0] - s[0];
      const dy = e[1] - s[1];
      const t = Math.max(0, Math.min(1, ((p.head[0] - s[0]) * dx + (p.head[1] - s[1]) * dy) / (dx * dx + dy * dy || 1)));
      const d = Math.hypot(s[0] + dx * t - p.head[0], s[1] + dy * t - p.head[1]);
      assert.ok(d >= HEAD_R + 4.75 - 0.25, `${m.id} 上腕 ${d.toFixed(2)} 頭 ${p.head}`); // ふちが触れる程度は許す
    }
  }
});
