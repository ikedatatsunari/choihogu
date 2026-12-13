import * as Haptics from 'expo-haptics';
import { router, Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, Text, View } from 'react-native';

import { Button, Card, Ring, s } from '@/components/ui';
import { FOCUS_PRESETS, fmtClock, focusOnDay, focusPhase, PLUS_FOCUS_PRESETS } from '@/lib/focus';
import { PLUS_TAG } from '@/lib/plus';
import { useStore } from '@/lib/store';
import { T } from '@/lib/theme';
import { say } from '@/lib/voice';

/** 1秒ごとに再描画するための現在時刻 */
function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export default function Focus() {
  const { data, startFocus, stopFocus } = useStore();
  const now = useNow();
  const p = focusPhase(data.focus, now);
  const today = focusOnDay(data.focus, new Date(now), now);
  const [preset, setPreset] = useState(0);
  const presets = [...FOCUS_PRESETS, ...PLUS_FOCUS_PRESETS];
  const choose = (i: number) => {
    if (i >= FOCUS_PRESETS.length && !data.plus) router.push('/plus');
    else setPreset(i);
  };

  // 画面を開いたまま集中が終わったら声で知らせる
  const prev = useRef(p.phase);
  useEffect(() => {
    if (prev.current === 'work' && p.phase === 'break') {
      if (data.settings.voice) say('集中おつかれさまでした。1分ほぐしませんか。', data.settings.voiceRate);
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    prev.current = p.phase;
  }, [p.phase, data.settings.voice, data.settings.voiceRate]);

  const start = () => {
    const x = presets[preset];
    startFocus(x.workMin, x.breakMin);
  };

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Stack.Screen options={{ title: '集中タイマー' }} />
      <Card style={{ alignItems: 'center', gap: 16, paddingVertical: 24 }}>
        <Text style={{ fontSize: 15, fontWeight: '800', color: p.phase === 'break' ? T.warm : T.accent }}>
          {p.phase === 'work' ? '集中しています' : p.phase === 'break' ? '休憩の時間です' : 'はじめる準備'}
        </Text>
        <Ring
          value={p.phase === 'idle' ? 0 : p.total - p.left}
          max={p.phase === 'idle' ? 1 : p.total}
          size={210}
          label={p.phase === 'idle' ? '集中タイマー停止中' : `残り${Math.ceil(p.left / 60)}分`}>
          <Text style={{ fontSize: 46, fontWeight: '900', color: T.text, fontVariant: ['tabular-nums'] }}>
            {p.phase === 'idle' ? fmtClock(presets[preset].workMin * 60) : fmtClock(p.left)}
          </Text>
          <Text style={{ fontSize: 13, color: T.sub }}>{p.phase === 'break' ? '休憩のこり' : p.phase === 'work' ? '集中のこり' : ''}</Text>
        </Ring>

        {p.phase === 'idle' ? (
          <View style={{ alignSelf: 'stretch', gap: 10 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {presets.map((x, i) => {
                const locked = i >= FOCUS_PRESETS.length && !data.plus;
                return (
                  <Button
                    key={x.label}
                    kind={i === preset ? 'primary' : 'secondary'}
                    style={{ flexBasis: '47%', flexGrow: 1, opacity: locked ? 0.6 : 1 }}
                    title={`${x.workMin}分${locked ? PLUS_TAG : ''}`}
                    sub={`休憩${x.breakMin}分`}
                    onPress={() => choose(i)}
                  />
                );
              })}
            </View>
            <Button big title="集中をはじめる" sub="終わったら通知でお知らせします" onPress={start} />
          </View>
        ) : null}

        {p.phase === 'work' ? (
          <View style={{ alignSelf: 'stretch', gap: 10 }}>
            <Text style={[s.note, { textAlign: 'center' }]}>アプリを閉じても大丈夫です。{p.block.workMin}分たったら通知が届きます。</Text>
            <Button kind="ghost" title="やめる" onPress={stopFocus} />
          </View>
        ) : null}

        {p.phase === 'break' ? (
          <View style={{ alignSelf: 'stretch', gap: 10 }}>
            <Button big title="1分ほぐす" sub="休憩のあいだに体をリセット" onPress={() => router.push({ pathname: '/play', params: { minutes: '1' } })} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button kind="secondary" style={{ flex: 1 }} title="呼吸だけ" onPress={() => router.push({ pathname: '/guide', params: { kind: 'breath' } })} />
              <Button kind="secondary" style={{ flex: 1 }} title="目の休憩" onPress={() => router.push({ pathname: '/guide', params: { kind: 'eyes' } })} />
            </View>
            <Button kind="ghost" title="休憩を切り上げて次の集中へ" onPress={() => startFocus(p.block.workMin, p.block.breakMin)} />
          </View>
        ) : null}
      </Card>

      <Button
        kind="secondary"
        title={data.plus ? '🎧 AirPodsで姿勢チェック' : `🎧 AirPodsで姿勢チェック${PLUS_TAG}`}
        onPress={() => router.push(data.plus ? '/posture' : '/plus')}
      />

      <Card style={{ flexDirection: 'row' }}>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={{ fontSize: 26, fontWeight: '900', color: T.text }}>{today.count}</Text>
          <Text style={s.note}>今日の集中（回）</Text>
        </View>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={{ fontSize: 26, fontWeight: '900', color: T.text }}>{today.minutes}</Text>
          <Text style={s.note}>今日の集中（分）</Text>
        </View>
      </Card>

      <Text style={s.note}>集中中と休憩中は、いつものリマインドは鳴らしません。休憩が終わるときにも通知でお知らせします。</Text>
    </ScrollView>
  );
}
