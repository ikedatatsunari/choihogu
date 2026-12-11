import { DEFAULT_NUDGES, type NudgeKind, type Settings } from './types.ts';

export const NUDGE_LABEL: Record<NudgeKind, { title: string; sub: string }> = {
  eyes: { title: '目を休める', sub: '20秒だけ遠くを見る' },
  jaw: { title: '食いしばり', sub: '奥歯の力をゆるめる' },
  posture: { title: '姿勢', sub: '肩を下ろす・背中を伸ばす' },
};

const TEXTS: Record<NudgeKind, [string, string][]> = {
  eyes: [
    ['20秒だけ、遠くを見ませんか', '画面から目を離して、窓の外や部屋の奥をぼんやり'],
    ['目を休める20秒', 'まばたきを数回して、遠くの一点を眺めましょう'],
    ['画面との距離、近くなっていませんか', '少し離れて、遠くを20秒'],
  ],
  jaw: [
    ['奥歯、噛みしめていませんか？', '上下の歯をそっと離して、舌は上あごへ'],
    ['口元の力を、ふっと抜いて', '集中すると奥歯に力が入りがち。いま確かめてみて'],
    ['あごの力、入っていませんか', '唇は閉じて、歯は離す。これがリラックスの形です'],
  ],
  posture: [
    ['肩、上がっていませんか？', 'ストンと下ろして、ひと呼吸'],
    ['背中、丸まっていませんか', '頭のてっぺんを天井へ引っぱられるように'],
    ['画面をのぞき込んでいませんか', 'あごを軽く引いて、背もたれに体をあずけて'],
  ],
};

export type Nudge = { at: Date; title: string; body: string; route?: 'guide-eyes' | 'guide-shutdown' };

/** 予約しておく日数（通知の上限があるので短め。アプリを開くたびに先へ延ばす） */
export const NUDGE_DAYS = 3;
export const MAX_NUDGES = 36;

/**
 * 仕事の曜日・時間帯に、選んだ種類の気づき通知を順番に並べる（純粋関数）。
 * いつものリマインドと重ならないよう、半間隔ずらす。集中タイマー中は鳴らさない。
 */
export function buildNudges(s: Settings, now: Date, busy: [number, number] | null = null, days = NUDGE_DAYS): Nudge[] {
  const n = { ...DEFAULT_NUDGES, ...s.nudges };
  const r = s.reminders;
  if (r.weekdays.length === 0 || r.endHour <= r.startHour) return [];
  const out: Nudge[] = [];
  const remindAt = new Set<number>();
  if (r.enabled) for (let m = r.startHour * 60 + r.intervalMin; m <= r.endHour * 60; m += r.intervalMin) remindAt.add(m);
  let k = 0;
  for (let d = 0; d < days; d++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d);
    if (!r.weekdays.includes(day.getDay())) continue;
    const at = (min: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(min / 60), min % 60);
    if (n.enabled && n.kinds.length > 0) {
      const step = Math.max(15, n.intervalMin);
      for (let min = r.startHour * 60 + Math.round(step / 2); min < r.endHour * 60; min += step) {
        const t = at(min);
        if (t.getTime() <= now.getTime() + 60_000) continue;
        if (busy && t.getTime() >= busy[0] && t.getTime() < busy[1]) continue;
        if ([...remindAt].some((m) => Math.abs(m - min) < 10)) continue;
        const kind = n.kinds[k % n.kinds.length];
        const texts = TEXTS[kind];
        const [title, body] = texts[(day.getDate() + k) % texts.length];
        k++;
        out.push({ at: t, title, body, route: kind === 'eyes' ? 'guide-eyes' : undefined });
      }
    }
    if (n.shutdown) {
      const t = at(r.endHour * 60);
      if (t.getTime() > now.getTime() + 60_000) {
        out.push({ at: t, title: 'おつかれさまでした', body: '3分の終業ルーティンで、今日をしめくくりませんか', route: 'guide-shutdown' });
      }
    }
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, MAX_NUDGES);
}
