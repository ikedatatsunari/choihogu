import { useEffect, useMemo, useRef, useState } from 'react';
import Svg, { Circle, G, Line, Rect } from 'react-native-svg';

import { framesFor, getMove } from '@/lib/moves';
import { mirror, poseAt, type Pose } from '@/lib/pose';
import type { Side } from '@/lib/routine';
import { T } from '@/lib/theme';

type Props = {
  moveId: string;
  side?: Side;
  size?: number;
  /** 現在の経過秒を返す。省略すると自前で時間を進める。null を返すと止まる */
  clock?: () => number | null;
  /** 動かさず、動きの最終形だけを描く */
  still?: boolean;
  color?: string;
};

function Limb({ a, b, w, c }: { a: readonly [number, number]; b: readonly [number, number]; w: number; c: string }) {
  return <Line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={c} strokeWidth={w} strokeLinecap="round" />;
}

export function Figure({ moveId, side = null, size = 220, clock, still, color = T.accent }: Props) {
  const move = getMove(moveId);
  const frames = useMemo(() => {
    if (!move) return [];
    const f = framesFor(move);
    return side === 'left' ? f.map(mirror) : f;
  }, [move, side]);

  const [sec, setSec] = useState(still ? 99 : 0);
  const start = useRef(Date.now());

  useEffect(() => {
    if (still) return;
    start.current = Date.now();
    let raf = 0;
    const loop = () => {
      const v = clock ? clock() : (Date.now() - start.current) / 1000;
      if (v !== null) setSec(v);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [clock, still, moveId, side]);

  if (!move || frames.length === 0) return null;
  const p: Pose = still ? frames[frames.length - 1] : poseAt(frames, move.motion, sec);
  const body = color;
  const far = '#9FC9BB';

  return (
    <Svg width={size} height={size * 1.1} viewBox="0 0 100 110" accessible accessibilityRole="image" accessibilityLabel={`${move.name}${side ? `（${side === 'right' ? '右' : '左'}）` : ''}の動きのイラスト`}>
      {move.posture === 'sit' ? (
        <G>
          <Rect x={33} y={22} width={34} height={42} rx={4} fill="#E3EEEA" />
          <Rect x={30} y={62} width={40} height={6} rx={3} fill="#CFE0D9" />
          <Line x1={34} y1={68} x2={34} y2={104} stroke="#CFE0D9" strokeWidth={3} />
          <Line x1={66} y1={68} x2={66} y2={104} stroke="#CFE0D9" strokeWidth={3} />
        </G>
      ) : null}
      <Line x1={10} y1={105} x2={90} y2={105} stroke="#CFE0D9" strokeWidth={2} strokeLinecap="round" />
      {/* 脚 */}
      <Limb a={p.hiL} b={p.knL} w={5} c={far} />
      <Limb a={p.knL} b={p.ftL} w={5} c={far} />
      <Limb a={p.hiR} b={p.knR} w={5} c={far} />
      <Limb a={p.knR} b={p.ftR} w={5} c={far} />
      <Limb a={p.hiL} b={p.hiR} w={6} c={body} />
      {/* 胴 */}
      <Limb a={p.neck} b={p.hip} w={7} c={body} />
      <Limb a={p.shL} b={p.shR} w={6} c={body} />
      {/* 腕 */}
      <Limb a={p.shL} b={p.elL} w={5} c={body} />
      <Limb a={p.elL} b={p.haL} w={5} c={body} />
      <Limb a={p.shR} b={p.elR} w={5} c={body} />
      <Limb a={p.elR} b={p.haR} w={5} c={body} />
      <Circle cx={p.head[0]} cy={p.head[1]} r={8} fill={body} />
    </Svg>
  );
}
