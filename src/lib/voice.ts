import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import { AppState } from 'react-native';

import { forSpeech, splitLines } from './voice-lines';
import type { VoicePackId } from './types';
import { VOICE_PACKS } from './voice-packs';
import { displayName, pickBestVoice, voiceScore, type VoiceLike } from './voice-pick';

export { forSpeech };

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

let modeSet = false;

/** マナーモードでも読み上げが聞こえ、音楽は小さくなるだけにする */
async function prepareAudio() {
  if (modeSet) return;
  modeSet = true;
  try {
    await setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers', shouldPlayInBackground: false });
  } catch {
    // Web など未対応環境
  }
}

/** 端末の読み上げ用：声の一覧も読み込んでおく */
async function prepare() {
  if (!loading) refreshVoices();
  await loading;
  await prepareAudio();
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

let pack: VoicePackId = 'himari';

/** 設定の「声」：録音したひまりの声か、端末の読み上げか */
export function setVoicePack(p: VoicePackId) {
  pack = p;
}

type Clip = { s: number; ms: number };

/** 文をすべて録音でまかなえるときだけ、その録音を返す（一部だけ録音だと声が混ざるので使わない） */
function clipsFor(text: string): Clip[] | null {
  const clips = VOICE_PACKS.find((p) => p.id === pack)?.clips;
  if (!clips) return null;
  const out: Clip[] = [];
  for (const l of splitLines(text)) {
    const c = clips[l];
    if (!c) return null;
    out.push(c);
  }
  return out.length ? out : null;
}

let current: AudioPlayer | null = null;

function stopClip() {
  const p = current;
  current = null;
  if (!p) return;
  try {
    p.pause();
    p.remove();
  } catch {
    // noop
  }
}

/** 録音を順に再生する。my が古くなったら（別の読み上げ・hush）途中でやめる */
function playClips(clips: Clip[], rate: number, my: number, end: () => void) {
  let i = 0;
  const next = () => {
    if (my !== token) return;
    stopClip();
    const c = clips[i++];
    if (!c) return end();
    let p: AudioPlayer;
    try {
      p = createAudioPlayer(c.s, { keepAudioSessionActive: true });
    } catch {
      return end();
    }
    current = p;
    let done = false;
    const fin = () => {
      if (done) return;
      done = true;
      sub.remove();
      // 文と文のあいだに少しだけ間を置く
      setTimeout(next, i < clips.length ? 120 : 0);
    };
    const sub = p.addListener('playbackStatusUpdate', (st) => {
      if (st.didJustFinish) fin();
    });
    // 終わりの合図が来ないときの保険
    setTimeout(fin, c.ms / rate + 1500);
    try {
      if (rate !== 1) p.setPlaybackRate(rate, 'high');
      p.volume = 1;
      p.play();
    } catch {
      fin();
    }
  };
  next();
}

/** voice を渡すとその端末の声で（設定画面の試し聞き用）。省略時は設定の声 */
export function say(text: string, rate = 1, voice?: string) {
  const my = ++token;
  speaking = true;
  const end = () => {
    if (my !== token) return;
    speaking = false;
    idleSince = Date.now();
  };
  const clips = !voice && pack !== 'device' ? clipsFor(text) : null;
  (clips ? prepareAudio() : prepare()).finally(() => {
    if (my !== token) return;
    stopClip();
    Speech.stop()
      .catch(() => {})
      .finally(() => {
        if (my !== token) return;
        if (clips) playClips(clips, rate, my, end);
        else Speech.speak(forSpeech(text), { language: 'ja-JP', rate, voice: activeVoice(voice), onDone: end, onStopped: end, onError: end });
      });
  });
  // 読み上げが終わった合図が来ない環境のための保険
  const est = clips ? clips.reduce((a, c) => a + c.ms / rate + 150, 0) + 3000 : 4000 + (text.length / (5 * rate)) * 1000;
  setTimeout(end, est);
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
  stopClip();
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
