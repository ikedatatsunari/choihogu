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
