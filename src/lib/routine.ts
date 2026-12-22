import { MOVES, getMove, type Move } from './moves.ts';
import type { Area, Settings } from './types.ts';

export type Side = 'right' | 'left' | null;
export type Segment = { moveId: string; side: Side; seconds: number };

export const SIDE_LABEL = { right: '右', left: '左' } as const;

/** 再現性のある乱数（同じ日・同じ回なら同じおすすめになる） */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function daySeed(d: Date, minutes: number, nth: number): number {
  return (d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()) * 100 + minutes * 10 + nth;
}

export function eligibleMoves(s: Settings, plus = false): Move[] {
  return MOVES.filter((m) => {
    if (m.plus && !plus) return false;
    if (s.hiddenMoves.includes(m.id)) return false;
    if (s.quietMode && !m.quiet) return false;
    if (m.posture === 'stand' && (!s.allowStanding || s.quietMode)) return false;
    return true;
  });
}

export function moveTotal(m: Move): number {
  return m.sided ? m.seconds * 2 : m.seconds;
}

export function segmentsOf(m: Move): Segment[] {
  return m.sided
    ? [
        { moveId: m.id, side: 'right', seconds: m.seconds },
        { moveId: m.id, side: 'left', seconds: m.seconds },
      ]
    : [{ moveId: m.id, side: null, seconds: m.seconds }];
}

// ---- 時間帯 ----

export type Slot = 'morning' | 'noon' | 'evening' | 'other';

export const SLOT_INFO: Record<Slot, { title: string; sub: string; areas: Area[]; stand: number }> = {
  morning: { title: '始業前の1分', sub: '体を起こす、背中・腰・脚の動き多め', areas: ['back', 'waist', 'legs'], stand: 2 },
  noon: { title: 'お昼明けの1分', sub: 'お昼のあとに。首・肩と、立つ動きも', areas: ['neck', 'shoulder'], stand: 3 },
  evening: { title: '終業前後の1分', sub: '一日の終わりに。目・首・肩をゆるめる', areas: ['eyes', 'neck', 'shoulder'], stand: 0.5 },
  other: { title: 'すきま時間の1分', sub: '', areas: [], stand: 1 },
};

/** 時刻から時間帯を決める */
export function slotOf(d: Date): Slot {
  const h = d.getHours();
  if (h >= 5 && h < 11) return 'morning';
  if (h >= 12 && h < 15) return 'noon';
  if (h >= 17 && h < 23) return 'evening';
  return 'other';
}

/**
 * 部位の好みに合わせて、指定分数ぶんの動きを選ぶ（純粋関数）。時間帯を渡すとその時間に合う動きを出やすくする。
 * 長さは、説明を読む準備と動きのあいだの間も含めた再生時間で数え、指定分数の±10%に収める。
 * plus: Plus 専用の動きも使う。plusBoost: Plus 専用の動きを出やすくする倍率（コース用）
 * speech: 読み上げ時間の数え方（録音した声なら録音の長さ）。再生する画面と同じものを渡す
 */
export function buildRoutine(
  s: Settings,
  minutes: number,
  seed: number,
  slot: Slot = 'other',
  plus = false,
  plusBoost = 1,
  speech: SpeechTimer = speechSeconds,
): Segment[] {
  const rand = rng(seed);
  const pool = eligibleMoves(s, plus);
  if (pool.length === 0) return [];
  const rate = s.voiceRate || 1;
  const target = minutes * 60;
  const lo = target * 0.9;
  const hi = target * 1.1;
  const info = SLOT_INFO[slot];
  const weight = (m: Move) =>
    (1 + 3 * m.areas.filter((a) => s.areas.includes(a)).length + 2 * m.areas.filter((a) => info.areas.includes(a)).length) *
    (m.posture === 'stand' ? info.stand : 1) *
    (m.plus ? plusBoost : 1);
  const breath = pool.find((m) => m.id === 'breath');
  const others = pool.filter((m) => m.id !== 'breath');
  // ほかに出せる動きがないときは、深呼吸1回だけ（2回続けない）
  if (others.length === 0) return breath ? segmentsOf(breath) : [];
  // 3分以上は最後に深呼吸でしめる
  const closing = minutes >= 3 ? breath : undefined;
  // 2つ目以降に置いたときの長さ（準備・間を含む）
  const cost = new Map(pool.map((m) => [m.id, playSeconds(segmentsOf(m), rate, speech) + GAP_SECONDS]));

  const arrange = (picked: Move[]) => {
    // 座る動き → 立つ動き の順に並べ、最後に深呼吸
    const sorted = [...picked].sort((a, b) => (a.posture === b.posture ? 0 : a.posture === 'sit' ? -1 : 1));
    if (closing) sorted.push(closing);
    return sorted.flatMap(segmentsOf);
  };

  const pickOnce = (): Move[] => {
    const left = [...others];
    const picked: Move[] = [];
    // 先頭の動きには間がつかない
    let total = -GAP_SECONDS + (closing ? cost.get(closing.id)! : 0);
    while (left.length) {
      const sum = left.reduce((acc, m) => acc + weight(m), 0);
      let r = rand() * sum;
      let idx = 0;
      for (; idx < left.length - 1; idx++) {
        r -= weight(left[idx]);
        if (r <= 0) break;
      }
      const m = left.splice(idx, 1)[0];
      const c = cost.get(m.id)!;
      if (total + c > hi && picked.length > 0) continue;
      picked.push(m);
      total += c;
      if (total >= target * 0.97) break;
    }
    return picked;
  };

  // 選び方を何通りか試し、±10%に入った最初の並びを使う（入らなければいちばん近いもの）
  let best: Segment[] = [];
  let bestDiff = Infinity;
  for (let attempt = 0; attempt < 30; attempt++) {
    const segs = arrange(pickOnce());
    const total = playSeconds(segs, rate, speech);
    if (total >= lo && total <= hi) return segs;
    const diff = Math.abs(total - target);
    if (diff < bestDiff) {
      best = segs;
      bestDiff = diff;
    }
  }
  return best;
}

