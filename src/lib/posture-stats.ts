/** 姿勢キープモードの記録と集計。端末内だけに保存する */
export type PostureLog = {
  /** 始めた時刻（ISO） */
  at: string;
  /** 見守った秒数（いつもの姿勢を覚えている間・AirPods の値が届かない間は除く） */
  sec: number;
  /** そのうち、いい姿勢だった秒数 */
  okSec: number;
  /** お知らせした回数 */
  alerts: number;
};

export const MAX_POSTURE_LOG = 1000;
/** これより短い見守りは記録しない */
export const MIN_POSTURE_SEC = 30;

export type PostureSummary = {
  count: number;
  sec: number;
  okSec: number;
  alerts: number;
  /** キープ率 0〜100（記録がなければ null） */
  rate: number | null;
  /** 1時間あたりのお知らせ回数（記録がなければ null） */
  alertsPerHour: number | null;
};

export function summarize(logs: PostureLog[]): PostureSummary {
  const sec = logs.reduce((a, x) => a + x.sec, 0);
  const okSec = logs.reduce((a, x) => a + Math.min(x.okSec, x.sec), 0);
  const alerts = logs.reduce((a, x) => a + x.alerts, 0);
  return {
    count: logs.length,
    sec,
    okSec,
    alerts,
    rate: sec > 0 ? Math.round((okSec / sec) * 100) : null,
    alertsPerHour: sec >= 60 ? Math.round((alerts / (sec / 3600)) * 10) / 10 : null,
  };
}

const inRange = (l: PostureLog, from: Date, to: Date) => {
  const t = new Date(l.at).getTime();
  return t >= from.getTime() && t < to.getTime();
};

export function postureMonth(logs: PostureLog[], y: number, m: number) {
  const inMonth = logs.filter((l) => inRange(l, new Date(y, m, 1), new Date(y, m + 1, 1)));
  const days = new Date(y, m + 1, 0).getDate();
  // 1〜7日・8〜14日…の週ごとのキープ率
  const weeks = Array.from({ length: Math.ceil(days / 7) }, (_, i) =>
    summarize(inMonth.filter((l) => inRange(l, new Date(y, m, 1 + i * 7), new Date(y, m, Math.min(days + 1, 8 + i * 7))))),
  );
  const daysUsed = new Set(inMonth.map((l) => new Date(l.at).getDate())).size;
  return { ...summarize(inMonth), weeks, days: daysUsed };
}

/** 今日と直近7日（今日を含む）の集計。ウィジェットと姿勢キープ画面で使う */
export function postureRecent(logs: PostureLog[], now: Date) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  const weekAgo = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6);
  return {
    today: summarize(logs.filter((l) => inRange(l, today, tomorrow))),
    week: summarize(logs.filter((l) => inRange(l, weekAgo, tomorrow))),
  };
}

/** 「1時間23分」「12分」 */
export function fmtDuration(sec: number): string {
  const min = Math.round(sec / 60);
  if (min < 60) return `${min}分`;
  return `${Math.floor(min / 60)}時間${min % 60 ? `${min % 60}分` : ''}`;
}

/** 前の期間とのキープ率の差（ポイント）。どちらかの記録がなければ null */
export function rateDiff(cur: PostureSummary, prev: PostureSummary): number | null {
  return cur.rate === null || prev.rate === null ? null : cur.rate - prev.rate;
}
