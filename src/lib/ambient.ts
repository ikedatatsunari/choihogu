import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

/** 姿勢キープモードで流す環境音（アプリの外でも見守りを続けるため、音を流し続ける） */
export const AMBIENTS = [
  { id: 'rain', label: '雨', src: require('../../assets/ambient/01-rain.m4a') },
  { id: 'waves', label: '波', src: require('../../assets/ambient/02-waves.m4a') },
  { id: 'brook', label: '小川', src: require('../../assets/ambient/03-brook.m4a') },
  { id: 'wind', label: '風', src: require('../../assets/ambient/04-wind.m4a') },
  { id: 'fire', label: 'たき火', src: require('../../assets/ambient/05-fire.m4a') },
  { id: 'forest', label: '森と小鳥', src: require('../../assets/ambient/06-forest.m4a') },
  { id: 'insects', label: '夜の虫', src: require('../../assets/ambient/07-insects.m4a') },
  { id: 'pink', label: 'やさしいノイズ', src: require('../../assets/ambient/08-pink.m4a') },
  { id: 'brown', label: '低いノイズ', src: require('../../assets/ambient/09-brown.m4a') },
  { id: 'pad', label: 'ゆったり和音', src: require('../../assets/ambient/10-pad.m4a') },
] as const;

export type AmbientId = (typeof AMBIENTS)[number]['id'];

let player: AudioPlayer | null = null;
let playingId: string | null = null;

/** アプリを離れても音を止めない（ほかのアプリの音楽とも重ねられる） */
export async function setBackgroundAudio(on: boolean) {
  try {
    await setAudioModeAsync(
      on
        ? { playsInSilentMode: true, interruptionMode: 'mixWithOthers', shouldPlayInBackground: true }
        : { playsInSilentMode: true, interruptionMode: 'duckOthers', shouldPlayInBackground: false },
    );
  } catch {
    // Web など
  }
}

export function startAmbient(id: AmbientId, volume: number) {
  const a = AMBIENTS.find((x) => x.id === id) ?? AMBIENTS[0];
  if (playingId === a.id && player) {
    setAmbientVolume(volume);
    return;
  }
  stopAmbient();
  try {
    const p = createAudioPlayer(a.src, { keepAudioSessionActive: true });
    p.loop = true;
    p.volume = volume;
    p.play();
    player = p;
    playingId = a.id;
  } catch {
    player = null;
    playingId = null;
  }
}

export function setAmbientVolume(v: number) {
  try {
    if (player) player.volume = v;
  } catch {
    // noop
  }
}

export function stopAmbient() {
  const p = player;
  player = null;
  playingId = null;
  if (!p) return;
  try {
    p.pause();
    p.remove();
  } catch {
    // noop
  }
}
