import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, Linking, ScrollView, Share, Text, View } from 'react-native';

import { Button, Card, Chip, Label, Row, s, SAFETY_NOTE } from '@/components/ui';
import { clearError, formatError, loadError, PRIVACY_URL, SUPPORT_URL, type ErrorLog } from '@/lib/errors';
import { getMove } from '@/lib/moves';
import { ensurePermission } from '@/lib/notifications';
import { WEEKDAY_JP } from '@/lib/stats';
import { isTestFlight } from '../../modules/app-env';
import { IntervalField, ReminderWindow } from '@/components/ReminderWindow';
import { PLUS_TAG } from '@/lib/plus';
import { useStore } from '@/lib/store';
import { T } from '@/lib/theme';
import { chime, setSfxEnabled, setSfxTheme, setSfxVolume } from '@/lib/sfx';
import type { SfxTheme } from '@/lib/types';

import { japaneseVoices, say, setPreferredVoice, setVoicePack, type VoiceOption } from '@/lib/voice';
import { effectivePack, VOICE_CREDITS, VOICE_PACKS } from '@/lib/voice-packs';
import { AREA_LABEL, DEFAULT_NUDGES, fmtHour, type Area, type NudgeKind, type NudgeSettings } from '@/lib/types';
import { NUDGE_LABEL } from '@/lib/nudges';

const SFX_THEMES: [SfxTheme, string][] = [
  ['soft', 'やわらか'],
  ['bell', 'おりん'],
  ['wood', '木琴'],
  ['pop', 'ぽこっ'],
];
const SFX_VOLUMES: [number, string][] = [
  [0.2, '1'],
  [0.4, '2'],
  [0.6, '3'],
  [0.8, '4'],
  [1, '5'],
];

