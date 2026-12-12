/** レビュー依頼を出してよいか（純粋関数・テスト対象） */
export const REVIEW_MIN_SESSIONS = 3;
export const REVIEW_INTERVAL_DAYS = 120;

export function shouldAskReview(completedCount: number, feel: number | undefined, lastAskedAt: string | null, now: Date): boolean {
  if (feel !== 3) return false; // 「すっきり」を選んだ直後だけ
  if (completedCount < REVIEW_MIN_SESSIONS) return false;
  if (lastAskedAt && now.getTime() - new Date(lastAskedAt).getTime() < REVIEW_INTERVAL_DAYS * 86400000) return false;
  return true;
}
