import type { VoicePackId } from './types';
import { HIMARI } from './voice-pack-himari';
import { KENZAKI } from './voice-pack-kenzaki';
import { RYUSEI } from './voice-pack-ryusei';
import { TOBARI } from './voice-pack-tobari';
import { ZUNDAMON } from './voice-pack-zundamon';

export type Clips = Record<string, { s: number; ms: number }>;

/** 録音した声（VOICEVOX）。クレジット表記は各キャラクターの規約で必須 */
export const VOICE_PACKS: { id: Exclude<VoicePackId, 'device'>; name: string; desc: string; plus: boolean; credit: string; clips: Clips }[] = [
  { id: 'himari', name: 'ひまり', desc: 'やわらかく落ち着いた声', plus: false, credit: 'VOICEVOX:冥鳴ひまり', clips: HIMARI },
  { id: 'zundamon', name: 'ずんだもん', desc: '元気でかわいい声', plus: true, credit: 'VOICEVOX:ずんだもん', clips: ZUNDAMON },
  { id: 'ryusei', name: '青山龍星', desc: '低く落ち着いた声', plus: true, credit: 'VOICEVOX:青山龍星', clips: RYUSEI },
  { id: 'tobari', name: '夜語トバリ', desc: 'しっとりクールな声', plus: true, credit: 'VOICEVOX:夜語トバリ', clips: TOBARI },
  { id: 'kenzaki', name: '剣崎雌雄', desc: '凛としたクールな声', plus: true, credit: 'VOICEVOX:剣崎雌雄', clips: KENZAKI },
];

export const VOICE_CREDITS = VOICE_PACKS.map((p) => p.credit).join('、');

/** 実際に使う声。Plus の声は Plus でなければひまりに戻す */
export function effectivePack(id: VoicePackId | undefined, plus: boolean): VoicePackId {
  const v = id ?? 'himari';
  if (v === 'device') return v;
  const p = VOICE_PACKS.find((x) => x.id === v);
  if (!p || (p.plus && !plus)) return 'himari';
  return v;
}
