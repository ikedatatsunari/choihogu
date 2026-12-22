import type { Session } from './types.ts';

export const WEEKDAY_JP = ['日', '月', '火', '水', '木', '金', '土'];

/** 月曜はじまりの週の開始日 0:00 */
export function weekStart(d: Date): Date {
  const day = (d.getDay() + 6) % 7;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - day);
}

export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 週の目標に数える回か。この版からは完了した回だけ。前の版の記録（counts がない）はこれまでどおり数える */
export function countsForGoal(s: Session): boolean {
  return s.counts ?? true;
}

/** 今週の終わった回（途中までの回は記録には残すが、週の目標やウィジェットの回数には数えない） */
export function sessionsInWeek(sessions: Session[], now: Date): Session[] {
  const ws = weekStart(now);
  const start = ws.getTime();
  // 7日後の0時（夏時間の切り替えがある週も1時間ずれないよう、日付で数える）
  const end = new Date(ws.getFullYear(), ws.getMonth(), ws.getDate() + 7).getTime();
  return sessions.filter((s) => {
    const t = new Date(s.at).getTime();
    return countsForGoal(s) && t >= start && t < end;
  });
}

/** 月〜日の各日に1回以上ほぐしたか */
export function weekDots(sessions: Session[], now: Date): boolean[] {
  const start = weekStart(now);
  const days = new Set(sessionsInWeek(sessions, now).map((s) => dayKey(new Date(s.at))));
  return Array.from({ length: 7 }, (_, i) => days.has(dayKey(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i))));
}

export function todayCount(sessions: Session[], now: Date): number {
  const k = dayKey(now);
  return sessions.filter((s) => dayKey(new Date(s.at)) === k).length;
}

export function totals(sessions: Session[]) {
  const seconds = sessions.reduce((a, s) => a + s.seconds, 0);
  return { count: sessions.length, minutes: Math.round(seconds / 60) };
}

/** 直近 n 週の目標達成数（今週を含む） */
export function achievedWeeks(sessions: Session[], now: Date, goal: number, n = 8): number {
  let c = 0;
  for (let i = 0; i < n; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7 * i);
    if (sessionsInWeek(sessions, d).length >= goal) c++;
  }
  return c;
}

/** 責めない・続けたくなるひとこと */
export function encouragement(weekCount: number, goal: number): string {
  if (weekCount === 0) return '今週の1回目、1分だけほぐしませんか';
  if (weekCount >= goal) return weekCount > goal ? `目標クリア済み。今週${weekCount}回目です` : '今週の目標を達成しました！';
  const rest = goal - weekCount;
  return `目標まであと${rest}回。この調子です`;
}

/**
 * 目標を続けて達成している週の数。
 * 今週がまだ未達でも、先週までの連続は途切れていない扱いにする（週の途中で0にしない）。
 */
export function goalStreak(sessions: Session[], now: Date, goal: number): { weeks: number; thisWeekDone: boolean } {
  const perWeek = weekCounts(sessions);
  const cur = weekStart(now);
  const key = (d: Date) => dayKey(d);
  const thisWeekDone = (perWeek.get(key(cur)) ?? 0) >= goal;
  let weeks = thisWeekDone ? 1 : 0;
  for (let i = 1; i < 520; i++) {
    const d = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() - 7 * i);
    if ((perWeek.get(key(d)) ?? 0) >= goal) weeks++;
    else break;
  }
  return { weeks, thisWeekDone };
}

/** これまでで最も長く目標を続けた週数 */
export function bestGoalStreak(sessions: Session[], goal: number): number {
  const perWeek = weekCounts(sessions);
  const keys = [...perWeek.keys()].sort();
  if (keys.length === 0) return 0;
  const [y, m, d] = keys[0].split('-').map(Number);
  let w = new Date(y, m - 1, d);
  const last = keys[keys.length - 1];
  let best = 0;
  let run = 0;
  while (dayKey(w) <= last) {
    if ((perWeek.get(dayKey(w)) ?? 0) >= goal) best = Math.max(best, ++run);
    else run = 0;
    w = new Date(w.getFullYear(), w.getMonth(), w.getDate() + 7);
  }
  return best;
}

