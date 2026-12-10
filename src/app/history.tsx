import { ScrollView, Text, View } from 'react-native';

import { Card, s } from '@/components/ui';
import { getMove } from '@/lib/moves';
import { achievedWeeks, dayKey, sessionsInWeek, totals, WEEKDAY_JP } from '@/lib/stats';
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
  for (const x of sessions) {
    const k = dayKey(new Date(x.at));
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }

  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  const lead = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);

  const weeks = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7 * (5 - i));
    return sessionsInWeek(sessions, d).length;
  });
  const maxWeek = Math.max(settings.weeklyGoal, ...weeks);

  const recent = [...sessions].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 15);

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Card style={{ flexDirection: 'row' }}>
        <Stat value={`${t.count}`} label="ほぐした回数" />
        <Stat value={`${t.minutes}`} label="合計（分）" />
        <Stat value={`${achievedWeeks(sessions, now, settings.weeklyGoal)}`} label="目標達成した週（直近8週）" />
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
        <Text style={s.label}>{now.getMonth() + 1}月</Text>
        <View style={{ flexDirection: 'row' }}>
          {['月', '火', '水', '木', '金', '土', '日'].map((w) => (
            <Text key={w} style={{ flex: 1, textAlign: 'center', fontSize: 12, color: T.sub }}>{w}</Text>
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {cells.map((d, i) => {
            const n = d ? counts.get(dayKey(new Date(now.getFullYear(), now.getMonth(), d))) ?? 0 : 0;
            return (
              <View key={i} style={{ width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' }}>
                {d ? (
                  <View
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 16,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: n ? T.accent : 'transparent',
                      borderWidth: d === now.getDate() ? 2 : 0,
                      borderColor: T.accent,
                    }}>
                    <Text style={{ color: n ? '#FFF' : T.text, fontWeight: n ? '800' : '400' }}>{d}</Text>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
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
              </Text>
              <Text style={s.note} numberOfLines={1}>{x.moveIds.map((id) => getMove(id)?.name ?? '').join('・')}</Text>
            </View>
          );
        })}
      </Card>
    </ScrollView>
  );
}
