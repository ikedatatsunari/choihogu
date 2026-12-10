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

export function sessionsInWeek(sessions: Session[], now: Date): Session[] {
  const start = weekStart(now).getTime();
  const end = start + 7 * 86_400_000;
  return sessions.filter((s) => {
    const t = new Date(s.at).getTime();
    return t >= start && t < end;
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
