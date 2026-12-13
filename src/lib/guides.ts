import { speechSeconds } from './routine.ts';
import type { SessionKind } from './types.ts';

export type GuideKind = Exclude<SessionKind, 'stretch'>;

export type GuideStep = {
  /** 画面の大きな文字 */
  label: string;
  /** 開始時に読み上げる文 */
  say: string;
  seconds: number;
  /** 円の動き：in=広がる out=縮む hold=そのまま */
  shape: 'in' | 'hold' | 'out' | 'still';
  /** 画面の補足 */
  hint?: string;
};

export const GUIDE_INFO: Record<GuideKind, { title: string; sub: string }> = {
  breath: { title: '1分の呼吸', sub: '動けない場所でも。吸う・止める・吐くを声に合わせて' },
  eyes: { title: '目の休憩', sub: '画面から目を離して、遠くを見る・閉じる・まばたき' },
};

/** 4秒吸う・2秒止める・6秒吐く を4回 */
function breath(): GuideStep[] {
  const out: GuideStep[] = [
    { label: 'じゅんび', say: '1分の呼吸です。背すじを、軽く伸ばして、肩の力を、抜きましょう。', seconds: 6, shape: 'still', hint: '目は閉じても、開けたままでも' },
  ];
  for (let i = 0; i < 4; i++) {
    out.push({ label: '吸って', say: i === 0 ? '鼻から、ゆっくり、吸って' : '吸って', seconds: 4, shape: 'in' });
    out.push({ label: '止めて', say: '止めて', seconds: 2, shape: 'hold' });
    out.push({ label: '吐いて', say: i === 0 ? '口から、細く、長く、吐いて' : '吐いて', seconds: 6, shape: 'out' });
  }
  out.push({ label: 'おわり', say: 'ふだんの呼吸に、戻しましょう。', seconds: 4, shape: 'still' });
  return out;
}

function eyes(): GuideStep[] {
  return [
    { label: 'じゅんび', say: '目の休憩です。画面から、目を離しましょう。', seconds: 5, shape: 'still' },
    { label: '遠くを見る', say: 'できるだけ遠くを、ぼんやり、眺めます。窓の外や、部屋の、いちばん奥へ。', seconds: 20, shape: 'still', hint: '6メートルくらい先がめやす' },
    { label: 'ぎゅっと閉じる', say: '目を、ぎゅっと閉じて。', seconds: 3, shape: 'out' },
    { label: 'ぱっと開く', say: 'ぱっと開きます。', seconds: 3, shape: 'in' },
    { label: 'ぎゅっと閉じる', say: 'もう一度、ぎゅっと。', seconds: 3, shape: 'out' },
    { label: 'ぱっと開く', say: 'ぱっと。', seconds: 3, shape: 'in' },
    { label: '目を閉じて休む', say: '目を閉じて、手のひらで、軽くおおいます。押さえずに、暗さを、感じるだけ。', seconds: 15, shape: 'hold', hint: '手を温めてからだと心地よい' },
    { label: 'ゆっくり開ける', say: 'ゆっくり、目を開けて。まばたきを、数回。', seconds: 6, shape: 'in' },
  ];
}

/** 読み上げが入りきるよう秒数を整える */
export function buildGuide(kind: GuideKind, rate = 1): GuideStep[] {
  const raw = kind === 'breath' ? breath() : eyes();
  return raw.map((s) => ({ ...s, seconds: Math.max(s.seconds, Math.ceil(speechSeconds(s.say, rate))) }));
}

export function guideSeconds(steps: GuideStep[]): number {
  return steps.reduce((a, s) => a + s.seconds, 0);
}
