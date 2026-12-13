import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';

import { Figure } from '@/components/Figure';
import { T } from '@/lib/theme';

const SCENE_W = 300;
const SCENE_H = 230;

/** オフィスの背景（窓・街並み・机・モニター・観葉植物・時計） */
export function OfficeScene({ steam = 0, noSteam }: { steam?: number; noSteam?: boolean }) {
  return (
    <Svg width={SCENE_W} height={SCENE_H} viewBox={`0 0 ${SCENE_W} ${SCENE_H}`}>
      {/* 窓 */}
      <Rect x={20} y={8} width={170} height={110} rx={10} fill="#DDF0F7" />
      <G opacity={0.9}>
        <Rect x={34} y={58} width={22} height={60} fill="#B9DCE6" />
        <Rect x={60} y={40} width={26} height={78} fill="#A8D2DE" />
        <Rect x={90} y={66} width={18} height={52} fill="#B9DCE6" />
        <Rect x={112} y={48} width={30} height={70} fill="#A8D2DE" />
        <Rect x={146} y={72} width={30} height={46} fill="#B9DCE6" />
      </G>
      {[0, 1, 2, 3].map((r) =>
        [0, 1].map((c) => <Rect key={`${r}-${c}`} x={66 + c * 10} y={48 + r * 14} width={5} height={6} rx={1} fill="#FFFFFF" opacity={0.8} />),
      )}
      <Line x1={105} y1={8} x2={105} y2={118} stroke="#FFFFFF" strokeWidth={4} />
      <Line x1={20} y1={62} x2={190} y2={62} stroke="#FFFFFF" strokeWidth={4} />
      <Circle cx={160} cy={30} r={10} fill="#FFE2A8" />
      {/* 時計 */}
      <Circle cx={248} cy={34} r={18} fill="#FFFFFF" stroke="#CFE0D9" strokeWidth={3} />
      <Line x1={248} y1={34} x2={248} y2={23} stroke={T.text} strokeWidth={2.5} strokeLinecap="round" />
      <Line x1={248} y1={34} x2={256} y2={38} stroke={T.text} strokeWidth={2.5} strokeLinecap="round" />
      {/* 床 */}
      <Rect x={0} y={214} width={SCENE_W} height={4} rx={2} fill="#D7E6E0" />
      {/* 机とモニター */}
      <Rect x={178} y={150} width={114} height={8} rx={3} fill="#C9A47E" />
      <Line x1={186} y1={158} x2={186} y2={214} stroke="#C9A47E" strokeWidth={5} />
      <Line x1={284} y1={158} x2={284} y2={214} stroke="#C9A47E" strokeWidth={5} />
      <Rect x={196} y={96} width={70} height={46} rx={6} fill="#2E3D39" />
      <Rect x={201} y={101} width={60} height={36} rx={3} fill={T.accent} opacity={0.85} />
      <Rect x={208} y={109} width={30} height={4} rx={2} fill="#FFFFFF" opacity={0.8} />
      <Rect x={208} y={117} width={42} height={4} rx={2} fill="#FFFFFF" opacity={0.5} />
      <Rect x={208} y={125} width={22} height={4} rx={2} fill="#FFFFFF" opacity={0.5} />
      <Rect x={226} y={142} width={10} height={8} fill="#2E3D39" />
      {/* マグカップと湯気 */}
      <Rect x={270} y={134} width={14} height={16} rx={3} fill="#FFFFFF" stroke="#CFE0D9" strokeWidth={2} />
      {noSteam ? null : <Path d={`M274 ${128 - steam * 6} q3 -5 0 -10`} stroke="#B8CCC6" strokeWidth={2} fill="none" strokeLinecap="round" opacity={0.4 + 0.6 * (1 - steam)} />}
      {noSteam ? null : <Path d={`M280 ${126 - steam * 6} q3 -5 0 -10`} stroke="#B8CCC6" strokeWidth={2} fill="none" strokeLinecap="round" opacity={0.3 + 0.7 * steam} />}
      {/* 観葉植物 */}
      <Path d="M18 214 l6 -34 h24 l6 34 z" fill="#E9C9A6" />
      <Path d="M36 180 C 20 160 14 148 22 136 C 30 150 34 160 36 180" fill="#7CC7B2" />
      <Path d="M36 180 C 40 156 48 146 58 140 C 56 158 48 170 36 180" fill="#5DB79E" />
      <Path d="M36 180 C 32 160 34 140 40 128 C 46 142 42 162 36 180" fill="#4FA88F" />
    </Svg>
  );
}

