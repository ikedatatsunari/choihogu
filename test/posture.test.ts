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

test('外していた間（値が来ない）は数え直す', () => {
  const w = createPostureWatch(opt);
  run(w, 0, 3500, 0);
  run(w, 3750, 40000, -20);
  const after = run(w, 50000, 100000, -20);
  assert.equal(after.filter((x) => x === 'alert').length, 0);
});
