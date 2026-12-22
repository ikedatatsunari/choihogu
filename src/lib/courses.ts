import { buildRoutine, type Segment, type SpeechTimer } from './routine.ts';
import type { Area, CourseProgress, Settings } from './types.ts';

export type Course = {
  id: string;
  title: string;
  sub: string;
  days: number;
  areas: Area[];
  /** その日の分数（日数ぶん。足りない分は最後の値） */
  minutes: number[];
};

/** 目的別コース（Plus）。効能はうたわず「ほぐす習慣」として案内する */
export const COURSES: Course[] = [
  {
    id: 'neck-shoulder-7',
    title: '首・肩ほぐし 7日間',
    sub: '画面を見る時間が長い人に。首と肩まわりを毎日少しずつ',
    days: 7,
    areas: ['neck', 'shoulder'],
    minutes: [1, 1, 3, 3, 3, 5, 5],
  },
  {
    id: 'waist-14',
    title: '腰まわり 14日間',
    sub: '座りっぱなしの日に。腰・背中・お尻をゆっくり動かす',
    days: 14,
    areas: ['waist', 'back'],
    minutes: [1, 1, 3, 3, 3, 3, 5, 3, 3, 5, 5, 3, 5, 5],
  },
  {
    id: 'eyes-hands-7',
    title: '目と手の休憩 7日間',
    sub: 'キーボードとマウスが相棒の人に。目・手首・指を休める',
    days: 7,
    areas: ['eyes', 'neck'],
    minutes: [1, 1, 1, 3, 3, 3, 3],
  },
  {
    id: 'desk-habit-21',
    title: 'デスクワーク習慣 21日間',
    sub: '全身をまんべんなく。3週間で「ほぐす」を毎日のくせに',
    days: 21,
    areas: ['neck', 'shoulder', 'back', 'waist', 'legs'],
    minutes: [1, 1, 1, 3, 3, 3, 3, 3, 3, 5, 3, 3, 5, 5, 3, 5, 5, 5, 3, 5, 5],
  },
];

export function getCourse(id: string | undefined): Course | undefined {
  return COURSES.find((c) => c.id === id);
}

export function courseMinutes(c: Course, day: number): number {
  return c.minutes[Math.min(day, c.minutes.length) - 1] ?? 3;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** その日のメニュー。同じコースの同じ日は、いつ開いても同じ動き */
export function courseSegments(c: Course, day: number, s: Settings, speech?: SpeechTimer): Segment[] {
  return buildRoutine({ ...s, areas: c.areas }, courseMinutes(c, day), hash(`${c.id}:${day}`), 'other', true, 2, speech);
}

function ymd(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/** 次にやる日（1始まり）。全部終わっていれば null */
export function nextDay(c: Course, p: CourseProgress): number | null {
  const n = p.done.length + 1;
  return n > c.days ? null : n;
}

/** 今日の分はもう終えたか（1日1回ずつ進む） */
export function doneToday(p: CourseProgress, now: Date): boolean {
  return !!p.lastAt && ymd(new Date(p.lastAt)) === ymd(now);
}

/** 1日分を終えたときの進み方 */
export function completeDay(c: Course, p: CourseProgress, day: number, now: Date): CourseProgress {
  if (p.done.includes(day) || day !== p.done.length + 1 || day > c.days) return p;
  return { ...p, done: [...p.done, day], lastAt: now.toISOString() };
}
