import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, Share, Text, View } from 'react-native';

import { IntroOverlay } from '@/components/Intro';
import { Button, s as ui } from '@/components/ui';
import { formatError, installGlobalErrorHandler, saveError, SUPPORT_URL } from '@/lib/errors';

import { PlusSync } from '@/lib/iap';
import { markIntroDone } from '@/lib/intro-state';
import { PLUS_OPEN } from '@/lib/plus';
import { StoreProvider, useStore } from '@/lib/store';
import { T } from '@/lib/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});
installGlobalErrorHandler();

/** 画面の描画中にエラーが起きたときの復帰画面 */
export function ErrorBoundary({ error, retry }: { error: Error; retry: () => Promise<void> }) {
  useEffect(() => {
    saveError(error);
    SplashScreen.hideAsync().catch(() => {});
  }, [error]);
  const share = () => {
    const log = { at: new Date().toISOString(), message: error.message, stack: (error.stack ?? '').split('\n').slice(0, 12).join('\n'), version: '', os: `${Platform.OS} ${Platform.Version}` };
    Share.share({ message: formatError(log) }).catch(() => {});
  };
  return (
    <View style={[ui.screen, { padding: 24, justifyContent: 'center', gap: 14 }]}>
      <Text style={ui.h1}>うまく表示できませんでした</Text>
      <Text style={ui.body}>記録や設定は端末に保存されたままです。もう一度お試しください。続く場合は、不具合の情報を添えてお知らせいただけると助かります。</Text>
      <Button title="もう一度試す" onPress={() => retry()} />
      <Button kind="secondary" title="不具合の情報を共有" onPress={share} />
      <Button kind="ghost" title="サポートページを開く" onPress={() => Linking.openURL(SUPPORT_URL)} />
    </View>
  );
}

/** Web には通知がないので、いつも null を返す。どちらを使うかはアプリの起動時に決まり、途中で変わらない */
const useLastNotificationResponse: () => Notifications.NotificationResponse | null | undefined =
  Platform.OS === 'web' ? () => null : Notifications.useLastNotificationResponse;

/** 通知をタップして開いたときの行き先。設定を読み込み終えてから開く（声やこっそりモードが反映されるように） */
function useNotificationRouting(ready: boolean) {
  // 今の動きを変えないため、React Compiler の自動最適化はこれまでどおり使わない
  'use no memo';
  const last = useLastNotificationResponse();
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (!ready || !last) return;
    const key = `${last.notification.request.identifier}@${last.notification.date}`;
    if (handled.current === key) return;
    handled.current = key;
    const d = last.notification.request.content.data as { route?: string; minutes?: number; kind?: string } | undefined;
    if (d?.route === 'play') router.push({ pathname: '/play', params: { minutes: String(d.minutes ?? 1) } });
    if (d?.route === 'posture') router.push('/posture');
    if (d?.route === 'subscriptions') Linking.openURL('https://apps.apple.com/account/subscriptions').catch(() => {});
    if (d?.route === 'guide' && d.kind) router.push({ pathname: '/guide', params: { kind: d.kind } });
  }, [last, ready]);
}

function Root() {
  const { ready } = useStore();
  useNotificationRouting(ready);
  // 起動演出（Web のスクリーンショット撮影時は ?intro=still で止めた絵を出す）
  const [intro, setIntro] = useState(true);
  const still = Platform.OS === 'web' && typeof location !== 'undefined' && location.search.includes('intro=still');
  const bare = Platform.OS === 'web' && typeof location !== 'undefined' && location.search.includes('intro=splash');
  const noIntro = Platform.OS === 'web' && typeof location !== 'undefined' && location.search.includes('intro=off');
  const showIntro = intro && ready && !noIntro;
  useEffect(() => {
    if (ready && !showIntro) markIntroDone();
  }, [ready, showIntro]);
  // 起動画像は、同じ絵の起動演出が描かれてから外す（間に別の画面が一瞬見えないように）
  const hideSplash = () => requestAnimationFrame(() => SplashScreen.hideAsync().catch(() => {}));
  useEffect(() => {
    if (ready && noIntro) SplashScreen.hideAsync().catch(() => {});
    if (ready && !intro) SplashScreen.hideAsync().catch(() => {});
    // 念のため：演出の描画通知が来なくても起動画像は外す
    if (!ready) return;
    const t = setTimeout(() => SplashScreen.hideAsync().catch(() => {}), 1500);
    return () => clearTimeout(t);
  }, [ready, noIntro, intro]);

  return (
    <>
      <StatusBar style="dark" />
      {ready && PLUS_OPEN ? <PlusSync /> : null}
      <Stack
        screenOptions={{
          headerTintColor: T.accent,
          headerTitleStyle: { color: T.text, fontWeight: '700' },
          headerStyle: { backgroundColor: T.bg },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: T.bg },
          headerBackButtonDisplayMode: 'minimal',
        }}>
        <Stack.Screen name="index" options={{ title: 'ちょいほぐ' }} />
        <Stack.Screen name="play" options={{ headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false }} />
        <Stack.Screen name="guide" options={{ headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false }} />
        <Stack.Screen name="history" options={{ title: '記録' }} />
        <Stack.Screen name="moves" options={{ title: '動きの一覧' }} />
        <Stack.Screen name="settings" options={{ title: '設定' }} />
        <Stack.Screen name="plus" options={{ title: 'Plus', presentation: 'modal' }} />
        <Stack.Screen name="custom" options={{ title: 'マイメニュー' }} />
        <Stack.Screen name="report" options={{ title: '月間レポート' }} />
        <Stack.Screen name="courses" options={{ title: '目的別コース' }} />
        <Stack.Screen name="shortcut" options={{ headerShown: false, animation: 'none' }} />
        <Stack.Screen name="shortcut-help" options={{ title: 'ショートカット・Siri' }} />
        <Stack.Screen name="posture" options={{ title: '姿勢キープモード' }} />
        <Stack.Screen name="tour" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
        <Stack.Screen name="voice-help" options={{ title: '声を追加する方法' }} />
        <Stack.Screen name="licenses" options={{ title: 'ライセンス' }} />
      </Stack>
      {showIntro ? <IntroOverlay still={still || bare} bare={bare} onShown={hideSplash} onEnd={() => setIntro(false)} /> : null}
    </>
  );
}

export default function Layout() {
  return (
    <StoreProvider>
      <Root />
    </StoreProvider>
  );
}