export function singleMoveRoutine(id: string): Segment[] {
  const m = getMove(id);
  return m ? segmentsOf(m) : [];
}

/** 予定の動きの半分以上の時間を動いたら、終わったこととして数える（スキップばかりの回は数えない） */
export function isCompleted(workedSec: number, plannedSec: number): boolean {
  return plannedSec > 0 && workedSec >= plannedSec / 2;
}

export function routineSeconds(segs: Segment[]): number {
  return segs.reduce((a, x) => a + x.seconds, 0);
}

/** 再生したときの長さ（秒）。動いている時間に、説明を読む準備と動きのあいだの間を足したもの */
export function playSeconds(segs: Segment[], rate = 1, speech: SpeechTimer = speechSeconds): number {
  return buildSteps(segs, rate, speech).reduce((a, x) => a + x.seconds, 0);
}

// ---- 再生用のステップ ----

export type Step = {
  kind: 'prep' | 'work';
  seg: number;
  seconds: number;
  /** このステップの開始時に読み上げる文 */
  say: string;
  /** 読み上げ前の無音の間（秒）。前の動きの余韻 */
  lead?: number;
};

/** 動きと動きのあいだの間（秒） */
export const GAP_SECONDS = 2;

/** 日本語の読み上げ時間のめやす（約7文字/秒。高音質の声はややゆっくりなので控えめに見積もる） */
export function speechSeconds(text: string, rate = 1): number {
  return text.length / (7 * rate);
}

/** 録音の単位（「。」までの1文）に分ける */
export function splitLines(text: string): string[] {
  return text
    .split(/(?<=。)/)
    .map((t) => t.trim())
    .filter(Boolean);
}

/** 文を読み上げるのにかかる秒数を返す関数。録音した声なら録音の長さ、端末の声なら文字数から見積もる */
export type SpeechTimer = (text: string, rate: number) => number;

/** 録音した文と文のあいだの間（秒）。voice.ts の再生と同じ */
const CLIP_GAP_SEC = 0.12;

/** 録音の長さ（ミリ秒）の表から、読み上げ時間を返す関数を作る。録音のない文がまじるときは文字数から見積もる（再生も端末の声になるため） */
export function clipSpeech(msOf: Record<string, { ms: number }>): SpeechTimer {
  return (text, rate) => {
    const lines = splitLines(text);
    let sec = 0;
    for (const l of lines) {
      const c = msOf[l];
      if (!c) return speechSeconds(text, rate);
      sec += c.ms / 1000 / rate;
    }
    return sec + CLIP_GAP_SEC * Math.max(0, lines.length - 1);
  };
}

export function cueText(m: Move, side: Side): string {
  return m.cue.replaceAll('{side}', side ? SIDE_LABEL[side] : '');
}

/** セグメント列を「準備→実施」のステップ列にする。準備時間は説明を読み終えられる長さを確保する */
export function buildSteps(segs: Segment[], rate = 1, speech: SpeechTimer = speechSeconds): Step[] {
  const steps: Step[] = [];
  segs.forEach((seg, i) => {
    const m = getMove(seg.moveId);
    if (!m) return;
    const secondSide = seg.side === 'left' && segs[i - 1]?.moveId === seg.moveId;
    let say: string;
    if (secondSide) {
      say = '続いて、左側です。';
    } else {
      const head = i === 0 ? 'はじめます。' : '次は、';
      const side = seg.side ? `${SIDE_LABEL[seg.side]}側から。` : '';
      say = `${head}${m.name}。${side}${cueText(m, seg.side)}`;
    }
    // 説明を読み終えるまで待つので上限は設けない（遅い声でも、ここで数えた長さが実際の長さになる）
    const prep = Math.max(secondSide ? 3 : 4, Math.ceil(speech(say, rate)) + 1);
    const lead = i > 0 ? GAP_SECONDS : 0;
    steps.push({ kind: 'prep', seg: i, seconds: prep + lead, say, lead });
    steps.push({ kind: 'work', seg: i, seconds: seg.seconds, say: 'どうぞ。' });
  });
  return steps;
}
