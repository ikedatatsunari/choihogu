import { SilverBadge } from '@/components/HomeTiles';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform, ScrollView, Text, View } from 'react-native';

import { headphoneMotionAuthorization, headphoneMotionAvailable, startHeadphoneMotion } from '../../modules/headphone-motion';
import { Picker } from '@react-native-picker/picker';
import { Button, Card, Chip, Label, s } from '@/components/ui';
import { AMBIENTS, setAmbientVolume, setBackgroundAudio, startAmbient, stopAmbient, type AmbientId } from '@/lib/ambient';
import { ensurePermission, notifyNow } from '@/lib/notifications';
import { createPostureWatch, DEFAULT_POSTURE, type PostureState } from '@/lib/posture';
import { chime, preloadSfx, releaseSfx } from '@/lib/sfx';
import { useStore } from '@/lib/store';
import { T } from '@/lib/theme';
import { say } from '@/lib/voice';
import { POSTURE_LINES } from '@/lib/voice-lines';
import { fmtDuration, MIN_POSTURE_SEC, postureRecent } from '@/lib/posture-stats';

const KEEP = 'posture';

const LABEL: Record<PostureState, string> = {
  calibrating: 'いつもの姿勢を覚えています…',
  ok: 'いい姿勢です',
  tilted: 'うつむき気味です',
  alert: '顔を上げましょう',
};

const VOLUMES = [0.15, 0.25, 0.4, 0.6, 0.8];

/** 30秒・1分〜30分 */
const HOLD_OPTIONS = [30, ...Array.from({ length: 30 }, (_, i) => (i + 1) * 60)];

function fmtHold(sec: number): string {
  return sec < 60 ? `${sec}秒` : `${Math.round(sec / 60)}分`;
}

