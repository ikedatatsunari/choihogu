import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { Button, FeelPicker, Ring, s, WeekDots } from '@/components/ui';
import { buildGuide, GUIDE_INFO, guideSeconds, type GuideKind, type GuideStep } from '@/lib/guides';
import { encouragement, sessionsInWeek, weekDots } from '@/lib/stats';
import { maybeAskReview } from '@/lib/review';
import { useStore } from '@/lib/store';
import { T } from '@/lib/theme';
import { chime, preloadSfx, releaseSfx } from '@/lib/sfx';
import { claimVoice, hush, idleMs, isSpeaking, say } from '@/lib/voice';
import { MAX_WEEK_COUNT } from '@/lib/voice-lines';

const MIN_R = 0.45;

/** ステップの進み具合から円の大きさ（0〜1）を出す */
function scaleOf(step: GuideStep | undefined, prevScale: number, t: number): number {
  if (!step) return MIN_R;
  const e = (1 - Math.cos(Math.PI * Math.min(1, t))) / 2;
  if (step.shape === 'in') return prevScale + (1 - prevScale) * e;
  if (step.shape === 'out') return prevScale + (MIN_R - prevScale) * e;
  return prevScale;
}

export default function Guide() {
  useKeepAwake();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ kind?: string }>();
  const { data, addSession, rateSession, updateSettings } = useStore();
  // 終業ルーティンは Plus のみ
  const kind: GuideKind = params.kind === 'eyes' ? 'eyes' : params.kind === 'shutdown' && data.plus ? 'shutdown' : 'breath';
  const { settings } = data;
  const steps = useMemo(() => buildGuide(kind, settings.voiceRate), [kind, settings.voiceRate]);
  const total = guideSeconds(steps);
  /** 各ステップの終わりの秒 */
  const ends = useMemo(() => {
    let a = 0;
    return steps.map((st) => (a += st.seconds));
  }, [steps]);

  const [voice, setVoice] = useState(settings.voice);
  const voiceRef = useRef(voice);
  voiceRef.current = voice;
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [finished, setFinished] = useState(false);
  const acc = useRef(0);
  const startedAt = useRef(Date.now());
  const pausedRef = useRef(false);
  const lastIdx = useRef(-1);
  /** 読み上げ待ちで止めている時間（ステップごと、上限あり） */
  const held = useRef({ idx: -1, ms: 0 });
  const lastTick = useRef(Date.now());
  const recorded = useRef(false);
  const sessionId = useRef<string | null>(null);
  const [feel, setFeel] = useState<1 | 2 | 3 | undefined>();

  const speak = useCallback((t: string) => voiceRef.current && say(t, settings.voiceRate), [settings.voiceRate]);
  const ms = () => acc.current + (pausedRef.current ? 0 : Date.now() - startedAt.current);

  const record = useCallback(
    (completed: boolean, sec: number) => {
      if (recorded.current || (!completed && sec < 20)) return;
      recorded.current = true;
      sessionId.current = addSession({ at: new Date().toISOString(), seconds: Math.round(sec), moveIds: [], completed, kind });
    },
    [addSession, kind],
  );

  // 現在のステップ位置
  let idx = 0;
  let begin = 0;
  for (; idx < steps.length; idx++) {
    if (elapsed < begin + steps[idx].seconds) break;
    begin += steps[idx].seconds;
  }
  const step = steps[Math.min(idx, steps.length - 1)];
  const t = step ? (elapsed - begin) / step.seconds : 1;

  // 円の大きさ：直前までの in/out を積み上げて求める
  let base = MIN_R;
  for (let i = 0; i < Math.min(idx, steps.length); i++) base = scaleOf(steps[i], base, 1);
  const scale = scaleOf(step, base, t);

  useEffect(() => {
    if (finished) return;
    lastTick.current = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      const dt = now - lastTick.current;
      lastTick.current = now;
      // 読み上げが終わるまでは次のステップに進まない（時計をステップの終わりで止める）
      const cur = lastIdx.current;
      if (!pausedRef.current && voiceRef.current && cur >= 0 && cur < ends.length) {
        const endMs = ends[cur] * 1000 - 50;
        if (held.current.idx !== cur) held.current = { idx: cur, ms: 0 };
        if (ms() >= endMs && (isSpeaking() || idleMs() < 300) && held.current.ms < 15000) {
          startedAt.current += ms() - endMs;
          held.current.ms += dt;
        }
      }
      const sec = ms() / 1000;
      setElapsed(sec);
      if (sec >= total) {
        setFinished(true);
        record(true, total);
        chime('end');
        const n = sessionsInWeek(data.sessions, new Date()).length + 1;
        speak(n <= MAX_WEEK_COUNT ? `おつかれさまでした。今週${n}回目です。` : 'おつかれさまでした。');
        if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
    }, 100);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished, total]);

  // ステップが変わったら読み上げ
  useEffect(() => {
    if (finished || idx >= steps.length || idx === lastIdx.current) return;
    const resumed = lastIdx.current === -1 && idx > 0;
    lastIdx.current = idx;
    speak(steps[idx].say);
    if (!resumed) {
      const sh = steps[idx].shape;
      if (sh === 'in') chime('up');
      else if (sh === 'out') chime('down');
      else if (idx === 0) chime('start');
    }
    if (Platform.OS !== 'web' && steps[idx].shape !== 'still') Haptics.selectionAsync().catch(() => {});
  }, [idx, finished, speak, steps]);

  useEffect(() => {
    const sfxId = preloadSfx();
    const voiceId = claimVoice();
    return () => {
      hush(voiceId);
      releaseSfx(sfxId);
    };
  }, []);

  const pause = () => {
    if (pausedRef.current) return;
    acc.current += Date.now() - startedAt.current;
    pausedRef.current = true;
    setPaused(true);
    hush();
  };
  const resume = () => {
    startedAt.current = Date.now();
    pausedRef.current = false;
    setPaused(false);
    lastIdx.current = -1; // 再開したら今のステップをもう一度読む
  };

  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') pause();
    });
    return () => sub.remove();
  }, []);

  const close = () => {
    hush();
    if (!finished) record(false, ms() / 1000);
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const toggleVoice = () => {
    const v = !voice;
    setVoice(v);
    updateSettings({ voice: v });
    if (!v) hush();
  };

  if (finished) {
    const now = new Date();
    const week = sessionsInWeek(data.sessions, now).length;
    return (
      <ScrollView style={s.screen} contentContainerStyle={{ padding: 24, paddingTop: insets.top + 32, paddingBottom: insets.bottom + 24, alignItems: 'center', gap: 16 }}>
        <Text style={[s.h1, { fontSize: 28 }]}>おつかれさまでした</Text>
        <Ring value={week} max={settings.weeklyGoal} size={150}>
          <Text style={{ fontSize: 40, fontWeight: '900', color: T.text }}>{week}</Text>
          <Text style={{ fontSize: 13, color: T.sub }}>/ {settings.weeklyGoal}回</Text>
        </Ring>
        <Text style={[s.body, { textAlign: 'center' }]}>{encouragement(week, settings.weeklyGoal)}</Text>
        <WeekDots dots={weekDots(data.sessions, now)} />
        <FeelPicker
          value={feel}
          onChange={(v) => {
            setFeel(v);
            if (sessionId.current) rateSession(sessionId.current, v);
            maybeAskReview(data.sessions.filter((x) => x.completed).length, v);
          }}
        />
        <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 4 }}>
          <Button title="とじる" onPress={close} />
          <Button kind="ghost" title="続けて1分ほぐす" onPress={() => router.replace({ pathname: '/play', params: { minutes: '1' } })} />
        </View>
      </ScrollView>
    );
  }

  const size = 260;
  const left = Math.max(0, Math.ceil(step.seconds - (elapsed - begin)));
  return (
    <View style={[s.screen, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 12 }}>
        <Pressable onPress={close} hitSlop={12} accessibilityLabel="閉じる">
          <Text style={{ fontSize: 16, color: T.sub, fontWeight: '700' }}>✕ 終了</Text>
        </Pressable>
        <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: T.accentSoft, overflow: 'hidden' }}>
          <View style={{ width: `${Math.min(100, (elapsed / total) * 100)}%`, height: 6, backgroundColor: T.accent }} />
        </View>
        <Pressable onPress={toggleVoice} hitSlop={12} accessibilityLabel="音声ガイドの切り替え">
          <Text style={{ fontSize: 14, color: voice ? T.accent : T.sub, fontWeight: '700' }}>{voice ? '音声 オン' : '音声 オフ'}</Text>
        </Pressable>
      </View>

      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: 20 }}>
        <Text style={{ fontSize: 14, color: T.accent, fontWeight: '800' }}>{GUIDE_INFO[kind].title}</Text>
        <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel={`${step.label}、残り${left}秒`}>
          <Svg width={size} height={size} style={{ position: 'absolute' }}>
            <Circle cx={size / 2} cy={size / 2} r={size / 2 - 2} fill={T.accentSoft} />
            <Circle cx={size / 2} cy={size / 2} r={(size / 2 - 2) * scale} fill={step.shape === 'hold' ? '#7CC7B2' : T.accent} opacity={0.9} />
          </Svg>
          <Text style={{ fontSize: 40, fontWeight: '900', color: '#FFF', fontVariant: ['tabular-nums'] }}>{left}</Text>
        </View>
        <Text style={[s.h1, { fontSize: 30, textAlign: 'center' }]}>{step.label}</Text>
        {step.hint ? <Text style={[s.note, { textAlign: 'center', fontSize: 14 }]}>{step.hint}</Text> : null}
      </View>

      <View style={{ paddingHorizontal: 16 }}>
        <Button kind="secondary" title={paused ? '再開' : '一時停止'} onPress={paused ? resume : pause} />
      </View>
    </View>
  );
}
