import type { PlusShop } from './iap';

export type { PlusShop };

export function PlusSync() {
  return null;
}

export function usePlusShop(): PlusShop {
  return { available: false, price: null, busy: false, message: 'Plus は iPhone アプリから購入できます。', buy: () => {}, restore: () => {} };
}
