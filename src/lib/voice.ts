import { setAudioModeAsync } from 'expo-audio';
import * as Speech from 'expo-speech';

let prepared = false;

/** マナーモードでも読み上げが聞こえ、音楽は小さくなるだけにする */
async function prepare() {
  if (prepared) return;
  prepared = true;
  try {
    await setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers', shouldPlayInBackground: false });
  } catch {
    // Web など未対応環境
  }
}

export function say(text: string, rate = 1, voice?: string) {
  prepare().finally(() => {
    Speech.stop()
      .catch(() => {})
      .finally(() => Speech.speak(text, { language: 'ja-JP', rate, voice }));
  });
}

export function hush() {
  Speech.stop().catch(() => {});
}

export type VoiceOption = { id: string; name: string };

/** 端末に入っている日本語の声 */
export async function japaneseVoices(): Promise<VoiceOption[]> {
  try {
    const list = await Speech.getAvailableVoicesAsync();
    return list.filter((v) => v.language?.startsWith('ja')).map((v) => ({ id: v.identifier, name: v.name }));
  } catch {
    return [];
  }
}
