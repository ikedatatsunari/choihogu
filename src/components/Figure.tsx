import { useEffect, useMemo } from 'react';
import Animated, { useAnimatedProps, useDerivedValue, useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';
import Svg, { Ellipse, G, Line, Path, Rect } from 'react-native-svg';

import { FIG, figureShape, shade, type FigureShape } from '@/lib/figure-shape';
import { framesFor, getMove } from '@/lib/moves';
import { mirror, poseAt, type Pose } from '@/lib/pose';
import type { Side } from '@/lib/routine';
import { T } from '@/lib/theme';

const APath = Animated.createAnimatedComponent(Path);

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
  /** シャツの色 */
  color?: string;
};

type Part = keyof FigureShape;

/** 体の1パーツ。形は UI スレッドで毎フレーム計算する（JS が忙しくてもかくつかない） */
function Piece({ shape, part, fill = 'none', stroke, w, opacity }: { shape: SharedValue<FigureShape>; part: Part; fill?: string; stroke?: string; w?: number; opacity?: number }) {
  const props = useAnimatedProps(() => ({ d: shape.value[part] }));
  return (
    <APath
      animatedProps={props}
      fill={fill}
      fillOpacity={opacity}
      stroke={stroke}
      strokeWidth={w}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

/** 椅子（座る動きのときだけ） */
function Chair() {
  return (
    <G>
      <Rect x={32} y={20} width={36} height={44} rx={7} fill="#E1ECE8" />
      <Rect x={29} y={61} width={42} height={7} rx={3.5} fill="#CBDDD6" />
      <Line x1={35} y1={68} x2={35} y2={103} stroke="#CBDDD6" strokeWidth={3} strokeLinecap="round" />
      <Line x1={65} y1={68} x2={65} y2={103} stroke="#CBDDD6" strokeWidth={3} strokeLinecap="round" />
    </G>
  );
}

/**
 * 動きを見せる人物イラスト（自作）。関節の座標は今までの動きのデータをそのまま使い、
 * そこに体の厚み・服・髪・顔をのせて描く。重ね順は scripts/figure-svg.ts と同じ。
 */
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
    run.set(!still && !paused);
  }, [paused, still, run]);
  useEffect(() => {
    if (!still) sec.set(0);
  }, [resetKey, moveId, side, still, sec]);

  useFrameCallback((f) => {
    // React Compiler と合わせるため get/set で読み書きする
    if (run.get()) sec.set(sec.get() + (f.timeSincePreviousFrame ?? 16) / 1000);
  });

  const shape = useDerivedValue(() => {
    if (frames.length === 0) return undefined as unknown as FigureShape;
    return figureShape(poseAt(frames, motion, sec.get(), segs, glide));
  }, [frames, motion, segs, glide]);

  if (!move || frames.length === 0) return null;
  const sleeve = shade(color, 0.9);

  return (
    <Svg
      width={size}
      height={size * 1.1}
      viewBox="0 0 100 110"
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${move.name}${side ? `（${side === 'right' ? '右' : '左'}）` : ''}の動きのイラスト`}>
      {move.posture === 'sit' ? <Chair /> : null}
      <Ellipse cx={50} cy={104.5} rx={24} ry={2.6} fill={FIG.ink} fillOpacity={0.08} />
      {/* 脚（ズボン）と靴 */}
      <Piece shape={shape} part="legs" stroke={FIG.ink} w={11.5} />
      <Piece shape={shape} part="legs" stroke={FIG.pants} w={9} />
      <Piece shape={shape} part="shoes" stroke={FIG.shoes} w={5.5} />
      {/* 胴（シャツ）・首・えり */}
      <Piece shape={shape} part="torso" fill={FIG.ink} stroke={FIG.ink} w={9.5} />
      <Piece shape={shape} part="torso" fill={color} stroke={color} w={7} />
      <Piece shape={shape} part="neck" stroke={FIG.skin} w={5.5} />
      <Piece shape={shape} part="collar" fill={FIG.collar} stroke={FIG.collar} w={1} />
      {/* 腕（そで）と手 */}
      <Piece shape={shape} part="arms" stroke={FIG.ink} w={9.5} />
      <Piece shape={shape} part="arms" stroke={sleeve} w={7} />
      <Piece shape={shape} part="hands" fill={FIG.skin} stroke={FIG.ink} w={1.2} />
      {/* 頭・髪・顔 */}
      <Piece shape={shape} part="head" fill={FIG.skin} stroke={FIG.ink} w={1.2} />
      <Piece shape={shape} part="hair" fill={FIG.hair} stroke={FIG.ink} w={1} />
      <Piece shape={shape} part="blush" fill={FIG.blush} opacity={0.45} />
      <Piece shape={shape} part="eyes" fill={FIG.face} />
      <Piece shape={shape} part="mouth" stroke={FIG.face} w={1} />
    </Svg>
  );
}
