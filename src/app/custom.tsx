import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { Figure } from '@/components/Figure';
import { Button, Card, Chip, Label, s } from '@/components/ui';
import { getMove, MOVES } from '@/lib/moves';
import { customSegments, MAX_CUSTOM_MOVES, MAX_CUSTOMS } from '@/lib/plus';
import { playSeconds } from '@/lib/routine';
import { speechTimerFor } from '@/lib/voice-packs';
import { newId, useStore } from '@/lib/store';
import { T } from '@/lib/theme';

function Editor({ id }: { id: string }) {
  const { data, saveCustom, deleteCustom } = useStore();
  const existing = (data.customs ?? []).find((c) => c.id === id);
  const [name, setName] = useState(existing?.name ?? '');
  const [moveIds, setMoveIds] = useState<string[]>(existing?.moveIds ?? []);
  const seconds = playSeconds(customSegments({ id, name, moveIds }), data.settings.voiceRate, speechTimerFor(data.settings.voicePack, !!data.plus));

  const move = (i: number, d: -1 | 1) =>
    setMoveIds((cur) => {
      const j = i + d;
      if (j < 0 || j >= cur.length) return cur;
      const next = [...cur];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Card>
        <Label>名前</Label>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="例：昼休みの肩ほぐし"
          maxLength={20}
          style={{ borderWidth: 1, borderColor: T.line, borderRadius: 12, padding: 12, fontSize: 16, color: T.text }}
        />
      </Card>

      <Card>
        <Label>{`並び順（${moveIds.length}/${MAX_CUSTOM_MOVES}・約${Math.ceil(seconds / 60)}分）`}</Label>
        {moveIds.length === 0 ? <Text style={s.note}>下の一覧から動きを追加してください。</Text> : null}
        {moveIds.map((mid, i) => (
          <View key={`${mid}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={{ width: 20, color: T.sub, fontWeight: '700' }}>{i + 1}</Text>
            <Text style={[s.body, { flex: 1 }]}>{getMove(mid)?.name}</Text>
            <Pressable accessibilityLabel="上へ" hitSlop={8} onPress={() => move(i, -1)}>
              <Text style={{ color: T.accent, fontSize: 18 }}>↑</Text>
            </Pressable>
            <Pressable accessibilityLabel="下へ" hitSlop={8} onPress={() => move(i, 1)}>
              <Text style={{ color: T.accent, fontSize: 18 }}>↓</Text>
            </Pressable>
            <Pressable accessibilityLabel="外す" hitSlop={8} onPress={() => setMoveIds((cur) => cur.filter((_, k) => k !== i))}>
              <Text style={{ color: T.danger, fontSize: 16 }}>✕</Text>
            </Pressable>
          </View>
        ))}
      </Card>

      <Card>
        <Label>動きを追加</Label>
        <View style={s.chips}>
          {MOVES.map((m) => (
            <Chip
              key={m.id}
              label={`＋ ${m.name}`}
              selected={false}
              onPress={() => setMoveIds((cur) => (cur.length >= MAX_CUSTOM_MOVES ? cur : [...cur, m.id]))}
            />
          ))}
        </View>
      </Card>

      <Button
        title="保存する"
        disabled={moveIds.length === 0}
        onPress={() => {
          saveCustom({ id, name, moveIds });
          router.back();
        }}
      />
      {existing ? (
        <Button
          kind="danger"
          title="このメニューを削除"
          onPress={() => {
            deleteCustom(id);
            router.back();
          }}
        />
      ) : null}
    </ScrollView>
  );
}

export default function Custom() {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const { data } = useStore();
  if (!data.plus) {
    return (
      <View style={[s.screen, { padding: 24, gap: 16 }]}>
        <Text style={s.h2}>マイメニューは Plus の機能です</Text>
        <Button title="Plus について" onPress={() => router.replace('/plus')} />
      </View>
    );
  }
  if (edit) return <Editor id={edit} />;

  const customs = data.customs ?? [];
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      {customs.map((c) => (
        <Card key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Figure moveId={c.moveIds[0] ?? 'breath'} size={56} still />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={s.h2}>{c.name}</Text>
            <Text style={s.note} numberOfLines={1}>{c.moveIds.map((id) => getMove(id)?.name).join('・')}</Text>
          </View>
          <View style={{ gap: 6 }}>
            <Button title="はじめる" onPress={() => router.push({ pathname: '/play', params: { custom: c.id } })} />
            <Button kind="ghost" title="編集" onPress={() => router.push({ pathname: '/custom', params: { edit: c.id } })} />
          </View>
        </Card>
      ))}
      {customs.length < MAX_CUSTOMS ? (
        <Button kind="secondary" title="＋ 新しいメニューを作る" onPress={() => router.push({ pathname: '/custom', params: { edit: newId() } })} />
      ) : (
        <Text style={s.note}>マイメニューは{MAX_CUSTOMS}つまで保存できます。</Text>
      )}
    </ScrollView>
  );
}
