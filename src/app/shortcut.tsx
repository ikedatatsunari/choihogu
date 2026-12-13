import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { doneToday, getCourse, nextDay } from '@/lib/courses';
import { useStore } from '@/lib/store';

/**
 * ショートカット・Siri・アクションボタンから開かれる入口（choihogu://shortcut?to=...）。
 * Plus の機能なので、Plus でなければ購入画面へ。
 */
// ショートカットは同じ合図を数回送ってくるので、続けて届いたものは捨てる
let lastAt = 0;

export default function ShortcutEntry() {
  const { to } = useLocalSearchParams<{ to?: string }>();
  const { ready, data } = useStore();
  const [dup] = useState(() => {
    const now = Date.now();
    const d = now - lastAt < 6000;
    if (!d) lastAt = now;
    return d;
  });
  useEffect(() => {
    if (dup) {
      if (router.canGoBack()) router.back();
      else router.replace('/');
    }
  }, [dup]);
  if (dup || !ready) return null;
  if (!data.plus) return <Redirect href="/plus" />;
  switch (to) {
    case '3min':
      return <Redirect href={{ pathname: '/play', params: { minutes: '3' } }} />;
    case 'eyes':
    case 'breath':
      return <Redirect href={{ pathname: '/guide', params: { kind: to } }} />;
    case 'posture':
      return <Redirect href="/posture" />;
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
