import { type Session, type Settings, windowMinutes } from './types.ts';

export const MAX_PENDING = 60;
const QUIET_AFTER_SESSION_MIN = 45;

const MESSAGES = [
  ['ひと息つきませんか', '座ったまま1分、首と肩をほぐしましょう'],
  ['肩、上がっていませんか？', 'ストンと力を抜く1分を'],
  ['画面から目を離す時間です', '1分だけ、体を動かしてリセット'],
  ['ずっと同じ姿勢かも', '声のガイドに合わせて1分ほぐそう'],
  ['ちょっとだけ、ほぐしタイム', '通知をタップするとすぐ始まります'],
];

export type Reminder = { at: Date; title: string; body: string };

/** 仕事の時間帯に一定間隔で並べた、今後の通知を作る（純粋関数） */
export function buildReminders(s: Settings, sessions: Session[], now: Date, days = 14, busy: [number, number] | null = null): Reminder[] {
  const r = s.reminders;
  const [ws, we] = windowMinutes(r);
  if (!r.enabled || r.weekdays.length === 0 || we <= ws) return [];
  const lastSession = sessions.reduce((t, x) => Math.max(t, new Date(x.at).getTime()), 0);
  const out: Reminder[] = [];
  for (let d = 0; d < days && out.length < MAX_PENDING; d++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d);
    if (!r.weekdays.includes(day.getDay())) continue;
    // 始業直後は避けて、開始時刻＋間隔から
    for (let min = ws + r.intervalMin; min <= we; min += r.intervalMin) {
      const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(min / 60), min % 60);
      if (at.getTime() <= now.getTime() + 60_000) continue;
      if (at.getTime() - lastSession < QUIET_AFTER_SESSION_MIN * 60_000) continue;
      // 集中タイマー中は鳴らさない（休憩の通知は別に出る）
      if (busy && at.getTime() >= busy[0] && at.getTime() < busy[1]) continue;
      const [title, body] = MESSAGES[(at.getDate() * 7 + Math.floor(min / r.intervalMin)) % MESSAGES.length];
      out.push({ at, title, body });
      if (out.length >= MAX_PENDING) break;
    }
  }
  return out;
}
