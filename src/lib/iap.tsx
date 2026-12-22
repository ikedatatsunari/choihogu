import { getAvailablePurchases, isEligibleForIntroOfferIOS, useIAP, type Purchase } from 'expo-iap';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { isTestFlight } from '../../modules/app-env';
import { cancelTrialReminder, scheduleTrialReminder } from './notifications';
import { PLAN_ID, PLUS_ALL_IDS, PLUS_PRODUCT_ID, PLUS_SUB_IDS, PLUS_YEARLY_ID, type PlusPlan } from './plus';
import { useStore } from './store';
import { trialReminderAt } from './trial-offer';

const ownsAny = (list: Purchase[], ids: string[]) => list.some((p) => ids.includes(p.productId) && p.purchaseState !== 'pending');

const owns = (list: Purchase[]) => ownsAny(list, PLUS_ALL_IDS);

type Owned = { plus: boolean; sub: boolean; yearly: boolean };

/** Apple に今の権利（買い切り・有効な購読）を問い合わせる。確認できなければ null */
async function fetchOwned(): Promise<Owned | null> {
  try {
    const list = (await getAvailablePurchases({ onlyIncludeActiveItemsIOS: true })) ?? [];
    return { plus: owns(list), sub: ownsAny(list, PLUS_SUB_IDS), yearly: ownsAny(list, [PLUS_YEARLY_ID]) };
  } catch {
    return null;
  }
}

/**
 * 起動時と、アプリに戻ったときに購入履歴を確認する。
 * 見つかれば Plus を有効に、確認できたうえで何もなければ（購読が切れた）無効に戻す。
 * 通信できないなど確認に失敗したときは変えない。
 */
export function PlusSync() {
  const { setPlus, revokePlus, markTrialUsed } = useStore();
  const { connected } = useIAP();
  useEffect(() => {
    if (!connected) return;
    const check = () =>
      fetchOwned().then((v) => {
        if (!v) return;
        if (v.sub) markTrialUsed();
        if (v.plus) setPlus(true);
        else {
          revokePlus();
          // 購読が切れていれば、無料期間のお知らせも不要
          cancelTrialReminder();
        }
      });
    check();
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') check();
    });
    return () => sub.remove();
  }, [connected, setPlus, revokePlus, markTrialUsed]);
  return null;
}

export type PlanInfo = { price: string | null; trial: boolean };

export type PlusShop = {
  available: boolean;
  plans: Record<PlusPlan, PlanInfo>;
  busy: boolean;
  message: string | null;
  buy: (plan: PlusPlan) => void;
  restore: () => void;
};

const THANKS = 'Plus が使えるようになりました。ありがとうございます！';

