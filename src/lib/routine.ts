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
  noon: { title: 'お昼明けの1分', sub: '眠気をリセット。首・肩と、立つ動きも', areas: ['neck', 'shoulder'], stand: 3 },
  evening: { title: '終業前後の1分', sub: '一日の画面疲れに。目・首・肩をゆるめる', areas: ['eyes', 'neck', 'shoulder'], stand: 0.5 },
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

/** 部位の好みに合わせて、指定分数ぶんの動きを選ぶ（純粋関数）。時間帯を渡すとその時間に合う動きを出やすくする */
/** plus: Plus 専用の動きも使う。plusBoost: Plus 専用の動きを出やすくする倍率（コース用） */
export function buildRoutine(s: Settings, minutes: number, seed: number, slot: Slot = 'other', plus = false, plusBoost = 1): Segment[] {
  const rand = rng(seed);
  const pool = eligibleMoves(s, plus);
  if (pool.length === 0) return [];
  const target = minutes * 60 - 8;
  const info = SLOT_INFO[slot];
  const weight = (m: Move) =>
    (1 + 3 * m.areas.filter((a) => s.areas.includes(a)).length + 2 * m.areas.filter((a) => info.areas.includes(a)).length) *
    (m.posture === 'stand' ? info.stand : 1) *
    (m.plus ? plusBoost : 1);
  const picked: Move[] = [];
  let total = 0;
  const left = pool.filter((m) => m.id !== 'breath');
  const breath = pool.find((m) => m.id === 'breath');
  const reserve = minutes >= 3 && breath ? breath.seconds : 0;

  while (left.length) {
    const sum = left.reduce((acc, m) => acc + weight(m), 0);
    let r = rand() * sum;
    let idx = 0;
    for (; idx < left.length - 1; idx++) {
      r -= weight(left[idx]);
      if (r <= 0) break;
    }
    const m = left[idx];
    left.splice(idx, 1);
    const t = moveTotal(m);
    if (total + t + reserve > target + 10) {
      if (total === 0 && picked.length === 0) {
        picked.push(m);
        total += t;
      }
      continue;
    }
    picked.push(m);
    total += t;
    if (total + reserve >= target - 5) break;
  }
  if (picked.length === 0 && breath) picked.push(breath);
  // 座る動き → 立つ動き の順に並べ、最後に深呼吸
  picked.sort((a, b) => (a.posture === b.posture ? 0 : a.posture === 'sit' ? -1 : 1));
  if (reserve && breath) picked.push(breath);
  return picked.flatMap(segmentsOf);
}

export function singleMoveRoutine(id: string): Segment[] {
  const m = getMove(id);
  return m ? segmentsOf(m) : [];
}

export function routineSeconds(segs: Segment[]): number {
  return segs.reduce((a, x) => a + x.seconds, 0);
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

export function cueText(m: Move, side: Side): string {
  return m.cue.replaceAll('{side}', side ? SIDE_LABEL[side] : '');
}

/** セグメント列を「準備→実施」のステップ列にする。準備時間は説明を読み終えられる長さを確保する */
export function buildSteps(segs: Segment[], rate = 1): Step[] {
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
    const prep = Math.min(12, Math.max(secondSide ? 3 : 4, Math.ceil(speechSeconds(say, rate)) + 1));
    const lead = i > 0 ? GAP_SECONDS : 0;
    steps.push({ kind: 'prep', seg: i, seconds: prep + lead, say, lead });
    steps.push({ kind: 'work', seg: i, seconds: seg.seconds, say: 'どうぞ。' });
  });
  return steps;
}
