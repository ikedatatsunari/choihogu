import { createAudioPlayer, type AudioPlayer } from 'expo-audio';

const SOURCES = {
  start: require('../../assets/sounds/start.wav'),
  end: require('../../assets/sounds/end.wav'),
  up: require('../../assets/sounds/up.wav'),
  down: require('../../assets/sounds/down.wav'),
};

export type Sfx = keyof typeof SOURCES;

let players: Partial<Record<Sfx, AudioPlayer>> = {};
let enabled = true;

/** 設定の「効果音の合図」 */
export function setSfxEnabled(v: boolean) {
  enabled = v;
}

function player(name: Sfx): AudioPlayer | undefined {
  try {
    if (!players[name]) {
      const p = createAudioPlayer(SOURCES[name]);
      p.volume = 0.6;
      players[name] = p;
    }
    return players[name];
  } catch {
    return undefined;
  }
}

/** 先に読み込んでおき、最初の合図が遅れないようにする */
export function preloadSfx() {
  (Object.keys(SOURCES) as Sfx[]).forEach(player);
}

/** 柔らかい合図の音を鳴らす（読み上げとは重ねて鳴る） */
export function chime(name: Sfx) {
  if (!enabled) return;
  const p = player(name);
  if (!p) return;
  try {
    p.seekTo(0).catch(() => {});
    p.play();
  } catch {
    // 再生できない環境では鳴らさない
  }
}

export function releaseSfx() {
  for (const p of Object.values(players)) {
    try {
      p?.remove();
    } catch {
      // noop
    }
  }
  players = {};
}
