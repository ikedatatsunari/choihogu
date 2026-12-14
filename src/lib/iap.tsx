import { useIAP, type Purchase } from 'expo-iap';
import { useEffect, useRef, useState } from 'react';

import { PLAN_ID, PLUS_ALL_IDS, PLUS_PRODUCT_ID, PLUS_SUB_IDS, type PlusPlan } from './plus';
import { useStore } from './store';

const owns = (list: Purchase[]) => list.some((p) => PLUS_ALL_IDS.includes(p.productId));

/**
 * 起動時に購入履歴（買い切り・有効な購読）を確認する。
 * 見つかれば Plus を有効に、確認できたうえで何もなければ（購読が切れた）無効に戻す。
 * 通信できないなど確認に失敗したときは変えない。
 */
export function PlusSync() {
  const { setPlus, revokePlus } = useStore();
  const { connected, availablePurchases, getAvailablePurchases } = useIAP();
  const asked = useRef(false);
  const latest = useRef(availablePurchases);
  latest.current = availablePurchases;
  useEffect(() => {
    if (!connected || asked.current) return;
    asked.current = true;
    let t: ReturnType<typeof setTimeout> | undefined;
    getAvailablePurchases({ onlyIncludeActiveItemsIOS: true })
      .then(() => {
        // 結果が state に入るのを少し待ってから判定する
        t = setTimeout(() => (owns(latest.current) ? setPlus(true) : revokePlus()), 1500);
      })
      .catch(() => {});
    return () => clearTimeout(t);
  }, [connected, getAvailablePurchases, setPlus, revokePlus]);
  useEffect(() => {
    if (owns(availablePurchases)) setPlus(true);
  }, [availablePurchases, setPlus]);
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

export function usePlusShop(): PlusShop {
  const { setPlus } = useStore();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const iap = useIAP({
    onPurchaseSuccess: async (purchase) => {
      if (!PLUS_ALL_IDS.includes(purchase.productId)) return;
      setPlus(true);
      setMessage('Plus が使えるようになりました。ありがとうございます！');
      setBusy(false);
      await iap.finishTransaction({ purchase, isConsumable: false }).catch(() => {});
    },
    onPurchaseError: (e) => {
      setBusy(false);
      if (String(e.code) === 'user-cancelled') return;
      setMessage('購入を完了できませんでした。時間をおいてもう一度お試しください。');
    },
  });

  useEffect(() => {
    if (!iap.connected) return;
    iap.fetchProducts({ skus: [PLUS_PRODUCT_ID], type: 'in-app' }).catch(() => {});
    iap.fetchProducts({ skus: PLUS_SUB_IDS, type: 'subs' }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [iap.connected]);

  useEffect(() => {
    if (owns(iap.availablePurchases)) setPlus(true);
  }, [iap.availablePurchases, setPlus]);

  const all = [...iap.products, ...iap.subscriptions] as { id: string; displayPrice: string; introductoryPricePaymentModeIOS?: string }[];
  const info = (plan: PlusPlan): PlanInfo => {
    const p = all.find((x) => x.id === PLAN_ID[plan]);
    // 無料体験が使えるか（一度使った人には Apple が出さない）
    const trial = plan === 'yearly' && !!p && p.introductoryPricePaymentModeIOS === 'free-trial';
    return { price: p?.displayPrice ?? null, trial };
  };
  const plans = { yearly: info('yearly'), monthly: info('monthly'), lifetime: info('lifetime') };

  return {
    available: iap.connected && Object.values(plans).some((p) => !!p.price),
    plans,
    busy,
    message,
    buy: (plan) => {
      const sku = PLAN_ID[plan];
      setBusy(true);
      setMessage(null);
      const req =
        plan === 'lifetime'
          ? iap.requestPurchase({ request: { apple: { sku } }, type: 'in-app' })
          : iap.requestPurchase({ request: { apple: { sku } }, type: 'subs' });
      req.catch(() => setBusy(false));
    },
    restore: () => {
      setBusy(true);
      setMessage(null);
      iap
        .restorePurchases()
        .then(() => iap.getAvailablePurchases({ onlyIncludeActiveItemsIOS: true }))
        .then(() => setMessage('購入履歴を確認しました。'))
        .catch(() => setMessage('購入履歴を確認できませんでした。'))
        .finally(() => setBusy(false));
    },
  };
}

