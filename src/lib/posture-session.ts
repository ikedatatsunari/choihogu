import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Haptics from 'expo-haptics';
import { useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';

import { headphoneMotionAuthorization, headphoneMotionAvailable, startHeadphoneMotion } from '../../modules/headphone-motion';
import { setAmbientVolume, setBackgroundAudio, startAmbient, stopAmbient, type AmbientId } from './ambient';
import { ensurePermission, notifyNow } from './notifications';
import { createPostureWatch, DEFAULT_POSTURE, type PostureState } from './posture';
import { MIN_POSTURE_SEC, type PostureLog } from './posture-stats';
import { chime, preloadSfx, releaseSfx } from './sfx';
import { say } from './voice';
import { POSTURE_LINES } from './voice-lines';

/**
 * 姿勢キープの見守り。画面から離れても（ほかの画面・ほかのアプリ）続くよう、画面の外で動かす。
 * 止めるのは「姿勢キープを解除」だけ。
 */
export type PostureSnapshot = {
  running: boolean;
  state: PostureState | null;
  count: number;
  stale: boolean;
  /** 直前の見守りの結果 */
  result: { sec: number; rate: number } | null;
  /** いつもの姿勢から何度ずれているか（画面のメーター用。覚えている間・ひと休み中は null） */
  dev: number | null;
  /** ひと休み（見守りを一時停止）が終わる時刻。休んでいなければ null */
  restUntil: number | null;
};

export type PostureVoice = { voice: boolean; voiceRate: number };
export type PostureSound = AmbientId | 'off';

const KEEP = 'posture';
let snap: PostureSnapshot = { running: false, state: null, count: 0, stale: false, result: null, dev: null, restUntil: null };
const listeners = new Set<() => void>();
const set = (patch: Partial<PostureSnapshot>) => {
  snap = { ...snap, ...patch };
  listeners.forEach((l) => l());
};

export function usePostureSession(): PostureSnapshot {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => snap,
    () => snap,
  );
}

export function fmtHold(sec: number): string {
  return sec < 60 ? `${sec}秒` : `${Math.round(sec / 60)}分`;
}

let offMotion: (() => void) | null = null;
let staleTimer: ReturnType<typeof setInterval> | null = null;
let sfxId: number | null = null;
let sound: PostureSound = 'off';
let volumeNow = 0.4;
let acc: { at: string; sec: number; okSec: number; alerts: number; last: number } | null = null;
let onLog: ((l: PostureLog) => void) | null = null;
let paused = 0;
/** ストレッチや呼吸のガイド中は、頭を動かすので見守りを休む（戻ったら自動で再開） */
export function pausePostureWhile(): () => void {
  paused++;
  return () => {
    paused = Math.max(0, paused - 1);
    if (acc) acc.last = Date.now();
    // ガイドが自分の環境音を止め終わってから、見守りの環境音に戻す
    if (paused === 0 && snap.running && sound !== 'off') {
      const id = sound;
      setTimeout(() => {
        if (!snap.running || sound !== id || paused > 0) return;
        setBackgroundAudio(true);
        startAmbient(id, volumeNow);
      }, 3500);
    }
  };
}
/** 食事や電話などで下を向く間、見守りを止めておく（時間がたつと自動で再開） */
export function restPosture(min: number) {
  if (!snap.running) return;
  set({ restUntil: Date.now() + min * 60000, state: 'ok', dev: null });
}

/** ひと休みを切り上げて見守りに戻る */
export function resumePosture() {
  if (!snap.running || snap.restUntil === null) return;
  if (acc) acc.last = Date.now();
  set({ restUntil: null });
}

let voiceOf: () => PostureVoice = () => ({ voice: true, voiceRate: 1 });

type StartOptions = {
  holdSec: number;
  sound: PostureSound;
  volume: number;
  voice: () => PostureVoice;
  onLog: (l: PostureLog) => void;
};

/** 始めている途中（許可の確認を待っている間）か。続けて押されても2つ目の見守りを作らない */
let starting = false;

/** 始める。うまくいかなければ理由を返す */
export async function startPosture(opt: StartOptions): Promise<string | null> {
  if (starting) return null;
  starting = true;
  try {
    return await begin(opt);
  } finally {
    starting = false;
  }
}

