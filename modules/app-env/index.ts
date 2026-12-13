import { Platform } from 'react-native';

/** TestFlight で入れたアプリか。App Store 版・Web・取得できない環境では false */
export function isTestFlight(): boolean {
  if (Platform.OS !== 'ios') return false;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { requireOptionalNativeModule } = require('expo-modules-core');
    const m = requireOptionalNativeModule('AppEnv') as { isTestFlight(): boolean } | null;
    return !!m?.isTestFlight();
  } catch {
    return false;
  }
}
