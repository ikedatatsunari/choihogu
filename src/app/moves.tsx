import { router } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Figure } from '@/components/Figure';
import { Card, s } from '@/components/ui';
import { MOVES } from '@/lib/moves';
import { useStore } from '@/lib/store';
import { T } from '@/lib/theme';
import { AREA_LABEL, type Area } from '@/lib/types';

export default function Moves() {
  const { data } = useStore();
  const areas = Object.keys(AREA_LABEL) as Area[];
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Text style={s.note}>タップすると、その動きだけを声のガイドつきで行います。</Text>
      {areas.map((a) => (
        <View key={a} style={{ gap: 8 }}>
          <Text style={s.h2}>{AREA_LABEL[a]}</Text>
          {MOVES.filter((m) => m.areas[0] === a).map((m) => {
            const hidden = data.settings.hiddenMoves.includes(m.id);
            return (
              <Pressable key={m.id} onPress={() => router.push({ pathname: '/play', params: { moveId: m.id } })}>
                <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, opacity: hidden ? 0.5 : 1, paddingVertical: 10 }}>
                  <Figure moveId={m.id} size={64} still />
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={{ fontSize: 16, fontWeight: '700', color: T.text }}>{m.name}</Text>
                    <Text style={s.note}>
                      {m.sided ? `左右${m.seconds}秒ずつ` : `${m.seconds}秒`}
                      {m.posture === 'stand' ? '・立って' : '・座って'}
                      {m.quiet ? '・こっそり可' : ''}
                      {hidden ? '・おすすめに出さない設定' : ''}
                    </Text>
                    <Text style={s.note} numberOfLines={2}>{m.tip}</Text>
                  </View>
                </Card>
              </Pressable>
            );
          })}
        </View>
      ))}
    </ScrollView>
  );
}
