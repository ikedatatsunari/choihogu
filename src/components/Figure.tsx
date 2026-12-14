import { useEffect, useMemo } from 'react';
import Animated, { useAnimatedProps, useDerivedValue, useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, G, Line, Rect } from 'react-native-svg';

import { framesFor, getMove } from '@/lib/moves';
import { mirror, poseAt, type Joint, type Pose } from '@/lib/pose';
import type { Side } from '@/lib/routine';
import { T } from '@/lib/theme';

const ALine = Animated.createAnimatedComponent(Line);
const ACircle = Animated.createAnimatedComponent(Circle);

type Props = {
  moveId: string;
  side?: Side;
  size?: number;
  /** 止めておく（一時停止・演出の開始前） */
  paused?: boolean;
  /** 値が変わったら動きを最初からにする（準備→実施の切り替えなど） */
  resetKey?: number | string;
  /** 動かさず、動きの最終形だけを描く */
  still?: boolean;
  color?: string;
};

/** 関節の線。位置は UI スレッドで毎フレーム計算する（JS が忙しくてもかくつかない） */
function Limb({ pose, a, b, w, c }: { pose: SharedValue<Pose>; a: Joint; b: Joint; w: number; c: string }) {
  const props = useAnimatedProps(() => {
    const p = pose.value;
    return { x1: p[a][0], y1: p[a][1], x2: p[b][0], y2: p[b][1] };
  });
  return <ALine animatedProps={props} stroke={c} strokeWidth={w} strokeLinecap="round" />;
}

function Head({ pose, c }: { pose: SharedValue<Pose>; c: string }) {
  const props = useAnimatedProps(() => ({ cx: pose.value.head[0], cy: pose.value.head[1] }));
  return <ACircle animatedProps={props} r={8} fill={c} />;
}

export function Figure({ moveId, side = null, size = 220, paused, resetKey, still, color = T.accent }: Props) {
  const move = getMove(moveId);
  const frames = useMemo(() => {
    if (!move) return [] as Pose[];
    const f = framesFor(move);
    return side === 'left' ? f.map(mirror) : f;
  }, [move, side]);
  const motion = move?.motion ?? 'hold';
  const segs = useMemo(() => move?.segs ?? [2], [move]);
  const glide = !!move?.glide;

  const sec = useSharedValue(still ? 99 : 0);
  const run = useSharedValue(!still && !paused);
  useEffect(() => {
    run.value = !still && !paused;
  }, [paused, still, run]);
  useEffect(() => {
    if (!still) sec.value = 0;
  }, [resetKey, moveId, side, still, sec]);

  useFrameCallback((f) => {
    if (run.value) sec.value += (f.timeSincePreviousFrame ?? 16) / 1000;
  });

  const pose = useDerivedValue(() => {
    if (frames.length === 0) return undefined as unknown as Pose;
    return poseAt(frames, motion, sec.value, segs, glide);
  }, [frames, motion, segs, glide]);

  if (!move || frames.length === 0) return null;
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
      <Limb pose={pose} a="hiL" b="knL" w={5} c={far} />
      <Limb pose={pose} a="knL" b="ftL" w={5} c={far} />
      <Limb pose={pose} a="hiR" b="knR" w={5} c={far} />
      <Limb pose={pose} a="knR" b="ftR" w={5} c={far} />
      <Limb pose={pose} a="hiL" b="hiR" w={6} c={body} />
      {/* 胴 */}
      <Limb pose={pose} a="neck" b="hip" w={7} c={body} />
      <Limb pose={pose} a="shL" b="shR" w={6} c={body} />
      {/* 腕 */}
      <Limb pose={pose} a="shL" b="elL" w={5} c={body} />
      <Limb pose={pose} a="elL" b="haL" w={5} c={body} />
      <Limb pose={pose} a="shR" b="elR" w={5} c={body} />
      <Limb pose={pose} a="elR" b="haR" w={5} c={body} />
      <Head pose={pose} c={body} />
    </Svg>
  );
}
