import type { PlusShop } from './iap';

export type { PlusShop };

export function PlusSync() {
  return null;
}

export function usePlusShop(): PlusShop {
  return {
    available: false,
    plans: { yearly: { price: '¥1,800', trial: true }, monthly: { price: '¥300', trial: false }, lifetime: { price: '¥3,900', trial: false } },
    busy: false,
    message: null,
    buy: () => {},
    restore: () => {},
  };
}
