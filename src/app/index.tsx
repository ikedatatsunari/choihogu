import { Redirect, router, Stack } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Figure } from '@/components/Figure';
import { Button, Card, Ring, s, SAFETY_NOTE, WeekDots } from '@/components/ui';
import { fmtClock, focusOnDay, focusPhase } from '@/lib/focus';
import { courseMinutes, doneToday, getCourse, nextDay } from '@/lib/courses';
import { GUIDE_INFO } from '@/lib/guides';
import { getMove } from '@/lib/moves';
import { buildRoutine, daySeed, SLOT_INFO, slotOf } from '@/lib/routine';
import { encouragement, sessionsInWeek, todayCount, totals, weekDots } from '@/lib/stats';
import { PLUS_OPEN, PLUS_TAG } from '@/lib/plus';
import { useStore } from '@/lib/store';
import { T } from '@/lib/theme';

function HeaderButton({ title, href, label }: { title: string; href: '/history' | '/settings'; label: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={() => router.push(href)}
      style={({ pressed }) => ({ paddingHorizontal: 10, paddingVertical: 6, opacity: pressed ? 0.5 : 1 })}>
      <Text style={{ color: T.accent, fontWeight: '700', fontSize: 15 }}>{title}</Text>
    </Pressable>
  );
}

export default function Home() {
  const { ready, data } = useStore();
  const now = new Date();
  const { settings, sessions } = data;
  const week = sessionsInWeek(sessions, now).length;
  const nth = todayCount(sessions, now);
  const slot = slotOf(now);
  const preview = useMemo(() => buildRoutine(settings, 1, daySeed(new Date(), 1, nth), slot), [settings, nth, slot]);
  const previewMoves = [...new Set(preview.map((x) => x.moveId))];
  const total = totals(sessions);
  const courseLine = (() => {
    const c = getCourse(data.course?.id);
    if (!data.plus || !c || !data.course) return '首・肩7日間、腰まわり14日間など。毎日少しずつ変わるメニューで続ける';
    const n = nextDay(c, data.course);
    if (n === null) return `${c.title}　完走しました 🎉`;
    return doneToday(data.course, now) ? `${c.title}　今日の分はおわり（明日は${n}日目）` : `${c.title}　今日は${n}日目（${courseMinutes(c, n)}分）`;
  })();
  const [tick, setTick] = useState(Date.now());
  const fp = focusPhase(data.focus, tick);
  useEffect(() => {
    if (fp.phase === 'idle') return;
    const t = setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, [fp.phase]);
  const focusToday = focusOnDay(data.focus, now, tick);

  if (ready && !settings.onboarded) return <Redirect href="/onboarding" />;

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Stack.Screen
        options={{
          headerTitleAlign: 'center',
          headerLeft: () => <HeaderButton title="記録" href="/history" label="記録を見る" />,
          headerRight: () => <HeaderButton title="設定" href="/settings" label="設定を開く" />,
        }}
      />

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
        <View style={{ gap: 2 }}>
          <Text style={s.label}>{SLOT_INFO[slot].title}{nth > 0 ? `（今日${nth + 1}回目）` : ''}</Text>
          {SLOT_INFO[slot].sub ? <Text style={s.note}>{SLOT_INFO[slot].sub}</Text> : null}
        </View>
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
          title={data.plus ? '10分じっくり' : `10分じっくり${PLUS_TAG}`}
          onPress={() => router.push(data.plus ? { pathname: '/play', params: { minutes: '10' } } : '/plus')}
        />
        {settings.quietMode ? <Text style={[s.note, { textAlign: 'center' }]}>こっそりモード：座ったまま目立たない動きだけ</Text> : null}
      </Card>

      <Pressable onPress={() => router.push(data.plus ? '/courses' : '/plus')} accessibilityRole="button">
        <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={s.h2}>{data.plus ? '目的別コース' : `目的別コース${PLUS_TAG}`}</Text>
            <Text style={s.note}>{courseLine}</Text>
          </View>
          <Text style={{ color: data.plus ? T.accent : T.warm, fontSize: 22 }}>›</Text>
        </Card>
      </Pressable>

      <Pressable onPress={() => router.push(data.plus ? '/custom' : '/plus')}>
        <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={s.h2}>{data.plus ? 'マイメニュー' : 'ちょいほぐ Plus'}</Text>
            <Text style={s.note}>
              {data.plus
                ? `${(data.customs ?? []).length}件のメニュー・好きな動きを好きな順に`
                : PLUS_OPEN ? 'マイメニュー・10分メニュー・気づきリマインダーなど。買い切りでずっと使えます' : 'ただいま制作中。マイメニュー・10分メニュー・気づきリマインダーなどを準備しています'}
            </Text>
          </View>
          <Text style={{ color: data.plus ? T.accent : T.warm, fontSize: 22 }}>›</Text>
        </Card>
      </Pressable>

      <Pressable onPress={() => router.push('/focus')} accessibilityRole="button">
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={s.h2}>集中タイマー</Text>
            <Text style={s.note}>
              {fp.phase === 'work'
                ? `集中中・のこり ${fmtClock(fp.left)}`
                : fp.phase === 'break'
                  ? `休憩中・のこり ${fmtClock(fp.left)}。1分ほぐしませんか`
                  : focusToday.count > 0
                    ? `今日は${focusToday.count}回・${focusToday.minutes}分集中しました`
                    : '25分集中したら、休憩でほぐす。通知でお知らせ'}
            </Text>
          </View>
          <Text style={{ color: fp.phase === 'idle' ? T.accent : T.warm, fontSize: 15, fontWeight: '800' }}>{fp.phase === 'idle' ? 'はじめる ›' : '開く ›'}</Text>
        </Card>
      </Pressable>

      <View style={{ flexDirection: 'row', gap: 12 }}>
        {(['breath', 'eyes'] as const).map((k) => (
          <Pressable key={k} style={{ flex: 1 }} accessibilityRole="button" onPress={() => router.push({ pathname: '/guide', params: { kind: k } })}>
            <Card style={{ gap: 4, minHeight: 112 }}>
              <Text style={s.h2}>{GUIDE_INFO[k].title}</Text>
              <Text style={s.note}>{k === 'breath' ? '会議の前に。声に合わせて吸う・吐く' : '画面から目を離す1分'}</Text>
            </Card>
          </Pressable>
        ))}
      </View>

      <Pressable accessibilityRole="button" onPress={() => router.push(data.plus ? { pathname: '/guide', params: { kind: 'shutdown' } } : '/plus')}>
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={s.h2}>{data.plus ? '終業ルーティン' : `終業ルーティン${PLUS_TAG}`}</Text>
            <Text style={s.note}>3分で今日をしめくくる。ふり返り・呼吸・肩ほぐし</Text>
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
