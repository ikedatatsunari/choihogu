import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { buildReminders } from './reminders';
import type { AppData } from './types';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function ensurePermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  if (!cur.canAskAgain) return false;
  const req = await Notifications.requestPermissionsAsync();
  return req.granted;
}

let running: Promise<void> | null = null;

/** 予約済みのリマインドを作り直す（ほぐした直後の通知は省く） */
export async function rescheduleReminders(data: AppData) {
  if (Platform.OS === 'web') return;
  const prev = running;
  const job = (async () => {
    if (prev) await prev.catch(() => {});
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) return;
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const r of buildReminders(data.settings, data.sessions, new Date())) {
      await Notifications.scheduleNotificationAsync({
        content: { title: r.title, body: r.body, data: { route: 'play', minutes: 1 } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at },
      });
    }
  })();
  running = job;
  return job;
}
