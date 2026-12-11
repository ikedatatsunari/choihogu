import { AccessoryWidgetBackground, Gauge, HStack, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  background,
  clipShape,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  gaugeStyle,
  lineLimit,
  minimumScaleFactor,
  opacity,
  padding,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

export type HoguWidgetProps = {
  weekCount: number;
  goal: number;
  dots: boolean[];
  message: string;
};

// ウィジェットは独立した環境で動くため、この関数の外の変数・関数は使えない
const HoguWidget = (props: HoguWidgetProps, env: WidgetEnvironment) => {
  'widget';
  const bg = {
    type: 'linearGradient' as const,
    colors: ['#2FB592', '#1E8A70'],
    startPoint: { x: 0, y: 0 },
    endPoint: { x: 1, y: 1 },
  };
  const labels = ['月', '火', '水', '木', '金', '土', '日'];
  const done = props.weekCount >= props.goal;
  const dotsRow = (
    <HStack spacing={4}>
      {labels.map((l, i) => (
        <ZStack key={l} modifiers={[frame({ width: 16, height: 16 }), background(props.dots[i] ? '#FFFFFF' : '#FFFFFF33'), clipShape('circle')]}>
          <Text modifiers={[font({ size: 9, weight: 'bold' }), foregroundStyle(props.dots[i] ? '#1E8A70' : '#FFFFFF')]}>{l}</Text>
        </ZStack>
      ))}
    </HStack>
  );
  const count = (
    <HStack spacing={2} alignment="lastTextBaseline">
      <Text modifiers={[font({ size: 34, weight: 'heavy', design: 'rounded' }), foregroundStyle('#FFFFFF')]}>{`${props.weekCount}`}</Text>
      <Text modifiers={[font({ size: 13, weight: 'semibold' }), foregroundStyle('#FFFFFF'), opacity(0.85)]}>{`/${props.goal}回`}</Text>
    </HStack>
  );
  const startPill = (
    <Text
      modifiers={[
        font({ size: 13, weight: 'bold' }),
        foregroundStyle('#1E8A70'),
        padding({ horizontal: 12, vertical: 6 }),
        background('#FFFFFF'),
        clipShape('capsule'),
      ]}>
      ▶︎ 1分ほぐす
    </Text>
  );

  // ---- ロック画面 ----
  const url = widgetURL('choihogu://play?minutes=1');
  const value = Math.min(props.weekCount, props.goal);
  if (env.widgetFamily === 'accessoryInline') {
    return <Text modifiers={[url]}>{done ? `ほぐし 今週${props.weekCount}回 達成` : `ほぐし 今週${props.weekCount}/${props.goal}回`}</Text>;
  }
  if (env.widgetFamily === 'accessoryCircular') {
    return (
      <ZStack modifiers={[url]}>
        <AccessoryWidgetBackground />
        <Gauge value={value} min={0} max={props.goal} modifiers={[gaugeStyle('circularCapacity')]} currentValueLabel={<Text modifiers={[font({ size: 20, weight: 'heavy', design: 'rounded' })]}>{`${props.weekCount}`}</Text>}>
          <Text modifiers={[font({ size: 9, weight: 'bold' })]}>ほぐし</Text>
        </Gauge>
      </ZStack>
    );
  }
  if (env.widgetFamily === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={3} modifiers={[url]}>
        <HStack spacing={4}>
          <Text modifiers={[font({ size: 13, weight: 'bold' })]}>ちょいほぐ</Text>
          <Spacer />
          <Text modifiers={[font({ size: 13, weight: 'heavy', design: 'rounded' })]}>{`${props.weekCount}/${props.goal}回`}</Text>
        </HStack>
        <Gauge value={value} min={0} max={props.goal} modifiers={[gaugeStyle('linearCapacity')]} />
        <Text modifiers={[font({ size: 12 }), lineLimit(1), minimumScaleFactor(0.8)]}>{done ? '今週の目標を達成！' : 'タップで1分ほぐす'}</Text>
      </VStack>
    );
  }

  if (env.widgetFamily === 'systemMedium') {
    return (
      <HStack spacing={12} modifiers={[containerBackground(bg, 'widget'), widgetURL('choihogu://play?minutes=1')]}>
        <VStack alignment="leading" spacing={4}>
          <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle('#FFFFFF'), opacity(0.9)]}>今週のほぐし</Text>
          {count}
          {dotsRow}
        </VStack>
        <Spacer />
        <VStack alignment="trailing" spacing={10}>
          <Text modifiers={[font({ size: 12 }), foregroundStyle('#FFFFFF'), lineLimit(2), minimumScaleFactor(0.8)]}>
            {done ? '目標達成！' : props.message}
          </Text>
          {startPill}
        </VStack>
      </HStack>
    );
  }

  return (
    <VStack alignment="leading" spacing={4} modifiers={[containerBackground(bg, 'widget'), widgetURL('choihogu://play?minutes=1')]}>
      <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle('#FFFFFF'), opacity(0.9)]}>今週のほぐし</Text>
      {count}
      <Spacer />
      {dotsRow}
      <Text modifiers={[font({ size: 11, weight: 'bold' }), foregroundStyle('#FFFFFF'), padding({ top: 4 })]}>{done ? '目標達成！' : 'タップで1分ほぐす'}</Text>
    </VStack>
  );
};

export default createWidget<HoguWidgetProps>('HoguWidget', HoguWidget, {
  weekCount: 0,
  goal: 5,
  dots: [false, false, false, false, false, false, false],
  message: '1分だけほぐしませんか',
});
