import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { AppState, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import Reanimated, { cancelAnimation, Easing, FadeIn, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GuideOrb, type OrbTheme } from '@/components/GuideOrb';
import { FEELS, s } from '@/components/ui';
import { AMBIENTS, fadeAmbient, pauseAmbient, resumeAmbient, startAmbient, stopAmbient, type AmbientId } from '@/lib/ambient';
import { buildGuide, GUIDE_INFO, guideSeconds, type GuideKind, type GuideStep } from '@/lib/guides';
import { encouragement, sessionsInWeek } from '@/lib/stats';
import { maybeAskReview } from '@/lib/review';
import { pausePostureWhile } from '@/lib/posture-session';
import { useStore } from '@/lib/store';
import { T } from '@/lib/theme';
import { chime, preloadSfx, releaseSfx } from '@/lib/sfx';
import { claimVoice, hush, idleMs, isSpeaking, say } from '@/lib/voice';
import { MAX_WEEK_COUNT } from '@/lib/voice-lines';

const MIN_R = 0.25;

/** 落ち着いた暗めの色 */
const THEME: Record<GuideKind, { bg: [string, string, string]; orb: OrbTheme }> = {
  breath: { bg: ['#07131C', '#0D2230', '#123042'], orb: { glow: '#6CC6E0', core: '#4FA9C6', ring: '#A6E3F2' } },
  eyes: { bg: ['#06130F', '#0B2219', '#123226'], orb: { glow: '#7DCFA0', core: '#4E9E75', ring: '#B5E8C8' } },
  shutdown: { bg: ['#100D1C', '#1B1530', '#2A1F3A'], orb: { glow: '#F0BE86', core: '#C98E5A', ring: '#F6D9B4' } },
};

/** 何も選んでいないときに流す音 */
export const DEFAULT_SOUND: Record<GuideKind, AmbientId> = { breath: 'alpha', eyes: 'forest', shutdown: 'pad' };
const SOUND_VOL = 0.32;

const INK = '#EAF2F4';
const MUTED = 'rgba(234,242,244,0.55)';

/** ステップの終わりで玉をどの大きさにするか */
function targetOf(step: GuideStep, prev: number): number {
  if (step.shape === 'in') return 1;
  if (step.shape === 'out') return MIN_R;
  if (step.label.includes('遠く')) return 0.12; // 遠くを見る：光が遠ざかる
  if (step.shape === 'still') return 0.55;
  return prev;
}

export default function Guide() {
  useEffect(() => pausePostureWhile(), []);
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

  const orbScale = useSharedValue(0.55);
  const stepProg = useSharedValue(0);
  const totalProg = useSharedValue(0);
  const targets = useMemo(() => {
    let prev = 0.55;
    return steps.map((st) => (prev = targetOf(st, prev)));
  }, [steps]);
  const sound: string = data.plus ? (settings.guideSound?.[kind] ?? DEFAULT_SOUND[kind]) : DEFAULT_SOUND[kind];
  const [picker, setPicker] = useState(false);

  // 玉の大きさ：ステップの残り時間をかけてなめらかに
  const animateOrb = useCallback(
    (i: number, remainMs: number) => {
      const st = steps[i];
      if (!st) return;
      cancelAnimation(orbScale);
      orbScale.value = withTiming(targets[i], { duration: Math.max(300, remainMs * (st.shape === 'still' ? 0.6 : 0.96)), easing: Easing.inOut(Easing.sin) });
    },
    [steps, targets, orbScale],
  );

  // メーター：100ms ごとの値の間を UI スレッドでつなぐ
  useEffect(() => {
    const sp = step ? Math.min(1, (elapsed - begin) / step.seconds) : 1;
    stepProg.value = withTiming(sp, { duration: 140, easing: Easing.linear });
    totalProg.value = withTiming(Math.min(1, elapsed / total), { duration: 140, easing: Easing.linear });
  }, [elapsed, begin, step, total, stepProg, totalProg]);
  const barStyle = useAnimatedStyle(() => ({ width: `${totalProg.value * 100}%` }));

  // 環境音：ふわっと入れる
  useEffect(() => {
    if (sound === 'off') {
      stopAmbient();
      return;
    }
    startAmbient(sound as AmbientId, 0);
    fadeAmbient(SOUND_VOL, 2500);
    // 一時停止中に音を選び直したときは、再開まで鳴らさない
    if (pausedRef.current) pauseAmbient();
  }, [sound]);
  useEffect(() => () => stopAmbient(), []);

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
        fadeAmbient(0, 3000, stopAmbient);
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
    animateOrb(idx, (ends[idx] - elapsed) * 1000);
    speak(steps[idx].say);
    if (!resumed) {
      const sh = steps[idx].shape;
      if (sh === 'in') chime('up');
      else if (sh === 'out') chime('down');
      else if (idx === 0) chime('start');
    }
    if (Platform.OS !== 'web' && steps[idx].shape !== 'still') Haptics.selectionAsync().catch(() => {});
  }, [idx, finished, speak, steps, animateOrb]);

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
    cancelAnimation(orbScale);
    pauseAmbient();
  };
  const resume = () => {
    startedAt.current = Date.now();
    pausedRef.current = false;
    setPaused(false);
    lastIdx.current = -1; // 再開したら今のステップをもう一度読む
    resumeAmbient();
  };

  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') pause();
    });
    return () => sub.remove();
  }, []);

  const close = () => {
    hush();
    stopAmbient();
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

  const th = THEME[kind];

  if (finished) {
    const now = new Date();
    const week = sessionsInWeek(data.sessions, now).length;
    return (
      <LinearGradient colors={th.bg} style={{ flex: 1 }}>
        <StatusBar style="light" />
        <Reanimated.View entering={FadeIn.duration(700)} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={{ padding: 28, paddingTop: insets.top + 56, paddingBottom: insets.bottom + 24, alignItems: 'center', gap: 18 }}>
            <Text style={{ fontSize: 28, fontWeight: '300', color: INK, letterSpacing: 2 }}>おつかれさまでした</Text>
            <Text style={{ fontSize: 15, color: MUTED }}>{`今週 ${week} / ${settings.weeklyGoal} 回`}</Text>
            <Text style={{ fontSize: 15, color: INK, textAlign: 'center', lineHeight: 22 }}>{encouragement(week, settings.weeklyGoal)}</Text>
            <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 12 }}>
              <Text style={{ fontSize: 13, color: MUTED, textAlign: 'center' }}>{feel ? '記録しました' : 'いまの気分は？'}</Text>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {FEELS.map((f) => {
                  const on = feel === f.v;
                  return (
                    <Pressable
                      key={f.v}
                      accessibilityRole="button"
                      accessibilityLabel={f.label}
                      onPress={() => {
                        setFeel(f.v);
                        if (sessionId.current) rateSession(sessionId.current, f.v);
                        maybeAskReview(data.sessions.filter((x) => x.completed).length, f.v);
                      }}
                      style={{ flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 16, borderWidth: 1, borderColor: on ? th.orb.ring : 'rgba(255,255,255,0.12)', backgroundColor: on ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.04)' }}>
                      <Text style={{ fontSize: 24 }}>{f.icon}</Text>
                      <Text style={{ fontSize: 12, color: on ? INK : MUTED, marginTop: 2 }}>{f.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            <View style={{ alignSelf: 'stretch', gap: 12, marginTop: 18 }}>
              <GlassButton title="とじる" onPress={close} strong />
              <Pressable onPress={() => router.replace({ pathname: '/play', params: { minutes: '1' } })} style={{ alignItems: 'center', padding: 10 }}>
                <Text style={{ color: MUTED, fontSize: 14 }}>続けて1分ほぐす</Text>
              </Pressable>
            </View>
          </ScrollView>
        </Reanimated.View>
      </LinearGradient>
    );
  }

  const size = 280;
  const left = Math.max(0, Math.ceil(step.seconds - (elapsed - begin)));
  const soundLabel = sound === 'off' ? '音なし' : (AMBIENTS.find((a) => a.id === sound)?.label ?? '');
  return (
    <LinearGradient colors={th.bg} style={{ flex: 1, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }}>
      <StatusBar style="light" />
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, gap: 14 }}>
        <Pressable onPress={close} hitSlop={12} accessibilityLabel="閉じる">
          <Text style={{ fontSize: 15, color: MUTED }}>✕</Text>
        </Pressable>
        <View style={{ flex: 1, height: 2, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
          <Reanimated.View style={[{ height: 2, backgroundColor: th.orb.ring }, barStyle]} />
        </View>
        <Pressable onPress={toggleVoice} hitSlop={12} accessibilityLabel="音声ガイドの切り替え">
          <Text style={{ fontSize: 13, color: voice ? INK : MUTED }}>{voice ? '声 オン' : '声 オフ'}</Text>
        </Pressable>
      </View>

      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 22, paddingHorizontal: 24 }}>
        <Text style={{ fontSize: 13, color: MUTED, letterSpacing: 3 }}>{GUIDE_INFO[kind].title}</Text>
        <GuideOrb size={size} scale={orbScale} progress={stepProg} theme={th.orb}>
          <Text accessibilityLabel={`${step.label}、残り${left}秒`} style={{ fontSize: 44, fontWeight: '200', color: INK, fontVariant: ['tabular-nums'] }}>
            {left}
          </Text>
        </GuideOrb>
        <Reanimated.View key={idx} entering={FadeIn.duration(600)} style={{ alignItems: 'center', gap: 8, minHeight: 70 }}>
          <Text style={{ fontSize: 28, fontWeight: '300', color: INK, letterSpacing: 3, textAlign: 'center' }}>{step.label}</Text>
          {step.hint ? <Text style={{ fontSize: 13, color: MUTED, textAlign: 'center' }}>{step.hint}</Text> : null}
        </Reanimated.View>
      </View>

      <View style={{ paddingHorizontal: 20, gap: 12 }}>
        <GlassButton title={paused ? '再開' : '一時停止'} onPress={paused ? resume : pause} />
        <Pressable
          onPress={() => {
            if (data.plus) return setPicker(true);
            pause();
            router.push('/plus');
          }}
          style={{ alignSelf: 'center', paddingVertical: 6, paddingHorizontal: 14, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.06)' }}
          accessibilityLabel={`流れている音：${soundLabel}`}>
          <Text style={{ fontSize: 12, color: MUTED }}>{`♪ ${soundLabel}${data.plus ? '' : '　🔒 変更は Plus'}`}</Text>
        </Pressable>
      </View>

      <Modal transparent visible={picker} animationType="fade" onRequestClose={() => setPicker(false)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }} onPress={() => setPicker(false)}>
          <View style={{ backgroundColor: '#101B22', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: insets.bottom + 20, gap: 10 }}>
            <Text style={{ color: MUTED, fontSize: 13, textAlign: 'center', marginBottom: 4 }}>流す音</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
              {[...AMBIENTS.map((a) => ({ id: a.id as string, label: a.label })), { id: 'off', label: '音なし' }].map((a) => (
                <Pressable
                  key={a.id}
                  onPress={() => {
                    updateSettings({ guideSound: { ...settings.guideSound, [kind]: a.id } });
                    setPicker(false);
                  }}
                  style={{ paddingVertical: 9, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: sound === a.id ? th.orb.ring : 'rgba(255,255,255,0.14)', backgroundColor: sound === a.id ? 'rgba(255,255,255,0.12)' : 'transparent' }}>
                  <Text style={{ color: sound === a.id ? INK : MUTED, fontSize: 14 }}>{a.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </Pressable>
      </Modal>
    </LinearGradient>
  );
}

function GlassButton({ title, onPress, strong }: { title: string; onPress: () => void; strong?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({
        alignItems: 'center',
        paddingVertical: 15,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.16)',
        backgroundColor: strong ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.06)',
        opacity: pressed ? 0.7 : 1,
      })}>
      <Text style={{ color: INK, fontSize: 16, letterSpacing: 1 }}>{title}</Text>
    </Pressable>
  );
}
