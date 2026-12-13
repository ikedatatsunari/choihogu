import { Redirect, useLocalSearchParams } from 'expo-router';

import { doneToday, getCourse, nextDay } from '@/lib/courses';
import { useStore } from '@/lib/store';

/**
 * ショートカット・Siri・アクションボタンから開かれる入口（choihogu://shortcut?to=...）。
 * Plus の機能なので、Plus でなければ購入画面へ。
 */
export default function ShortcutEntry() {
  const { to } = useLocalSearchParams<{ to?: string }>();
  const { ready, data } = useStore();
  if (!ready) return null;
  if (!data.plus) return <Redirect href="/plus" />;
  switch (to) {
    case '3min':
      return <Redirect href={{ pathname: '/play', params: { minutes: '3' } }} />;
    case 'eyes':
    case 'breath':
      return <Redirect href={{ pathname: '/guide', params: { kind: to } }} />;
    case 'focus':
      return <Redirect href="/focus" />;
    case 'course': {
      const c = getCourse(data.course?.id);
      const n = c && data.course ? nextDay(c, data.course) : null;
      if (!c || !data.course || n === null || doneToday(data.course, new Date())) return <Redirect href="/courses" />;
      return <Redirect href={{ pathname: '/play', params: { course: c.id, day: String(n) } }} />;
    }
    default:
      return <Redirect href={{ pathname: '/play', params: { minutes: '1' } }} />;
  }
}
