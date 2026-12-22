import { router, useLocalSearchParams } from 'expo-router';
import { isTestFlight } from '../../modules/app-env';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';

import { Figure } from '@/components/Figure';
import { Button, Card, s } from '@/components/ui';
import { usePlusShop } from '@/lib/iap';
import { PLUS_FEATURES, PLUS_OPEN, PRIVACY_URL, TERMS_URL, type PlusPlan } from '@/lib/plus';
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
  const [plan, setPlan] = useState<PlusPlan>('yearly');
  const shop = usePlusShop();
  const [showPlans, setShowPlans] = useState(false);
  const owned = !!data.plus && !showPlans;
  // 初回設定のあと・ほぐし終わりから来たときは、無料体験を前に出し「あとで」をすぐ押せる位置に置く
  const { from } = useLocalSearchParams<{ from?: string }>();
  const invited = (from === 'onboarding' || from === 'finish') && !data.plus;
  // 無料体験をもう使えない人には、無料をうたわない
  const trialOk = !data.trialUsed;
  const later = () => (from === 'onboarding' || !router.canGoBack() ? router.replace('/') : router.back());

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      {invited ? (
        <Pressable onPress={later} hitSlop={12} accessibilityRole="button" accessibilityLabel="あとで" style={{ alignSelf: 'flex-end' }}>
          <Text style={{ fontSize: 16, fontWeight: '700', color: T.sub }}>あとで</Text>
        </Pressable>
      ) : null}
      <View style={{ alignItems: 'center', gap: 6 }}>
        <Figure moveId="chest-open" size={120} color={T.warm} />
        <Text style={[s.h1, { fontSize: 26 }]}>{invited && trialOk ? 'Plus を7日間、無料で' : 'ちょいほぐ Plus'}</Text>
        <Text style={[s.body, { textAlign: 'center' }]}>
          {invited && trialOk
            ? '目的別コースや姿勢キープモードなど、\nすべての機能をお試しいただけます。\n無料期間中に解約すれば料金はかかりません。'
            : trialOk
              ? '年額なら7日間無料で試せます。\n買い切りも選べます。'
              : '年額・月額・買い切りから選べます。'}
        </Text>
      </View>

      {invited ? (
        // お誘いのときは、主な機能の名前だけにして、プランと「無料で試す」をすぐ見える位置に
        <Card style={{ gap: 6 }}>
          {PLUS_FEATURES.slice(0, 4).map((f) => (
            <Text key={f.title} style={{ fontSize: 16, fontWeight: '800', color: T.text }}>✓ {f.title}</Text>
          ))}
          <Text style={s.note}>ほかに、マイメニュー・10分メニュー・月間レポートなど</Text>
        </Card>
      ) : (
      <Card>
        {PLUS_FEATURES.map((f) => (
          <View key={f.title} style={{ gap: 2 }}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: T.text }}>✓ {f.title}</Text>
            <Text style={s.note}>{f.body}</Text>
          </View>
        ))}
      </Card>
      )}

      {invited ? null : (
      <Card style={{ gap: 6 }}>
        <Text style={s.note}>これまでどおり無料で使えるもの</Text>
        <Text style={s.body}>1分・3分・5分のおすすめ、O-ren・ひまりの声の音声ガイド、呼吸・目の休憩、仕事中のお知らせ、ウィジェット、記録</Text>
      </Card>
      )}

      {owned ? (
        <Card style={{ alignItems: 'center' }}>
          <Text style={[s.h2, { color: T.accent }]}>Plus をご利用中です</Text>
          <Button title="マイメニューを作る" style={{ alignSelf: 'stretch' }} onPress={() => router.replace('/custom')} />
          <Button kind="ghost" title="購読の管理・解約" onPress={() => Linking.openURL('https://apps.apple.com/account/subscriptions')} />
          {isTestFlight() ? <Button kind="secondary" title="テスト用：プランの購入画面を表示" onPress={() => setShowPlans(true)} /> : null}
        </Card>
      ) : (
        <View style={{ gap: 10 }}>
          {PLANS.map((p) => {
            const info = shop.plans[p.id];
            const on = plan === p.id;
            return (
              <Pressable key={p.id} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => setPlan(p.id)}>
                <View
                  style={{
                    borderRadius: T.radius,
                    padding: 16,
                    backgroundColor: T.card,
                    borderWidth: on ? 2 : 1,
                    borderColor: on ? T.accent : '#E4E7EB',
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                  }}>
                  <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: on ? T.accent : '#C9CED6', alignItems: 'center', justifyContent: 'center' }}>
                    {on ? <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: T.accent }} /> : null}
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text style={{ fontSize: 17, fontWeight: '800', color: T.text }}>{p.label}</Text>
                      {p.id === 'yearly' ? (
                        <Text style={{ fontSize: 11, fontWeight: '800', color: '#FFFFFF', backgroundColor: T.accent, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, overflow: 'hidden' }}>
                          {info.trial ? 'おすすめ・7日間無料' : 'おすすめ'}
                        </Text>
                      ) : null}
                    </View>
                    <Text style={s.note}>{p.sub(info.price)}</Text>
                  </View>
                  <Text style={{ fontSize: 17, fontWeight: '900', color: T.text }}>{info.price ? `${info.price}${p.per}` : '–'}</Text>
                </View>
              </Pressable>
            );
          })}
          <Button
            big
            title={plan === 'yearly' && shop.plans.yearly.trial ? '7日間無料で試す' : plan === 'lifetime' ? '買い切りで購入' : plan === 'yearly' ? '年額ではじめる' : '月額ではじめる'}
            sub={plan === 'yearly' && shop.plans.yearly.trial && shop.plans.yearly.price ? `無料期間のあとは ${shop.plans.yearly.price}/年` : undefined}
            disabled={!shop.available || shop.busy}
            onPress={() => shop.buy(plan)}
          />
          {plan === 'yearly' && shop.plans.yearly.trial ? (
            <Text style={[s.note, { textAlign: 'center' }]}>無料期間が終わる2日前に、通知でお知らせします（通知がオンのとき）</Text>
          ) : null}
          {invited ? <Button kind="ghost" title="無料のまま使う" onPress={later} /> : null}
          <Button kind="ghost" title="購入を復元" disabled={shop.busy} onPress={shop.restore} />
          {isTestFlight() ? <Button kind="secondary" title="テスト用：購入せずに Plus を試す（TestFlight 版のみ）" onPress={() => setPlus(true, true)} /> : null}
        </View>
      )}
      {shop.message ? <Text style={[s.body, { textAlign: 'center' }]}>{shop.message}</Text> : null}
      <Text style={s.note}>
        お支払いは Apple ID に請求されます。年額・月額は自動更新の購読で、期間が終わる24時間前までに解約しない限り、同じ料金で自動的に更新されます。解約は iPhone の「設定」→ Apple ID →「サブスクリプション」からいつでもできます。年額の無料期間中に解約すれば料金はかかりません。買い切りは一度の支払いで、自動更新はありません。機種変更後も、同じ Apple ID で「購入を復元」すると引き続き使えます。
      </Text>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 20 }}>
        <Pressable onPress={() => Linking.openURL(TERMS_URL)} hitSlop={8}>
          <Text style={[s.note, { textDecorationLine: 'underline' }]}>利用規約（EULA）</Text>
        </Pressable>
        <Pressable onPress={() => Linking.openURL(PRIVACY_URL)} hitSlop={8}>
          <Text style={[s.note, { textDecorationLine: 'underline' }]}>プライバシーポリシー</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

/** 1か月あたりの目安（¥表記のときだけ） */
function perMonth(price: string | null): string {
  const n = price && /^¥[\d,]+$/.test(price) ? Number(price.replace(/[¥,]/g, '')) : NaN;
  return Number.isFinite(n) ? `1か月あたり約¥${Math.round(n / 12).toLocaleString('ja-JP')}` : '';
}

const PLANS: { id: PlusPlan; label: string; per: string; sub: (price: string | null) => string }[] = [
  { id: 'yearly', label: '年額', per: '/年', sub: (p) => [perMonth(p), 'いちばんお得'].filter(Boolean).join('・') },
  { id: 'monthly', label: '月額', per: '/月', sub: () => 'まずは1か月だけ' },
  { id: 'lifetime', label: '買い切り', per: '', sub: () => '一度の支払いでずっと使える' },
];
