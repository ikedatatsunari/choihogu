import { useIAP, type Purchase } from 'expo-iap';
import { useEffect, useRef, useState } from 'react';

import { PLUS_PRODUCT_ID } from './plus';
import { useStore } from './store';

const owns = (list: Purchase[]) => list.some((p) => p.productId === PLUS_PRODUCT_ID);

/** 起動時に購入履歴を確認して Plus を有効にする（オフライン時に無効化はしない） */
export function PlusSync() {
  const { setPlus } = useStore();
  const { connected, availablePurchases, getAvailablePurchases } = useIAP();
  const asked = useRef(false);
  useEffect(() => {
    if (connected && !asked.current) {
      asked.current = true;
      getAvailablePurchases().catch(() => {});
    }
  }, [connected, getAvailablePurchases]);
  useEffect(() => {
    if (owns(availablePurchases)) setPlus(true);
  }, [availablePurchases, setPlus]);
  return null;
}

export type PlusShop = {
  available: boolean;
  price: string | null;
  busy: boolean;
  message: string | null;
  buy: () => void;
  restore: () => void;
};

export function usePlusShop(): PlusShop {
  const { setPlus } = useStore();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const iap = useIAP({
    onPurchaseSuccess: async (purchase) => {
      if (purchase.productId !== PLUS_PRODUCT_ID) return;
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
    if (iap.connected) iap.fetchProducts({ skus: [PLUS_PRODUCT_ID], type: 'in-app' }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [iap.connected]);

  useEffect(() => {
    if (owns(iap.availablePurchases)) setPlus(true);
  }, [iap.availablePurchases, setPlus]);

  const product = iap.products.find((p) => p.id === PLUS_PRODUCT_ID);

  return {
    available: iap.connected && !!product,
    price: product?.displayPrice ?? null,
    busy,
    message,
    buy: () => {
      setBusy(true);
      setMessage(null);
      iap.requestPurchase({ request: { apple: { sku: PLUS_PRODUCT_ID } }, type: 'in-app' }).catch(() => setBusy(false));
    },
    restore: () => {
      setBusy(true);
      setMessage(null);
      iap
        .restorePurchases()
        .then(() => iap.getAvailablePurchases())
        .then(() => setMessage('購入履歴を確認しました。'))
        .catch(() => setMessage('購入履歴を確認できませんでした。'))
        .finally(() => setBusy(false));
    },
  };
}
