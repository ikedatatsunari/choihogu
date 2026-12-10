export type Area = 'neck' | 'shoulder' | 'back' | 'waist' | 'legs' | 'eyes';

export const AREA_LABEL: Record<Area, string> = {
  neck: '首',
  shoulder: '肩',
  back: '背中',
  waist: '腰まわり',
  legs: '脚',
  eyes: '目・手',
};

export type Settings = {
  onboarded: boolean;
  areas: Area[];
  weeklyGoal: number;
  /** 立つ動きも入れるか */
  allowStanding: boolean;
  /** 職場向け：目立たない動きだけにする */
  quietMode: boolean;
  voice: boolean;
  /** 読み上げ速度（1.0 が標準） */
  voiceRate: number;
  reminders: {
    enabled: boolean;
    /** 0=日曜 … 6=土曜 */
    weekdays: number[];
    startHour: number;
    endHour: number;
    intervalMin: number;
  };
  hiddenMoves: string[];
  /** Plus：読み上げの声（未指定は端末の標準） */
  voiceId?: string;
};

export type CustomRoutine = { id: string; name: string; moveIds: string[] };

export type Session = {
  id: string;
  /** 終了時刻 ISO */
  at: string;
  seconds: number;
  moveIds: string[];
  completed: boolean;
};

export type AppData = {
  version: 1;
  settings: Settings;
  sessions: Session[];
  /** Plus（買い切り）を持っているか。端末内の控え。起動時にストアの購入履歴で確認し直す */
  plus?: boolean;
  customs?: CustomRoutine[];
};

export const DEFAULT_SETTINGS: Settings = {
  onboarded: false,
  areas: ['neck', 'shoulder', 'waist'],
  weeklyGoal: 5,
  allowStanding: true,
  quietMode: false,
  voice: true,
  voiceRate: 1.0,
  reminders: { enabled: true, weekdays: [1, 2, 3, 4, 5], startHour: 10, endHour: 18, intervalMin: 120 },
  hiddenMoves: [],
};
