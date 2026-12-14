import { GUIDE_INFO, buildGuide, type GuideKind } from './guides.ts';
import { MOVES } from './moves.ts';
import { cueText } from './routine.ts';

/** 合成音声が読み間違えやすい語 */
const READINGS: [string, string][] = [
  ['腰幅', 'こしはば'],
  ['上体', 'じょうたい'],
  ['脇腹', 'わきばら'],
  ['背すじ', 'せすじ'],
  ['一歩', 'いっぽ'],
  ['手前', 'てまえ'],
  ['開きます', 'ひらきます'],
  ['開いて', 'ひらいて'],
  ['開く', 'ひらく'],
  ['床', 'ゆか'],
  ['上げ下げ', 'あげさげ'],
  ['反対回り', 'はんたいまわり'],
  ['反対側', 'はんたいがわ'],
  ['反対', 'はんたい'],
  ['膝', 'ひざ'],
  ['股関節', 'こかんせつ'],
  ['覆います', 'おおいます'],
  ['お尻', 'おしり'],
  ['太もも', 'ふともも'],
  ['背もたれ', 'せもたれ'],
  ['肩甲骨', 'けんこうこつ'],
  ['足首', 'あしくび'],
  ['数回', 'すうかい'],
  ['右腕', 'みぎうで'],
  ['左腕', 'ひだりうで'],
  ['軽め', 'かるめ'],
  ['手を組', 'てを組'],
  ['1分', 'いっぷん'],
];

/** 読み上げ用に、聞き取りやすい形へ整える */
export function forSpeech(text: string): string {
  let t = text.replace(/OK/g, '大丈夫');
  for (const [k, v] of READINGS) t = t.replaceAll(k, v);
  return t;
}

/** 録音した声は「。」で区切った1文ずつ。区切りの単位をそろえる */
export function splitLines(text: string): string[] {
  return text
    .split(/(?<=。)/)
    .map((t) => t.trim())
    .filter(Boolean);
}

/** アプリ内で読み上げる文の固定部分（録音の対象）。動的な文もここで列挙する */
export const EXTRA_LINES: string[] = [
  'はじめます。',
  'どうぞ。',
  '続いて、左側です。',
  '右側から。',
  '左側から。',
  '1',
  '2',
  '3',
  'おつかれさまでした。',
  '再開します。',
  '姿勢キープをはじめます。いつもの姿勢を、覚えますね。',
  'この声でガイドします。',
  '肩の力を抜いて、ゆっくり首を倒します。呼吸は止めずに。',
];

/** 姿勢キープのお知らせ（順に使う） */
export const POSTURE_LINES = ['顔を上げて、肩の力を、抜きましょう。', '背すじを、すっと伸ばしましょう。', '画面から、少し顔を離しましょう。'];

/** 今週○回目（1〜60回） */
export const MAX_WEEK_COUNT = 60;

export function allLines(): string[] {
  const out = new Set<string>();
  const add = (t: string | undefined) => {
    if (t) for (const l of splitLines(t)) out.add(l);
  };
  EXTRA_LINES.forEach(add);
  POSTURE_LINES.forEach(add);
  for (let n = 1; n <= MAX_WEEK_COUNT; n++) add(`今週${n}回目です。`);
  for (const m of MOVES) {
    add(`${m.name}。`);
    add(`次は、${m.name}。`);
    if (m.sided) {
      add(cueText(m, 'right'));
      add(cueText(m, 'left'));
    } else add(cueText(m, null));
    add(m.mid);
    add(m.beats?.up);
    add(m.beats?.down);
    for (const w of m.words ?? []) add(w);
  }
  for (const k of Object.keys(GUIDE_INFO) as GuideKind[]) for (const s of buildGuide(k)) add(s.say);
  return [...out];
}
