import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { breakEnd, busyRange, workEnd } from './focus';
import { buildReminders } from './reminders';
import type { AppData, FocusBlock } from './types';

const FOCUS_IDS = ['focus-work-end', 'focus-break-end'];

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
    // 集中タイマーの通知は残し、いつものリマインドだけ作り直す
    const pending = await Notifications.getAllScheduledNotificationsAsync();
    for (const n of pending) {
      if (!FOCUS_IDS.includes(n.identifier)) await Notifications.cancelScheduledNotificationAsync(n.identifier);
    }
    const busy = busyRange(data.focus, Date.now());
    for (const r of buildReminders(data.settings, data.sessions, new Date(), 14, busy)) {
      await Notifications.scheduleNotificationAsync({
        content: { title: r.title, body: r.body, data: { route: 'play', minutes: 1 } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at },
      });
    }
  })();
  running = job;
  return job;
}

/** 集中の終わりと休憩の終わりを知らせる */
export async function scheduleFocus(b: FocusBlock) {
  if (Platform.OS === 'web') return;
  await cancelFocus();
  if (!(await ensurePermission())) return;
  const now = Date.now();
  if (workEnd(b) > now) {
    await Notifications.scheduleNotificationAsync({
      identifier: 'focus-work-end',
      content: { title: `${b.workMin}分の集中、おつかれさまです`, body: 'タップして1分ほぐしましょう。休憩のあいだに体をリセット', data: { route: 'play', minutes: 1, from: 'focus' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(workEnd(b)) },
    });
  }
  if (breakEnd(b) > now) {
    await Notifications.scheduleNotificationAsync({
      identifier: 'focus-break-end',
      content: { title: '休憩おわり', body: '次の集中を始めるときはタップしてください', data: { route: 'focus' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(breakEnd(b)) },
    });
  }
}

export async function cancelFocus() {
  if (Platform.OS === 'web') return;
  for (const id of FOCUS_IDS) await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
}