function weekCounts(sessions: Session[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const s of sessions) {
    if (!countsForGoal(s)) continue;
    const k = dayKey(weekStart(new Date(s.at)));
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return m;
}

/** 月曜はじまりのカレンダーのマス（前後の空きは null） */
export function monthCells(year: number, month: number): (number | null)[] {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  return cells;
}

/** その月にほぐした日数・回数・分数 */
export function monthSummary(sessions: Session[], year: number, month: number) {
  const inMonth = sessions.filter((s) => {
    const d = new Date(s.at);
    return d.getFullYear() === year && d.getMonth() === month;
  });
  const days = new Set(inMonth.map((s) => dayKey(new Date(s.at)))).size;
  return { days, count: inMonth.length, minutes: Math.round(inMonth.reduce((a, s) => a + s.seconds, 0) / 60) };
}

/** すっきりした回が多い動き（評価が3回以上ついたものだけ） */
export function feelByMove(sessions: Session[], min = 3): { moveId: string; good: number; rated: number }[] {
  const m = new Map<string, { good: number; rated: number }>();
  for (const s of sessions) {
    if (!s.feel) continue;
    for (const id of new Set(s.moveIds)) {
      const v = m.get(id) ?? { good: 0, rated: 0 };
      v.rated++;
      if (s.feel === 3) v.good++;
      m.set(id, v);
    }
  }
  return [...m.entries()]
    .filter(([, v]) => v.rated >= min)
    .map(([moveId, v]) => ({ moveId, ...v }))
    .sort((a, b) => b.good / b.rated - a.good / a.rated || b.rated - a.rated);
}

export type MonthReport = {
  count: number;
  minutes: number;
  days: number;
  byKind: Record<'stretch' | 'breath' | 'eyes' | 'shutdown', number>;
  /** 朝(〜11時)・昼(11〜15時)・夕方(15〜19時)・夜(19時〜) */
  bySlot: [number, number, number, number];
  byWeekday: number[];
  feel: { good: number; ok: number; meh: number };
  topMoves: { moveId: string; count: number }[];
};

/** 月間レポート（Plus）の集計 */
export function monthReport(sessions: Session[], year: number, month: number): MonthReport {
  const list = sessions.filter((s) => {
    const d = new Date(s.at);
    return d.getFullYear() === year && d.getMonth() === month;
  });
  const byKind = { stretch: 0, breath: 0, eyes: 0, shutdown: 0 };
  const bySlot: [number, number, number, number] = [0, 0, 0, 0];
  const byWeekday = [0, 0, 0, 0, 0, 0, 0];
  const feel = { good: 0, ok: 0, meh: 0 };
  const moves = new Map<string, number>();
  for (const s of list) {
    byKind[s.kind ?? 'stretch']++;
    const d = new Date(s.at);
    const h = d.getHours();
    bySlot[h < 11 ? 0 : h < 15 ? 1 : h < 19 ? 2 : 3]++;
    byWeekday[(d.getDay() + 6) % 7]++;
    if (s.feel === 3) feel.good++;
    else if (s.feel === 2) feel.ok++;
    else if (s.feel === 1) feel.meh++;
    for (const id of new Set(s.moveIds)) moves.set(id, (moves.get(id) ?? 0) + 1);
  }
  const topMoves = [...moves.entries()].map(([moveId, count]) => ({ moveId, count })).sort((a, b) => b.count - a.count).slice(0, 5);
  return {
    count: list.length,
    minutes: Math.round(list.reduce((a, s) => a + s.seconds, 0) / 60),
    days: new Set(list.map((s) => dayKey(new Date(s.at)))).size,
    byKind,
    bySlot,
    byWeekday,
    feel,
    topMoves,
  };
}
