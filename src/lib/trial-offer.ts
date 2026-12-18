/** 無料体験の案内を出してよいか（純粋関数・テスト対象） */
export const OFFER_MIN_SESSIONS = 2;
export const OFFER_INTERVAL_DAYS = 5;
export const OFFER_MAX_TIMES = 4;

/**
 * ほぐし終わりの画面に、Plus の無料体験カードを出すか。
 * 2回目以降のほぐし後、前回から5日以上あけて、合計4回まで。
 */
export function shouldOfferTrial(
  completedCount: number,
  isPlus: boolean,
  lastOfferedAt: string | undefined,
  offeredTimes: number,
  now: Date,
): boolean {
  if (isPlus) return false;
  if (completedCount < OFFER_MIN_SESSIONS) return false;
  if (offeredTimes >= OFFER_MAX_TIMES) return false;
  if (lastOfferedAt && now.getTime() - new Date(lastOfferedAt).getTime() < OFFER_INTERVAL_DAYS * 86400000) return false;
  return true;
}

export const TRIAL_DAYS = 7;
/** 無料期間が終わる何日前に知らせるか */
export const TRIAL_REMIND_DAYS_BEFORE = 2;

/**
 * 無料体験が終わる2日前のお知らせ時刻。
 * はじめた時刻の5日後。夜遅く・朝早くにならないよう、10時〜21時におさめる。
 */
export function trialReminderAt(start: Date, trialDays = TRIAL_DAYS, before = TRIAL_REMIND_DAYS_BEFORE): Date {
  const at = new Date(start.getTime() + (trialDays - before) * 86400000);
  const h = at.getHours();
  if (h < 10) at.setHours(10, 0, 0, 0);
  else if (h >= 21) at.setHours(20, 0, 0, 0);
  return at;
}
