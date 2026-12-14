import { Redirect } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Card, s } from '@/components/ui';
import { getMove } from '@/lib/moves';
import { monthReport } from '@/lib/stats';
import { fmtDuration, postureMonth, rateDiff } from '@/lib/posture-stats';
import { useStore } from '@/lib/store';
import { T } from '@/lib/theme';

function Bars({ values: raw, labels, highlight, max: fixedMax }: { values: (number | null)[]; labels: string[]; highlight?: boolean; max?: number }) {
  const values = raw.map((v) => v ?? 0);
  const max = fixedMax ?? Math.max(1, ...values);
  const top = values.indexOf(Math.max(...values));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 110, gap: 8 }}>
      {values.map((v, i) => (
        <View key={labels[i]} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
          <Text style={{ fontSize: 12, color: T.sub, fontWeight: '700' }}>{raw[i] === null ? '–' : v}</Text>
          <View style={{ width: '100%', opacity: raw[i] === null ? 0.35 : 1, height: Math.max(4, (v / max) * 72), borderRadius: 6, backgroundColor: highlight && i === top && v > 0 ? T.warm : '#9FD3C3' }} />
          <Text style={{ fontSize: 11, color: T.sub }}>{labels[i]}</Text>
        </View>
      ))}
    </View>
  );
}

