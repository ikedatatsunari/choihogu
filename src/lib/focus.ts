import type { FocusBlock } from './types.ts';

export const FOCUS_PRESETS = [
  { workMin: 25, breakMin: 5, label: '25分集中＋5分休憩' },
  { workMin: 15, breakMin: 3, label: '15分集中＋3分休憩' },
] as const;

/** Plus で使える長さ */
export const PLUS_FOCUS_PRESETS = [
  { workMin: 50, breakMin: 10, label: '50分集中＋10分休憩' },
  { workMin: 90, breakMin: 15, label: '90分集中＋15分休憩' },
] as const;

/** 履歴は直近だけ残す */
export const MAX_FOCUS_LOG = 200;

export type FocusPhase =
  | { phase: 'idle' }
  | { phase: 'work'; block: FocusBlock; endsAt: number; left: number; total: number }
  | { phase: 'break'; block: FocusBlock; endsAt: number; left: number; total: number };

const MIN = 60_000;

export function workEnd(b: FocusBlock): number {
  return new Date(b.startedAt).getTime() + b.workMin * MIN;
}

export function breakEnd(b: FocusBlock): number {
  return workEnd(b) + b.breakMin * MIN;
}

/** 最新のブロックと現在時刻から、いまの状態を求める（純粋関数） */
export function focusPhase(log: FocusBlock[], now: number): FocusPhase {
  const b = log[log.length - 1];
  if (!b || b.stoppedAt) return { phase: 'idle' };
  const we = workEnd(b);
  const be = breakEnd(b);
  if (now < we) return { phase: 'work', block: b, endsAt: we, left: Math.ceil((we - now) / 1000), total: b.workMin * 60 };
  if (now < be) return { phase: 'break', block: b, endsAt: be, left: Math.ceil((be - now) / 1000), total: b.breakMin * 60 };
  return { phase: 'idle' };
}

/** 作業時間を最後までやりきったブロック */
export function isCompleted(b: FocusBlock): boolean {
  return !b.stoppedAt || new Date(b.stoppedAt).getTime() >= workEnd(b);
}

/** その日に終えた集中の回数と分数 */
export function focusOnDay(log: FocusBlock[], day: Date, now: number) {
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
  const end = start + 86_400_000;
  const done = log.filter((b) => {
    const t = workEnd(b);
    return t >= start && t < end && t <= now && isCompleted(b);
  });
  return { count: done.length, minutes: done.reduce((a, b) => a + b.workMin, 0) };
}

/** 集中中・休憩中はいつもの通知を鳴らさないための時間帯 */
export function busyRange(log: FocusBlock[], now: number): [number, number] | null {
  const p = focusPhase(log, now);
  if (p.phase === 'idle') return null;
  return [new Date(p.block.startedAt).getTime(), breakEnd(p.block)];
}

export function fmtClock(sec: number): string {
  const m = Math.floor(sec / 60);
  return `${m}:${String(sec % 60).padStart(2, '0')}`;
}
