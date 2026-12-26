import { useIsFocused } from 'expo-router';
import { NavigationContext } from 'expo-router/react-navigation';
import { use } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { MoveVideo, type MoveVideoProps } from '@/components/MoveVideo';
import { MOVE_MEDIA } from '@/lib/move-media';
import { getMove } from '@/lib/moves';
import type { Side } from '@/lib/routine';
import { T } from '@/lib/theme';

type Props = {
  moveId: string;
  side?: Side;
  /** 横幅。高さは 1.1 倍 */
  size?: number;
  /** 止めておく（一時停止・演出の開始前） */
  paused?: boolean;
  /** 値が変わったら動きを最初からにする（準備→実施の切り替えなど） */
  resetKey?: number | string;
  /** 動かさず、動きのいちばん大きいところの絵だけを出す */
  still?: boolean;
};

/** 画面の中に置いた動画。別の画面が上に開いているあいだは止め、戻ったら続きから流す */
function ScreenVideo({ paused, ...rest }: MoveVideoProps) {
  const shown = useIsFocused();
  return <MoveVideo {...rest} paused={paused || !shown} />;
}

/**
 * 動きを見せる人物。scripts/figure3d で作った動画と絵を出す（自作。素材は docs/ASSET-LICENSES.md）。
 * 動画は右側の動きで作ってあり、左側は左右を返す。
 * 端末の「視差効果を減らす」がオンのときは動かさない。
 */
export function Figure({ moveId, side = null, size = 220, paused = false, resetKey = '', still = false }: Props) {
  const calm = useReducedMotion();
  // 起動時の演出は画面の外（_layout）に置いてあり、そこでは useIsFocused が使えない
  const Video = use(NavigationContext) ? ScreenVideo : MoveVideo;
  const move = getMove(moveId);
  const media = MOVE_MEDIA[moveId];
  if (!move || !media) return null;
  const moving = !still && !calm;
  const picture = moving ? media.start : size <= 80 ? media.small : media.full;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${move.name}${side ? `（${side === 'right' ? '右' : '左'}）` : ''}の動きのイラスト`}
      style={{
        width: size,
        height: size * 1.1,
        borderRadius: size * 0.08,
        overflow: 'hidden',
        backgroundColor: T.bg,
        transform: [{ scaleX: side === 'left' ? -1 : 1 }],
      }}>
      {/* 動画が出るまでの絵。動画の最初のコマと同じ */}
      <Image source={picture} style={[StyleSheet.absoluteFill, { width: size, height: size * 1.1 }]} fadeDuration={0} />
      {moving ? <Video key={moveId} clip={media.clip} loopFrom={media.loopFrom} paused={paused} resetKey={`${resetKey}-${side}`} /> : null}
    </View>
  );
}
