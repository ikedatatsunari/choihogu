import Svg, { Circle, Path, Rect } from 'react-native-svg';

// 画面上部などで使う線のアイコン（自作。外部のアイコン素材は使っていない）

/** 記録：小さな棒グラフ */
export function ChartIcon({ size = 24, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x={4} y={12} width={3.6} height={8} rx={1.4} fill={color} opacity={0.55} />
      <Rect x={10.2} y={7} width={3.6} height={13} rx={1.4} fill={color} />
      <Rect x={16.4} y={10} width={3.6} height={10} rx={1.4} fill={color} opacity={0.8} />
    </Svg>
  );
}

/** 歯車の外形（8枚の歯）を作る */
function gearPath(cx: number, cy: number, rOut: number, rIn: number, teeth: number): string {
  const pts: string[] = [];
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step - Math.PI / 2;
    const w = step * 0.22;
    const seq = [
      [rIn, a - step / 2 + w],
      [rOut, a - w],
      [rOut, a + w],
      [rIn, a + step / 2 - w],
    ];
    for (const [r, t] of seq) pts.push(`${(cx + r * Math.cos(t)).toFixed(2)} ${(cy + r * Math.sin(t)).toFixed(2)}`);
  }
  return `M${pts.join('L')}Z`;
}

const GEAR = gearPath(12, 12, 9.6, 7.4, 8);

/** 設定：歯車 */
export function GearIcon({ size = 24, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={GEAR} fill="none" stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
      <Circle cx={12} cy={12} r={3} fill="none" stroke={color} strokeWidth={1.8} />
    </Svg>
  );
}
