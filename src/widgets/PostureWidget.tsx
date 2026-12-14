import { AccessoryWidgetBackground, Gauge, HStack, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import { containerBackground, font, foregroundStyle, gaugeStyle, lineLimit, minimumScaleFactor, opacity, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

export type PostureWidgetProps = {
  plus: boolean;
  /** 今日のキープ率（記録がなければ -1） */
  todayRate: number;
  todayMin: number;
  /** 直近7日のキープ率（記録がなければ -1） */
  weekRate: number;
};

// ウィジェットは独立した環境で動くため、この関数の外の変数・関数は使えない
const PostureWidget = (props: PostureWidgetProps, env: WidgetEnvironment) => {
  'widget';
  const bg = {
    type: 'linearGradient' as const,
    colors: ['#2B3038', '#454C57'],
    startPoint: { x: 0, y: 0 },
    endPoint: { x: 1, y: 1 },
  };
  const url = widgetURL('choihogu://posture');
  const has = props.todayRate >= 0;
  const rateText = has ? `${props.todayRate}%` : '–';
  const weekText = props.weekRate >= 0 ? `7日 ${props.weekRate}%` : '7日 –';

  if (env.widgetFamily === 'accessoryInline') {
    return <Text modifiers={[url]}>{props.plus ? `姿勢キープ 今日${rateText}` : '姿勢キープ（Plus）'}</Text>;
  }
  if (env.widgetFamily === 'accessoryCircular') {
    return (
      <ZStack modifiers={[url]}>
        <AccessoryWidgetBackground />
        <Gauge
          value={has ? props.todayRate : 0}
          min={0}
          max={100}
          modifiers={[gaugeStyle('circularCapacity')]}
          currentValueLabel={<Text modifiers={[font({ size: 15, weight: 'heavy', design: 'rounded' })]}>{has ? `${props.todayRate}` : '–'}</Text>}>
          <Text modifiers={[font({ size: 9, weight: 'bold' })]}>姿勢</Text>
        </Gauge>
      </ZStack>
    );
  }
  if (env.widgetFamily === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={3} modifiers={[url]}>
        <HStack spacing={4}>
          <Text modifiers={[font({ size: 13, weight: 'bold' })]}>姿勢キープ</Text>
          <Spacer />
          <Text modifiers={[font({ size: 13, weight: 'heavy', design: 'rounded' })]}>{rateText}</Text>
        </HStack>
        <Gauge value={has ? props.todayRate : 0} min={0} max={100} modifiers={[gaugeStyle('linearCapacity')]} />
        <Text modifiers={[font({ size: 12 }), lineLimit(1), minimumScaleFactor(0.8)]}>{props.plus ? weekText : 'Plus で使えます'}</Text>
      </VStack>
    );
  }

  return (
    <VStack alignment="leading" spacing={4} modifiers={[containerBackground(bg, 'widget'), url]}>
      <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle('#D9DDE3'), opacity(0.9)]}>今日の姿勢キープ</Text>
      <Text modifiers={[font({ size: 34, weight: 'heavy', design: 'rounded' }), foregroundStyle('#FFFFFF')]}>{props.plus ? rateText : '–'}</Text>
      <Spacer />
      <Text modifiers={[font({ size: 11 }), foregroundStyle('#C9CED6'), lineLimit(1), minimumScaleFactor(0.8)]}>
        {props.plus ? (has ? `${props.todayMin}分 見守り・${weekText}` : weekText) : 'Plus で使えます'}
      </Text>
      <Text modifiers={[font({ size: 11, weight: 'bold' }), foregroundStyle('#FFFFFF')]}>タップではじめる</Text>
    </VStack>
  );
};

export default createWidget<PostureWidgetProps>('PostureWidget', PostureWidget, {
  plus: false,
  todayRate: -1,
  todayMin: 0,
  weekRate: -1,
});
