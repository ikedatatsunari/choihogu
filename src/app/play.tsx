import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import Reanimated, { FadeIn } from 'react-native-reanimated';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { AppState, Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Coach, CoachBanner } from '@/components/Coach';
import { Figure } from '@/components/Figure';
import { Button, FeelPicker, Ring, s, WeekDots } from '@/components/ui';
import { getMove } from '@/lib/moves';
import { courseSegments, getCourse } from '@/lib/courses';
import { customSegments } from '@/lib/plus';
import { buildRoutine, buildSteps, daySeed, isCompleted, slotOf, segmentsOf, SIDE_LABEL, singleMoveRoutine, type Segment, type Step } from '@/lib/routine';
import { encouragement, sessionsInWeek, todayCount, weekDots } from '@/lib/stats';
import { maybeAskReview } from '@/lib/review';
import { PLUS_OPEN } from '@/lib/plus';
import { shouldOfferTrial } from '@/lib/trial-offer';
import { pausePostureWhile } from '@/lib/posture-session';
import { useStore } from '@/lib/store';
import { T } from '@/lib/theme';
import { loopCue } from '@/lib/cues';
import { chime, preloadSfx, releaseSfx } from '@/lib/sfx';
import { claimVoice, hush, idleMs, isSpeaking, say } from '@/lib/voice';
import { MAX_WEEK_COUNT } from '@/lib/voice-lines';
import { speechTimerFor } from '@/lib/voice-packs';

const tap = () => {
  if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
};

