import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, ScrollView, Text, View } from 'react-native';

import { headphoneMotionAuthorization, headphoneMotionAvailable, startHeadphoneMotion } from '../../modules/headphone-motion';
import { Button, Card, Chip, Label, s } from '@/components/ui';
import { createPostureWatch, DEFAULT_POSTURE, type PostureState } from '@/lib/posture';
import { chime, preloadSfx, releaseSfx } from '@/lib/sfx';
import { useStore } from '@/lib/store';
import { T } from '@/lib/theme';
import { say } from '@/lib/voice';

const KEEP = 'posture';

const LABEL: Record<PostureState, string> = {
  calibrating: 'いつもの姿勢を覚えています…',
  ok: 'いい姿勢です',
  tilted: 'うつむき気味です',
  alert: '顔を上げましょう',
};

export default function PostureScreen() {
  const { data } = useStore();
  const st = data.settings;
  const [running, setRunning] = useState(false);
  const [state, setState] = useState<PostureState | null>(null);
  const [count, setCount] = useState(0);
  const [hold, setHold] = useState(60);
  const [error, setError] = useState('');
  const lastSample = useRef(0);
  const [stale, setStale] = useState(false);
  const stopRef = useRef<(() => void) | null>(null);

  const stop = () => {
    stopRef.current?.();
    stopRef.current = null;
    setRunning(false);
    setState(null);
    deactivateKeepAwake(KEEP);
  };

  useEffect(() => {
    const sfxId = preloadSfx();
    return () => {
      stopRef.current?.();
      deactivateKeepAwake(KEEP);
      releaseSfx(sfxId);
    };
  }, []);

  // 値が届いているか（AirPods を外した・接続が切れた）
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setStale(Date.now() - lastSample.current > 4000), 1000);
    return () => clearInterval(t);
  }, [running]);

  const begin = () => {
    setError('');
    if (Platform.OS !== 'ios') return setError('iPhone のアプリで使えます。');
    if (!headphoneMotionAvailable()) return setError('この iPhone では使えません（iOS 14 以降と、対応する AirPods が必要です）。');
    if (headphoneMotionAuthorization() === 2) return setError('「モーションとフィットネス」へのアクセスがオフになっています。設定アプリから許可してください。');
    const w = createPostureWatch({ ...DEFAULT_POSTURE, holdSec: hold });
    lastSample.current = Date.now();
    const off = startHeadphoneMotion(({ pitch, t }) => {
      lastSample.current = Date.now();
      const next = w.feed(pitch, t);
      setState(next);
      if (next === 'alert') {
        setCount((c) => c + 1);
        chime('up');
        if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
        if (st.voice) say('顔を上げて、肩の力を、抜きましょう。', st.voiceRate);
      }
    });
    if (!off) return setError('AirPods の動きを読み取れませんでした。AirPods を耳に着けて、iPhone につながっているか確かめてください。');
    stopRef.current = off;
    setRunning(true);
    setCount(0);
    setState('calibrating');
    activateKeepAwakeAsync(KEEP).catch(() => {});
  };

  if (!data.plus) {
    return (
      <ScrollView style={s.screen} contentContainerStyle={s.content}>
        <Card>
          <Text style={s.body}>AirPods で姿勢チェックは Plus の機能です。</Text>
          <Button title="Plus を見る" onPress={() => router.replace('/plus')} />
        </Card>
      </ScrollView>
    );
  }

  const color = state === 'alert' || state === 'tilted' ? T.warm : T.accent;

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 24 }}>
        <Text style={{ fontSize: 44 }}>🎧</Text>
        {running ? (
          <>
            <Text style={{ fontSize: 22, fontWeight: '900', color }}>{stale ? 'AirPods の動きを待っています' : state ? LABEL[state] : ''}</Text>
            <Text style={s.note}>お知らせした回数：{count}回</Text>
            <Button kind="secondary" title="いまの姿勢を基準にし直す" onPress={() => { stop(); setTimeout(begin, 50); }} />
            <Button kind="ghost" title="やめる" onPress={stop} />
          </>
        ) : (
          <>
            <Text style={[s.body, { textAlign: 'center' }]}>
              AirPods を着けて、背すじを伸ばし、正面を向いてからはじめてください。最初の3秒の姿勢を「いつもの姿勢」として覚えます。
            </Text>
            <Button big title="姿勢チェックをはじめる" onPress={begin} />
          </>
        )}
        {error ? <Text style={[s.body, { color: T.danger, textAlign: 'center' }]}>{error}</Text> : null}
        {error.includes('設定アプリ') ? <Button kind="secondary" title="設定アプリを開く" onPress={() => Linking.openSettings()} /> : null}
      </Card>

      <Card>
        <Label>うつむきが何秒続いたら知らせるか</Label>
        <View style={s.chips}>
          {[30, 60, 120].map((n) => (
            <Chip key={n} label={n < 60 ? `${n}秒` : `${n / 60}分`} selected={hold === n} onPress={() => !running && setHold(n)} />
          ))}
        </View>
        <Text style={s.note}>
          ・知らせたあと10分は、続けて鳴らしません{'\n'}・この画面を開いている間だけチェックします（画面は消えません）{'\n'}・頭の向きはその場の合図に使うだけで、記録や送信はしません{'\n'}・対応：AirPods Pro / AirPods（第3世代以降）/ AirPods Max など
        </Text>
      </Card>
    </ScrollView>
  );
}
