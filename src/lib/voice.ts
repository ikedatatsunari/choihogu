import { setAudioModeAsync } from 'expo-audio';
import * as Speech from 'expo-speech';
import { AppState } from 'react-native';

import { displayName, pickBestVoice, voiceScore, type VoiceLike } from './voice-pick';

let prepared = false;
let voices: VoiceLike[] = [];
let best: VoiceLike | undefined;
let preferred: string | undefined;
let loading: Promise<VoiceLike[]> | null = null;

/** 端末に入っている声を読み直す（設定アプリで声を追加して戻ってきたときも） */
export function refreshVoices(): Promise<VoiceLike[]> {
  loading = Speech.getAvailableVoicesAsync()
    .then((list) => {
      voices = list.filter((v) => voiceScore(v) > 0);
      best = pickBestVoice(voices);
      return voices;
    })
    .catch(() => voices);
  return loading;
}

AppState.addEventListener('change', (st) => {
  if (st === 'active') refreshVoices();
});

/** 設定で選んだ声（undefined なら自動） */
export function setPreferredVoice(id: string | undefined) {
  preferred = id;
}

/** 実際に使う声。選んだ声が端末から消えていたら自動に戻す */
function activeVoice(override?: string): string | undefined {
  const id = override ?? preferred;
  if (id && (voices.length === 0 || voices.some((v) => v.identifier === id))) return id;
  return best?.identifier;
}

/** マナーモードでも読み上げが聞こえ、音楽は小さくなるだけにする */
async function prepare() {
  if (!loading) refreshVoices();
  await loading;
  if (prepared) return;
  prepared = true;
  try {
    await setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers', shouldPlayInBackground: false });
  } catch {
    // Web など未対応環境
  }
}

/** 合成音声が読み間違えやすい語 */
const READINGS: [string, string][] = [
  ['腰幅', 'こしはば'],
  ['上体', 'じょうたい'],
  ['脇腹', 'わきばら'],
  ['背すじ', 'せすじ'],
  ['一歩', 'いっぽ'],
  ['手前', 'てまえ'],
  ['開きます', 'ひらきます'],
  ['開いて', 'ひらいて'],
  ['開く', 'ひらく'],
  ['床', 'ゆか'],
  ['上げ下げ', 'あげさげ'],
  ['反対回り', 'はんたいまわり'],
  ['膝', 'ひざ'],
  ['股関節', 'こかんせつ'],
  ['覆います', 'おおいます'],
  ['お尻', 'おしり'],
  ['太もも', 'ふともも'],
  ['背もたれ', 'せもたれ'],
  ['肩甲骨', 'けんこうこつ'],
  ['足首', 'あしくび'],
  ['数回', 'すうかい'],
  ['1分', 'いっぷん'],
];

/** 読み上げ用に、聞き取りやすい形へ整える */
export function forSpeech(text: string): string {
  let t = text.replace(/OK/g, '大丈夫');
  for (const [k, v] of READINGS) t = t.replaceAll(k, v);
  return t;
}

let token = 0;
let speaking = false;
let idleSince = 0;

/** いま読み上げ中か（読み上げ準備中も含む） */
export function isSpeaking(): boolean {
  return speaking;
}

/** 読み上げが終わってからの経過ミリ秒（読み上げ中は 0） */
export function idleMs(): number {
  return speaking ? 0 : Date.now() - idleSince;
}

/** voice を渡すとその声で（設定画面の試し聞き用）。省略時は設定の声→自動 */
export function say(text: string, rate = 1, voice?: string) {
  const my = ++token;
  speaking = true;
  const end = () => {
    if (my !== token) return;
    speaking = false;
    idleSince = Date.now();
  };
  prepare().finally(() => {
    if (my !== token) return;
    Speech.stop()
      .catch(() => {})
      .finally(() => {
        if (my !== token) return;
        Speech.speak(forSpeech(text), { language: 'ja-JP', rate, voice: activeVoice(voice), onDone: end, onStopped: end, onError: end });
      });
  });
  // 読み上げが終わった合図が来ない環境のための保険
  setTimeout(end, 4000 + (text.length / (5 * rate)) * 1000);
}

let voiceOwner = 0;

/** 画面が読み上げを使い始めるときに呼ぶ。返す番号は hush に渡す */
export function claimVoice(): number {
  return ++voiceOwner;
}

/** 読み上げを止める。番号を渡したときは、そのあとに別の画面が使い始めていれば何もしない */
export function hush(id?: number) {
  if (id !== undefined && id !== voiceOwner) return;
  token++;
  speaking = false;
  idleSince = Date.now();
  Speech.stop().catch(() => {});
}

export type VoiceOption = { id: string; name: string };

/** 端末に入っている日本語の声（自然な順） */
export async function japaneseVoices(): Promise<{ list: VoiceOption[]; autoName: string | null }> {
  const list = await refreshVoices();
  return {
    list: [...list].sort((a, b) => voiceScore(b) - voiceScore(a) || a.name.localeCompare(b.name)).map((v) => ({ id: v.identifier, name: displayName(v) })),
    autoName: best ? displayName(best) : null,
  };
}
