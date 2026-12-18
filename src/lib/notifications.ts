import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { breakEnd, busyRange, workEnd } from './focus';
import { buildNudges } from './nudges';
import { buildReminders, MAX_PENDING } from './reminders';
import { DEFAULT_NUDGES, type AppData, type FocusBlock } from './types';

const FOCUS_IDS = ['focus-work-end', 'focus-break-end'];
const TRIAL_ID = 'trial-end';
/** いつものリマインドを作り直すときにも消さない通知 */
const KEEP_IDS = [...FOCUS_IDS, TRIAL_ID];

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
      if (!KEEP_IDS.includes(n.identifier)) await Notifications.cancelScheduledNotificationAsync(n.identifier);
    }
    const busy = busyRange(data.focus, Date.now());
    // Plus の気づきリマインダー・終業ルーティンを先に確保し、残りの枠をいつものリマインドに使う（iOS の予約上限 64 件）
    // 気づきリマインダーは廃止（終業ルーティンのお知らせだけ残す）
    const nudges = data.plus ? buildNudges({ ...data.settings, nudges: { ...DEFAULT_NUDGES, ...data.settings.nudges, enabled: false } }, new Date(), busy) : [];
    for (const n of nudges) {
      await Notifications.scheduleNotificationAsync({
        content: { title: n.title, body: n.body, data: n.route === 'guide-eyes' ? { route: 'guide', kind: 'eyes' } : n.route === 'guide-shutdown' ? { route: 'guide', kind: 'shutdown' } : {} },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.at },
      });
    }
    const reminders = buildReminders(data.settings, data.sessions, new Date(), 14, busy).slice(0, MAX_PENDING - nudges.length);
    for (const r of reminders) {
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

/** いますぐ届ける通知（姿勢キープでアプリの外にいるとき） */
export async function notifyNow(title: string, body: string, data: Record<string, unknown> = {}) {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.scheduleNotificationAsync({ content: { title, body, data, sound: true }, trigger: null });
  } catch {
    // 通知がオフ
  }
}

/**
 * 年額の無料体験が終わる前のお知らせ。通知がすでに許可されているときだけ予約する
 * （購入の直後に許可を求めるダイアログは出さない）
 */
export async function scheduleTrialReminder(at: Date) {
  if (Platform.OS === 'web' || at.getTime() <= Date.now()) return;
  try {
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) return;
    await Notifications.scheduleNotificationAsync({
      identifier: TRIAL_ID,
      content: {
        title: 'Plus の無料期間は、あと2日です',
        body: '続ける場合は、このままで大丈夫です。続けない場合は、無料期間中に解約すれば料金はかかりません。タップで購読の管理を開きます',
        data: { route: 'subscriptions' },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at },
    });
  } catch {
    // 通知がオフなど
  }
}

export async function cancelTrialReminder() {
  if (Platform.OS === 'web') return;
  await Notifications.cancelScheduledNotificationAsync(TRIAL_ID).catch(() => {});
}