export function usePlusShop(): PlusShop {
  const { data, setPlus, markTrialUsed } = useStore();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  /** 年額を買うときに無料体験つきだったか（購入完了の通知を受けた時点で使う） */
  const trialRef = useRef(false);

  /** 購入の直後や「すでに購入済み」のときに、Apple の記録から Plus を有効にする */
  const confirm = async (okMessage: string, ngMessage: string | null) => {
    const v = await fetchOwned();
    if (v?.sub) markTrialUsed();
    // 購入完了の通知が届かず、ここで年額の購入が確かめられたときも、無料期間の終わる前のお知らせを予約する
    if (v?.yearly && trialRef.current) {
      trialRef.current = false;
      scheduleTrialReminder(trialReminderAt(new Date()));
    }
    if (v?.plus) {
      setPlus(true);
      setMessage(okMessage);
    } else if (ngMessage) setMessage(ngMessage);
    setBusy(false);
  };

  const iap = useIAP({
    onPurchaseSuccess: async (purchase) => {
      if (!PLUS_ALL_IDS.includes(purchase.productId)) return;
      if (purchase.purchaseState === 'pending') {
        setBusy(false);
        setMessage('購入の承認を待っています。承認されると Plus が使えるようになります。');
        return;
      }
      setPlus(true);
      setMessage(THANKS);
      setBusy(false);
      if (PLUS_SUB_IDS.includes(purchase.productId)) markTrialUsed();
      if (purchase.productId === PLUS_YEARLY_ID && trialRef.current) {
        trialRef.current = false;
        scheduleTrialReminder(trialReminderAt(new Date()));
      }
      await iap.finishTransaction({ purchase, isConsumable: false }).catch(() => {});
    },
    onPurchaseError: (e) => {
      // 買えなかった・すでに持っていたときは、今回の無料体験は始まっていない
      trialRef.current = false;
      const code = String(e.code);
      if (code === 'user-cancelled') return setBusy(false);
      // すでに持っている（前の購入が画面に反映されていなかった）ときは、記録から有効にする
      if (code === 'already-owned') return void confirm(THANKS, '購入済みですが、確認できませんでした。「購入を復元」をお試しください。');
      setBusy(false);
      // TestFlight 版だけ、原因を調べるためにエラーの内容も出す
      const detail = isTestFlight() ? `（${code}: ${String(e.message ?? '').slice(0, 120)}）` : '';
      setMessage(`購入を完了できませんでした。時間をおいてもう一度お試しください。${detail}`);
    },
  });

  useEffect(() => {
    if (!iap.connected) return;
    iap.fetchProducts({ skus: [PLUS_PRODUCT_ID], type: 'in-app' }).catch(() => {});
    iap.fetchProducts({ skus: PLUS_SUB_IDS, type: 'subs' }).catch((e: unknown) => {
      if (isTestFlight()) setMessage(`年額・月額の情報を読み込めませんでした（${String((e as Error)?.message ?? e).slice(0, 120)}）`);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [iap.connected]);

  useEffect(() => {
    if (owns(iap.availablePurchases)) setPlus(true);
  }, [iap.availablePurchases, setPlus]);

  const all = [...iap.products, ...iap.subscriptions] as { id: string; displayPrice: string; introductoryPricePaymentModeIOS?: string; subscriptionGroupIdIOS?: string | null }[];
  const yearly = all.find((x) => x.id === PLUS_YEARLY_ID);
  // 無料体験が設定されていても、使ったことがある人は対象外。Apple に本人が対象かを聞く
  const groupId = yearly?.subscriptionGroupIdIOS;
  useEffect(() => {
    if (!groupId || data.trialUsed) return;
    isEligibleForIntroOfferIOS(groupId)
      .then((ok) => {
        if (ok === false) markTrialUsed();
      })
      .catch(() => {});
  }, [groupId, data.trialUsed, markTrialUsed]);
  const info = (plan: PlusPlan): PlanInfo => {
    const p = all.find((x) => x.id === PLAN_ID[plan]);
    const trial = plan === 'yearly' && !!p && p.introductoryPricePaymentModeIOS === 'free-trial' && !data.trialUsed;
    return { price: p?.displayPrice ?? null, trial };
  };
  const plans = { yearly: info('yearly'), monthly: info('monthly'), lifetime: info('lifetime') };

  return {
    available: iap.connected,
    /** 値段がまだ届いていなくても購入は試せる（届かない理由は購入時のエラーでわかる） */
    plans,
    busy,
    message,
    buy: (plan) => {
      const sku = PLAN_ID[plan];
      trialRef.current = plan === 'yearly' && plans.yearly.trial;
      setBusy(true);
      setMessage(null);
      const req =
        plan === 'lifetime'
          ? iap.requestPurchase({ request: { apple: { sku } }, type: 'in-app' })
          : iap.requestPurchase({ request: { apple: { sku } }, type: 'subs' });
      req
        .then(() => {
          // 通知が届かなかったときの保険：数秒後に Apple の記録を見て反映する
          setTimeout(() => void confirm(THANKS, null), 4000);
        })
        .catch((e: unknown) => {
          setBusy(false);
          if (isTestFlight()) setMessage(`購入を始められませんでした（${String((e as { code?: string })?.code ?? '')}: ${String((e as Error)?.message ?? e).slice(0, 120)}）`);
        });
    },
    restore: () => {
      setBusy(true);
      setMessage(null);
      iap
        .restorePurchases()
        .catch(() => {})
        .then(() => confirm('購入履歴を確認しました。Plus が使えます。', '有効な購入や購読が見つかりませんでした。購入した Apple ID でサインインしているか確かめてください。'));
    },
  };
}
