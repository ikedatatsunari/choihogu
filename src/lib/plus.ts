import { getMove, type Move } from './moves.ts';
import { segmentsOf, type Segment } from './routine.ts';
import type { CustomRoutine } from './types.ts';

/** App Store Connect に登録する買い切り（非消耗型）の製品ID */
export const PLUS_PRODUCT_ID = 'jp.choihogu.app.plus';
export const MAX_CUSTOMS = 5;
export const MAX_CUSTOM_MOVES = 12;

export const PLUS_FEATURES = [
  { title: 'マイメニュー', body: '好きな動きを好きな順に並べて、最大5つまで保存できます' },
  { title: '10分メニュー', body: '昼休みや仕事終わりに、じっくりほぐす長めのメニュー' },
  { title: '声を選べる', body: '端末に入っている日本語の声から、聞きやすい声を選べます' },
  { title: '集中タイマーの長さを選べる', body: '50分＋10分、90分＋15分など、仕事のリズムに合わせて' },
  { title: 'これからの追加機能', body: 'Plus向けの新機能も、追加料金なしで使えます' },
];

export function customSegments(c: CustomRoutine): Segment[] {
  return c.moveIds.map(getMove).filter((m): m is Move => !!m).flatMap(segmentsOf);
}

/** マイメニューの入力を整える（存在しない動きを除き、上限で切る） */
export function normalizeCustom(c: CustomRoutine): CustomRoutine {
  const name = c.name.trim().slice(0, 20) || 'マイメニュー';
  const moveIds = c.moveIds.filter((id) => !!getMove(id)).slice(0, MAX_CUSTOM_MOVES);
  return { ...c, name, moveIds };
}
