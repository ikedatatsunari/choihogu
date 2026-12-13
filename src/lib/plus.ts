import { getMove, type Move } from './moves.ts';
import { segmentsOf, type Segment } from './routine.ts';
import type { CustomRoutine } from './types.ts';

/** App Store Connect に登録する買い切り（非消耗型）の製品ID */
export const PLUS_PRODUCT_ID = 'jp.choihogu.app.plus';
/** false の間は Plus を「制作中」として見せるだけ（購入不可）。次のバージョンで true にする */
export const PLUS_OPEN = true;
/** Plus 限定の項目に付ける目印 */
export const PLUS_TAG = PLUS_OPEN ? '（Plus）' : '（Plus・制作中）';
export const MAX_CUSTOMS = 5;
export const MAX_CUSTOM_MOVES = 12;

export const PLUS_FEATURES = [
  { title: '目的別コース', body: '首・肩7日間、腰まわり14日間など。毎日少しずつ変わるメニューで続けられます' },
  { title: 'AirPodsで姿勢チェック', body: 'AirPods を着けて作業するだけ。うつむき姿勢が続いたら、そっとお知らせ' },
  { title: 'ショートカット・Siri・アクションボタン', body: '「1分ほぐす」「今日のコース」などを、ボタンひとつや声ではじめられます' },
  { title: 'マイメニュー', body: '好きな動きを好きな順に並べて、最大5つまで保存できます' },
  { title: '10分メニュー', body: '昼休みや仕事終わりに、じっくりほぐす長めのメニュー' },
  { title: '集中タイマーの長さを選べる', body: '50分＋10分、90分＋15分など、仕事のリズムに合わせて' },
  { title: '気づきリマインダー', body: '仕事中に「遠くを見る」「奥歯をゆるめる」「肩を下ろす」をそっとお知らせ' },
  { title: '終業ルーティン', body: '終業時刻に、3分の声ガイドで今日をしめくくる' },
  { title: '月間レポート', body: '時間帯・曜日・気分の傾向、集中した時間を月ごとにふり返る' },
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
