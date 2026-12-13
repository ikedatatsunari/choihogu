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
  shutdown: { title: '終業ルーティン', sub: '3分で今日をしめくくる。ふり返り・呼吸・肩ほぐし' },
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

/** 終業ルーティン：ふり返り→明日の一歩→肩→呼吸（約3分） */
function shutdown(): GuideStep[] {
  const out: GuideStep[] = [
    { label: 'おつかれさま', say: 'きょうも、おつかれさまでした。3分だけ、仕事モードから、切りかえる時間にしましょう。', seconds: 10, shape: 'still' },
    { label: 'できたこと', say: 'きょう、できたことを、ひとつ、思い浮かべてください。小さなことで、大丈夫です。', seconds: 20, shape: 'still', hint: '返信した、会議に出た、それも立派なひとつ' },
    { label: '明日の最初の一歩', say: 'あした、いちばん最初にやることを、ひとつだけ決めましょう。決めたら、きょうはもう、考えなくて大丈夫。', seconds: 20, shape: 'still', hint: 'メモに一行書いておくのもおすすめ' },
    { label: 'デスクを閉じる', say: 'ひらいている画面や、タブを閉じて、机の上を、ひとつだけ片づけましょう。', seconds: 20, shape: 'still' },
    { label: '肩をすくめて', say: '息を吸いながら、両肩を、耳に近づけて。', seconds: 5, shape: 'in' },
    { label: 'ストン', say: '吐きながら、ストンと、落とします。', seconds: 5, shape: 'out' },
    { label: '肩をすくめて', say: 'もう一度。すくめて。', seconds: 4, shape: 'in' },
    { label: 'ストン', say: 'ストン。', seconds: 4, shape: 'out' },
    { label: '肩を後ろに回す', say: '肩を大きく、後ろに回しましょう。ゆっくり、5回。', seconds: 20, shape: 'hold' },
  ];
  for (let i = 0; i < 4; i++) {
    out.push({ label: '吸って', say: i === 0 ? '最後に、呼吸です。鼻から、吸って' : '吸って', seconds: i === 0 ? 5 : 4, shape: 'in' });
    out.push({ label: '吐いて', say: i === 0 ? '口から、長く、吐いて' : '吐いて', seconds: 6, shape: 'out' });
  }
  out.push({ label: 'おしまい', say: 'これで、きょうの仕事は、おしまい。ゆっくり、休んでくださいね。', seconds: 8, shape: 'still' });
  return out;
}

/** 読み上げが入りきるよう秒数を整える */
export function buildGuide(kind: GuideKind, rate = 1): GuideStep[] {
  const raw = kind === 'breath' ? breath() : kind === 'eyes' ? eyes() : shutdown();
  return raw.map((s) => ({ ...s, seconds: Math.max(s.seconds, Math.ceil(speechSeconds(s.say, rate))) }));
}

export function guideSeconds(steps: GuideStep[]): number {
  return steps.reduce((a, s) => a + s.seconds, 0);
}
