import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { StoreProvider, useStore } from '@/lib/store';
import { T } from '@/lib/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

function useNotificationRouting() {
  const last = Platform.OS === 'web' ? null : Notifications.useLastNotificationResponse();
  useEffect(() => {
    const d = last?.notification.request.content.data as { route?: string; minutes?: number } | undefined;
    if (d?.route === 'play') router.push({ pathname: '/play', params: { minutes: String(d.minutes ?? 1) } });
  }, [last]);
}

function Root() {
  const { ready } = useStore();
  useNotificationRouting();
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  return (
    <>
      <StatusBar style="dark" />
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
        <Stack.Screen name="history" options={{ title: '記録' }} />
        <Stack.Screen name="moves" options={{ title: '動きの一覧' }} />
        <Stack.Screen name="settings" options={{ title: '設定' }} />
      </Stack>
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
