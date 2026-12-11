import { Linking, ScrollView, Text, View } from 'react-native';

import { Button, Card, s } from '@/components/ui';
import { T } from '@/lib/theme';

const STEPS = [
  '「設定」アプリを開く',
  '「アクセシビリティ」をタップ',
  '「読み上げコンテンツ」→「声」をタップ',
  '「日本語」を選ぶ',
  '「Kyoko（拡張）」や「Otoya（拡張）」をタップしてダウンロード',
];

export default function VoiceHelp() {
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Card>
        <Text style={s.h2}>声をもっと自然にするには</Text>
        <Text style={s.body}>iPhoneに無料で追加できる高音質の声を入れると、ガイドの読み上げがなめらかになります（1つ約100〜400MB。Wi-Fiでのダウンロードがおすすめです）。</Text>
      </Card>
      <Card>
        {STEPS.map((t, i) => (
          <View key={t} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: T.accent, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#FFF', fontWeight: '800' }}>{i + 1}</Text>
            </View>
            <Text style={[s.body, { flex: 1 }]}>{t}</Text>
          </View>
        ))}
      </Card>
      <Card>
        <Text style={s.body}>ダウンロードが終わったらこのアプリに戻り、設定の「声」から選んでください。「自動」のままなら、いちばん自然な声が自動で使われます。</Text>
        <Button kind="secondary" title="「設定」アプリを開く" onPress={() => Linking.openSettings().catch(() => {})} />
        <Text style={s.note}>「設定」アプリはちょいほぐの設定ページが開きます。左上の「設定」で最初の画面に戻り、手順2へ進んでください。</Text>
      </Card>
    </ScrollView>
  );
}
