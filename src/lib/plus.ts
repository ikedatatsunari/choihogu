import { getMove, type Move } from './moves.ts';
import { segmentsOf, type Segment } from './routine.ts';
import type { CustomRoutine } from './types.ts';

/** App Store Connect に登録する買い切り（非消耗型）の製品ID */
/** 買い切り（非消耗型） */
export const PLUS_PRODUCT_ID = 'jp.choihogu.app.plus';
/** 自動更新の購読（同じグループ。年額は7日間の無料体験つき） */
export const PLUS_YEARLY_ID = 'jp.choihogu.app.plus.yearly';
export const PLUS_MONTHLY_ID = 'jp.choihogu.app.plus.monthly';
export const PLUS_SUB_IDS = [PLUS_YEARLY_ID, PLUS_MONTHLY_ID];
export const PLUS_ALL_IDS = [PLUS_PRODUCT_ID, ...PLUS_SUB_IDS];
export type PlusPlan = 'yearly' | 'monthly' | 'lifetime';
export const PLAN_ID: Record<PlusPlan, string> = { yearly: PLUS_YEARLY_ID, monthly: PLUS_MONTHLY_ID, lifetime: PLUS_PRODUCT_ID };
export const TERMS_URL = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';
export const PRIVACY_URL = 'https://choihogu.netlify.app/privacy';
/** false の間は Plus を「制作中」として見せるだけ（購入不可）。次のバージョンで true にする */
export const PLUS_OPEN = true;
/** Plus 限定の項目に付ける目印 */
export const PLUS_TAG = PLUS_OPEN ? '（Plus）' : '（Plus・制作中）';
export const MAX_CUSTOMS = 5;
export const MAX_CUSTOM_MOVES = 12;

export const PLUS_FEATURES = [
  { title: '目的別コース', body: '首・肩7日間、腰まわり14日間など。毎日少しずつ変わるメニューで続けられます' },
  { title: '姿勢キープモード', body: 'AirPods を着けて仕事をするだけ。うつむきが続いたら、ほかのアプリを使っていても声と通知でお知らせ。環境音10種つき。キープ率を記録して、ウィジェットでも確認できます' },
  { title: 'Plus 専用の動き20種', body: '首をゆっくり回す・肩甲骨を寄せる・骨盤を前後に動かすなど。おすすめやコースにも入ります' },
  { title: '声を選べる', body: 'ずんだもん・青山龍星・夜語トバリ・剣崎雌雄の声で案内' },
  { title: 'ショートカット・Siri・アクションボタン', body: '「1分ほぐす」「今日のコース」などを、ボタンひとつや声ではじめられます' },
  { title: 'マイメニュー', body: '好きな動きを好きな順に並べて、最大5つまで保存できます' },
  { title: '10分メニュー', body: '昼休みや仕事終わりに、じっくりほぐす長めのメニュー' },
  { title: '終業ルーティン', body: '終業時刻に、3分の声ガイドで今日をしめくくる' },
  { title: '月間レポート', body: '時間帯・曜日・気分・姿勢キープ率の変化を月ごとにふり返る' },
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
