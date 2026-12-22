import { clipSpeech, speechSeconds, type SpeechTimer } from './routine.ts';
import type { VoicePackId } from './types';

export type Clips = Record<string, { s: number; ms: number }>;

/** 録音した声（VOICEVOX）。録音の一覧は使うときに読み込む（起動を軽くするため）。クレジット表記は各キャラクターの規約で必須 */
export const VOICE_PACKS: { id: Exclude<VoicePackId, 'device'>; name: string; desc: string; plus: boolean; credit: string; load: () => Clips }[] = [
  { id: 'himari', name: 'ひまり', desc: 'やわらかく落ち着いた声', plus: false, credit: 'VOICEVOX:冥鳴ひまり', load: () => require('./voice-pack-himari').HIMARI },
  { id: 'tobari', name: '夜語トバリ', desc: 'しっとりクールな声', plus: true, credit: 'VOICEVOX:夜語トバリ', load: () => require('./voice-pack-tobari').TOBARI },
  { id: 'kenzaki', name: '剣崎雌雄', desc: '凛としたクールな声', plus: true, credit: 'VOICEVOX:剣崎雌雄', load: () => require('./voice-pack-kenzaki').KENZAKI },
];

export const VOICE_CREDITS = VOICE_PACKS.map((p) => p.credit).join('、');

/** 実際に使う声。Plus の声は Plus でなければひまりに戻す */
export function effectivePack(id: VoicePackId | undefined, plus: boolean): VoicePackId {
  const v = id ?? 'device';
  if (v === 'device') return v;
  const p = VOICE_PACKS.find((x) => x.id === v);
  if (!p || (p.plus && !plus)) return 'device';
  return v;
}

const cache = new Map<string, Clips>();

export function clipsOf(id: VoicePackId): Clips | undefined {
  const p = VOICE_PACKS.find((x) => x.id === id);
  if (!p) return undefined;
  let c = cache.get(id);
  if (!c) {
    c = p.load();
    cache.set(id, c);
  }
  return c;
}

/** 動きを選ぶときと再生するときに使う、読み上げ時間の数え方。録音した声なら録音の長さで数える */
export function speechTimerFor(id: VoicePackId | undefined, plus: boolean): SpeechTimer {
  const pack = effectivePack(id, plus);
  let t = timers.get(pack);
  if (!t) {
    const clips = clipsOf(pack);
    t = clips ? clipSpeech(clips) : speechSeconds;
    timers.set(pack, t);
  }
  return t;
}

/** 声ごとに一度だけ作って使い回す（ホームを表示するたびに作り直さない） */
const timers = new Map<VoicePackId, SpeechTimer>();
