import { Redirect, router, Stack, usePathname } from 'expo-router';
import { useMemo, useRef, type ComponentRef } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Coach } from '@/components/Coach';
import { Figure } from '@/components/Figure';
import { Button, Card, Ring, s, SAFETY_NOTE, WeekDots } from '@/components/ui';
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
  const { ready, data, updateSettings } = useStore();
  const now = new Date();
  const { settings, sessions } = data;
  const week = sessionsInWeek(sessions, now).length;
  const nth = todayCount(sessions, now);
  const slot = slotOf(now);
  const preview = useMemo(() => buildRoutine(settings, 1, daySeed(new Date(), 1, nth), slot, !!data.plus), [settings, nth, slot, data.plus]);
  const previewMoves = [...new Set(preview.map((x) => x.moveId))];
  const total = totals(sessions);
  const courseLine = (() => {
    const c = getCourse(data.course?.id);
    if (!data.plus || !c || !data.course) return '首・肩7日間、腰まわり14日間など。毎日少しずつ変わるメニューで続ける';
    const n = nextDay(c, data.course);
    if (n === null) return `${c.title}　完走しました 🎉`;
    return doneToday(data.course, now) ? `${c.title}　今日の分はおわり（明日は${n}日目）` : `${c.title}　今日は${n}日目（${courseMinutes(c, n)}分）`;
  })();

  const pathname = usePathname();
  const startRef = useRef<ComponentRef<typeof View>>(null);
  const tutorial = ready && !settings.onboarded && !settings.tutorialDone;
  if (ready && !settings.onboarded && settings.tutorialDone) return <Redirect href="/onboarding" />;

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
        <View ref={startRef} collapsable={false}>
          <Button big title="1分ほぐす" sub="声のガイドだけで進めます" onPress={() => router.push({ pathname: '/play', params: { minutes: '1' } })} />
        </View>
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

      <Pressable onPress={() => router.push('/posture')} accessibilityRole="button">
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Text style={{ fontSize: 30 }}>🎧</Text>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={s.h2}>{data.plus ? '姿勢キープモード' : `姿勢キープモード${PLUS_TAG}`}</Text>
            <Text style={s.note}>AirPods を着けて仕事をするだけ。うつむきが続いたら、ほかのアプリを使っていても声と通知でお知らせ</Text>
          </View>
          <Text style={{ color: data.plus ? T.accent : T.warm, fontSize: 15, fontWeight: '800' }}>{data.plus ? 'はじめる ›' : '見る ›'}</Text>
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
      <Coach
        target={startRef}
        visible={tutorial && pathname === '/'}
        title="まずは1分、いっしょにやってみましょう"
        body="光っているボタンをタップしてください。声のガイドに合わせて、肩を動かすだけです。"
        onPress={() => router.push({ pathname: '/play', params: { tutorial: '1' } })}
        onSkip={() => updateSettings({ tutorialDone: true })}
      />
    </ScrollView>
  );
}
