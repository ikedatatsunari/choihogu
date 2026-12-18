import { Picker } from '@react-native-picker/picker';
import { router } from 'expo-router';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Linking, Platform, ScrollView, Text, View } from 'react-native';

import { SilverBadge } from '@/components/HomeTiles';
import { TiltMeter } from '@/components/TiltMeter';
import { Button, Card, Chip, Label, s } from '@/components/ui';
import { AMBIENTS } from '@/lib/ambient';
import { DEFAULT_POSTURE, REST_OPTIONS, restLeftMin, type PostureState } from '@/lib/posture';
import {
  fmtHold,
  type PostureSound,
  restPosture,
  resumePosture,
  setPostureSound,
  setPostureVolume,
  startPosture,
  stopPosture,
  usePostureSession,
} from '@/lib/posture-session';
import { fmtDuration, postureRecent } from '@/lib/posture-stats';
import { useStore } from '@/lib/store';
import { T } from '@/lib/theme';

const LABEL: Record<PostureState, string> = {
  calibrating: 'いつもの姿勢を覚えています…',
  ok: 'いい姿勢です',
  tilted: 'うつむき気味です',
  alert: '顔を上げましょう',
};

const VOLUMES = [0.15, 0.25, 0.4, 0.6, 0.8];

/** 30秒・1分〜30分 */
const HOLD_OPTIONS = [30, ...Array.from({ length: 30 }, (_, i) => (i + 1) * 60)];

export default function PostureScreen() {
  // 今の動きを変えないため、React Compiler の自動最適化はこれまでどおり使わない
  'use no memo';
  const { data, updateSettings, addPostureLog } = useStore();
  const st = data.settings;
  const holdSec = Math.max(30, Math.min(1800, st.postureHoldSec ?? (st.postureHoldMin ? st.postureHoldMin * 60 : 60)));
  const holdLabel = fmtHold(holdSec);
  const sound = (st.postureSound ?? 'rain') as PostureSound;
  const volume = st.postureVolume ?? 0.4;
  const { running, state, count, stale, result, dev, restUntil } = usePostureSession();
  // ひと休みの残り時間を表示するため、休んでいる間だけ時計を進める
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (restUntil === null) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 15000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [restUntil]);
  const restLeft = restLeftMin(restUntil, now);
  const resting = running && restUntil !== null;
  const [error, setError] = useState('');
  const settingsRef = useRef(st);
  useLayoutEffect(() => {
    settingsRef.current = st;
  }, [st]);
  const recent = postureRecent(data.posture ?? [], new Date());

  const begin = async () => {
    setError('');
    const err = await startPosture({
      holdSec,
      sound,
      volume,
      voice: () => ({ voice: settingsRef.current.voice, voiceRate: settingsRef.current.voiceRate }),
      onLog: addPostureLog,
    });
    if (err) setError(err);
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
        {running ? null : <SilverBadge name="posture" size={64} />}
        {running ? (
          <>
            <TiltMeter dev={resting || stale ? null : dev} threshold={DEFAULT_POSTURE.thresholdDeg} dim={resting || stale} />
            <Text style={{ fontSize: 22, fontWeight: '900', color: resting ? T.sub : color }}>
              {resting ? 'ひと休み中' : stale ? 'AirPods の動きを待っています' : state ? LABEL[state] : ''}
            </Text>
            <Text style={s.note}>
              {resting ? `あと${restLeft}分で見守りに戻ります（お知らせしません）` : `お知らせした回数：${count}回・${holdLabel}続いたらお知らせ`}
            </Text>
            {sound !== 'off' && !resting ? <Text style={[s.note, { textAlign: 'center' }]}>ほかのアプリに切りかえても、見守りを続けます</Text> : null}
            {resting ? (
              <Button title="いま見守りに戻る" style={{ alignSelf: 'stretch' }} onPress={resumePosture} />
            ) : (
              <View style={{ alignSelf: 'stretch', gap: 6 }}>
                <Text style={[s.note, { textAlign: 'center' }]}>食事や電話で下を向くときは、ひと休み</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {REST_OPTIONS.map((m) => (
                    <Button key={m} kind="secondary" title={`${m}分`} style={{ flex: 1 }} onPress={() => restPosture(m)} />
                  ))}
                </View>
              </View>
            )}
            <Button
              kind="secondary"
              title="いまの姿勢を基準にし直す"
              onPress={() => {
                stopPosture();
                setTimeout(begin, 50);
              }}
            />
            <Button kind="danger" title="姿勢キープを解除" onPress={stopPosture} />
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
        {running ? <Text style={s.note}>変えるときは、いったん「姿勢キープを解除」を押してください</Text> : null}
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
                setPostureSound(a.id, volume);
              }}
            />
          ))}
          <Chip
            label="流さない"
            selected={sound === 'off'}
            onPress={() => {
              updateSettings({ postureSound: 'off' });
              setPostureSound('off', volume);
            }}
          />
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
                    setPostureVolume(v);
                  }}
                />
              ))}
            </View>
          </>
        ) : null}
        <Text style={s.note}>
          {sound === 'off'
            ? '「流さない」のときは、アプリを開いている間だけ見守ります（画面は消えません）。'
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
