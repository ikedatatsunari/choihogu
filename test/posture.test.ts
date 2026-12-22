import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPostureWatch } from '../src/lib/posture.ts';

const opt = { thresholdDeg: 15, holdSec: 60, cooldownSec: 600, calibrateSec: 3 };

function run(w: ReturnType<typeof createPostureWatch>, from: number, to: number, pitch: number, step = 250) {
  const out: string[] = [];
  for (let t = from; t <= to; t += step) out.push(w.feed(pitch, t));
  return out;
}

test('最初の3秒でいつもの姿勢を覚え、うつむきが60秒続いたら1回だけ知らせる', () => {
  const w = createPostureWatch(opt);
  assert.equal(run(w, 0, 2000, 2)[0], 'calibrating');
  run(w, 2250, 3500, 2);
  assert.ok(Math.abs((w.baseline ?? 0) - 2) < 0.01);
  const tilt = run(w, 4000, 70000, -20);
  assert.equal(tilt.filter((x) => x === 'alert').length, 1);
  // 間をおかずにもう一度うつむいても、10分は知らせない
  const again = run(w, 70250, 200000, -20);
  assert.equal(again.filter((x) => x === 'alert').length, 0);
});

test('途中で顔を上げたら数え直す', () => {
  const w = createPostureWatch(opt);
  run(w, 0, 3500, 0);
  run(w, 3750, 40000, -20);
  assert.equal(w.feed(0, 40250), 'ok');
  const tilt = run(w, 40500, 90000, -20);
  assert.equal(tilt.filter((x) => x === 'alert').length, 0);
});

test('上を向いているのは、うつむきに数えない', () => {
  const w = createPostureWatch(opt);
  run(w, 0, 3500, 0);
  const up = run(w, 3750, 80000, 25);
  assert.equal(up.filter((x) => x !== 'ok').length, 0);
  assert.equal(w.lastDev, 0);
});

test('外していた間（値が来ない）は数え直す', () => {
  const w = createPostureWatch(opt);
  run(w, 0, 3500, 0);
  run(w, 3750, 40000, -20);
  const after = run(w, 50000, 100000, -20);
  assert.equal(after.filter((x) => x === 'alert').length, 0);
});

import { restLeftMin } from '../src/lib/posture.ts';

test('傾きの度数をメーター用に返す（覚えている間は null）', () => {
  const w = createPostureWatch(opt);
  w.feed(0, 0);
  assert.equal(w.lastDev, null);
  run(w, 250, 3500, 0);
  w.feed(-12, 3750);
  assert.ok(Math.abs((w.lastDev ?? 0) - 12) < 0.01);
  w.recalibrate();
  assert.equal(w.lastDev, null);
});

test('ひと休みの残りは分の切り上げ、終われば0', () => {
  assert.equal(restLeftMin(null, 0), 0);
  assert.equal(restLeftMin(15 * 60000, 0), 15);
  assert.equal(restLeftMin(15 * 60000, 60001), 14);
  assert.equal(restLeftMin(15 * 60000, 14 * 60000 + 1), 1);
  assert.equal(restLeftMin(15 * 60000, 15 * 60000), 0);
});
