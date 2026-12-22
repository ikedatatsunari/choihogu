import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Button } from '@/components/ui';

import { Card, FEEL_LABEL, s } from '@/components/ui';
import { getMove } from '@/lib/moves';
import { GUIDE_INFO } from '@/lib/guides';
import { bestGoalStreak, countsForGoal, dayKey, feelByMove, goalStreak, monthCells, monthSummary, sessionsInWeek, totals, WEEKDAY_JP } from '@/lib/stats';
import { PLUS_TAG } from '@/lib/plus';
import { useStore } from '@/lib/store';
import { T } from '@/lib/theme';

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <Text style={{ fontSize: 26, fontWeight: '900', color: T.text }}>{value}</Text>
      <Text style={s.note}>{label}</Text>
    </View>
  );
}

export default function History() {
  const { data } = useStore();
  const now = new Date();
  const { sessions, settings } = data;
  const t = totals(sessions);
  const counts = new Map<string, number>();
  /** 週の目標に数える回（完了した回）がある日。途中までの回だけの日は薄い印にする */
  const fullDays = new Set<string>();
  for (const x of sessions) {
    const k = dayKey(new Date(x.at));
    counts.set(k, (counts.get(k) ?? 0) + 1);
    if (countsForGoal(x)) fullDays.add(k);
  }

  const [offset, setOffset] = useState(0);
  /** カレンダーの幅。今日の輪をマスの幅に収めるのに使う（狭い画面で隣にはみ出さない） */
  const [gridW, setGridW] = useState(0);
  const ring = Math.min(40, gridW ? Math.floor(gridW / 7) : 40);
  const dot = Math.min(32, ring - 4);
  const view = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const vy = view.getFullYear();
  const vm = view.getMonth();
  const cells = monthCells(vy, vm);
  const month = monthSummary(sessions, vy, vm);
  const earliest = sessions.reduce((m, x) => (x.at < m ? x.at : m), now.toISOString());
  const canPrev = new Date(earliest) < view;
  const streak = goalStreak(sessions, now, settings.weeklyGoal);
  const best = Math.max(streak.weeks, bestGoalStreak(sessions, settings.weeklyGoal));
  const liked = feelByMove(sessions).filter((x) => x.good > 0).slice(0, 3);
  const rated = sessions.filter((x) => x.feel).length;

  const weeks = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7 * (5 - i));
    return sessionsInWeek(sessions, d).length;
  });
  const maxWeek = Math.max(settings.weeklyGoal, ...weeks);

  const recent = [...sessions].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 15);

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Button
        kind={data.plus ? 'primary' : 'secondary'}
        title={data.plus ? '月間レポートを見る' : `月間レポート${PLUS_TAG}`}
        sub="時間帯・曜日・気分の傾向を月ごとに"
        onPress={() => router.push(data.plus ? '/report' : '/plus')}
      />
      <Card style={{ flexDirection: 'row' }}>
        <Stat value={`${t.count}`} label="ほぐした回数" />
        <Stat value={`${t.minutes}`} label="合計（分）" />
      </Card>

      <Card style={{ gap: 6 }}>
        <Text style={s.label}>週の目標（{settings.weeklyGoal}回）の連続達成</Text>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
          <Text style={{ fontSize: 34, fontWeight: '900', color: streak.weeks > 0 ? T.warm : T.text }}>{streak.weeks}</Text>
          <Text style={[s.body, { fontWeight: '700' }]}>週連続</Text>
          <Text style={[s.note, { marginLeft: 'auto' }]}>最長 {best}週</Text>
        </View>
        <Text style={s.note}>
          {streak.thisWeekDone
            ? '今週も達成。連続記録をのばしています'
            : streak.weeks > 0
              ? `今週あと${settings.weeklyGoal - sessionsInWeek(sessions, now).length}回で${streak.weeks + 1}週連続です`
              : '週の目標を達成すると、ここに連続記録が出ます'}
        </Text>
      </Card>

      <Card>
        <Text style={s.label}>週ごとの回数（直近6週）</Text>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 110, gap: 10 }}>
          {weeks.map((n, i) => (
            <View key={i} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              <Text style={{ fontSize: 12, color: T.sub, fontWeight: '700' }}>{n}</Text>
              <View
                style={{
                  width: '100%',
                  height: Math.max(4, (n / maxWeek) * 80),
                  borderRadius: 6,
                  backgroundColor: n >= settings.weeklyGoal ? T.warm : i === 5 ? T.accent : '#9FD3C3',
                }}
              />
              <Text style={{ fontSize: 11, color: T.sub }}>{i === 5 ? '今週' : `${5 - i}週前`}</Text>
            </View>
          ))}
        </View>
        <Text style={s.note}>オレンジは目標（週{settings.weeklyGoal}回）を達成した週</Text>
      </Card>

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Pressable disabled={!canPrev} onPress={() => setOffset(offset - 1)} hitSlop={12} accessibilityLabel="前の月">
            <Text style={{ fontSize: 22, color: canPrev ? T.accent : T.line, paddingHorizontal: 8 }}>‹</Text>
          </Pressable>
          <Text style={[s.h2, { flex: 1, textAlign: 'center' }]}>{vy !== now.getFullYear() ? `${vy}年` : ''}{vm + 1}月</Text>
          <Pressable disabled={offset >= 0} onPress={() => setOffset(offset + 1)} hitSlop={12} accessibilityLabel="次の月">
            <Text style={{ fontSize: 22, color: offset < 0 ? T.accent : T.line, paddingHorizontal: 8 }}>›</Text>
          </Pressable>
        </View>
        <Text style={[s.note, { textAlign: 'center' }]}>{month.days}日・{month.count}回・{month.minutes}分</Text>
        <View style={{ flexDirection: 'row' }}>
          {['月', '火', '水', '木', '金', '土', '日'].map((w) => (
            <Text key={w} style={{ flex: 1, textAlign: 'center', fontSize: 12, color: T.sub }}>{w}</Text>
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }} onLayout={(e) => setGridW(e.nativeEvent.layout.width)}>
          {cells.map((d, i) => {
            const key = d ? dayKey(new Date(vy, vm, d)) : '';
            const n = d ? counts.get(key) ?? 0 : 0;
            const full = n > 0 && fullDays.has(key);
            const isToday = offset === 0 && d === now.getDate();
            return (
              <View key={i} style={{ width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' }}>
                {d ? (
                  // 今日は外側の濃い緑の輪で示す（濃い丸の日でも見えるように、丸の外に描く）
                  <View
                    accessible
                    accessibilityLabel={[
                      `${d}日`,
                      isToday ? '今日' : '',
                      full ? `週の目標に数えた回あり${n > 1 ? `、記録${n}回` : ''}` : n ? `途中までの回だけ${n > 1 ? `、記録${n}回` : ''}` : '',
                    ]
                      .filter(Boolean)
                      .join('、')}
                    style={{
                      width: ring,
                      height: ring,
                      borderRadius: ring / 2,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderWidth: isToday ? 2 : 0,
                      borderColor: T.accentInk,
                    }}>
                    <View
                      style={{
                        width: dot,
                        height: dot,
                        borderRadius: dot / 2,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: full ? T.accent : n ? T.accentSoft : 'transparent',
                        // 薄い丸は緑の枠で、白いカードの上でも見えるようにする
                        borderWidth: n && !full ? 1.5 : 0,
                        borderColor: T.accent,
                      }}>
                      <Text maxFontSizeMultiplier={1.3} style={{ color: full ? '#FFF' : n ? T.accentInk : T.text, fontWeight: n || isToday ? '800' : '400' }}>{d}</Text>
                    </View>
                    {n > 1 ? <Text maxFontSizeMultiplier={1.3} style={{ position: 'absolute', top: -4, right: -6, fontSize: 10, fontWeight: '800', color: T.warm }}>×{n}</Text> : null}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
        {cells.some((d) => d && counts.has(dayKey(new Date(vy, vm, d))) && !fullDays.has(dayKey(new Date(vy, vm, d)))) ? (
          <Text style={s.note}>薄い丸は、途中までの回だけの日です（週の目標には数えません）</Text>
        ) : null}
      </Card>

      <Card>
        <Text style={s.label}>すっきりした動き</Text>
        {liked.length === 0 ? (
          <Text style={s.note}>
            {rated === 0 ? '終わった後に気分をタップすると、自分に合う動きがここに出てきます。' : `あと少し記録がたまると出てきます（いま${rated}回）。`}
          </Text>
        ) : (
          liked.map((x, i) => (
            <View key={x.moveId} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Text style={{ width: 22, fontSize: 16, fontWeight: '900', color: T.warm }}>{i + 1}</Text>
              <Text style={[s.body, { flex: 1, fontWeight: '700' }]}>{getMove(x.moveId)?.name}</Text>
              <Text style={s.note}>{`${x.rated}回中${x.good}回すっきり`}</Text>
            </View>
          ))
        )}
      </Card>

      <Card>
        <Text style={s.label}>最近のほぐし</Text>
        {recent.length === 0 ? <Text style={s.note}>まだ記録がありません。1分からどうぞ。</Text> : null}
        {recent.map((x) => {
          const d = new Date(x.at);
          return (
            <View key={x.id} style={{ gap: 2 }}>
              <Text style={{ fontWeight: '700', color: T.text }}>
                {`${d.getMonth() + 1}/${d.getDate()}（${WEEKDAY_JP[d.getDay()]}）${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}・${Math.max(1, Math.round(x.seconds / 60))}分`}
                {x.completed ? '' : '（途中まで）'}
                {x.feel ? `　${FEEL_LABEL[x.feel]}` : ''}
              </Text>
              <Text style={s.note} numberOfLines={1}>
                {x.kind && x.kind !== 'stretch' ? GUIDE_INFO[x.kind].title : x.moveIds.map((id) => getMove(id)?.name ?? '').join('・')}
              </Text>
            </View>
          );
        })}
      </Card>
    </ScrollView>
  );
}