/** 湯気だけを別レイヤーにして、ネイティブ側で動かす（JSが忙しい起動直後でもかくつかない） */
function Steam({ run }: { run: boolean }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!run) return;
    const a = Animated.loop(Animated.timing(t, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }));
    a.start();
    return () => a.stop();
  }, [run, t]);
  const wisp = (x: number, phase: number) => {
    const v = Animated.modulo(Animated.add(t, phase), 1);
    return (
      <Animated.View
        key={x}
        style={{
          position: 'absolute', left: x - 2, top: 108,
          opacity: v.interpolate({ inputRange: [0, 0.2, 0.8, 1], outputRange: [0, 0.9, 0.5, 0] }),
          transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [6, -6] }) }],
        }}>
        <Svg width={8} height={14} viewBox="0 0 8 14">
          <Path d="M2 13 q3 -5 0 -10" stroke="#B8CCC6" strokeWidth={2} fill="none" strokeLinecap="round" />
        </Svg>
      </Animated.View>
    );
  };
  return <>{[wisp(274, 0), wisp(280, 0.5)]}</>;
}

/** 表示時間（ミリ秒）。タップでいつでも閉じられる */
export const INTRO_MS = 4100;

/**
 * 起動直後の演出：オフィスで背伸びする人と「ちょいほぐ」。
 * 最初の1枚は起動画像（splash-office.png）と同じ絵なので、切り替わりで絵が跳ばない。
 * 動きはアプリの準備が落ち着いてから始める。
 */
export function IntroOverlay({ onEnd, onShown, still, bare }: { onEnd: () => void; onShown?: () => void; still?: boolean; bare?: boolean }) {
  const fade = useRef(new Animated.Value(1)).current;
  // 文字は起動画像に入れず、演出の最初にふわっと出す（端末の字形の違いで跳ばないように）
  const appear = useRef(new Animated.Value(still && !bare ? 1 : 0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  const ended = useRef(false);
  const goAt = useRef<number | null>(null);
  const clock = useCallback(() => (goAt.current === null ? 0 : (Date.now() - goAt.current) / 1000), []);
  const [run, setRun] = useState(false);

  const finish = () => {
    if (ended.current) return;
    ended.current = true;
    Animated.timing(fade, { toValue: 0, duration: 380, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(() => onEnd());
  };

  useEffect(() => {
    if (still) return;
    let end: ReturnType<typeof setTimeout> | undefined;
    const task = setTimeout(() => {
      // 下の画面の描画が終わってから動き出す
      goAt.current = Date.now();
      setRun(true);
      Animated.timing(appear, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
      Animated.sequence([
        Animated.delay(380),
        Animated.timing(pop, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(pop, { toValue: 0, duration: 420, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]).start();
      end = setTimeout(finish, INTRO_MS);
    }, 450);
    return () => {
      clearTimeout(task);
      if (end) clearTimeout(end);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] });

  return (
    <Animated.View
      onLayout={onShown}
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: T.bg, opacity: fade, zIndex: 100 }}>
      <Pressable style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }} onPress={finish} accessibilityLabel="ちょいほぐ 起動画面。タップで閉じる">
        <View nativeID="intro-content" style={{ alignItems: 'center' }}>
          <View style={{ width: SCENE_W, height: SCENE_H }}>
            <OfficeScene noSteam />
            <Steam run={run} />
            <View style={{ position: 'absolute', left: 64, top: 52 }}>
              <Figure moveId="reach-up" size={150} clock={clock} />
            </View>
          </View>
          <Animated.View style={{ alignItems: 'center', opacity: appear, transform: [{ translateY: appear.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>
            <Animated.Text style={{ marginTop: 26, fontSize: 46, fontWeight: '900', color: T.accent, letterSpacing: 2, transform: [{ scale }] }}>ちょいほぐ</Animated.Text>
            <View style={{ marginTop: 6 }}>
              <Text style={{ fontSize: 15, color: T.sub, fontWeight: '700' }}>仕事の合間に、声で1分ほぐす</Text>
            </View>
          </Animated.View>
        </View>
      </Pressable>
    </Animated.View>
  );
}
