import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

const ACircle = Animated.createAnimatedComponent(Circle);

export type OrbTheme = { glow: string; core: string; ring: string };

/**
 * 呼吸・目の休憩の光の玉。大きさ・まわりのメーター・漂う光の粒は UI スレッドで動かす。
 * scale: 0〜1（玉の大きさ） / progress: 0〜1（このステップの進み）
 */
export function GuideOrb({ size, scale, progress, theme, children }: { size: number; scale: SharedValue<number>; progress: SharedValue<number>; theme: OrbTheme; children?: React.ReactNode }) {
  const r = size / 2;
  const ringR = r - 6;
  const circ = 2 * Math.PI * ringR;
  const spin = useSharedValue(0);
  const shimmer = useSharedValue(0);

  useEffect(() => {
    spin.value = withRepeat(withTiming(1, { duration: 48000, easing: Easing.linear }), -1, false);
    shimmer.value = withRepeat(withTiming(1, { duration: 3600, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => {
      cancelAnimation(spin);
      cancelAnimation(shimmer);
    };
  }, [spin, shimmer]);

  const orb = useAnimatedStyle(() => ({ transform: [{ scale: 0.32 + 0.62 * scale.value }] }));
  const halo = useAnimatedStyle(() => ({
    opacity: 0.35 + 0.35 * scale.value + 0.12 * shimmer.value,
    transform: [{ scale: 0.55 + 0.5 * scale.value + 0.03 * shimmer.value }],
  }));
  const dust = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value * 360}deg` }] }));
  const ring = useAnimatedProps(() => ({ strokeDashoffset: circ * (1 - Math.min(1, Math.max(0, progress.value))) }));

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* 外側のにじむ光 */}
      <Animated.View style={[{ position: 'absolute', width: size, height: size }, halo]}>
        <Svg width={size} height={size}>
          <Defs>
            <RadialGradient id="halo" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={theme.glow} stopOpacity={0.55} />
              <Stop offset="55%" stopColor={theme.glow} stopOpacity={0.16} />
              <Stop offset="100%" stopColor={theme.glow} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={r} cy={r} r={r} fill="url(#halo)" />
        </Svg>
      </Animated.View>
      {/* ゆっくり回る光の粒 */}
      <Animated.View style={[{ position: 'absolute', width: size, height: size }, dust]} pointerEvents="none">
        <Svg width={size} height={size}>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
            const a = (i / 8) * Math.PI * 2 + (i % 3) * 0.4;
            const d = r * (0.62 + ((i * 37) % 30) / 100);
            return <Circle key={i} cx={r + Math.cos(a) * d} cy={r + Math.sin(a) * d} r={i % 3 === 0 ? 1.8 : 1.2} fill="#FFFFFF" opacity={0.18 + (i % 4) * 0.06} />;
          })}
        </Svg>
      </Animated.View>
      {/* 光の玉 */}
      <Animated.View style={[{ position: 'absolute', width: size * 0.78, height: size * 0.78 }, orb]}>
        <Svg width={size * 0.78} height={size * 0.78}>
          <Defs>
            <RadialGradient id="core" cx="45%" cy="40%" r="60%">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.55} />
              <Stop offset="35%" stopColor={theme.core} stopOpacity={0.85} />
              <Stop offset="100%" stopColor={theme.core} stopOpacity={0.35} />
            </RadialGradient>
          </Defs>
          <Circle cx={size * 0.39} cy={size * 0.39} r={size * 0.39} fill="url(#core)" />
        </Svg>
      </Animated.View>
      {/* ステップの進みのメーター */}
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={r} cy={r} r={ringR} stroke="#FFFFFF" strokeOpacity={0.08} strokeWidth={2} fill="none" />
        <ACircle cx={r} cy={r} r={ringR} stroke={theme.ring} strokeOpacity={0.75} strokeWidth={2} strokeLinecap="round" fill="none" strokeDasharray={`${circ} ${circ}`} animatedProps={ring} />
      </Svg>
      {children}
    </View>
  );
}