export default function SettingsScreen() {
  const { data, updateSettings, unhideMove, setPlus } = useStore();
  const testFlight = isTestFlight();
  const st = data.settings;
  const pack = effectivePack(st.voicePack, !!data.plus);
  const r = st.reminders;
  const setR = (patch: Partial<typeof r>) => updateSettings({ reminders: { ...r, ...patch } });
  const nz = { ...DEFAULT_NUDGES, ...st.nudges };
  const setN = (patch: Partial<NudgeSettings>) => updateSettings({ nudges: { ...nz, ...patch } });
  const areas = Object.keys(AREA_LABEL) as Area[];
  const [lastError, setLastError] = useState<ErrorLog | null>(null);
  const [voices, setVoices] = useState<VoiceOption[]>([]);
  const [autoName, setAutoName] = useState<string | null>(null);
  const selectedVoice = st.voiceId && voices.some((v) => v.id === st.voiceId) ? st.voiceId : undefined;
  const loadVoices = () =>
    japaneseVoices().then((r) => {
      setVoices(r.list);
      setAutoName(r.autoName);
    });
  useEffect(() => {
    loadError().then(setLastError);
    loadVoices();
    // 設定アプリで声を追加して戻ってきたら一覧を更新
    const sub = AppState.addEventListener('change', (x) => x === 'active' && loadVoices());
    return () => sub.remove();
  }, []);

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Card>
        <Label>気になるところ</Label>
        <View style={s.chips}>
          {areas.map((a) => (
            <Chip
              key={a}
              label={AREA_LABEL[a]}
              selected={st.areas.includes(a)}
              onPress={() => updateSettings({ areas: st.areas.includes(a) ? st.areas.filter((x) => x !== a) : [...st.areas, a] })}
            />
          ))}
        </View>
        <Label>1週間の目標</Label>
        <View style={s.chips}>
          {[3, 5, 7, 10].map((n) => (
            <Chip key={n} label={`週${n}回`} selected={st.weeklyGoal === n} onPress={() => updateSettings({ weeklyGoal: n })} />
          ))}
        </View>
      </Card>

      <Card>
        <Row title="こっそりモード" sub="座ったまま、目立たない動きだけにします" value={st.quietMode} onChange={(v) => updateSettings({ quietMode: v })} />
        <Row title="立つ動きも入れる" sub="背伸び・腰回し・ふくらはぎ" value={st.allowStanding} onChange={(v) => updateSettings({ allowStanding: v })} />
      </Card>

      <Card>
        <Row title="音声ガイド" value={st.voice} onChange={(v) => updateSettings({ voice: v })} />
        <Row
          title="効果音の合図"
          sub="動きの始め・上げる・下げる・終わりを、やわらかい音で知らせます"
          value={st.sfx}
          onChange={(v) => {
            updateSettings({ sfx: v });
            setSfxEnabled(v);
            if (v) chime('up');
          }}
        />
        {st.sfx ? (
          <>
            <Label>効果音の種類</Label>
            <View style={s.chips}>
              {SFX_THEMES.map(([v, l]) => (
                <Chip
                  key={v}
                  label={l}
                  selected={st.sfxTheme === v}
                  onPress={() => {
                    updateSettings({ sfxTheme: v });
                    setSfxTheme(v);
                    chime('start');
                  }}
                />
              ))}
            </View>
            <Label>効果音の音量（1 小さい 〜 5 大きい）</Label>
            <View style={s.chips}>
              {SFX_VOLUMES.map(([v, l]) => (
                <Chip
                  key={l}
                  label={l}
                  selected={Math.abs(st.sfxVolume - v) < 0.01}
                  onPress={() => {
                    updateSettings({ sfxVolume: v });
                    setSfxVolume(v);
                    chime('up');
                  }}
                />
              ))}
            </View>
          </>
        ) : null}
        <Row
          title="動きのかけ声"
          sub="くり返す動きで「上げて」「吸って」などを声でリズムよく知らせます"
          value={st.beatVoice}
          onChange={(v) => {
            updateSettings({ beatVoice: v });
            if (v) say('上げて', st.voiceRate);
          }}
        />
        <Label>読み上げの速さ</Label>
        <View style={s.chips}>
          {[
            [0.85, 'ゆっくり'],
            [1.0, 'ふつう'],
            [1.15, 'はやめ'],
          ].map(([v, l]) => (
            <Chip key={l} label={String(l)} selected={st.voiceRate === v} onPress={() => updateSettings({ voiceRate: Number(v) })} />
          ))}
        </View>
        <Label>声</Label>
        <View style={s.chips}>
          {VOICE_PACKS.map((p) => (
            <Chip
              key={p.id}
              label={p.plus && !data.plus ? `🔒 ${p.name}` : p.id === 'himari' ? 'ひまり（標準）' : p.name}
              selected={pack === p.id}
              onPress={() => {
                if (p.plus && !data.plus) return router.push('/plus');
                updateSettings({ voicePack: p.id });
                setVoicePack(p.id);
                say('この声でガイドします。', st.voiceRate);
              }}
            />
          ))}
          <Chip
            label="端末の声"
            selected={pack === 'device'}
            onPress={() => {
              updateSettings({ voicePack: 'device' });
              setVoicePack('device');
              say('この声でガイドします。', st.voiceRate);
            }}
          />
        </View>
        {pack !== 'device' ? (
          <Text style={s.note}>
            {`${VOICE_PACKS.find((p) => p.id === pack)?.desc ?? ''}。読み上げキャラクターの録音した声で案内します（通信なし）。${data.plus ? '' : 'ずんだもん・青山龍星・夜語トバリ・剣崎雌雄は Plus で選べます。'}`}
          </Text>
        ) : (
          <>
            <Label>端末の声の種類</Label>
          <View style={s.chips}>
            <Chip
              label={`自動${autoName ? `：${autoName}` : ''}`}
              selected={!selectedVoice}
              onPress={() => {
                updateSettings({ voiceId: undefined });
                setPreferredVoice(undefined);
                say('この声でガイドします。', st.voiceRate);
              }}
            />
            {voices.map((v) => (
              <Chip
                key={v.id}
                label={v.name}
                selected={selectedVoice === v.id}
                onPress={() => {
                  updateSettings({ voiceId: v.id });
                  setPreferredVoice(v.id);
                  say('この声でガイドします。', st.voiceRate, v.id);
                }}
              />
            ))}
          </View>
          <Text style={s.note}>「自動」は、端末に入っている中でいちばん自然な声を使います。</Text>
          </>
        )}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button kind="secondary" style={{ flex: 1 }} title="試しに聞く" onPress={() => say('肩の力を抜いて、ゆっくり首を倒します。呼吸は止めずに。', st.voiceRate)} />
          {pack === 'device' ? <Button kind="secondary" style={{ flex: 1 }} title="声の追加方法" onPress={() => router.push('/voice-help')} /> : null}
        </View>
      </Card>

      {testFlight ? (
        <Card>
          <Row
            title="テスト用：Plus を試す"
            sub="TestFlight 版だけに表示されます。購入せずに Plus の機能を試せます（App Store 版には出ません）"
            value={!!data.plus}
            onChange={setPlus}
          />
        </Card>
      ) : null}

      <Card>
        <Text style={s.h2}>ショートカット・Siri{data.plus ? '' : PLUS_TAG}</Text>
        <Text style={s.note}>「1分ほぐす」「今日のコース」などを、Siri やアクションボタン、ショートカットからはじめられます</Text>
        <Button kind="secondary" title="使い方を見る" onPress={() => router.push('/shortcut-help')} />
      </Card>


      <Card>
        <Row
          title="仕事中にお知らせ"
          sub="ほぐした直後（45分以内）は鳴りません"
          value={r.enabled}
          onChange={async (v) => {
            if (v) await ensurePermission().catch(() => false);
            setR({ enabled: v });
          }}
        />
        {r.enabled ? (
          <>
            <ReminderWindow value={r} onChange={setR} />
          </>
        ) : null}
      </Card>

      <Card>
        <Row
          title={data.plus ? '気づきリマインダー' : `気づきリマインダー${PLUS_TAG}`}
          sub="仕事中、目・食いしばり・姿勢をそっと知らせます"
          value={!!data.plus && nz.enabled}
          onChange={async (v) => {
            if (!data.plus) return router.push('/plus');
            if (v) await ensurePermission().catch(() => false);
            setN({ enabled: v });
          }}
        />
        {data.plus && nz.enabled ? (
          <>
            <Label>知らせる内容</Label>
            <View style={s.chips}>
              {(Object.keys(NUDGE_LABEL) as NudgeKind[]).map((k) => (
                <Chip
                  key={k}
                  label={NUDGE_LABEL[k].title}
                  selected={nz.kinds.includes(k)}
                  onPress={() => setN({ kinds: nz.kinds.includes(k) ? nz.kinds.filter((x) => x !== k) : [...nz.kinds, k] })}
                />
              ))}
            </View>
            <Text style={s.note}>{nz.kinds.map((k) => `${NUDGE_LABEL[k].title}：${NUDGE_LABEL[k].sub}`).join('\n') || '1つ以上選んでください'}</Text>
            <Label>間隔</Label>
            <IntervalField value={nz.intervalMin} min={15} max={120} presets={[20, 30, 45, 60]} onChange={(m) => setN({ intervalMin: m })} />
            <Text style={s.note}>「仕事中にお知らせ」の曜日・時間帯の中で鳴ります。目の休憩の通知をタップすると、目の休憩ガイドが始まります。</Text>
          </>
        ) : null}
        <Row
          title={data.plus ? '終業ルーティンのお知らせ' : `終業ルーティンのお知らせ${PLUS_TAG}`}
          sub={`${fmtHour(r.endHour)}に、3分のしめくくりガイドを知らせます`}
          value={!!data.plus && nz.shutdown}
          onChange={async (v) => {
            if (!data.plus) return router.push('/plus');
            if (v) await ensurePermission().catch(() => false);
            setN({ shutdown: v });
          }}
        />
      </Card>

      {st.hiddenMoves.length ? (
        <Card>
          <Label>おすすめに出さない動き</Label>
          {st.hiddenMoves.map((id) => (
            <View key={id} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={[s.body, { flex: 1 }]}>{getMove(id)?.name ?? id}</Text>
              <Button kind="ghost" title="戻す" onPress={() => unhideMove(id)} />
            </View>
          ))}
        </Card>
      ) : null}

      <Card>
        <Label>ご利用にあたって</Label>
        <Text style={s.body}>{SAFETY_NOTE}</Text>
        <Text style={s.note}>記録はこの端末の中だけに保存され、外部に送信されません。</Text>
        <Button kind="secondary" title="使い方を見る" onPress={() => router.push('/tour')} />
        <Button kind="secondary" title="サポート・お問い合わせ" onPress={() => Linking.openURL(SUPPORT_URL)} />
        <Button kind="ghost" title="プライバシーポリシー" onPress={() => Linking.openURL(PRIVACY_URL)} />
        <Text style={s.note}>{`音声：${VOICE_CREDITS}`}</Text>
      </Card>

      {lastError ? (
        <Card>
          <Label>前回の不具合の記録</Label>
          <Text style={s.note}>{`${new Date(lastError.at).toLocaleString('ja-JP')}：${lastError.message}`}</Text>
          <Text style={s.note}>サポートへお問い合わせの際に、共有して貼り付けていただくと調査に役立ちます。</Text>
          <Button kind="secondary" title="不具合の情報を共有" onPress={() => Share.share({ message: formatError(lastError) })} />
          <Button
            kind="ghost"
            title="記録を消す"
            onPress={() => {
              clearError();
              setLastError(null);
            }}
          />
        </Card>
      ) : null}
      <Text style={[s.note, { textAlign: 'center', color: T.sub }]}>ちょいほぐ {Constants.expoConfig?.version}</Text>
    </ScrollView>
  );
}