export default function PostureScreen() {
  const { data, updateSettings, addPostureLog } = useStore();
  const st = data.settings;
  const holdSec = Math.max(30, Math.min(1800, st.postureHoldSec ?? (st.postureHoldMin ? st.postureHoldMin * 60 : 60)));
  const holdLabel = fmtHold(holdSec);
  const sound = st.postureSound ?? 'rain';
  const volume = st.postureVolume ?? 0.4;
  const [running, setRunning] = useState(false);
  const [state, setState] = useState<PostureState | null>(null);
  const [count, setCount] = useState(0);
  const [error, setError] = useState('');
  const lastSample = useRef(0);
  const [stale, setStale] = useState(false);
  const staleNotified = useRef(false);
  const stopRef = useRef<(() => void) | null>(null);
  const settingsRef = useRef(st);
  settingsRef.current = st;
  // 今回の見守りの記録（姿勢ごとの秒数・お知らせ回数）
  const acc = useRef<{ at: string; sec: number; okSec: number; alerts: number; last: number } | null>(null);
  const addLogRef = useRef(addPostureLog);
  addLogRef.current = addPostureLog;
  const [result, setResult] = useState<{ sec: number; rate: number } | null>(null);
  const flush = () => {
    const a = acc.current;
    acc.current = null;
    if (!a) return;
    addLogRef.current({ at: a.at, sec: Math.round(a.sec), okSec: Math.round(a.okSec), alerts: a.alerts });
    if (a.sec >= MIN_POSTURE_SEC) setResult({ sec: a.sec, rate: Math.round((a.okSec / a.sec) * 100) });
  };
  const recent = postureRecent(data.posture ?? [], new Date());

  const stop = () => {
    flush();
    stopRef.current?.();
    stopRef.current = null;
    setRunning(false);
    setState(null);
    stopAmbient();
    setBackgroundAudio(false);
    deactivateKeepAwake(KEEP);
  };

  useEffect(() => {
    const sfxId = preloadSfx();
    return () => {
      flush();
      stopRef.current?.();
      stopAmbient();
      setBackgroundAudio(false);
      deactivateKeepAwake(KEEP);
      releaseSfx(sfxId);
    };
  }, []);

  // 値が届いているか（AirPods を外した・接続が切れた）。アプリの外では2分続いたら一度だけ知らせる
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      const gap = Date.now() - lastSample.current;
      setStale(gap > 4000);
      if (gap > 120000 && !staleNotified.current && AppState.currentState !== 'active') {
        staleNotified.current = true;
        notifyNow('AirPods の動きが届いていません', '姿勢キープを続けるには、AirPods を着けてください。タップで開きます', { route: 'posture' });
      }
      if (gap < 4000) staleNotified.current = false;
    }, 1000);
    return () => clearInterval(t);
  }, [running]);

  const alert = (n: number) => {
    const cur = settingsRef.current;
    chime('up');
    if (cur.voice) say(POSTURE_LINES[n % POSTURE_LINES.length], cur.voiceRate);
    if (AppState.currentState === 'active') {
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    } else {
      notifyNow('姿勢をチェック', `うつむきが${fmtHold(cur.postureHoldSec ?? 60)}続いています。顔を上げて、肩の力を抜きましょう`, { route: 'posture' });
    }
  };

  const begin = async () => {
    setError('');
    if (Platform.OS !== 'ios') return setError('iPhone のアプリで使えます。');
    if (!headphoneMotionAvailable()) return setError('この iPhone では使えません（iOS 14 以降と、対応する AirPods が必要です）。');
    if (headphoneMotionAuthorization() === 2) return setError('「モーションとフィットネス」へのアクセスがオフになっています。設定アプリから許可してください。');
    if (sound !== 'off') await ensurePermission().catch(() => false);
    const w = createPostureWatch({ ...DEFAULT_POSTURE, holdSec, cooldownSec: holdSec });
    lastSample.current = Date.now();
    let n = 0;
    const off = startHeadphoneMotion(({ pitch, t }) => {
      lastSample.current = Date.now();
      const next = w.feed(pitch, t);
      setState(next);
      const a = acc.current;
      if (a) {
        const now = Date.now();
        // 値が途切れた間は数えない（最大2秒ぶん）
        const dt = Math.min(2, Math.max(0, (now - a.last) / 1000));
        a.last = now;
        if (next !== 'calibrating') {
          a.sec += dt;
          if (next === 'ok') a.okSec += dt;
        }
        if (next === 'alert') a.alerts += 1;
      }
      if (next === 'alert') {
        setCount((c) => c + 1);
        alert(n++);
      }
    });
    if (!off) return setError('AirPods の動きを読み取れませんでした。AirPods を耳に着けて、iPhone につながっているか確かめてください。');
    stopRef.current = off;
    acc.current = { at: new Date().toISOString(), sec: 0, okSec: 0, alerts: 0, last: Date.now() };
    setResult(null);
    setRunning(true);
    setCount(0);
    setState('calibrating');
    if (sound !== 'off') {
      await setBackgroundAudio(true);
      startAmbient(sound as AmbientId, volume);
    } else {
      activateKeepAwakeAsync(KEEP).catch(() => {});
    }
    if (st.voice) say('姿勢キープをはじめます。いつもの姿勢を、覚えますね。', st.voiceRate);
  };

  if (!data.plus) {
    return (
      <ScrollView style={s.screen} contentContainerStyle={s.content}>
        <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 24 }}>
          <SilverBadge name="posture" size={64} />
          <Text style={[s.h2, { textAlign: 'center' }]}>姿勢キープモード（Plus）</Text>
          <Text style={[s.body, { textAlign: 'center' }]}>
            AirPods を着けて仕事をするだけ。うつむき姿勢が続いたら、声と通知でそっとお知らせします。ほかのアプリを使っていても、環境音を流しながら見守ります。
          </Text>
          <Button big title="Plus で使う" onPress={() => router.replace('/plus')} />
        </Card>
      </ScrollView>
    );
  }

  const color = state === 'alert' || state === 'tilted' ? T.warm : T.accent;

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 24 }}>
        <SilverBadge name="posture" size={64} />
        {running ? (
          <>
            <Text style={{ fontSize: 22, fontWeight: '900', color }}>{stale ? 'AirPods の動きを待っています' : state ? LABEL[state] : ''}</Text>
            <Text style={s.note}>{`お知らせした回数：${count}回・${holdLabel}続いたらお知らせ`}</Text>
            {sound !== 'off' ? <Text style={[s.note, { textAlign: 'center' }]}>ほかのアプリに切りかえても、見守りを続けます</Text> : null}
            <Button
              kind="secondary"
              title="いまの姿勢を基準にし直す"
              onPress={() => {
                stop();
                setTimeout(begin, 50);
              }}
            />
            <Button kind="ghost" title="やめる" onPress={stop} />
          </>
        ) : (
          <>
            <Text style={[s.body, { textAlign: 'center' }]}>
              AirPods を着けて、背すじを伸ばし、正面を向いてからはじめてください。最初の3秒の姿勢を「いつもの姿勢」として覚えます。
            </Text>
            <Button big title="姿勢キープをはじめる" onPress={begin} />
          </>
        )}
        {!running && result ? (
          <Text style={[s.note, { textAlign: 'center' }]}>{`前回：${fmtDuration(result.sec)}・キープ率 ${result.rate}%`}</Text>
        ) : null}
        {error ? <Text style={[s.body, { color: T.danger, textAlign: 'center' }]}>{error}</Text> : null}
        {error.includes('設定アプリ') ? <Button kind="secondary" title="設定アプリを開く" onPress={() => Linking.openSettings()} /> : null}
      </Card>

      {recent.week.count > 0 ? (
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row' }}>
            {[
              ['今日', recent.today],
              ['この7日', recent.week],
            ].map(([l, x]) => {
              const v = x as typeof recent.today;
              return (
                <View key={l as string} style={{ flex: 1, alignItems: 'center', gap: 2 }}>
                  <Text style={s.note}>{`${l}のキープ率`}</Text>
                  <Text style={{ fontSize: 28, fontWeight: '900', color: T.text }}>{v.rate === null ? '–' : `${v.rate}%`}</Text>
                  <Text style={s.note}>{v.sec ? `${fmtDuration(v.sec)}・お知らせ${v.alerts}回` : 'まだ記録なし'}</Text>
                </View>
              );
            })}
          </View>
          <Button kind="ghost" title="月間レポートで見る" onPress={() => router.push('/report')} />
        </Card>
      ) : null}

      <Card>
        <Label>うつむきが続いたら知らせるまでの時間</Label>
        <Picker
          selectedValue={holdSec}
          enabled={!running}
          onValueChange={(v) => updateSettings({ postureHoldSec: Number(v) })}
          itemStyle={{ fontSize: 20, color: T.text }}
          style={{ height: Platform.OS === 'ios' ? 160 : undefined }}>
          {HOLD_OPTIONS.map((sec) => (
            <Picker.Item key={sec} label={fmtHold(sec)} value={sec} />
          ))}
        </Picker>
        {running ? <Text style={s.note}>変えるときは、いったん「やめる」を押してください</Text> : null}
      </Card>

      <Card>
        <Label>見守り中に流す環境音</Label>
        <View style={s.chips}>
          {AMBIENTS.map((a) => (
            <Chip
              key={a.id}
              label={a.label}
              selected={sound === a.id}
              onPress={() => {
                updateSettings({ postureSound: a.id });
                if (running) startAmbient(a.id, volume);
              }}
            />
          ))}
          <Chip label="流さない" selected={sound === 'off'} onPress={() => !running && updateSettings({ postureSound: 'off' })} />
        </View>
        {sound !== 'off' ? (
          <>
            <Label>環境音の音量</Label>
            <View style={s.chips}>
              {VOLUMES.map((v, i) => (
                <Chip
                  key={v}
                  label={String(i + 1)}
                  selected={Math.abs(volume - v) < 0.01}
                  onPress={() => {
                    updateSettings({ postureVolume: v });
                    setAmbientVolume(v);
                  }}
                />
              ))}
            </View>
          </>
        ) : null}
        <Text style={s.note}>
          {sound === 'off'
            ? '「流さない」のときは、この画面を開いている間だけ見守ります（画面は消えません）。'
            : '環境音を流している間は、ほかのアプリを使っていても、画面を消しても見守りを続け、通知でお知らせします。音楽とも重ねて流せます。'}
        </Text>
      </Card>

      <Card>
        <Text style={s.note}>
          ・知らせたあとは、また同じ時間うつむきが続いたときにお知らせします{'\n'}・頭の向きのデータは保存も送信もしません。いい姿勢だった時間とお知らせの回数だけを、この iPhone の中に記録します{'\n'}・対応：AirPods Pro / AirPods（第3世代以降）/ AirPods Max など
        </Text>
      </Card>
    </ScrollView>
  );
}
