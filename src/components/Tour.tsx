import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Figure } from '@/components/Figure';
import { Button, Ring, s, WeekDots } from '@/components/ui';
import { T } from '@/lib/theme';

type Page = { title: string; body: string; visual: () => React.ReactNode };

function Bubble({ children }: { children: string }) {
  return (
    <View style={{ backgroundColor: T.card, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: T.line }}>
      <Text style={{ color: T.text, fontWeight: '700', fontSize: 15 }}>{children}</Text>
    </View>
  );
}

const PAGES: Page[] = [
  {
    title: '仕事の合間に、1分だけ',
    body: 'ホームの「1分ほぐす」を押すだけ。座ったままできる動きを、その日の気分や時間帯に合わせて選びます。',
    visual: () => <Figure moveId="reach-up" size={190} />,
  },
  {
    title: '画面を見なくて大丈夫',
    body: '声が動きを説明して、「どうぞ」とポーンという音でスタート。くり返す動きは、高い音で動かして、低い音で戻します。つらいときは「やさしい動きに」で差し替えられます。',
    visual: () => (
      <View style={{ alignItems: 'center', gap: 10 }}>
        <Bubble>「首を右に倒します…どうぞ」</Bubble>
        <Figure moveId="neck-tilt" side="right" size={160} />
      </View>
    ),
  },
  {
    title: '集中のあとに、ほぐす',
    body: '集中タイマーで25分がんばったら、休憩の通知からそのまま1分ほぐし。仕事中のお知らせも、ほぐした直後は鳴りません。',
    visual: () => (
      <View style={{ alignItems: 'center', gap: 12 }}>
        <Ring value={25} max={25} size={150} label="集中タイマー">
          <Text style={{ fontSize: 30, fontWeight: '900', color: T.text }}>25:00</Text>
          <Text style={{ fontSize: 12, color: T.sub }}>集中</Text>
        </Ring>
        <Bubble>🔔 休憩です。1分ほぐしませんか</Bubble>
      </View>
    ),
  },
  {
    title: '週の目標で、ゆるく続ける',
    body: '毎日じゃなくてOK。週の回数がリングで埋まっていきます。ホーム画面やロック画面のウィジェットからも、タップですぐ始められます。',
    visual: () => (
      <View style={{ alignItems: 'center', gap: 14 }}>
        <Ring value={3} max={5} size={140}>
          <Text style={{ fontSize: 36, fontWeight: '900', color: T.text }}>3</Text>
          <Text style={{ fontSize: 12, color: T.sub }}>/ 5回</Text>
        </Ring>
        <WeekDots dots={[true, false, true, true, false, false, false]} />
      </View>
    ),
  },
];

/** 使い方の紹介（初回起動時と、設定の「使い方を見る」から） */
export function Tour({ onDone, doneLabel = 'はじめる準備へ' }: { onDone: () => void; doneLabel?: string }) {
  const insets = useSafeAreaInsets();
  const [i, setI] = useState(0);
  const p = PAGES[i];
  const last = i === PAGES.length - 1;
  return (
    <View style={[s.screen, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16, paddingHorizontal: 20 }]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 32 }}>
        <Text style={{ color: T.sub, fontWeight: '700' }}>使い方 {i + 1}/{PAGES.length}</Text>
        {!last ? (
          <Pressable onPress={onDone} hitSlop={12} accessibilityRole="button">
            <Text style={{ color: T.sub, fontWeight: '700' }}>スキップ</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20 }}>
        <View style={{ minHeight: 240, alignItems: 'center', justifyContent: 'center' }}>{p.visual()}</View>
        <Text style={[s.h1, { fontSize: 24, textAlign: 'center' }]}>{p.title}</Text>
        <Text style={[s.body, { textAlign: 'center', fontSize: 16, lineHeight: 26 }]}>{p.body}</Text>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 16 }}>
        {PAGES.map((_, k) => (
          <View key={k} style={{ width: k === i ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: k === i ? T.accent : T.accentSoft }} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {i > 0 ? <Button kind="secondary" style={{ flex: 1 }} title="もどる" onPress={() => setI(i - 1)} /> : null}
        <Button style={{ flex: 2 }} title={last ? doneLabel : 'つぎへ'} onPress={() => (last ? onDone() : setI(i + 1))} />
      </View>
    </View>
  );
}
