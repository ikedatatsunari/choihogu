import { Redirect, router } from 'expo-router';
import { Alert, Platform, ScrollView, Text, View } from 'react-native';

import { Button, Card, s } from '@/components/ui';
import { COURSES, courseMinutes, doneToday, getCourse, nextDay } from '@/lib/courses';
import { useStore } from '@/lib/store';
import { T } from '@/lib/theme';

/** 進み具合の丸（終えた日は塗りつぶし） */
function DayDots({ days, done, next }: { days: number; done: number[]; next: number | null }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }} accessibilityLabel={`${days}日中${done.length}日おわり`}>
      {Array.from({ length: days }, (_, i) => i + 1).map((d) => {
        const ok = done.includes(d);
        const now = d === next;
        return (
          <View
            key={d}
            style={{
              width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center',
              backgroundColor: ok ? T.accent : T.accentSoft, borderWidth: now ? 2 : 0, borderColor: T.warm,
            }}>
            <Text style={{ fontSize: 12, fontWeight: '800', color: ok ? '#FFFFFF' : T.sub }}>{d}</Text>
          </View>
        );
      })}
    </View>
  );
}

export default function CoursesScreen() {
  const { ready, data, startCourse, stopCourse } = useStore();
  const p = data.course;
  const active = getCourse(p?.id);

  if (!ready) return null;
  if (!data.plus) return <Redirect href="/plus" />;

  const confirmStop = () => {
    const go = () => stopCourse();
    if (Platform.OS === 'web') return go();
    Alert.alert('コースをやめますか？', 'ここまでの進み具合は消えます。', [
      { text: 'つづける', style: 'cancel' },
      { text: 'やめる', style: 'destructive', onPress: go },
    ]);
  };

  const begin = (id: string) => {
    if (!active) return startCourse(id);
    if (Platform.OS === 'web') return startCourse(id);
    Alert.alert('コースを切りかえますか？', `いまの「${active.title}」の進み具合は消えます。`, [
      { text: 'やめておく', style: 'cancel' },
      { text: '切りかえる', onPress: () => startCourse(id) },
    ]);
  };

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      {active && p ? (
        <Card>
          <Text style={{ fontSize: 13, fontWeight: '800', color: T.accent }}>いま取り組み中</Text>
          <Text style={s.h2}>{active.title}</Text>
          <DayDots days={active.days} done={p.done} next={nextDay(active, p)} />
          {(() => {
            const n = nextDay(active, p);
            if (n === null) {
              return (
                <>
                  <Text style={[s.body, { textAlign: 'center' }]}>🎉 {active.days}日間、おつかれさまでした！{'\n'}別のコースにも挑戦してみましょう。</Text>
                  <Button kind="secondary" title="コースを閉じる" onPress={stopCourse} />
                </>
              );
            }
            const today = doneToday(p, new Date());
            return (
              <>
                <Text style={s.body}>
                  {today ? `今日の分はおわりました。明日は${n}日目（${courseMinutes(active, n)}分）です。` : `${n}日目：${courseMinutes(active, n)}分のメニュー`}
                </Text>
                <Button
                  big={!today}
                  kind={today ? 'secondary' : 'primary'}
                  title={today ? `${n}日目を先にやる` : `${n}日目をはじめる`}
                  onPress={() => router.push({ pathname: '/play', params: { course: active.id, day: String(n) } })}
                />
                <Button kind="ghost" title="コースをやめる" onPress={confirmStop} />
              </>
            );
          })()}
        </Card>
      ) : (
        <Text style={s.body}>毎日少しずつメニューが変わる、続けるためのコースです。1日1回、声のガイドに合わせるだけ。</Text>
      )}

      {COURSES.filter((c) => c.id !== active?.id).map((c) => (
        <Card key={c.id}>
          <Text style={s.h2}>{c.title}</Text>
          <Text style={s.note}>{c.sub}</Text>
          <Text style={s.note}>1日 {Math.min(...c.minutes)}〜{Math.max(...c.minutes)}分</Text>
          <Button kind="secondary" title="このコースをはじめる" onPress={() => begin(c.id)} />
        </Card>
      ))}
    </ScrollView>
  );
}
