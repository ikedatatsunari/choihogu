import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';

import { MOVES, framesFor } from '../src/lib/moves.ts';

const DIR = 'assets/moves';
const src = readFileSync('src/lib/move-media.ts', 'utf8');
const rows = new Map(
  [...src.matchAll(/^ {2}'([\w-]+)': \{.*loopFrom: ([\d.]+), sec: ([\d.]+) \},$/gm)].map((m) => [m[1], { loopFrom: Number(m[2]), sec: Number(m[3]) }]),
);

test('人物の動画：すべての動きに、動画と3つの絵がある', () => {
  assert.deepEqual([...rows.keys()].sort(), MOVES.map((m) => m.id).sort());
  for (const m of MOVES) {
    for (const x of ['.mp4', '-start.jpg', '.jpg', '-small.jpg']) {
      assert.ok(existsSync(`${DIR}/${m.id}${x}`) && statSync(`${DIR}/${m.id}${x}`).size > 1000, `${m.id}${x}`);
    }
  }
});

test('人物の動画：長さが動きのテンポ（声や音の合図）と合っている', () => {
  for (const m of MOVES) {
    const r = rows.get(m.id);
    assert.ok(r, m.id);
    if (m.motion === 'hold') {
      // 最初の2秒で姿勢に入り、そのあとは5秒ごとの呼吸の揺れをくり返す
      assert.equal(r.loopFrom, 2, m.id);
      assert.ok(Math.abs((r.sec - 2) % 5) < 0.05, `${m.id} ${r.sec}`);
    } else {
      const segs = m.segs ?? [2];
      let cycle = 0;
      for (let j = 0; j < framesFor(m).length; j++) cycle += segs[j % segs.length];
      assert.equal(r.loopFrom, 0, m.id);
      assert.ok(Math.abs(r.sec - cycle) < 0.05, `${m.id} ${r.sec} ${cycle}`);
    }
  }
});

test('人物の動画：音声トラックが入っていない（入ると再生中の音楽を止めてしまう）', () => {
  for (const m of MOVES) {
    const b = readFileSync(`${DIR}/${m.id}.mp4`);
    assert.ok(b.includes('vide'), m.id);
    assert.ok(!b.includes('soun'), m.id);
  }
});

/** mp4 の箱（atom）の中身を取り出す */
function box(b: Buffer, path: string[]): Buffer {
  let from = 0;
  let to = b.length;
  for (const name of path) {
    let at = from;
    while (at < to && b.toString('latin1', at + 4, at + 8) !== name) at += b.readUInt32BE(at);
    assert.ok(at < to, name);
    [from, to] = [at + 8, at + b.readUInt32BE(at)];
  }
  return b.subarray(from, to);
}

test('人物の動画：ファイルの長さが表のとおりで、くり返しで戻る位置にキーフレームがある', () => {
  for (const m of MOVES) {
    const r = rows.get(m.id);
    assert.ok(r, m.id);
    const moov = box(readFileSync(`${DIR}/${m.id}.mp4`), ['moov']);
    const mvhd = box(moov, ['mvhd']);
    assert.equal(mvhd[0], 0, m.id);
    assert.ok(Math.abs(mvhd.readUInt32BE(16) / mvhd.readUInt32BE(12) - r.sec) < 0.05, `${m.id} の長さ`);
    const stss = box(moov, ['trak', 'mdia', 'minf', 'stbl', 'stss']);
    const keys = Array.from({ length: stss.readUInt32BE(4) }, (_, i) => stss.readUInt32BE(8 + i * 4) - 1);
    assert.ok(keys.includes(Math.round(r.loopFrom * 24)), `${m.id} ${r.loopFrom}秒 ${keys}`);
  }
});
