import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Animated, Easing, Modal, Pressable, Text, View, useWindowDimensions } from 'react-native';

import { onIntroDone } from '@/lib/intro-state';
import { T } from '@/lib/theme';

type Rect = { x: number; y: number; w: number; h: number };

/**
 * チュートリアルの案内。画面を暗くして、target だけを光らせる。
 * 光っている場所だけタップでき（onPress を呼ぶ）、ほかは反応しない。
 */
export function Coach({
  target,
  visible,
  title,
  body,
  onPress,
  onSkip,
}: {
  target: React.RefObject<ComponentRef<typeof View> | null>;
  visible: boolean;
  title: string;
  body?: string;
  onPress: () => void;
  onSkip?: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const [rect, setRect] = useState<Rect | null>(null);
  const [introDone, setIntroDone] = useState(false);
  const glow = useRef(new Animated.Value(0)).current;

  useEffect(() => onIntroDone(() => setIntroDone(true)), []);

  // 光らせる場所を測る（レイアウトが落ち着くまで少し待って、何度か測り直す）
  useEffect(() => {
    if (!visible || !introDone) return;
    let alive = true;
    const measure = () =>
      target.current?.measureInWindow((x, y, w, h) => {
        if (alive && w > 0 && h > 0) setRect({ x, y, w, h });
      });
    const ts = [100, 400, 900].map((ms) => setTimeout(measure, ms));
    return () => {
      alive = false;
      ts.forEach(clearTimeout);
    };
  }, [visible, introDone, target, width, height]);

  useEffect(() => {
    if (!rect) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [rect, glow]);

  if (!visible || !introDone || !rect) return null;

  const pad = 8;
  const hole = { x: rect.x - pad, y: rect.y - pad, w: rect.w + pad * 2, h: rect.h + pad * 2 };
  const dim = 'rgba(15, 30, 25, 0.62)';
  const below = hole.y + hole.h + 16 + 150 < height;
  const bubbleTop = below ? hole.y + hole.h + 16 : undefined;
  const bubbleBottom = below ? undefined : height - hole.y + 16;
  const block = (st: object) => <Pressable accessible={false} style={[{ position: 'absolute', backgroundColor: dim }, st]} onPress={() => {}} />;

  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={() => {}}>
      <View style={{ position: 'absolute', left: 0, top: 0, width, height }}>
        {block({ left: 0, top: 0, width, height: Math.max(0, hole.y) })}
        {block({ left: 0, top: hole.y + hole.h, width, height: Math.max(0, height - hole.y - hole.h) })}
        {block({ left: 0, top: hole.y, width: Math.max(0, hole.x), height: hole.h })}
        {block({ left: hole.x + hole.w, top: hole.y, width: Math.max(0, width - hole.x - hole.w), height: hole.h })}
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: hole.x - 4,
            top: hole.y - 4,
            width: hole.w + 8,
            height: hole.h + 8,
            borderRadius: 22,
            borderWidth: 3,
            borderColor: '#FFE9A8',
            shadowColor: '#FFD36B',
            shadowOpacity: 0.9,
            shadowRadius: 14,
            opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }),
            transform: [{ scale: glow.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] }) }],
          }}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={title}
          onPress={onPress}
          style={{ position: 'absolute', left: hole.x, top: hole.y, width: hole.w, height: hole.h, borderRadius: 18 }}
        />
        <View
          style={{
            position: 'absolute',
            left: 20,
            right: 20,
            top: bubbleTop,
            bottom: bubbleBottom,
            backgroundColor: '#fff',
            borderRadius: 18,
            padding: 16,
            gap: 6,
          }}
        >
          <Text style={{ fontSize: 17, fontWeight: '900', color: T.text }}>{title}</Text>
          {body ? <Text style={{ fontSize: 14, lineHeight: 21, color: T.sub }}>{body}</Text> : null}
          {onSkip ? (
            <Pressable onPress={onSkip} hitSlop={8} style={{ alignSelf: 'flex-end', marginTop: 2 }}>
              <Text style={{ fontSize: 13, color: T.sub, textDecorationLine: 'underline' }}>あとで</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

export function CoachBanner({ children }: { children: ReactNode }) {
  return (
    <View style={{ backgroundColor: '#FFF6DA', borderRadius: 14, padding: 12, borderWidth: 1, borderColor: '#FFE3A0' }}>
      <Text style={{ fontSize: 14, lineHeight: 20, color: T.text, fontWeight: '700' }}>{children}</Text>
    </View>
  );
}
