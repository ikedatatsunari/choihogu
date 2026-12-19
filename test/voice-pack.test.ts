import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MOVES } from '../src/lib/moves.ts';
import { buildSteps } from '../src/lib/routine.ts';
import { GUIDE_INFO, buildGuide, type GuideKind } from '../src/lib/guides.ts';
import { allLines, splitLines } from '../src/lib/voice-lines.ts';

const lines = new Set(allLines());

test('動きの案内はすべて録音の対象に入っている', () => {
  for (const m of MOVES) {
    const segs = m.sided
      ? [{ moveId: m.id, side: 'right' as const, seconds: m.seconds }, { moveId: m.id, side: 'left' as const, seconds: m.seconds }]
      : [{ moveId: m.id, side: null, seconds: m.seconds }];
    for (const pre of [[], [{ moveId: 'breath', side: null, seconds: 30 }]]) {
      for (const st of buildSteps([...pre, ...segs] as never)) for (const l of splitLines(st.say)) assert.ok(lines.has(l), l);
    }
  }
  for (const k of Object.keys(GUIDE_INFO) as GuideKind[]) for (const s of buildGuide(k)) for (const l of splitLines(s.say)) assert.ok(lines.has(l), l);
});

for (const name of ['himari', 'tobari', 'kenzaki']) {
  test(`${name} の録音が全文そろっている`, () => {
    const src = readFileSync(new URL(`../src/lib/voice-pack-${name}.ts`, import.meta.url), 'utf8');
    const keys = new Set([...src.matchAll(/^ {2}("(?:[^"\\]|\\.)*"): \{/gm)].map((m) => JSON.parse(m[1]) as string));
    for (const l of lines) assert.ok(keys.has(l), `録音なし: ${l}`);
  });
}

test('外した声（ずんだもん）が保存されていても、端末の声に戻る', async () => {
  const { effectivePack } = await import('../src/lib/voice-packs.ts');
  assert.equal(effectivePack('zundamon' as never, true), 'device');
  assert.equal(effectivePack('zundamon' as never, false), 'device');
});

test('外した声（青山龍星）が保存されていても、端末の声に戻る', async () => {
  const { effectivePack } = await import('../src/lib/voice-packs.ts');
  assert.equal(effectivePack('ryusei' as never, true), 'device');
  assert.equal(effectivePack('ryusei' as never, false), 'device');
});