async function begin(opt: StartOptions): Promise<string | null> {
  if (snap.running) stopPosture();
  if (Platform.OS !== 'ios') return 'iPhone のアプリで使えます。';
  if (!headphoneMotionAvailable()) return 'この iPhone では使えません（iOS 14 以降と、対応する AirPods が必要です）。';
  if (headphoneMotionAuthorization() === 2) return '「モーションとフィットネス」へのアクセスがオフになっています。設定アプリから許可してください。';
  await ensurePermission().catch(() => false);

  voiceOf = opt.voice;
  onLog = opt.onLog;
  const w = createPostureWatch({ ...DEFAULT_POSTURE, holdSec: opt.holdSec, cooldownSec: opt.holdSec });
  let lastSample = Date.now();
  let staleNotified = false;
  let n = 0;
  let devAt = 0;
  const off = startHeadphoneMotion(({ pitch, t }) => {
    const now = Date.now();
    lastSample = now;
    if (paused > 0) return;
    // ひと休み中は数えない・知らせない（再開すると、途中のうつむきは数え直しになる）
    if (snap.restUntil !== null && now < snap.restUntil) {
      if (acc) acc.last = now;
      return;
    }
    const next = w.feed(pitch, t);
    // メーターは 1度以上変わったときだけ、0.25秒に1回まで描き直す
    const d = w.lastDev === null ? null : Math.round(w.lastDev);
    if (d !== snap.dev && (d === null || snap.dev === null || (Math.abs(d - snap.dev) >= 1 && now - devAt >= 250))) {
      devAt = now;
      set({ dev: d });
    }
    if (acc) {
      // 値が途切れた間は数えない（最大2秒ぶん）
      const dt = Math.min(2, Math.max(0, (now - acc.last) / 1000));
      acc.last = now;
      if (next !== 'calibrating') {
        acc.sec += dt;
        if (next === 'ok') acc.okSec += dt;
      }
      if (next === 'alert') acc.alerts += 1;
    }
    if (next === 'alert') {
      set({ state: next, count: snap.count + 1 });
      alert(n++, opt.holdSec);
    } else if (next !== snap.state) set({ state: next });
  });
  if (!off) return 'AirPods の動きを読み取れませんでした。AirPods を耳に着けて、iPhone につながっているか確かめてください。';
  offMotion = off;
  sfxId = preloadSfx();
  acc = { at: new Date().toISOString(), sec: 0, okSec: 0, alerts: 0, last: Date.now() };
  set({ running: true, state: 'calibrating', count: 0, stale: false, result: null, dev: null, restUntil: null });

  // 値が届いているか（AirPods を外した・接続が切れた）。アプリの外では2分続いたら一度だけ知らせる
  staleTimer = setInterval(() => {
    // ひと休みが終わったら、合図の音だけ鳴らして見守りに戻る
    if (snap.restUntil !== null && Date.now() >= snap.restUntil) {
      if (acc) acc.last = Date.now();
      set({ restUntil: null });
      chime('up');
    }
    const gap = Date.now() - lastSample;
    if ((gap > 4000) !== snap.stale) set({ stale: gap > 4000 });
    if (gap > 120000 && !staleNotified && snap.restUntil === null && AppState.currentState !== 'active') {
      staleNotified = true;
      notifyNow('AirPods の動きが届いていません', '姿勢キープを続けるには、AirPods を着けてください。タップで開きます', { route: 'posture' });
    }
    if (gap < 4000) staleNotified = false;
  }, 1000);

  await setPostureSound(opt.sound, opt.volume);
  const v = voiceOf();
  if (v.voice) say('姿勢キープをはじめます。いつもの姿勢を、覚えますね。', v.voiceRate);
  return null;
}

function alert(n: number, holdSec: number) {
  const v = voiceOf();
  chime('up');
  if (v.voice) say(POSTURE_LINES[n % POSTURE_LINES.length], v.voiceRate);
  if (AppState.currentState === 'active') {
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
  } else {
    notifyNow('姿勢をチェック', `うつむきが${fmtHold(holdSec)}続いています。顔を上げて、肩の力を抜きましょう`, { route: 'posture' });
  }
}

/** 環境音を変える（見守り中でも）。「流さない」は画面を開いたままの見守りになる */
export async function setPostureSound(next: PostureSound, volume: number) {
  volumeNow = volume;
  if (!snap.running) return;
  if (next === 'off') {
    stopAmbient();
    await setBackgroundAudio(false);
    activateKeepAwakeAsync(KEEP).catch(() => {});
  } else {
    deactivateKeepAwake(KEEP);
    if (sound === 'off') await setBackgroundAudio(true);
    startAmbient(next, volume);
  }
  sound = next;
}

export function setPostureVolume(v: number) {
  volumeNow = v;
  if (snap.running && sound !== 'off') setAmbientVolume(v);
}

export function stopPosture() {
  const a = acc;
  acc = null;
  offMotion?.();
  offMotion = null;
  if (staleTimer) clearInterval(staleTimer);
  staleTimer = null;
  stopAmbient();
  setBackgroundAudio(false);
  deactivateKeepAwake(KEEP);
  if (sfxId !== null) releaseSfx(sfxId);
  sfxId = null;
  sound = 'off';
  let result: PostureSnapshot['result'] = null;
  if (a) {
    onLog?.({ at: a.at, sec: Math.round(a.sec), okSec: Math.round(a.okSec), alerts: a.alerts });
    if (a.sec >= MIN_POSTURE_SEC) result = { sec: a.sec, rate: Math.round((a.okSec / a.sec) * 100) };
  }
  set({ running: false, state: null, stale: false, result, dev: null, restUntil: null });
}
