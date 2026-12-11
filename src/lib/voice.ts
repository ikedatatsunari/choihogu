import { setAudioModeAsync } from 'expo-audio';
import * as Speech from 'expo-speech';
import { AppState } from 'react-native';

import { pickBestVoice, qualityLabel, voiceScore, type VoiceLike } from './voice-pick';

let prepared = false;
let best: VoiceLike | undefined;
let loading: Promise<VoiceLike | undefined> | null = null;

/** 端末に入っている日本語の声から、いちばん自然なものを選ぶ（設定で声を追加したら選び直す） */
export function refreshBestVoice(): Promise<VoiceLike | undefined> {
  loading = Speech.getAvailableVoicesAsync()
    .then((list) => (best = pickBestVoice(list)))
    .catch(() => undefined);
  return loading;
}

AppState.addEventListener('change', (st) => {
  if (st === 'active') refreshBestVoice();
});

/** マナーモードでも読み上げが聞こえ、音楽は小さくなるだけにする */
async function prepare() {
  if (!loading) refreshBestVoice();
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
];

/** 読み上げ用に、聞き取りやすい形へ整える */
export function forSpeech(text: string): string {
  let t = text.replace(/OK/g, '大丈夫');
  for (const [k, v] of READINGS) t = t.replaceAll(k, v);
  return t;
}

export function say(text: string, rate = 1, voice?: string) {
  prepare().finally(() => {
    Speech.stop()
      .catch(() => {})
      .finally(() => Speech.speak(forSpeech(text), { language: 'ja-JP', rate, voice: voice ?? best?.identifier }));
  });
}

export function hush() {
  Speech.stop().catch(() => {});
}

/** いま使っている声の名前と品質（設定画面の表示用） */
export async function currentVoice(): Promise<{ name: string; quality: string } | null> {
  const v = await refreshBestVoice();
  return v ? { name: v.name, quality: qualityLabel(v) } : null;
}

export type VoiceOption = { id: string; name: string };

/** 端末に入っている日本語の声（自然な順） */
export async function japaneseVoices(): Promise<VoiceOption[]> {
  try {
    const list = await Speech.getAvailableVoicesAsync();
    return list
      .filter((v) => voiceScore(v) > 0)
      .sort((a, b) => voiceScore(b) - voiceScore(a))
      .map((v) => ({ id: v.identifier, name: `${v.name}${voiceScore(v) >= 2 ? '（' + qualityLabel(v) + '）' : ''}` }));
  } catch {
    return [];
  }
}
