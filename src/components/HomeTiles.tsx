import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { T } from '@/lib/theme';

/** シルバーの小さな飾り（金属っぽいグラデーション＋細い線のアイコン） */
export type SilverIcon = 'course' | 'menu' | 'posture' | 'shutdown';

const SILVER: [string, string, string] = ['#FBFBFC', '#C9CED6', '#EEF0F3'];
const GRAPHITE = '#5B626C';

function IconPath({ name }: { name: SilverIcon }) {
  const p = { stroke: GRAPHITE, strokeWidth: 1.8, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (name) {
    case 'course': // 道すじと旗
      return (
        <>
          <Path d="M6 19c3 0 3-4 6-4s3-4 6-4" {...p} />
          <Path d="M17 11V4l4 2-4 2" {...p} />
          <Circle cx={6} cy={19} r={1.6} fill={GRAPHITE} />
        </>
      );
    case 'menu': // 並べたリスト
      return (
        <>
          <Path d="M9 7h10M9 12h10M9 17h10" {...p} />
          <Circle cx={5} cy={7} r={1.3} fill={GRAPHITE} />
          <Circle cx={5} cy={12} r={1.3} fill={GRAPHITE} />
          <Circle cx={5} cy={17} r={1.3} fill={GRAPHITE} />
        </>
      );
    case 'posture': // ヘッドホン
      return (
        <>
          <Path d="M5 15v-3a7 7 0 0 1 14 0v3" {...p} />
          <Rect x={3.5} y={13.5} width={4} height={6} rx={1.6} {...p} />
          <Rect x={16.5} y={13.5} width={4} height={6} rx={1.6} {...p} />
        </>
      );
    case 'shutdown': // 月
      return <Path d="M19 14.5A7.5 7.5 0 1 1 10 4.5a6 6 0 0 0 9 10z" {...p} />;
  }
}

export function SilverBadge({ name, size = 44 }: { name: SilverIcon; size?: number }) {
  return (
    <LinearGradient
      colors={SILVER}
      start={{ x: 0.1, y: 0 }}
      end={{ x: 0.9, y: 1 }}
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#D7DBE1' }}
    >
      <Svg width={size * 0.55} height={size * 0.55} viewBox="0 0 24 24">
        <IconPath name={name} />
      </Svg>
    </LinearGradient>
  );
}

/** 白いカードの左にシルバーの飾り、右に細い矢印 */
export function SilverTile({ icon, title, note, right, onPress }: { icon: SilverIcon; title: string; note: string; right?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 14,
          backgroundColor: T.card,
          borderRadius: T.radius,
          padding: 16,
          borderWidth: 1,
          borderColor: '#E4E7EB',
          shadowColor: '#5B626C',
          shadowOpacity: 0.08,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 4 },
        }}
      >
        <SilverBadge name={icon} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontSize: 17, fontWeight: '800', color: T.text }}>{title}</Text>
          <Text style={{ fontSize: 13, lineHeight: 19, color: T.sub }}>{note}</Text>
        </View>
        <Text style={{ color: '#9AA1AB', fontSize: right ? 14 : 22, fontWeight: right ? '700' : '400' }}>{right ?? '›'}</Text>
      </View>
    </Pressable>
  );
}

/** 呼吸・目の休憩：画面と同じ深い色に、光の玉をうっすら */
const DEEP = {
  breath: { bg: ['#0D2230', '#123042', '#18405A'] as [string, string, string], glow: '#6CC6E0', ink: '#EAF4F7', sub: 'rgba(220,238,244,0.7)' },
  eyes: { bg: ['#0B2219', '#123226', '#1A4433'] as [string, string, string], glow: '#7DCFA0', ink: '#EAF5EF', sub: 'rgba(220,240,228,0.7)' },
};

export function DeepTile({ kind, title, note, onPress }: { kind: keyof typeof DEEP; title: string; note: string; onPress: () => void }): ReactNode {
  const th = DEEP[kind];
  return (
    <Pressable style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.88 : 1 })} accessibilityRole="button" onPress={onPress}>
      <LinearGradient colors={th.bg} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: T.radius, padding: 16, minHeight: 124, overflow: 'hidden', gap: 4 }}>
        <Svg width={120} height={120} style={{ position: 'absolute', right: -30, top: -30 }}>
          <Defs>
            <RadialGradient id={`g-${kind}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={th.glow} stopOpacity={0.55} />
              <Stop offset="0.45" stopColor={th.glow} stopOpacity={0.18} />
              <Stop offset="1" stopColor={th.glow} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={60} cy={60} r={60} fill={`url(#g-${kind})`} />
          <Circle cx={60} cy={60} r={13} fill="none" stroke={th.glow} strokeOpacity={0.6} strokeWidth={1} />
        </Svg>
        <Text style={{ fontSize: 17, fontWeight: '700', color: th.ink, letterSpacing: 0.5 }}>{title}</Text>
        <Text style={{ fontSize: 13, lineHeight: 19, color: th.sub }}>{note}</Text>
      </LinearGradient>
    </Pressable>
  );
}

/** ホームの「ほかのメニュー」用の小さなタイル（3つを1段に並べる） */
export function MiniTile({ icon, title, tag, onPress, label }: { icon: SilverIcon; title: string; tag?: string; onPress: () => void; label?: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label ?? (tag ? `${title.replace('\n', '')}（${tag}）` : title.replace('\n', ''))}
      style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.85 : 1 })}>
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          gap: 8,
          backgroundColor: T.card,
          borderRadius: T.radius,
          paddingVertical: 14,
          paddingHorizontal: 6,
          borderWidth: 1,
          borderColor: '#E4E7EB',
          shadowColor: '#5B626C',
          shadowOpacity: 0.08,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 4 },
        }}>
        <SilverBadge name={icon} size={40} />
        <Text maxFontSizeMultiplier={1.4} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontSize: 14, fontWeight: '800', color: T.text, textAlign: 'center' }}>
          {title}
        </Text>
        {tag ? (
          <View style={{ backgroundColor: '#F1EEE6', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
            <Text maxFontSizeMultiplier={1.3} style={{ fontSize: 11, fontWeight: '700', color: '#8A7A55' }}>{tag}</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

/** 姿勢キープが動いているあいだだけ、ホームのいちばん上に出す帯 */
export function PostureBar({ onPress, background }: { onPress: () => void; background: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="姿勢キープモードを見守り中。タップで開く"
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: T.accentSoft, borderRadius: T.radius, paddingVertical: 10, paddingHorizontal: 14 }}>
        <SilverBadge name="posture" size={34} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, fontWeight: '800', color: T.text }}>姿勢キープ 見守り中</Text>
          {/* 環境音を流さないときは、アプリを開いている間だけ見守る */}
          <Text style={{ fontSize: 12, color: T.sub }}>{background ? 'ほかのアプリを使っていても続きます' : 'アプリを開いている間だけ見守ります'}</Text>
        </View>
        <Text style={{ color: T.accent, fontSize: 22 }}>›</Text>
      </View>
    </Pressable>
  );
}
