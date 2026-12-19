import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, Text, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { T } from '@/lib/theme';

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Button({
  title,
  sub,
  onPress,
  kind = 'primary',
  disabled,
  style,
  big,
  oneLine,
}: {
  title: string;
  sub?: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  big?: boolean;
  /** 「10分」のような短い題を、文字が大きくても1行に収める（入りきらないときは文字を少し小さくする） */
  oneLine?: boolean;
}) {
  const bg = kind === 'primary' ? T.accent : kind === 'secondary' ? T.accentSoft : kind === 'danger' ? '#FDECEC' : 'transparent';
  const fg = kind === 'primary' ? '#FFFFFF' : kind === 'danger' ? T.danger : T.accent;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.btn, big && { paddingVertical: 20 }, { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.75 : 1 }, style]}>
      <Text
        style={[s.btnText, big && { fontSize: 20 }, { color: fg }]}
        numberOfLines={oneLine ? 1 : undefined}
        adjustsFontSizeToFit={oneLine}
        minimumFontScale={oneLine ? 0.4 : undefined}>
        {title}
      </Text>
      {sub ? <Text style={{ color: fg, opacity: 0.85, fontSize: 12, marginTop: 2 }}>{sub}</Text> : null}
    </Pressable>
  );
}

export function Label({ children }: { children: ReactNode }) {
  return <Text style={s.label}>{children}</Text>;
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[s.chip, selected ? { backgroundColor: T.accent, borderColor: T.accent } : null]}>
      <Text style={{ color: selected ? '#FFF' : T.text, fontWeight: '600', fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

export function Row({ title, sub, value, onChange, disabled }: { title: string; sub?: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, opacity: disabled ? 0.45 : 1 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: 16, color: T.text, fontWeight: '600' }}>{title}</Text>
        {sub ? <Text style={{ fontSize: 12, color: T.sub }}>{sub}</Text> : null}
      </View>
      <Switch accessibilityLabel={title} value={value} disabled={disabled} onValueChange={onChange} trackColor={{ true: T.accent }} />
    </View>
  );
}

export function Ring({ value, max, size = 120, children, label }: { value: number; max: number; size?: number; children?: ReactNode; label?: string }) {
  const r = (size - 14) / 2;
  const c = 2 * Math.PI * r;
  const ratio = Math.min(1, max ? value / max : 0);
  return (
    <View
      accessible
      accessibilityLabel={label ?? `今週${value}回、目標${max}回`}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={T.accentSoft} strokeWidth={12} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={ratio >= 1 ? T.warm : T.accent}
          strokeWidth={12}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c * ratio} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

/** 端末の文字サイズがこれ以上なら、曜日の丸の代わりに文字で出す（丸の中に文字が入りきらないため） */
export const LARGE_TEXT_SCALE = 1.35;

export function WeekDots({ dots, size = 28 }: { dots: boolean[]; size?: number }) {
  const labels = ['月', '火', '水', '木', '金', '土', '日'];
  const { fontScale } = useWindowDimensions();
  if (fontScale >= LARGE_TEXT_SCALE) {
    const done = labels.filter((_, i) => dots[i]);
    return <Text style={[s.note, { color: T.text }]}>{done.length ? `ほぐした日：${done.join('・')}` : '今週ほぐした日：まだありません'}</Text>;
  }
  return (
    <View
      accessible
      accessibilityLabel={`今週ほぐした日：${labels.filter((_, i) => dots[i]).join('、') || 'まだありません'}`}
      style={{ flexDirection: 'row', gap: size > 24 ? 6 : 3 }}>
      {labels.map((l, i) => (
        <View
          key={l}
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: dots[i] ? T.accent : T.accentSoft,
          }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: dots[i] ? '#FFF' : T.sub }}>{l}</Text>
        </View>
      ))}
    </View>
  );
}

export const SAFETY_NOTE =
  '痛み・しびれ・めまいがあるときは中止してください。治療中の方や体に不安がある方は、医師に相談してから行ってください。このアプリは医療機器ではなく、診断や治療を目的としたものではありません。';

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: T.bg },
  content: { padding: 16, gap: 16, paddingBottom: 48 },
  card: {
    backgroundColor: T.card,
    borderRadius: T.radius,
    padding: 16,
    gap: 12,
    shadowColor: '#2E6B5B',
    shadowOpacity: 0.07,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  btn: { borderRadius: 16, paddingVertical: 14, paddingHorizontal: 18, alignItems: 'center' },
  btnText: { fontSize: 16, fontWeight: '700' },
  label: { fontSize: 13, color: T.sub, fontWeight: '700' },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: T.line, backgroundColor: T.card, paddingHorizontal: 14, paddingVertical: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  h1: { fontSize: 22, fontWeight: '800', color: T.text },
  h2: { fontSize: 17, fontWeight: '800', color: T.text },
  body: { fontSize: 15, color: T.text, lineHeight: 22 },
  note: { fontSize: 12, color: T.sub, lineHeight: 18 },
});

export const FEELS = [
  { v: 3, icon: '😌', label: 'すっきり' },
  { v: 2, icon: '🙂', label: 'ふつう' },
  { v: 1, icon: '😐', label: 'いまいち' },
] as const;

/** 終わった後の気分を1タップで残す */
export function FeelPicker({ value, onChange }: { value?: 1 | 2 | 3; onChange: (v: 1 | 2 | 3) => void }) {
  return (
    <View style={{ alignSelf: 'stretch', gap: 8 }}>
      <Text style={[s.label, { textAlign: 'center' }]}>{value ? '記録しました。ありがとうございます' : 'いまの気分は？（記録に残ります）'}</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {FEELS.map((f) => {
          const on = value === f.v;
          return (
            <Pressable
              key={f.v}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={f.label}
              onPress={() => onChange(f.v)}
              style={{ flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 14, borderWidth: 2, borderColor: on ? T.accent : T.line, backgroundColor: on ? T.accentSoft : T.card }}>
              <Text style={{ fontSize: 26 }}>{f.icon}</Text>
              <Text style={{ fontSize: 13, fontWeight: '700', color: on ? T.accent : T.sub }}>{f.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export const FEEL_LABEL: Record<1 | 2 | 3, string> = { 3: '😌すっきり', 2: '🙂ふつう', 1: '😐いまいち' };
