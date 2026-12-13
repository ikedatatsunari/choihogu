import { router } from 'expo-router';
import { Linking, Platform, ScrollView, Text } from 'react-native';

import { Button, Card, s } from '@/components/ui';
import { useStore } from '@/lib/store';

const ITEMS: [string, string][] = [
  ['1分ほぐす', '「ちょいほぐで1分ほぐす」'],
  ['3分ほぐす', '「ちょいほぐで3分ほぐす」'],
  ['今日のコース', '「ちょいほぐで今日のコース」'],
  ['目の休憩', '「ちょいほぐで目の休憩」'],
  ['1分の呼吸', '「ちょいほぐで深呼吸」'],
  ['集中タイマー', '「ちょいほぐで集中する」'],
];

export default function ShortcutHelp() {
  const { data } = useStore();
  const ios18 = Platform.OS === 'ios' && Number(String(Platform.Version).split('.')[0]) >= 18;
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      {!data.plus ? (
        <Card>
          <Text style={s.body}>ショートカット・Siri・アクションボタンからの起動は Plus の機能です。</Text>
          <Button title="Plus を見る" onPress={() => router.push('/plus')} />
        </Card>
      ) : null}
      {!ios18 ? (
        <Card>
          <Text style={s.body}>この機能は iOS 18 以降で使えます。設定アプリから iOS を更新すると使えるようになります。</Text>
        </Card>
      ) : null}
      <Card>
        <Text style={s.h2}>Siri に話しかける</Text>
        {ITEMS.map(([t, phrase]) => (
          <Text key={t} style={s.body}>・{t}：{phrase}</Text>
        ))}
      </Card>
      <Card>
        <Text style={s.h2}>アクションボタンに割り当てる</Text>
        <Text style={s.body}>
          （iPhone 15 Pro 以降）設定アプリ →「アクションボタン」→「ショートカット」を選び、「ちょいほぐ」の中から「1分ほぐす」などを選びます。
        </Text>
      </Card>
      <Card>
        <Text style={s.h2}>ショートカットアプリ・ホーム画面</Text>
        <Text style={s.body}>
          ショートカットアプリで「ちょいほぐ」を探すと、上の6つがすぐ使えます。ホーム画面に置いたり、「毎日12時に」などのオートメーションにも組み込めます。
        </Text>
        <Button kind="secondary" title="ショートカットアプリを開く" onPress={() => Linking.openURL('shortcuts://').catch(() => {})} />
      </Card>
    </ScrollView>
  );
}
