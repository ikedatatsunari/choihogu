/**
 * AirPods の頭の傾きから「うつむき姿勢が続いている」を見つける。
 * 最初の数秒を「いつもの姿勢」として覚え、そこから一定以上傾いた状態が続いたら知らせる。
 * 体の状態を測ったり記録したりはしない（その場の合図だけ）。
 */
export type PostureState = 'calibrating' | 'ok' | 'tilted' | 'alert';

export type PostureOptions = {
  /** いつもの姿勢から何度傾いたらうつむきとみなすか */
  thresholdDeg: number;
  /** うつむきが何秒続いたら知らせるか */
  holdSec: number;
  /** 一度知らせたら次まで何秒あけるか */
  cooldownSec: number;
  /** いつもの姿勢を覚える秒数 */
  calibrateSec: number;
};

export const DEFAULT_POSTURE: PostureOptions = { thresholdDeg: 15, holdSec: 60, cooldownSec: 600, calibrateSec: 3 };

export function createPostureWatch(opt: PostureOptions = DEFAULT_POSTURE) {
  let startT: number | null = null;
  const calib: number[] = [];
  let baseline: number | null = null;
  let tiltedSince: number | null = null;
  let lastAlert = -Infinity;
  let lastT: number | null = null;
  let lastDev: number | null = null;

  return {
    get baseline() {
      return baseline;
    },
    /** 直前の値が、いつもの姿勢から何度下を向いていたか（上を向いているときは 0、覚えている間は null） */
    get lastDev() {
      return lastDev;
    },
    /** 新しい値を入れて、いまの状態を返す。t はミリ秒 */
    feed(pitch: number, t: number): PostureState {
      if (startT === null) startT = t;
      // しばらく値が来なかった（外した・接続が切れた）ら、続いていた傾きは数え直す
      if (lastT !== null && t - lastT > 5000) tiltedSince = null;
      lastT = t;
      if (baseline === null) {
        calib.push(pitch);
        if (t - startT < opt.calibrateSec * 1000) return 'calibrating';
        baseline = calib.reduce((a, x) => a + x, 0) / calib.length;
      }
      // 下を向いた分だけを数える（AirPods の pitch は下を向くとマイナス）。上を向くのはうつむきではない
      const dev = Math.max(0, baseline - pitch);
      lastDev = dev;
      // 戻ったとみなすのは少し手前から（ちらつき防止）
      if (dev < opt.thresholdDeg - 4) {
        tiltedSince = null;
        return 'ok';
      }
      if (dev < opt.thresholdDeg) return tiltedSince === null ? 'ok' : 'tilted';
      if (tiltedSince === null) tiltedSince = t;
      if (t - tiltedSince >= opt.holdSec * 1000 && t - lastAlert >= opt.cooldownSec * 1000) {
        lastAlert = t;
        tiltedSince = null;
        return 'alert';
      }
      return 'tilted';
    },
    /** いまの姿勢を「いつもの姿勢」として覚え直す */
    recalibrate() {
      startT = null;
      calib.length = 0;
      baseline = null;
      tiltedSince = null;
      lastDev = null;
    },
  };
}

/** 「ひと休み」で見守りを止めておける分数（食事・電話・書きものなど、下を向くとき用） */
export const REST_OPTIONS = [15, 30, 60] as const;

/** ひと休みの残り（分、切り上げ）。終わっていれば 0 */
export function restLeftMin(until: number | null, now: number): number {
  if (until === null || now >= until) return 0;
  return Math.ceil((until - now) / 60000);
}