export default function Play() {
  // 今の動きを変えないため、React Compiler の自動最適化はこれまでどおり使わない
  'use no memo';
  useEffect(() => pausePostureWhile(), []);
  useKeepAwake();
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const params = useLocalSearchParams<{ minutes?: string; moveId?: string; custom?: string; course?: string; day?: string; tutorial?: string }>();
  const tutorial = params.tutorial === '1';
  const nextRef = useRef<ComponentRef<typeof View>>(null);
  const { data, addSession, rateSession, hideMove, updateSettings, finishCourseDay } = useStore();
  const { settings } = data;
  const rate = settings.voiceRate;
  // 録音した声なら、説明の録音の長さで準備の秒数を決める（ホームのおすすめと同じ数え方）
  const speech = useMemo(() => speechTimerFor(settings.voicePack, !!data.plus), [settings.voicePack, data.plus]);

  const [segs, setSegs] = useState<Segment[]>(() => {
    if (tutorial) return singleMoveRoutine('shrug');
    if (params.moveId && (!getMove(params.moveId)?.plus || data.plus)) return singleMoveRoutine(params.moveId);
    const custom = params.custom ? (data.customs ?? []).find((c) => c.id === params.custom) : undefined;
    if (custom && data.plus) return customSegments(custom);
    const course = getCourse(params.course);
    if (course && data.plus && params.day) return courseSegments(course, Number(params.day), settings, speech);
    const asked = Math.max(1, Math.min(10, Number(params.minutes) || 1));
    // 10分メニューは Plus のみ
    const min = asked > 5 && !data.plus ? 5 : asked;
    return buildRoutine(settings, min, daySeed(new Date(), min, todayCount(data.sessions, new Date())), slotOf(new Date()), !!data.plus, 1, speech);
  });
  const steps = useMemo(() => buildSteps(segs, rate, speech), [segs, rate, speech]);
  const stepsRef = useRef<Step[]>(steps);
  // 描画が確定したら最新のステップを覚えておく（タイマーや操作から読む）
  useLayoutEffect(() => {
    stepsRef.current = steps;
  }, [steps]);

  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [finished, setFinished] = useState(false);
  const [voice, setVoice] = useState(settings.voice);
  /** 人物を置く場所の広さ（画面に合わせて大きく見せる） */
  const [room, setRoom] = useState<{ w: number; h: number } | null>(null);
  const [remain, setRemain] = useState(steps[0]?.seconds ?? 0);

  const idxRef = useRef(0);
  const [openedAt] = useState(() => Date.now());
  const startedAt = useRef(openedAt);
  const acc = useRef(0);
  const pausedRef = useRef(false);
  const spoken = useRef(new Set<string>());
  const workMs = useRef(0);
  const recorded = useRef(false);
  const lastBeat = useRef(0);
  const sessionId = useRef<string | null>(null);
  /** 画面を閉じた（閉じている途中を含む）。遅れて動く読み上げを止めるため */
  const leaving = useRef(false);
  useEffect(
    () => () => {
      leaving.current = true;
    },
    [],
  );
  /** 「もう1分ほぐす」で同じ画面のままやり直した回数（コースの記録は最初の1回だけ） */
  const [run, setRun] = useState(0);
  const [feel, setFeel] = useState<1 | 2 | 3 | undefined>();
  /** ほぐし終わりに出す Plus の無料体験カード */
  const [offer, setOffer] = useState(false);
  /** 今回を回数に数えたか（ほとんどスキップした回は数えない） */
  const [counted, setCounted] = useState(true);
  const voiceRef = useRef(voice);
  const beatVoiceRef = useRef(settings.beatVoice);
  useLayoutEffect(() => {
    voiceRef.current = voice;
  }, [voice]);

  const speak = useCallback(
    (text: string) => {
      if (voiceRef.current) say(text, rate);
    },
    [rate],
  );

  const elapsedMs = () => acc.current + (pausedRef.current ? 0 : Date.now() - startedAt.current);

  const record = useCallback(
    (completed: boolean) => {
      if (recorded.current) return;
      const seconds = Math.round(workMs.current / 1000);
      if (!completed && seconds < 20) return;
      recorded.current = true;
      sessionId.current = addSession({ at: new Date().toISOString(), seconds, moveIds: [...new Set(segs.map((x) => x.moveId))], completed });
    },
    [addSession, segs],
  );

  /** ほぐし終わりに、条件を満たせば Plus の無料体験カードを出す（1回のほぐしにつき1度だけ判定）。
   *  finish の作り直しでタイマーが止まらないよう、記録と設定は ref から読む */
  const offerDecided = useRef(false);
  const offerInputs = useRef({ sessions: data.sessions, settings: data.settings, plus: !!data.plus, trialUsed: !!data.trialUsed });
  useLayoutEffect(() => {
    offerInputs.current = { sessions: data.sessions, settings: data.settings, plus: !!data.plus, trialUsed: !!data.trialUsed };
  }, [data.sessions, data.settings, data.plus, data.trialUsed]);
  const decideOffer = useCallback(
    (addedNow: boolean) => {
      if (offerDecided.current) return;
      offerDecided.current = true;
      if (tutorial || !PLUS_OPEN) return;
      const { sessions, settings: st, plus, trialUsed } = offerInputs.current;
      // カードは「7日間無料」を案内するので、無料体験を使えない人には出さない
      if (trialUsed) return;
      // 今回の記録（完了）を数に入れる
      const done = sessions.filter((x) => x.completed).length + (addedNow ? 1 : 0);
      if (!shouldOfferTrial(done, plus, st.trialOfferAt, st.trialOfferCount ?? 0, new Date())) return;
      setOffer(true);
      updateSettings({ trialOfferAt: new Date().toISOString(), trialOfferCount: (st.trialOfferCount ?? 0) + 1 });
    },
    [tutorial, updateSettings],
  );

  const finish = useCallback(() => {
    setFinished(true);
    const planned = stepsRef.current.reduce((a, x) => a + (x.kind === 'work' ? x.seconds : 0), 0);
    const done = isCompleted(workMs.current / 1000, planned);
    setCounted(done);
    const n = sessionsInWeek(data.sessions, new Date()).length + 1;
    speak(done && n <= MAX_WEEK_COUNT ? `おつかれさまでした。今週${n}回目です。` : 'おつかれさまでした。');
    const addedNow = done && !recorded.current;
    // ほとんどスキップした回は、終わったことにしない（週の目標にも数えない）
    record(done);
    decideOffer(addedNow);
    if (done && params.course && params.day && data.plus && run === 0) finishCourseDay(Number(params.day));
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, [data.sessions, data.plus, decideOffer, finishCourseDay, params.course, params.day, record, run, speak]);

  const goTo = useCallback(
    (i: number, list: Step[] = stepsRef.current) => {
      const cur = stepsRef.current[idxRef.current];
      if (cur?.kind === 'work') workMs.current += Math.min(elapsedMs(), cur.seconds * 1000);
      // 合図の音：動きの始まりと終わり
      if (list[i]?.kind === 'work') chime('start');
      else if (cur?.kind === 'work') chime('end');
      lastBeat.current = 0;
      if (i >= list.length) {
        finish();
        return;
      }
      idxRef.current = i;
      acc.current = 0;
      startedAt.current = Date.now();
      spoken.current = new Set();
      setIdx(i);
      setRemain(list[i].seconds);
      // 前の動きのあとは少し間をおいてから案内する（間は下のタイマーで読み上げる）
      if (list[i].kind === 'work') {
        // 「ポーン」の合図と「どうぞ」が重ならないよう、合図のあとに読む
        setTimeout(() => {
          if (idxRef.current === i && !pausedRef.current && !leaving.current) speak(list[i].say);
        }, 650);
      } else if (!list[i].lead) speak(list[i].say);
      tap();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [finish, speak],
  );

  // 最初のステップを読み上げる
  useEffect(() => {
    const sfxId = preloadSfx();
    const voiceId = claimVoice();
    if (steps.length === 0) return;
    speak(steps[0].say);
    return () => {
      hush(voiceId);
      releaseSfx(sfxId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (finished) return;
    const t = setInterval(() => {
      if (pausedRef.current) return;
      const step = stepsRef.current[idxRef.current];
      if (!step) return;
      const ms = elapsedMs();
      const left = Math.max(0, Math.ceil(step.seconds - ms / 1000));
      setRemain(left);
      if (step.lead && !spoken.current.has('say') && ms >= step.lead * 1000) {
        spoken.current.add('say');
        speak(step.say);
      }
      if (step.kind === 'work') {
        const m = getMove(segs[step.seg]?.moveId ?? '');
        // くり返す動きは、上げる（動き出す）・下げる（戻す）の拍ごとに音で合図
        if (m?.motion === 'loop' && m.frames.length > 1 && ms > 1500 && ms < (step.seconds - 3.6) * 1000) {
          const { beat, cue: base, target } = loopCue(m.frames, ms / 1000, m.segs);
          if (beat > 0 && beat !== lastBeat.current) {
            lastBeat.current = beat;
            // コマごとのかけ声がある動き（目を上下左右など）は毎拍合図する
            const cue = m.words ? 'up' : base;
            if (cue) chime(cue);
            // かけ声：ほかの案内を読んでいないときだけ。終わりのカウントダウンとは重ねない
            const word = m.words ? m.words[target] : cue && m.beats ? (cue === 'up' ? m.beats.up : m.beats.down) : undefined;
            if (word && beatVoiceRef.current && voiceRef.current && !isSpeaking() && idleMs() > 300 && left > 3) speak(word);
          }
        }
        if (m?.mid && step.seconds >= 20 && ms >= (step.seconds * 1000) / 2 && !spoken.current.has('mid')) {
          spoken.current.add('mid');
          speak(m.mid);
        }
        if (left <= 3 && left >= 1 && step.seconds >= 10 && !spoken.current.has(`c${left}`)) {
          spoken.current.add(`c${left}`);
          speak(String(left));
        }
      }
      if (ms >= step.seconds * 1000) {
        // 説明を読み終える前に「どうぞ」へ進まない（最大20秒まで待つ）
        const waiting = step.kind === 'prep' && voiceRef.current && (isSpeaking() || idleMs() < 400) && ms < (step.seconds + 20) * 1000;
        if (!waiting) goTo(idxRef.current + 1);
      }
    }, 200);
    return () => clearInterval(t);
  }, [finished, goTo, segs, speak]);

  const togglePause = () => {
    if (pausedRef.current) {
      startedAt.current = Date.now();
      pausedRef.current = false;
      setPaused(false);
      speak('再開します。');
    } else {
      acc.current += Date.now() - startedAt.current;
      pausedRef.current = true;
      setPaused(true);
      hush();
    }
  };

  // 別のアプリに切り替えたら自動で一時停止（戻ったときに時間が飛ばないように）
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active' && !pausedRef.current && !finished) {
        acc.current += Date.now() - startedAt.current;
        pausedRef.current = true;
        setPaused(true);
        hush();
      }
    });
    return () => sub.remove();
  }, [finished]);

  const resumeIfPaused = () => {
    if (pausedRef.current) {
      // 止める前の時間は acc に入っているので、ここから数え直す（止めていた時間を動いた時間に入れない）
      startedAt.current = Date.now();
      pausedRef.current = false;
      setPaused(false);
    }
  };

  const skip = () => {
    resumeIfPaused();
    goTo(idxRef.current + 1);
  };

  const step = steps[idx];
  const seg = step ? segs[step.seg] : undefined;
  const move = seg ? getMove(seg.moveId) : undefined;
  // 「今後出さない」にした動きには差し替えない
  const gentle = move?.gentle && !settings.hiddenMoves.includes(move.gentle) ? getMove(move.gentle) : undefined;

  /** 現在の動き（左右両方）を別の並びに差し替え、その動きの準備から始め直す */
  const replaceCurrent = (replacement: Segment[]) => {
    if (!step || !seg) return;
    let from = step.seg;
    while (from > 0 && segs[from - 1].moveId === seg.moveId) from--;
    let to = step.seg;
    while (to + 1 < segs.length && segs[to + 1].moveId === seg.moveId) to++;
    const next = [...segs.slice(0, from), ...replacement, ...segs.slice(to + 1)];
    // 残る動きがない（1つだけの動きを「今後出さない」にした）ときは、終わったことにせず画面を閉じる
    if (next.length === 0) return close();
    const nextSteps = buildSteps(next, rate, speech);
    const target = nextSteps.findIndex((x) => x.seg === from && x.kind === 'prep');
    // 差し替え前のステップでの実施時間を先に記録しておく
    const cur = stepsRef.current[idxRef.current];
    if (cur?.kind === 'work') workMs.current += Math.min(elapsedMs(), cur.seconds * 1000);
    acc.current = 0;
    startedAt.current = Date.now();
    idxRef.current = -1;
    setSegs(next);
    stepsRef.current = nextSteps;
    resumeIfPaused();
    goTo(target === -1 ? nextSteps.length : target, nextSteps);
  };

  const useGentle = () => {
    if (gentle) replaceCurrent(segmentsOf(gentle));
  };

  const hideCurrent = () => {
    if (!move) return;
    hideMove(move.id);
    replaceCurrent([]);
  };

  function close() {
    leaving.current = true;
    hush();
    if (!finished) {
      const cur = stepsRef.current[idxRef.current];
      if (cur?.kind === 'work') workMs.current += Math.min(elapsedMs(), cur.seconds * 1000);
      record(false);
    }
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  const toggleVoice = () => {
    const v = !voice;
    setVoice(v);
    updateSettings({ voice: v });
    if (!v) hush();
  };

  // 「もう1分ほぐす」：画面を作り直さず、その場で新しい1分を始める
  // （画面を置きかえると、閉じる側の後片付けが新しい読み上げと効果音を止めてしまうため）
  const again = () => {
    const now = new Date();
    const next = buildRoutine(settings, 1, daySeed(now, 1, todayCount(data.sessions, now) + run + 1), slotOf(now), !!data.plus, 1, speech);
    if (next.length === 0) return;
    setSegs(next);
    idxRef.current = 0;
    acc.current = 0;
    startedAt.current = Date.now();
    pausedRef.current = false;
    spoken.current = new Set();
    workMs.current = 0;
    recorded.current = false;
    sessionId.current = null;
    lastBeat.current = 0;
    setIdx(0);
    setPaused(false);
    setFeel(undefined);
    setOffer(false);
    offerDecided.current = false;
    setFinished(false);
    setRun((n) => n + 1);
  };

  // やり直したら、新しいメニューの最初の案内を読む
  useEffect(() => {
    if (run === 0) return;
    const first = stepsRef.current[0];
    if (!first) return;
    startedAt.current = Date.now();
    setRemain(first.seconds);
    speak(first.say);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run]);


  if (segs.length === 0) {
    return (
      <View style={[s.screen, { padding: 24, paddingTop: insets.top + 40, gap: 16 }]}>
        <Text style={s.h2}>出せる動きがありません</Text>
        <Text style={s.body}>設定で「出さない動き」を戻すか、こっそりモードをオフにしてください。</Text>
        <Button title="閉じる" onPress={close} />
      </View>
    );
  }

  if (finished && tutorial) {
    const goNext = () => {
      hush();
      updateSettings({ tutorialDone: true });
      router.replace('/onboarding');
    };
    return (
      <Reanimated.View entering={FadeIn.duration(500)} style={[s.screen, { padding: 24, paddingTop: insets.top + 48, alignItems: 'center', gap: 18 }]}>
        <Text style={[s.h1, { fontSize: 28 }]}>できました！</Text>
        <Figure moveId="shrug" size={180} />
        <Text style={[s.body, { textAlign: 'center' }]}>
          これが「ちょいほぐ」です。{'\n'}声に合わせて動くだけなので、画面を見なくても大丈夫。{'\n'}次は、できることを手短に紹介します。
        </Text>
        <View ref={nextRef} collapsable={false} style={{ alignSelf: 'stretch' }}>
          <Button big title="次へ：できることを見る" onPress={goNext} />
        </View>
        <Coach target={nextRef} visible title="ここをタップ" body="使い方を見たあと、あなたに合わせた設定をします。" onPress={goNext} />
      </Reanimated.View>
    );
  }

  if (finished) {
    const now = new Date();
    const week = sessionsInWeek(data.sessions, now).length;
    return (
      <Reanimated.View entering={FadeIn.duration(500)} style={{ flex: 1 }}>
      <ScrollView style={s.screen} contentContainerStyle={{ padding: 24, paddingTop: insets.top + 32, paddingBottom: insets.bottom + 24, alignItems: 'center', gap: 16 }}>
        <Text style={[s.h1, { fontSize: 28 }]}>おつかれさまでした</Text>
        <Ring value={week} max={settings.weeklyGoal} size={150}>
          <Text style={{ fontSize: 40, fontWeight: '900', color: T.text }} maxFontSizeMultiplier={1.2}>{week}</Text>
          <Text style={{ fontSize: 13, color: T.sub }} maxFontSizeMultiplier={1.2}>/ {settings.weeklyGoal}回</Text>
        </Ring>
        <Text style={[s.body, { textAlign: 'center' }]}>
          {counted ? encouragement(week, settings.weeklyGoal) : 'ほとんどの動きをスキップしたので、今回は回数に数えていません'}
        </Text>
        <WeekDots dots={weekDots(data.sessions, now)} />
        <FeelPicker
          value={feel}
          onChange={(v) => {
            setFeel(v);
            if (sessionId.current) rateSession(sessionId.current, v);
            maybeAskReview(data.sessions.filter((x) => x.completed).length, v);
          }}
        />
        {offer ? <TrialCard onPress={() => { hush(); router.push('/plus?from=finish'); }} /> : null}
        <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 4 }}>
          <Button title="とじる" onPress={close} />
          <Button kind="ghost" title="もう1分ほぐす" onPress={again} />
        </View>
      </ScrollView>
      </Reanimated.View>
    );
  }

  const isPrep = step?.kind === 'prep';
  const totalWork = segs.length;
  // 名前・残り秒数・説明の高さを引いた残りいっぱいに出す（文字が大きい設定では、そのぶん小さくする）
  const words = 100 + 110 * Math.max(1, Math.min(fontScale, 2));
  const figureSize = room ? Math.round(Math.max(170, Math.min((room.h - words) / 1.1, room.w - 40, 380))) : 230;
  return (
    <View style={[s.screen, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 12 }}>
        {tutorial ? <View style={{ width: 8 }} /> : (
          <Pressable onPress={close} hitSlop={12} accessibilityLabel="閉じる">
            <Text style={{ fontSize: 16, color: T.sub, fontWeight: '700' }}>✕ 終了</Text>
          </Pressable>
        )}
        <View
          accessibilityLabel={`${(step?.seg ?? 0) + 1}つ目の動き、全${totalWork}つ`}
          style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: T.accentSoft, overflow: 'hidden' }}>
          <View style={{ width: `${((step?.seg ?? 0) / totalWork) * 100}%`, height: 6, backgroundColor: T.accent }} />
        </View>
        <Pressable onPress={toggleVoice} hitSlop={12} accessibilityLabel="音声ガイドの切り替え">
          <Text style={{ fontSize: 14, color: voice ? T.accent : T.sub, fontWeight: '700' }}>{voice ? '音声 オン' : '音声 オフ'}</Text>
        </Pressable>
      </View>

      <View
        onLayout={(e) => setRoom({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 20 }}>
        <Text style={{ fontSize: 14, color: isPrep ? T.warm : T.accent, fontWeight: '800' }}>
          {isPrep ? 'じゅんび' : 'ほぐし中'}
          {seg?.side ? `・${SIDE_LABEL[seg.side]}` : ''}
        </Text>
        {move && seg ? (
          <Reanimated.View key={`${seg.moveId}-${seg.side}-${step?.seg}`} entering={FadeIn.duration(450)} style={{ alignItems: 'center', gap: 8 }}>
            <Text style={[s.h1, { textAlign: 'center' }]}>{move.name}</Text>
            <Figure moveId={move.id} side={seg.side} size={figureSize} paused={paused} resetKey={idx} />
          </Reanimated.View>
        ) : null}
        <Text
          accessibilityLabel={`${isPrep ? '準備' : '残り'}${remain}秒`}
          maxFontSizeMultiplier={1.2}
          style={{ fontSize: 64, fontWeight: '900', color: isPrep ? T.warm : T.text, fontVariant: ['tabular-nums'] }}>
          {remain}
        </Text>
        <Reanimated.Text key={`tip-${step?.seg}`} entering={FadeIn.duration(450).delay(150)} style={[s.note, { textAlign: 'center', fontSize: 14 }]}>
          {move?.tip}
        </Reanimated.Text>
      </View>

      {tutorial ? (
        <View style={{ paddingHorizontal: 16, gap: 10 }}>
          <CoachBanner>
            {paused
              ? '一時停止中です。「再開」を押すと、続きから始まります。'
              : isPrep
                ? '声の説明を聞いて、「どうぞ」の合図で動きます。'
                : '高い音で肩を上げて、低い音で落とします。声とリズムに合わせて動いてみましょう。'}
          </CoachBanner>
          {/* ほかのアプリに切りかえると自動で止まるので、チュートリアルでも再開できるように */}
          <Button kind={paused ? 'primary' : 'secondary'} title={paused ? '再開' : '一時停止'} onPress={togglePause} />
        </View>
      ) : (
      <View style={{ paddingHorizontal: 16, gap: 10 }}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button kind="secondary" style={{ flex: 1 }} title={paused ? '再開' : '一時停止'} onPress={togglePause} />
          <Button kind="secondary" style={{ flex: 1 }} title="スキップ" onPress={skip} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 20 }}>
          {gentle ? <Button kind="ghost" title="つらい→やさしい動きに" onPress={useGentle} /> : null}
          <Button kind="ghost" title="今後出さない" onPress={hideCurrent} />
        </View>
      </View>
      )}
    </View>
  );
}

/** ほぐし終わりに出す、Plus の無料体験のお誘い（控えめなカード1枚） */
function TrialCard({ onPress }: { onPress: () => void }) {
  return (
    <Reanimated.View entering={FadeIn.duration(500).delay(600)} style={{ alignSelf: 'stretch' }}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel="ちょいほぐ Plus を7日間無料で試す"
        style={{ borderRadius: T.radius, padding: 16, backgroundColor: T.accentSoft, gap: 4 }}>
        <Text style={{ fontSize: 12, fontWeight: '800', color: T.accent }}>ちょいほぐ Plus</Text>
        <Text style={{ fontSize: 17, fontWeight: '900', color: T.text }}>7日間、すべての機能を無料で</Text>
        <Text style={s.note}>目的別コース・姿勢キープモード・専用の動き20種など</Text>
        <Text style={{ fontSize: 14, fontWeight: '800', color: T.accent, marginTop: 4 }}>くわしく見る ›</Text>
      </Pressable>
    </Reanimated.View>
  );
}
