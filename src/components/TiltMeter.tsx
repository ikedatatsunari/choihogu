import { Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { T } from '@/lib/theme';

/** メーターの右端（これ以上は振り切り表示） */
const MAX_DEG = 40;

/**
 * いつもの姿勢から頭がどれだけ傾いているかを、半円のメーターで見せる。
 * 体の状態を測るものではなく、その場の向きの目安。
 */
export function TiltMeter({ dev, threshold, size = 220, dim }: { dev: number | null; threshold: number; size?: number; dim?: boolean }) {
  const stroke = 14;
  const r = (size - stroke) / 2;
  const cx = size / 2;
  const cy = r + stroke / 2;
  const h = cy + stroke / 2;
  const at = (deg: number) => {
    const f = Math.max(0, Math.min(MAX_DEG, deg)) / MAX_DEG;
    const a = Math.PI - f * Math.PI;
    return { x: cx + r * Math.cos(a), y: cy - r * Math.sin(a) };
  };
  const arc = (from: number, to: number) => {
    const p = at(from);
    const q = at(to);
    return `M ${p.x} ${p.y} A ${r} ${r} 0 0 1 ${q.x} ${q.y}`;
  };
  const v = dev ?? 0;
  const over = dev !== null && dev >= threshold;
  const color = dim || dev === null ? '#C9D6D1' : over ? T.warm : T.accent;
  const tip = at(v);
  const mark = at(threshold);
  return (
    <View style={{ alignItems: 'center' }} accessible accessibilityLabel={dev === null ? '頭の傾き：待機中' : `頭の傾き：いつもの姿勢から${Math.round(v)}度`}>
      <Svg width={size} height={h}>
        {/* 目安の範囲（いつもの姿勢に近いところ）と、知らせる側 */}
        <Path d={arc(0, threshold)} stroke={T.accentSoft} strokeWidth={stroke} strokeLinecap="round" fill="none" />
        <Path d={arc(threshold, MAX_DEG)} stroke="#FBE9D6" strokeWidth={stroke} strokeLinecap="round" fill="none" />
        {dev !== null && v > 0.5 ? <Path d={arc(0, v)} stroke={color} strokeWidth={stroke} strokeLinecap="round" fill="none" /> : null}
        <Circle cx={mark.x} cy={mark.y} r={3} fill={T.card} />
        <Circle cx={tip.x} cy={tip.y} r={stroke / 2 + 3} fill={T.card} stroke={color} strokeWidth={3} />
      </Svg>
      <View style={{ position: 'absolute', bottom: 0, alignItems: 'center' }}>
        <Text style={{ fontSize: 34, fontWeight: '900', color: dim || dev === null ? T.sub : T.text, fontVariant: ['tabular-nums'] }}>
          {dev === null ? '–' : `${Math.round(v)}°`}
        </Text>
        <Text style={{ fontSize: 12, fontWeight: '700', color: T.sub }}>いつもの姿勢からの傾き</Text>
      </View>
    </View>
  );
}
