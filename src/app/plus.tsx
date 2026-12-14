import { router } from 'expo-router';
import { isTestFlight } from '../../modules/app-env';
import { ScrollView, Text, View } from 'react-native';

import { Figure } from '@/components/Figure';
import { Button, Card, s } from '@/components/ui';
import { usePlusShop } from '@/lib/iap';
import { PLUS_FEATURES, PLUS_OPEN } from '@/lib/plus';
import { useStore } from '@/lib/store';
import { T } from '@/lib/theme';

export default function PlusScreen() {
  return PLUS_OPEN ? <PlusShopScreen /> : <PlusComingSoon />;
}

/** 次のバージョンで購入を始めるまでの「制作中」表示（ストアには接続しない） */
function PlusComingSoon() {
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <View style={{ alignItems: 'center', gap: 6 }}>
        <Figure moveId="chest-open" size={120} color={T.warm} />
        <Text style={[s.h1, { fontSize: 26 }]}>ちょいほぐ Plus</Text>
        <View style={{ backgroundColor: T.accentSoft, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 4 }}>
          <Text style={{ fontSize: 14, fontWeight: '800', color: T.accent }}>ただいま制作中</Text>
        </View>
        <Text style={[s.body, { textAlign: 'center' }]}>次のアップデートで登場予定です。{'\n'}いまは準備中のため、購入はできません。</Text>
      </View>

      <Card>
        <Text style={s.note}>準備している機能</Text>
        {PLUS_FEATURES.map((f) => (
          <View key={f.title} style={{ gap: 2 }}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: T.text }}>・{f.title}</Text>
            <Text style={s.note}>{f.body}</Text>
          </View>
        ))}
      </Card>

      <Card style={{ gap: 6 }}>
        <Text style={s.note}>これまでどおり無料で使えるもの</Text>
        <Text style={s.body}>1分・3分・5分のおすすめ、O-ren・ひまりの声の音声ガイド、効果音の合図、呼吸・目の休憩、仕事中のお知らせ、ウィジェット、記録</Text>
      </Card>
      <Button kind="secondary" title="とじる" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
    </ScrollView>
  );
}

function PlusShopScreen() {
  const { data, setPlus } = useStore();
  const shop = usePlusShop();
  const owned = !!data.plus;

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <View style={{ alignItems: 'center', gap: 6 }}>
        <Figure moveId="chest-open" size={120} color={T.warm} />
        <Text style={[s.h1, { fontSize: 26 }]}>ちょいほぐ Plus</Text>
        <Text style={[s.body, { textAlign: 'center' }]}>一度買えば、ずっと使えます。{'\n'}月額の支払いはありません。</Text>
      </View>

      <Card>
        {PLUS_FEATURES.map((f) => (
          <View key={f.title} style={{ gap: 2 }}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: T.text }}>✓ {f.title}</Text>
            <Text style={s.note}>{f.body}</Text>
          </View>
        ))}
      </Card>

      <Card style={{ gap: 6 }}>
        <Text style={s.note}>これまでどおり無料で使えるもの</Text>
        <Text style={s.body}>1分・3分・5分のおすすめ、O-ren・ひまりの声の音声ガイド、呼吸・目の休憩、仕事中のお知らせ、ウィジェット、記録</Text>
      </Card>

      {owned ? (
        <Card style={{ alignItems: 'center' }}>
          <Text style={[s.h2, { color: T.accent }]}>Plus をご利用中です</Text>
          <Button title="マイメニューを作る" style={{ alignSelf: 'stretch' }} onPress={() => router.replace('/custom')} />
        </Card>
      ) : (
        <View style={{ gap: 10 }}>
          <Button
            big
            title={shop.price ? `${shop.price}で購入（買い切り）` : '購入する'}
            disabled={!shop.available || shop.busy}
            onPress={shop.buy}
          />
          <Button kind="ghost" title="購入を復元" disabled={shop.busy} onPress={shop.restore} />
          {isTestFlight() ? <Button kind="secondary" title="テスト用：購入せずに Plus を試す（TestFlight 版のみ）" onPress={() => setPlus(true)} /> : null}
        </View>
      )}
      {shop.message ? <Text style={[s.body, { textAlign: 'center' }]}>{shop.message}</Text> : null}
      <Text style={s.note}>
        お支払いは Apple ID に請求されます。買い切りのため自動更新はありません。機種変更後も、同じ Apple ID で「購入を復元」すると引き続き使えます。
      </Text>
    </ScrollView>
  );
}
