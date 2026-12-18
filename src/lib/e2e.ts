/**
 * シミュレーターの自動テスト用ビルドか。
 * GitHub の自動テスト（.github/workflows/e2e-ios.yml）でだけ EXPO_PUBLIC_E2E=1 を付けてビルドする。
 * App Store・TestFlight 向けのビルドでは付けないので、常に false になる。
 */
// @ts-ignore process.env.EXPO_PUBLIC_* はビルド時に値へ置きかわる
export const E2E: boolean = process.env.EXPO_PUBLIC_E2E === '1';
