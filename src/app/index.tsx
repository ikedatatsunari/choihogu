import { Redirect, router, Stack, usePathname } from 'expo-router';
import { useRef, type ComponentRef } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { Coach } from '@/components/Coach';
import { Figure } from '@/components/Figure';
import { Button, Card, LARGE_TEXT_SCALE, Ring, s, SAFETY_NOTE, WeekDots } from '@/components/ui';
import { courseMinutes, doneToday, getCourse, nextDay } from '@/lib/courses';
import { GUIDE_INFO } from '@/lib/guides';
import { getMove } from '@/lib/moves';
import { buildRoutine, daySeed, SLOT_INFO, slotOf } from '@/lib/routine';
import { encouragement, sessionsInWeek, todayCount, totals, weekDots } from '@/lib/stats';
import { PLUS_TAG } from '@/lib/plus';
import { DeepTile, MiniTile, PostureBar, SilverTile } from '@/components/HomeTiles';
import { ChartIcon, GearIcon } from '@/components/Icons';
import { usePostureSession } from '@/lib/posture-session';
import { useStore } from '@/lib/store';
import { T } from '@/lib/theme';
import { speechTimerFor } from '@/lib/voice-packs';

function HeaderButton({ icon, href, label }: { icon: 'chart' | 'gear'; href: '/history' | '/settings'; label: string }) {
  const Icon = icon === 'chart' ? ChartIcon : GearIcon;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={10}
      onPress={() => router.push(href)}
      style={({ pressed }) => ({ padding: 8, opacity: pressed ? 0.5 : 1 })}>
      <Icon size={24} color={T.accent} />
    </Pressable>
  );
}

