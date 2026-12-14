// 棒人間の関節座標（viewBox 0 0 100 110、正面向き）。L/R は画面上の左右
export type Pt = readonly [number, number];
export type Joint =
  | 'head' | 'neck'
  | 'shL' | 'elL' | 'haL'
  | 'shR' | 'elR' | 'haR'
  | 'hip' | 'hiL' | 'knL' | 'ftL' | 'hiR' | 'knR' | 'ftR';
export type Pose = Record<Joint, Pt>;
export type PoseDelta = Partial<Record<Joint, Pt>>;

export const SIT: Pose = {
  head: [50, 16], neck: [50, 27],
  shL: [39, 31], elL: [35, 45], haL: [42, 57],
  shR: [61, 31], elR: [65, 45], haR: [58, 57],
  hip: [50, 60],
  hiL: [44, 62], knL: [41, 78], ftL: [41, 99],
  hiR: [56, 62], knR: [59, 78], ftR: [59, 99],
};

export const STAND: Pose = {
  ...SIT,
  elL: [36, 44], haL: [34, 57], elR: [64, 44], haR: [66, 57],
  hip: [50, 58],
  hiL: [45, 59], knL: [44, 78], ftL: [44, 99],
  hiR: [55, 59], knR: [56, 78], ftR: [56, 99],
};

const SWAP: Record<Joint, Joint> = {
  head: 'head', neck: 'neck', hip: 'hip',
  shL: 'shR', elL: 'elR', haL: 'haR', shR: 'shL', elR: 'elL', haR: 'haL',
  hiL: 'hiR', knL: 'knR', ftL: 'ftR', hiR: 'hiL', knR: 'knL', ftR: 'ftL',
};

export function applyDelta(base: Pose, d: PoseDelta): Pose {
  return { ...base, ...d } as Pose;
}

/** 左右反転（反対側の動きを作る） */
export function mirror(p: Pose): Pose {
  const out = {} as Record<Joint, Pt>;
  for (const k of Object.keys(p) as Joint[]) {
    const [x, y] = p[k];
    out[SWAP[k]] = [100 - x, y];
  }
  return out;
}

export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  'worklet';
  const out = {} as Record<Joint, Pt>;
  for (const k of Object.keys(a) as Joint[]) {
    out[k] = [a[k][0] + (b[k][0] - a[k][0]) * t, a[k][1] + (b[k][1] - a[k][1]) * t];
  }
  return out;
}

function ease(t: number): number {
  'worklet';
  return 0.5 - Math.cos(Math.PI * t) / 2;
}

/**
 * 経過秒から現在のポーズを求める（純粋関数）。
 * loop: フレームを順に行き来する / hold: 最後のフレームへ移ってとどまり、呼吸ぶんだけ小さく揺れる
 */
export function poseAt(frames: Pose[], motion: 'hold' | 'loop', sec: number, period = 4): Pose {
  'worklet';
  if (frames.length === 1) return frames[0];
  if (motion === 'hold') {
    const into = Math.min(sec / 2, 1);
    const p = lerpPose(frames[0], frames[frames.length - 1], ease(into));
    if (into < 1) return p;
    const breath = (1 - Math.cos(((sec - 2) / 5) * Math.PI * 2)) / 2;
    const back = frames.length > 2 ? frames[frames.length - 2] : frames[0];
    return lerpPose(p, back, breath * 0.08);
  }
  const n = frames.length;
  const seg = period / 2;
  // 0→1→…→n-1→0 の循環（2フレームなら往復）
  const pos = (sec / seg) % n;
  const i = Math.floor(pos);
  return lerpPose(frames[i], frames[(i + 1) % n], ease(pos - i));
}
