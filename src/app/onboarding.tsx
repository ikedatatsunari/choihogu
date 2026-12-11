import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Figure } from '@/components/Figure';
import { Tour } from '@/components/Tour';
import { Button, Card, Chip, Label, Row, s, SAFETY_NOTE } from '@/components/ui';
import { ensurePermission } from '@/lib/notifications';
import { useStore } from '@/lib/store';
import { AREA_LABEL, type Area } from '@/lib/types';

const AREAS = Object.keys(AREA_LABEL) as Area[];
const HOURS: [number, number][] = [
  [9, 18],
  [10, 19],
  [13, 22],
];

export default function Onboarding() {
  const insets = useSafeAreaInsets();
  const { data, updateSettings } = useStore();
  const [areas, setAreas] = useState<Area[]>(data.settings.areas);
  const [goal, setGoal] = useState(data.settings.weeklyGoal);
  const [quiet, setQuiet] = useState(data.settings.quietMode);
  const [remind, setRemind] = useState(true);
  const [hours, setHours] = useState<[number, number]>([10, 19]);
  const [agreed, setAgreed] = useState(false);
  const [touring, setTouring] = useState(true);

  const toggle = (a: Area) => setAreas((cur) => (cur.includes(a) ? cur.filter((x) => x !== a) : [...cur, a]));

  const start = async () => {
    if (remind) await ensurePermission().catch(() => false);
    updateSettings({
      onboarded: true,
      areas: areas.length ? areas : ['neck', 'shoulder'],
      weeklyGoal: goal,
      quietMode: quiet,
      reminders: { ...data.settings.reminders, enabled: remind, startHour: hours[0], endHour: hours[1] },
    });
    router.replace('/');
  };

  if (touring) return <Tour onDone={() => setTouring(false)} />;

  return (
    <ScrollView style={s.screen} contentContainerStyle={[s.content, { paddingTop: insets.top + 16 }]}>
      <View style={{ alignItems: 'center', gap: 4 }}>
        <Figure moveId="reach-up" size={140} />
        <Text style={[s.h1, { fontSize: 26 }]}>ちょいほぐ</Text>
        <Text style={[s.body, { textAlign: 'center' }]}>あなたに合わせて準備します。{'\n'}あとから設定でいつでも変えられます。</Text>
      </View>

      <Card>
        <Label>気になるところ（いくつでも）</Label>
        <View style={s.chips}>
          {AREAS.map((a) => (
            <Chip key={a} label={AREA_LABEL[a]} selected={areas.includes(a)} onPress={() => toggle(a)} />
          ))}
        </View>
      </Card>

      <Card>
        <Label>1週間の目標</Label>
        <View style={s.chips}>
          {[3, 5, 7, 10].map((n) => (
            <Chip key={n} label={`週${n}回`} selected={goal === n} onPress={() => setGoal(n)} />
          ))}
        </View>
        <Text style={s.note}>毎日続けなくても大丈夫。休んだ日があっても記録は途切れません。</Text>
      </Card>

      <Card>
        <Row title="こっそりモード" sub="職場向け。座ったまま、目立たない動きだけにします" value={quiet} onChange={setQuiet} />
        <Row title="仕事中にお知らせ" sub="平日の指定時間に2時間おき。ほぐした直後は鳴りません" value={remind} onChange={setRemind} />
        {remind ? (
          <View style={s.chips}>
            {HOURS.map(([a, b]) => (
              <Chip key={a} label={`${a}時〜${b}時`} selected={hours[0] === a} onPress={() => setHours([a, b])} />
            ))}
          </View>
        ) : null}
      </Card>

      <Card>
        <Label>はじめる前に</Label>
        <Text style={s.body}>{SAFETY_NOTE}</Text>
        <Chip label={agreed ? '✓ 確認しました' : '確認しました'} selected={agreed} onPress={() => setAgreed((v) => !v)} />
      </Card>

      <Button big title="はじめる" disabled={!agreed} onPress={start} />
    </ScrollView>
  );
}
