import type { PostureLog } from './posture-stats';
export type Area = 'neck' | 'shoulder' | 'back' | 'waist' | 'legs' | 'eyes';

export const AREA_LABEL: Record<Area, string> = {
  neck: '首',
  shoulder: '肩',
  back: '背中',
  waist: '腰まわり',
  legs: '脚',
  eyes: '目・手',
};

/** 声。himari は無料、ほかは Plus。device は端末の読み上げ */
export type VoicePackId = 'himari' | 'tobari' | 'kenzaki' | 'device';

export type SfxTheme = 'soft' | 'bell' | 'wood' | 'pop';

export type Settings = {
  onboarded: boolean;
  areas: Area[];
  weeklyGoal: number;
  /** 立つ動きも入れるか */
  allowStanding: boolean;
  /** 職場向け：目立たない動きだけにする */
  quietMode: boolean;
  voice: boolean;
  /** 声：device=端末の読み上げ（標準、O-ren を優先） himari など=録音した声 */
  voicePack: VoicePackId;
  /** 標準の声を O-ren（端末の声）に変えたあとの設定か */
  voiceDefaultV2?: boolean;
  /** 初回チュートリアル（実際に1つ動く）を終えたか */
  tutorialDone?: boolean;
  /** 初回設定のあとに Plus の無料体験を案内したか */
  trialIntroShown?: boolean;
  /** ほぐし終わりに無料体験カードを最後に出した日時と回数 */
  trialOfferAt?: string;
  trialOfferCount?: number;
  /** 姿勢キープ：うつむきが何分続いたら知らせるか（旧設定） */
  postureHoldMin?: number;
  /** 姿勢キープ：うつむきが何秒続いたら知らせるか（30秒〜30分） */
  postureHoldSec?: number;
  /** 姿勢キープで流す環境音（'off' はこの画面を開いている間だけ見守る） */
  postureSound: string;
  postureVolume: number;
  /** 呼吸・目の休憩などで流す音（Plus のみ変更できる。'off' は流さない） */
  guideSound?: Partial<Record<'breath' | 'eyes' | 'shutdown', string>>;
  /** 読み上げ速度（1.0 が標準） */
  voiceRate: number;
  /** 読み上げの声（未設定なら端末でいちばん自然な声を自動で使う） */
  voiceId?: string;
  /** 動きの始め・上げ下げ・終わりに柔らかい効果音を鳴らす */
  sfx: boolean;
  /** 効果音の種類 */
  sfxTheme: SfxTheme;
  /** 効果音の音量（0〜1） */
  sfxVolume: number;
  /** くり返す動きで「上げて」「吸って」などのかけ声を読み上げる */
  beatVoice: boolean;
  reminders: {
    enabled: boolean;
    /** 0=日曜 … 6=土曜 */
    weekdays: number[];
    /** 開始・終了の時刻（時。9.5 = 9時30分のように分も小数で持つ） */
    startHour: number;
    endHour: number;
    intervalMin: number;
  };
  hiddenMoves: string[];
  /** Plus：気づきリマインダーと終業ルーティンの通知 */
  nudges?: NudgeSettings;
};

export type NudgeKind = 'eyes' | 'jaw' | 'posture';

export type NudgeSettings = {
  enabled: boolean;
  kinds: NudgeKind[];
  /** 何分おきに知らせるか */
  intervalMin: number;
  /** 終業時刻に終業ルーティンを知らせる */
  shutdown: boolean;
};

export const DEFAULT_NUDGES: NudgeSettings = { enabled: false, kinds: ['eyes', 'jaw', 'posture'], intervalMin: 30, shutdown: true };

export type CustomRoutine = { id: string; name: string; moveIds: string[] };
export type SessionKind = 'stretch' | 'breath' | 'eyes' | 'shutdown';

export type Session = {
  id: string;
  /** 省略時は 'stretch'（v1.0.0 の記録との互換のため） */
  kind?: SessionKind;
  /** 終了時刻 ISO */
  at: string;
  seconds: number;
  moveIds: string[];
  completed: boolean;
  /** 週の目標・連続週に数えるか（1.1.3 から記録する。完了した回だけ true）。
   *  ない記録は前の版のもので、そのころは途中までの回も数えていたので数える */
  counts?: boolean;
  /** 終わった後の気分 3=すっきり 2=ふつう 1=いまいち */
  feel?: Feel;
};

export type Feel = 1 | 2 | 3;

/** 集中タイマーの1ブロック（作業→休憩） */
export type FocusBlock = {
  id: string;
  /** 開始時刻 ISO */
  startedAt: string;
  workMin: number;
  breakMin: number;
  /** 途中でやめた時刻 ISO */
  stoppedAt?: string;
};

export type CourseProgress = {
  id: string;
  startedAt: string;
  /** 終えた日（1始まり） */
  done: number[];
  /** 最後に1日分を終えた時刻 */
  lastAt?: string;
};

export type AppData = {
  version: 1;
  settings: Settings;
  sessions: Session[];
  /** Plus（買い切り）を持っているか。端末内の控え。起動時にストアの購入履歴で確認し直す */
  plus?: boolean;
  /** TestFlight の「テスト用：Plus を試す」で有効にした（TestFlight 版のときだけ効く） */
  plusTest?: boolean;
  /** 年額の無料体験をもう使えない（購読したことがある・Apple が対象外と答えた）。わかったときだけ true にする */
  trialUsed?: boolean;
  customs?: CustomRoutine[];
  /** 目的別コース（Plus）の進み具合 */
  course?: CourseProgress;
  /** 集中タイマーの履歴（新しいものが末尾） */
  focus: FocusBlock[];
  /** 姿勢キープモードの記録（新しいものが末尾） */
  posture?: PostureLog[];
};

export const DEFAULT_SETTINGS: Settings = {
  onboarded: false,
  areas: ['neck', 'shoulder', 'waist'],
  weeklyGoal: 5,
  allowStanding: true,
  quietMode: false,
  voice: true,
  voicePack: 'device',
  voiceDefaultV2: true,
  postureHoldSec: 60,
  postureSound: 'rain',
  postureVolume: 0.4,
  voiceRate: 1.0,
  sfx: true,
  sfxTheme: 'soft',
  sfxVolume: 0.6,
  beatVoice: true,
  reminders: { enabled: true, weekdays: [1, 2, 3, 4, 5], startHour: 10, endHour: 18, intervalMin: 120 },
  hiddenMoves: [],
};

/** お知らせの時間帯を、0時からの分で返す */
export function windowMinutes(r: { startHour: number; endHour: number }): [number, number] {
  return [Math.round(r.startHour * 60), Math.round(r.endHour * 60)];
}

/** 9.5 → "9:30" */
export function fmtHour(h: number): string {
  const m = Math.round(h * 60);
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
}
