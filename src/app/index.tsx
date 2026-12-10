import { Link, Redirect, router, Stack } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Figure } from '@/components/Figure';
import { Button, Card, Ring, s, SAFETY_NOTE, WeekDots } from '@/components/ui';
import { getMove } from '@/lib/moves';
import { buildRoutine, daySeed } from '@/lib/routine';
import { encouragement, sessionsInWeek, todayCount, totals, weekDots } from '@/lib/stats';
import { useStore } from '@/lib/store';
import { T } from '@/lib/theme';

function HeaderLinks() {
  return (
    <View style={{ flexDirection: 'row', gap: 16, paddingRight: 4 }}>
      <Link href="/history" style={{ color: T.accent, fontWeight: '700', fontSize: 15 }}>記録</Link>
      <Link href="/settings" style={{ color: T.accent, fontWeight: '700', fontSize: 15 }}>設定</Link>
    </View>
  );
}

export default function Home() {
  const { ready, data } = useStore();
  const now = new Date();
  const { settings, sessions } = data;
  const week = sessionsInWeek(sessions, now).length;
  const nth = todayCount(sessions, now);
  const preview = useMemo(() => buildRoutine(settings, 1, daySeed(new Date(), 1, nth)), [settings, nth]);
  const previewMoves = [...new Set(preview.map((x) => x.moveId))];
  const total = totals(sessions);

  if (ready && !settings.onboarded) return <Redirect href="/onboarding" />;

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Stack.Screen options={{ headerRight: () => <HeaderLinks /> }} />

      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <Ring value={week} max={settings.weeklyGoal} size={112}>
          <Text style={{ fontSize: 30, fontWeight: '900', color: T.text }}>{week}</Text>
          <Text style={{ fontSize: 12, color: T.sub, marginTop: -2 }}>/ {settings.weeklyGoal}回</Text>
        </Ring>
        <View style={{ flex: 1, gap: 10 }}>
          <Text style={[s.h2, { fontSize: 15 }]}>{encouragement(week, settings.weeklyGoal)}</Text>
          <WeekDots size={24} dots={weekDots(sessions, now)} />
          <Text style={s.note}>これまで {total.count}回・{total.minutes}分</Text>
        </View>
      </Card>

      <Card>
        <Text style={s.label}>今日の1分{nth > 0 ? `（${nth + 1}回目）` : ''}</Text>
        <View style={{ flexDirection: 'row', gap: 4, justifyContent: 'center' }}>
          {previewMoves.slice(0, 3).map((id) => (
            <Figure key={id} moveId={id} size={92} />
          ))}
        </View>
        <Text style={[s.body, { textAlign: 'center' }]}>{previewMoves.map((id) => getMove(id)?.name).join('・')}</Text>
        <Button big title="1分ほぐす" sub="声のガイドだけで進めます" onPress={() => router.push({ pathname: '/play', params: { minutes: '1' } })} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button kind="secondary" style={{ flex: 1 }} title="3分" onPress={() => router.push({ pathname: '/play', params: { minutes: '3' } })} />
          <Button kind="secondary" style={{ flex: 1 }} title="5分" onPress={() => router.push({ pathname: '/play', params: { minutes: '5' } })} />
        </View>
        <Button
          kind="ghost"
          title={data.plus ? '10分じっくり' : '10分じっくり（Plus）'}
          onPress={() => router.push(data.plus ? { pathname: '/play', params: { minutes: '10' } } : '/plus')}
        />
        {settings.quietMode ? <Text style={[s.note, { textAlign: 'center' }]}>こっそりモード：座ったまま目立たない動きだけ</Text> : null}
      </Card>

      <Pressable onPress={() => router.push(data.plus ? '/custom' : '/plus')}>
        <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={s.h2}>{data.plus ? 'マイメニュー' : 'ちょいほぐ Plus'}</Text>
            <Text style={s.note}>
              {data.plus
                ? `${(data.customs ?? []).length}件のメニュー・好きな動きを好きな順に`
                : 'マイメニュー・10分メニュー・声の選択。買い切りでずっと使えます'}
            </Text>
          </View>
          <Text style={{ color: data.plus ? T.accent : T.warm, fontSize: 22 }}>›</Text>
        </Card>
      </Pressable>

      <Pressable onPress={() => router.push('/moves')}>
        <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={s.h2}>動きの一覧</Text>
            <Text style={s.note}>気になる動きだけを選んでほぐす</Text>
          </View>
          <Text style={{ color: T.accent, fontSize: 22 }}>›</Text>
        </Card>
      </Pressable>

      <Text style={s.note}>{SAFETY_NOTE}</Text>
    </ScrollView>
  );
}