export default function Report() {
  const { data, ready } = useStore();
  const now = new Date();
  const [offset, setOffset] = useState(0);
  if (ready && !data.plus) return <Redirect href="/plus" />;

  const view = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const y = view.getFullYear();
  const m = view.getMonth();
  const r = monthReport(data.sessions, y, m);
  const prev = monthReport(data.sessions, m === 0 ? y - 1 : y, (m + 11) % 12);
  const days = new Date(y, m + 1, 0).getDate();
  const slotLabels = ['朝', '昼', '夕方', '夜'];
  const topSlot = r.count ? slotLabels[r.bySlot.indexOf(Math.max(...r.bySlot))] : null;
  const rated = r.feel.good + r.feel.ok + r.feel.meh;
  const diff = r.count - prev.count;
  const pm = postureMonth(data.posture ?? [], y, m);
  const pmPrev = postureMonth(data.posture ?? [], m === 0 ? y - 1 : y, (m + 11) % 12);
  const pDiff = rateDiff(pm, pmPrev);
  const firstWeek = pm.weeks.find((w) => w.rate !== null);
  const lastWeek = [...pm.weeks].reverse().find((w) => w.rate !== null);

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Pressable onPress={() => setOffset(offset - 1)} hitSlop={12} accessibilityLabel="前の月">
          <Text style={{ fontSize: 26, color: T.accent, paddingHorizontal: 12 }}>‹</Text>
        </Pressable>
        <Text style={[s.h1, { flex: 1, textAlign: 'center' }]}>{y !== now.getFullYear() ? `${y}年` : ''}{m + 1}月のレポート</Text>
        <Pressable disabled={offset >= 0} onPress={() => setOffset(offset + 1)} hitSlop={12} accessibilityLabel="次の月">
          <Text style={{ fontSize: 26, color: offset < 0 ? T.accent : T.line, paddingHorizontal: 12 }}>›</Text>
        </Pressable>
      </View>

      <Card style={{ flexDirection: 'row' }}>
        {[
          [`${r.count}`, '回'],
          [`${r.minutes}`, '分ほぐした'],
          [`${r.days}`, '日'],
        ].map(([v, l]) => (
          <View key={l} style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ fontSize: 24, fontWeight: '900', color: T.text }}>{v}</Text>
            <Text style={s.note}>{l}</Text>
          </View>
        ))}
      </Card>

      <Card style={{ gap: 6 }}>
        <Text style={s.label}>ひとことまとめ</Text>
        <Text style={s.body}>
          {r.count === 0
            ? 'この月の記録はまだありません。1分からどうぞ。'
            : `${r.count}回ほぐしました（${diff > 0 ? `先月より${diff}回多め` : diff < 0 ? `先月より${-diff}回少なめ` : '先月と同じ'}）。${topSlot ? `よくほぐすのは${topSlot}の時間帯です。` : ''}${rated ? `終わった後「すっきり」が${Math.round((r.feel.good / rated) * 100)}%でした。` : ''}`}
        </Text>
      </Card>

      <Card style={{ gap: 10 }}>
        <Text style={s.label}>姿勢キープ</Text>
        {pm.count === 0 ? (
          <Text style={s.note}>この月の記録はまだありません。姿勢キープモードを使うと、いい姿勢だった時間の割合がここにたまります。</Text>
        ) : (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
              <Text style={{ fontSize: 40, fontWeight: '900', color: T.text }}>{`${pm.rate}%`}</Text>
              <View style={{ paddingBottom: 8, gap: 2 }}>
                <Text style={s.note}>キープ率（いい姿勢だった時間の割合）</Text>
                {pDiff !== null ? (
                  <Text style={{ fontSize: 14, fontWeight: '800', color: pDiff > 0 ? T.accent : pDiff < 0 ? T.warm : T.sub }}>
                    {pDiff > 0 ? `先月より +${pDiff}ポイント` : pDiff < 0 ? `先月より ${pDiff}ポイント` : '先月と同じ'}
                  </Text>
                ) : null}
              </View>
            </View>
            <View style={{ flexDirection: 'row' }}>
              {[
                [fmtDuration(pm.sec), '見守った時間'],
                [`${pm.days}日`, '使った日'],
                [pm.alertsPerHour === null ? '–' : `${pm.alertsPerHour}回`, '1時間あたりのお知らせ'],
              ].map(([v, l]) => (
                <View key={l} style={{ flex: 1, alignItems: 'center' }}>
                  <Text style={{ fontSize: 18, fontWeight: '900', color: T.text }}>{v}</Text>
                  <Text style={[s.note, { textAlign: 'center' }]}>{l}</Text>
                </View>
              ))}
            </View>
            <Text style={s.note}>週ごとのキープ率（%）</Text>
            <Bars max={100} values={pm.weeks.map((w) => w.rate)} labels={pm.weeks.map((_, i) => `${i * 7 + 1}日〜`)} />
            {firstWeek && lastWeek && firstWeek !== lastWeek ? (
              <Text style={s.body}>
                {`月のはじめの週は${firstWeek.rate}%、最近の週は${lastWeek.rate}%${(lastWeek.rate ?? 0) > (firstWeek.rate ?? 0) ? '。いい流れです。' : '。'}`}
              </Text>
            ) : null}
          </>
        )}
      </Card>

      <Card>
        <Text style={s.label}>時間帯</Text>
        <Bars values={r.bySlot} labels={['朝〜11時', '11〜15時', '15〜19時', '19時〜']} highlight />
      </Card>

      <Card>
        <Text style={s.label}>曜日</Text>
        <Bars values={r.byWeekday} labels={['月', '火', '水', '木', '金', '土', '日']} highlight />
      </Card>

      <Card style={{ gap: 8 }}>
        <Text style={s.label}>内容</Text>
        {[
          ['ストレッチ', r.byKind.stretch],
          ['呼吸', r.byKind.breath],
          ['目の休憩', r.byKind.eyes],
          ['終業ルーティン', r.byKind.shutdown],
        ].map(([l, v]) => (
          <View key={l as string} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Text style={[s.body, { width: 110 }]}>{l}</Text>
            <View style={{ flex: 1, height: 10, borderRadius: 5, backgroundColor: T.accentSoft, overflow: 'hidden' }}>
              <View style={{ width: `${r.count ? ((v as number) / r.count) * 100 : 0}%`, height: 10, backgroundColor: T.accent }} />
            </View>
            <Text style={[s.note, { width: 32, textAlign: 'right' }]}>{v}</Text>
          </View>
        ))}
      </Card>

      <Card style={{ gap: 8 }}>
        <Text style={s.label}>よくやった動き</Text>
        {r.topMoves.length === 0 ? <Text style={s.note}>まだありません</Text> : null}
        {r.topMoves.map((x, i) => (
          <View key={x.moveId} style={{ flexDirection: 'row', gap: 10 }}>
            <Text style={{ width: 20, fontWeight: '900', color: T.warm }}>{i + 1}</Text>
            <Text style={[s.body, { flex: 1 }]}>{getMove(x.moveId)?.name}</Text>
            <Text style={s.note}>{x.count}回</Text>
          </View>
        ))}
      </Card>

      {rated ? (
        <Card style={{ gap: 6 }}>
          <Text style={s.label}>終わった後の気分（{rated}回）</Text>
          <View style={{ flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden' }}>
            <View style={{ flex: r.feel.good, backgroundColor: T.accent }} />
            <View style={{ flex: r.feel.ok, backgroundColor: '#9FD3C3' }} />
            <View style={{ flex: r.feel.meh, backgroundColor: T.line }} />
          </View>
          <Text style={s.note}>😌すっきり {r.feel.good}・🙂ふつう {r.feel.ok}・😐いまいち {r.feel.meh}</Text>
        </Card>
      ) : null}
    </ScrollView>
  );
}