export default function Home() {
  const { ready, data, updateSettings } = useStore();
  const { fontScale } = useWindowDimensions();
  const large = fontScale >= LARGE_TEXT_SCALE;
  const now = new Date();
  const { settings, sessions } = data;
  const week = sessionsInWeek(sessions, now).length;
  const nth = todayCount(sessions, now);
  const slot = slotOf(now);
  const preview = buildRoutine(settings, 1, daySeed(now, 1, nth), slot, !!data.plus, 1, speechTimerFor(settings.voicePack, !!data.plus));
  const previewMoves = [...new Set(preview.map((x) => x.moveId))];
  const total = totals(sessions);
  const plusTag = PLUS_TAG.replace(/[（）]/g, '');
  const courseLine = (() => {
    const c = getCourse(data.course?.id);
    if (!data.plus || !c || !data.course) return '首・肩7日間、腰まわり14日間など。毎日少しずつ変わるメニューで続ける';
    const n = nextDay(c, data.course);
    if (n === null) return `${c.title}　完走しました 🎉`;
    return doneToday(data.course, now) ? `${c.title}　今日の分はおわり（明日は${n}日目）` : `${c.title}　今日は${n}日目（${courseMinutes(c, n)}分）`;
  })();

  const pathname = usePathname();
  const posture = usePostureSession();
  const startRef = useRef<ComponentRef<typeof View>>(null);
  const tutorial = ready && !settings.onboarded && !settings.tutorialDone;
  if (ready && !settings.onboarded && settings.tutorialDone) return <Redirect href="/onboarding" />;

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Stack.Screen
        options={{
          headerTitleAlign: 'center',
          headerLeft: () => <HeaderButton icon="chart" href="/history" label="記録を見る" />,
          headerRight: () => <HeaderButton icon="gear" href="/settings" label="設定を開く" />,
        }}
      />

      {posture.running ? <PostureBar background={(settings.postureSound ?? 'rain') !== 'off'} onPress={() => router.push('/posture')} /> : null}

      {/* 週の目標（文字が大きいときは、輪の下に文章を置く） */}
      <Card style={large ? { alignItems: 'center', gap: 12 } : { flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <Ring value={week} max={settings.weeklyGoal} size={92}>
          <Text style={{ fontSize: 26, fontWeight: '900', color: T.text }} maxFontSizeMultiplier={1.2}>{week}</Text>
          <Text style={{ fontSize: 11, color: T.sub, marginTop: -2 }} maxFontSizeMultiplier={1.2}>/ {settings.weeklyGoal}回</Text>
        </Ring>
        <View style={large ? { alignSelf: 'stretch', gap: 8 } : { flex: 1, gap: 8 }}>
          <Text style={[s.h2, { fontSize: 15 }]}>{encouragement(week, settings.weeklyGoal)}</Text>
          <WeekDots size={22} dots={weekDots(sessions, now)} />
          <Text style={s.note}>これまで {total.count}回・{total.minutes}分</Text>
        </View>
      </Card>

      {/* おすすめの1分（時間帯に合わせた動き） */}
      <Card style={{ gap: 14 }}>
        <View style={large ? { alignItems: 'flex-start', gap: 6 } : { flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ backgroundColor: T.accentSoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
            <Text style={{ fontSize: 12, fontWeight: '800', color: T.accent }}>おすすめ</Text>
          </View>
          {/* 文字が大きいときは「おすすめ」の下に置き、2行に入りきらなければ文字を少し小さくして切れないようにする */}
          <Text style={[s.label, large ? { alignSelf: 'stretch' } : { flex: 1 }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.6}>
            {SLOT_INFO[slot].title}
            {nth > 0 ? `（今日${nth + 1}回目）` : ''}
          </Text>
        </View>
        <View style={{ alignItems: 'center', backgroundColor: T.bg, borderRadius: 16, paddingTop: 8 }}>
          {previewMoves[0] ? <Figure moveId={previewMoves[0]} size={150} /> : null}
        </View>
        <View style={{ gap: 2 }}>
          <Text style={[s.body, { textAlign: 'center', fontWeight: '700' }]}>{previewMoves.map((id) => getMove(id)?.name).join('・')}</Text>
          {SLOT_INFO[slot].sub ? <Text style={[s.note, { textAlign: 'center' }]}>{SLOT_INFO[slot].sub}</Text> : null}
        </View>
        <View ref={startRef} collapsable={false}>
          <Button big title="1分ほぐす" sub="声のガイドだけで進めます" onPress={() => router.push({ pathname: '/play', params: { minutes: '1' } })} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button kind="secondary" oneLine style={{ flex: 1, paddingHorizontal: 6 }} title="3分" onPress={() => router.push({ pathname: '/play', params: { minutes: '3' } })} />
          <Button kind="secondary" oneLine style={{ flex: 1, paddingHorizontal: 6 }} title="5分" onPress={() => router.push({ pathname: '/play', params: { minutes: '5' } })} />
          <Button
            kind="secondary"
            oneLine
            style={{ flex: 1, paddingHorizontal: 6 }}
            title="10分"
            sub={data.plus ? undefined : 'Plus'}
            onPress={() => router.push(data.plus ? { pathname: '/play', params: { minutes: '10' } } : '/plus')}
          />
        </View>
        {settings.quietMode ? <Text style={[s.note, { textAlign: 'center' }]}>こっそりモード：座ったまま目立たない動きだけ</Text> : null}
      </Card>

      {/* ほかのメニュー（1段にまとめる） */}
      <Text style={[s.label, { marginBottom: -6 }]}>ほかのメニュー</Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <MiniTile icon="course" title={"目的別\nコース"} tag={data.plus ? undefined : plusTag} label={`目的別コース。${courseLine}`} onPress={() => router.push(data.plus ? '/courses' : '/plus')} />
        <MiniTile icon="menu" title={"マイ\nメニュー"} tag={data.plus ? undefined : plusTag} onPress={() => router.push(data.plus ? '/custom' : '/plus')} />
        <MiniTile
          icon="shutdown"
          title={"終業\nルーティン"}
          tag={data.plus ? undefined : plusTag}
          onPress={() => router.push(data.plus ? { pathname: '/guide', params: { kind: 'shutdown' } } : '/plus')}
        />
      </View>
      {data.plus && data.course ? <Text style={[s.note, { marginTop: -6 }]}>{courseLine}</Text> : null}

      <View style={{ flexDirection: 'row', gap: 12 }}>
        {(['breath', 'eyes'] as const).map((k) => (
          <DeepTile
            key={k}
            kind={k}
            title={GUIDE_INFO[k].title}
            note={k === 'breath' ? '会議の前に。声に合わせて吸う・吐く' : '画面から目を離す1分'}
            onPress={() => router.push({ pathname: '/guide', params: { kind: k } })}
          />
        ))}
      </View>

      {posture.running ? null : (
        <SilverTile
          icon="posture"
          title={data.plus ? '姿勢キープモード' : `姿勢キープモード${PLUS_TAG}`}
          note="AirPods を着けて仕事をするだけ。うつむきが続いたら、ほかのアプリを使っていても声と通知でお知らせ"
          right={!data.plus ? '見る ›' : 'はじめる ›'}
          onPress={() => router.push('/posture')}
        />
      )}

      <Pressable onPress={() => router.push('/moves')} accessibilityRole="button">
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
