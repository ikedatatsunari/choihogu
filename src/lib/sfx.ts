import { createAudioPlayer, type AudioPlayer } from 'expo-audio';

import type { SfxTheme } from './types';

const THEMES = {
  soft: {
    start: require('../../assets/sounds/start.wav'),
    end: require('../../assets/sounds/end.wav'),
    up: require('../../assets/sounds/up.wav'),
    down: require('../../assets/sounds/down.wav'),
  },
  bell: {
    start: require('../../assets/sounds/bell/start.wav'),
    end: require('../../assets/sounds/bell/end.wav'),
    up: require('../../assets/sounds/bell/up.wav'),
    down: require('../../assets/sounds/bell/down.wav'),
  },
  wood: {
    start: require('../../assets/sounds/wood/start.wav'),
    end: require('../../assets/sounds/wood/end.wav'),
    up: require('../../assets/sounds/wood/up.wav'),
    down: require('../../assets/sounds/wood/down.wav'),
  },
  pop: {
    start: require('../../assets/sounds/pop/start.wav'),
    end: require('../../assets/sounds/pop/end.wav'),
    up: require('../../assets/sounds/pop/up.wav'),
    down: require('../../assets/sounds/pop/down.wav'),
  },
} as const;

export type Sfx = keyof (typeof THEMES)['soft'];
const NAMES: Sfx[] = ['start', 'end', 'up', 'down'];

let players: Partial<Record<Sfx, AudioPlayer>> = {};
let enabled = true;
let theme: SfxTheme = 'soft';
let volume = 0.6;

/** 設定の「効果音の種類」。切り替えたら読み込み直す */
export function setSfxTheme(t: SfxTheme) {
  if (t === theme || !THEMES[t]) return;
  theme = t;
  releaseSfx();
}

/** 設定の「効果音の音量」（0〜1） */
export function setSfxVolume(v: number) {
  volume = Math.max(0, Math.min(1, v));
  for (const p of Object.values(players)) {
    try {
      if (p) p.volume = volume;
    } catch {
      // noop
    }
  }
}

/** 設定の「効果音の合図」 */
export function setSfxEnabled(v: boolean) {
  enabled = v;
}

function player(name: Sfx): AudioPlayer | undefined {
  try {
    if (!players[name]) {
      // 鳴り終わったときに音声セッションを切らない（切ると読み上げが途中で止まる）
      const p = createAudioPlayer(THEMES[theme][name], { keepAudioSessionActive: true });
      p.volume = volume;
      players[name] = p;
    }
    return players[name];
  } catch {
    return undefined;
  }
}

let owner = 0;

/** 先に読み込んでおき、最初の合図が遅れないようにする。返す番号は releaseSfx に渡す */
export function preloadSfx(): number {
  NAMES.forEach(player);
  return ++owner;
}

/** 柔らかい合図の音を鳴らす（読み上げとは重ねて鳴る） */
export function chime(name: Sfx) {
  if (!enabled) return;
  const p = player(name);
  if (!p) return;
  // 合図どうしは重ねない（鳴っている別の合図は止めてから鳴らす）
  for (const [k, other] of Object.entries(players)) {
    if (k === name || !other) continue;
    try {
      if (other.playing) other.pause();
    } catch {
      // noop
    }
  }
  try {
    p.seekTo(0).catch(() => {});
    p.play();
  } catch {
    // 再生できない環境では鳴らさない
  }
}

/**
 * 画面を閉じたら解放（他のアプリの音量を元に戻す）。
 * 番号を渡したときは、そのあとに別の画面が使い始めていれば何もしない
 * （画面の切り替えで、閉じる側の後片付けが新しい画面の音を止めないように）
 */
export function releaseSfx(id?: number) {
  if (id !== undefined && id !== owner) return;
  for (const p of Object.values(players)) {
    try {
      p?.remove();
    } catch {
      // noop
    }
  }
  players = {};
}
