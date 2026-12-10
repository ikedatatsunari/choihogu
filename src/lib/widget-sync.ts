import HoguWidget, { type HoguWidgetProps } from '../widgets/HoguWidget';
import { encouragement, sessionsInWeek, weekDots } from './stats';
import type { AppData } from './types';

export function widgetPropsFor(data: AppData, on: Date): HoguWidgetProps {
  const weekCount = sessionsInWeek(data.sessions, on).length;
  const goal = data.settings.weeklyGoal;
  return { weekCount, goal, dots: weekDots(data.sessions, on), message: encouragement(weekCount, goal) };
}

/** 今日から8日分、0時に切り替わるタイムライン（週が変わると表示がリセットされる） */
export function syncWidget(data: AppData) {
  const now = new Date();
  const entries = Array.from({ length: 8 }, (_, i) => {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    return { date: i === 0 ? now : day, props: widgetPropsFor(data, day) };
  });
  HoguWidget.updateTimeline(entries);
}
