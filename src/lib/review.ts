import AsyncStorage from '@react-native-async-storage/async-storage';
import * as StoreReview from 'expo-store-review';

import { shouldAskReview } from './review-rule.ts';

const KEY = 'choihogu/review-asked-at';

/** 気分で「すっきり」を選んだあと、条件を満たせば iPhone 標準の評価ダイアログを出す */
export async function maybeAskReview(completedCount: number, feel: number | undefined) {
  try {
    const last = await AsyncStorage.getItem(KEY);
    if (!shouldAskReview(completedCount, feel, last, new Date())) return;
    if (!(await StoreReview.hasAction())) return;
    await AsyncStorage.setItem(KEY, new Date().toISOString());
    // 記録画面の表示が落ち着いてから
    setTimeout(() => StoreReview.requestReview().catch(() => {}), 1200);
  } catch {
    // 評価ダイアログが出せない環境では何もしない
  }
}
