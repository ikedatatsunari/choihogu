import { Platform } from 'react-native';

import { E2E } from '../../src/lib/e2e';

type Sample = { pitch: number; roll: number; t: number };
type Native = {
  isAvailable(): boolean;
  authorization(): number;
  start(): boolean;
  stop(): void;
  addListener(event: 'onPitch', cb: (s: Sample) => void): { remove(): void };
};

/**
 * 自動テスト用：AirPods の代わりに、決まった動きの値を送る。
 * 最初の20秒はいい姿勢でゆらゆら、そのあとはうつむいた（約22度）まま。
 */
function fakeNative(): Native {
  const subs = new Set<(s: Sample) => void>();
  let timer: ReturnType<typeof setInterval> | null = null;
  let t0 = 0;
  return {
    isAvailable: () => true,
    authorization: () => 3,
    start() {
      if (timer) clearInterval(timer);
      t0 = Date.now();
      timer = setInterval(() => {
        const t = Date.now();
        const sec = (t - t0) / 1000;
        const pitch = sec < 20 ? 3 * Math.sin(sec * 1.5) : -22 + Math.sin(sec);
        subs.forEach((cb) => cb({ pitch, roll: 0, t }));
      }, 250);
      return true;
    },
    stop() {
      if (timer) clearInterval(timer);
      timer = null;
    },
    addListener(_event, cb) {
      subs.add(cb);
      return { remove: () => subs.delete(cb) };
    },
  };
}

let native: Native | null = null;
if (E2E) native = fakeNative();
else if (Platform.OS === 'ios') {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { requireOptionalNativeModule } = require('expo-modules-core');
    native = requireOptionalNativeModule('HeadphoneMotion');
  } catch {
    native = null;
  }
}

export function headphoneMotionAvailable(): boolean {
  try {
    return !!native?.isAvailable();
  } catch {
    return false;
  }
}

/** 0=未確認 1=制限 2=拒否 3=許可。使えない環境は -1 */
export function headphoneMotionAuthorization(): number {
  try {
    return native ? native.authorization() : -1;
  } catch {
    return -1;
  }
}

/** 頭の傾きの受け取りを始める。止める関数を返す（始められなければ null） */
export function startHeadphoneMotion(cb: (s: Sample) => void): (() => void) | null {
  if (!native) return null;
  try {
    const sub = native.addListener('onPitch', cb);
    if (!native.start()) {
      sub.remove();
      return null;
    }
    return () => {
      sub.remove();
      try {
        native?.stop();
      } catch {
        // noop
      }
    };
  } catch {
    return null;
  }
}
