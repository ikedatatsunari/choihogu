import { Platform } from 'react-native';

type Sample = { pitch: number; roll: number; t: number };
type Native = {
  isAvailable(): boolean;
  authorization(): number;
  start(): boolean;
  stop(): void;
  addListener(event: 'onPitch', cb: (s: Sample) => void): { remove(): void };
};

let native: Native | null = null;
if (Platform.OS === 'ios') {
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
