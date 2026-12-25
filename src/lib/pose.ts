// 人物イラストの関節座標（viewBox 0 0 100 110、正面向き）。L/R は画面上の左右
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

function wrap(a: number): number {
  'worklet';
  if (a > Math.PI) return a - Math.PI * 2;
  if (a < -Math.PI) return a + Math.PI * 2;
  return a;
}

const ARMS: [Joint, Joint, Joint][] = [
  ['shL', 'elL', 'haL'],
  ['shR', 'elR', 'haR'],
];

/**
 * 2つのポーズのあいだ。腕は、まっすぐ結ぶと顔や胴の前を横切るので、
 * 上腕は肩を中心に回し（近いほうの向きへ）、前腕はひじの曲がり具合を少しずつ変える。
 * こうすると途中で腕が折りたたまれず、横から上へ自然に回る
 */
export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  'worklet';
  const out = {} as Record<Joint, Pt>;
  for (const k of Object.keys(a) as Joint[]) {
    out[k] = [a[k][0] + (b[k][0] - a[k][0]) * t, a[k][1] + (b[k][1] - a[k][1]) * t];
  }
  for (const [sh, el, ha] of ARMS) {
    const ang = (p: Pose, from: Joint, to: Joint) => Math.atan2(p[to][1] - p[from][1], p[to][0] - p[from][0]);
    const len = (p: Pose, from: Joint, to: Joint) => Math.hypot(p[to][0] - p[from][0], p[to][1] - p[from][1]);
    const ua = ang(a, sh, el);
    const upper = ua + wrap(ang(b, sh, el) - ua) * t;
    const ru = len(a, sh, el) + (len(b, sh, el) - len(a, sh, el)) * t;
    out[el] = [out[sh][0] + ru * Math.cos(upper), out[sh][1] + ru * Math.sin(upper)];
    const bendA = wrap(ang(a, el, ha) - ua);
    const bendB = wrap(ang(b, el, ha) - ang(b, sh, el));
    const fore = upper + bendA + wrap(bendB - bendA) * t;
    const rf = len(a, el, ha) + (len(b, el, ha) - len(a, el, ha)) * t;
    out[ha] = [out[el][0] + rf * Math.cos(fore), out[el][1] + rf * Math.sin(fore)];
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
/**
 * くり返す動きで、いまどのコマからどのコマへ移っているか（純粋関数）。
 * segs は1コマぶんの秒数（足りなければくり返して使う）。例：[4, 6] = 4秒で吸って6秒で吐く
 */
export function loopPos(sec: number, n: number, segs: number[] = [2]): { beat: number; i: number; f: number; d: number } {
  'worklet';
  const L = segs.length || 1;
  const dur = (j: number) => segs[j % L] || 2;
  let cycle = 0;
  for (let j = 0; j < n; j++) cycle += dur(j);
  const c = Math.floor(sec / cycle);
  let t = sec - c * cycle;
  let j = 0;
  while (j < n - 1 && t >= dur(j)) {
    t -= dur(j);
    j++;
  }
  const d = dur(j);
  return { beat: c * n + j, i: j, f: Math.min(1, t / d), d };
}

/** 腕を体のどの前後に描くか。front=胴の前・顔の後ろ（ふつう）、back=胴の後ろ（背中で手を組むなど）、over=顔の前（顔に手を当てるなど） */
export type ArmLayer = 'front' | 'back' | 'over';

/**
 * 経過秒で、どのコマからどのコマへ、どこまで移ったか（純粋関数。poseAt と layerAt が使う）。
 * breath は hold で最後のコマにとどまっている間の小さな揺れ（0〜1）
 */
function framePos(n: number, motion: 'hold' | 'loop', sec: number, segs: number[], glide: boolean): { a: number; b: number; k: number; breath: number } {
  'worklet';
  if (n === 1) return { a: 0, b: 0, k: 0, breath: 0 };
  if (motion === 'hold') {
    // 最初の2秒で、コマを順に通って最後のコマへ（3コマ以上なら途中のコマを経由する）
    const into = Math.min(sec / 2, 1);
    const breath = into < 1 ? 0 : (1 - Math.cos(((sec - 2) / 5) * Math.PI * 2)) / 2;
    const e = ease(into) * (n - 1);
    const a = Math.min(Math.floor(e), n - 2);
    return { a, b: a + 1, k: e - a, breath };
  }
  const { i, f, d } = loopPos(sec, n, segs);
  const moveSec = glide ? d : Math.min(d, 2.5);
  return { a: i, b: (i + 1) % n, k: ease(Math.min(1, (f * d) / moveSec)), breath: 0 };
}

/**
 * 経過秒から現在のポーズを求める（純粋関数）。
 * loop: フレームを順に行き来する / hold: 最後のフレームへ移ってとどまり、呼吸ぶんだけ小さく揺れる
 * loop で1コマが長いときは、2.5秒で動いて残りはその姿勢でとどまる（glide なら1コマかけてゆっくり動く）
 */
export function poseAt(frames: Pose[], motion: 'hold' | 'loop', sec: number, segs: number[] = [2], glide = false): Pose {
  'worklet';
  const { a, b, k, breath } = framePos(frames.length, motion, sec, segs, glide);
  const p = lerpPose(frames[a], frames[b], k);
  if (!breath) return p;
  const back = frames.length > 2 ? frames[frames.length - 2] : frames[0];
  // 呼吸の揺れは小さいので、関節をまっすぐ少しだけ戻す（回すと組んだ手が離れる）
  const w = breath * 0.08;
  const out = {} as Record<Joint, Pt>;
  for (const j of Object.keys(p) as Joint[]) out[j] = [p[j][0] + (back[j][0] - p[j][0]) * w, p[j][1] + (back[j][1] - p[j][1]) * w];
  return out;
}

/** 経過秒での腕の前後（移っている途中は、近いほうのコマに合わせる） */
export function layerAt(layers: ArmLayer[], n: number, motion: 'hold' | 'loop', sec: number, segs: number[] = [2], glide = false): ArmLayer {
  'worklet';
  const { a, b, k } = framePos(n, motion, sec, segs, glide);
  return layers[k < 0.5 ? a : b] ?? 'front';
}
