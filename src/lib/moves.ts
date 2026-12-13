import { applyDelta, SIT, STAND, type Pose, type PoseDelta } from './pose.ts';
import type { Area } from './types.ts';

export type Move = {
  id: string;
  name: string;
  areas: Area[];
  /** 左右それぞれ行う */
  sided: boolean;
  /** 片側あたり（sided でなければ全体）の秒数 */
  seconds: number;
  posture: 'sit' | 'stand';
  /** 職場でも目立たない動き */
  quiet: boolean;
  motion: 'hold' | 'loop';
  /** 準備中に読み上げる説明。{side} は「右」「左」に置き換わる */
  cue: string;
  /** 途中で読み上げるひとこと */
  mid?: string;
  /** 負担の少ない代わりの動き */
  gentle?: string;
  /** 画面に出す短いポイント */
  tip: string;
  /** 右側（画面では左）を行うときのフレーム */
  frames: PoseDelta[];
  /** くり返す動きのかけ声（up=動き出す拍、down=戻す拍。回す動きは up のみ） */
  beats?: { up: string; down?: string };
};

export const MOVES: Move[] = [
  {
    id: 'breath', name: '深呼吸', areas: ['back', 'shoulder'], sided: false, seconds: 30, posture: 'sit', quiet: true, motion: 'loop', beats: { up: '吸って', down: '吐いて' },
    cue: '背すじを軽く伸ばして、鼻から、ゆっくり吸って。口から、長く吐きましょう。',
    mid: '吐く息は、吸う息より、長めに。', tip: '4秒吸って、6秒かけて吐くくらいのペースで',
    frames: [{}, { shL: [38, 29], shR: [62, 29], elL: [32, 42], elR: [68, 42], head: [50, 15], neck: [50, 26] }],
  },
  {
    id: 'neck-tilt', name: '首を横に倒す', areas: ['neck'], sided: true, seconds: 20, posture: 'sit', quiet: true, motion: 'hold',
    cue: '{side}の耳を、{side}の肩に近づけるように、ゆっくり首を倒します。反対の肩は、下げたままで。',
    mid: '肩の力を抜いて。呼吸は、止めずに。', gentle: 'neck-turn', tip: '反対側の肩をストンと下げると伸びを感じやすい',
    frames: [{}, { head: [42, 19], neck: [48, 27] }],
  },
  {
    id: 'neck-turn', name: '首を左右に向ける', areas: ['neck'], sided: false, seconds: 30, posture: 'sit', quiet: true, motion: 'loop', beats: { up: '横へ', down: '正面' },
    cue: 'あごを引いたまま、ゆっくり、右、正面、左、と顔を向けます。気持ちいい範囲で、大丈夫です。',
    tip: '無理に後ろまで向かず、視線を横に送るくらいで',
    frames: [{}, { head: [45, 16] }, {}, { head: [55, 16] }],
  },
  {
    id: 'neck-nod', name: 'あごを引いてうなずく', areas: ['neck'], sided: false, seconds: 30, posture: 'sit', quiet: true, motion: 'loop', beats: { up: '下を向いて', down: '戻して' },
    cue: '頭を後ろに引くように、あごを引きます。そこから、ゆっくり下を向きます。首の後ろが、伸びるのを感じましょう。',
    gentle: 'neck-turn', tip: '二重あごをつくるイメージ',
    frames: [{}, { head: [50, 22], neck: [50, 28] }],
  },
  {
    id: 'shrug', name: '肩をすくめてストン', areas: ['shoulder', 'neck'], sided: false, seconds: 30, posture: 'sit', quiet: true, motion: 'loop', beats: { up: '上げて', down: 'ストン' },
    cue: '息を吸いながら、両肩を耳に近づけて。吐くと同時に、ストンと力を抜きます。',
    mid: '落とすときは、一気に力を抜いて。', tip: '上げるときは思い切り、落とすときは脱力',
    frames: [{}, { shL: [39, 25], shR: [61, 25], elL: [36, 39], elR: [64, 39], haL: [42, 51], haR: [58, 51] }],
  },
  {
    id: 'shoulder-roll', name: '肩まわし', areas: ['shoulder', 'back'], sided: false, seconds: 30, posture: 'sit', quiet: false, motion: 'loop', beats: { up: '回して' },
    cue: '指先を肩にのせて、ひじで大きな円を描くように、後ろへ回します。',
    mid: '前で、ひじ同士を近づけて。後ろで、胸を開きます。', gentle: 'shrug', tip: '肩甲骨が動くのを意識する',
    frames: [
      { elL: [42, 40], haL: [40, 31], elR: [58, 40], haR: [60, 31] },
      { elL: [36, 20], haL: [39, 30], elR: [64, 20], haR: [61, 30] },
      { elL: [26, 32], haL: [38, 30], elR: [74, 32], haR: [62, 30] },
      { elL: [32, 46], haL: [38, 31], elR: [68, 46], haR: [62, 31] },
    ],
  },
  {
    id: 'chest-open', name: '胸を開く', areas: ['shoulder', 'back'], sided: false, seconds: 30, posture: 'sit', quiet: false, motion: 'loop', beats: { up: '開いて', down: '閉じて' },
    cue: '両手を、頭の後ろで組みます。息を吸いながら、ひじを大きく横に開いて、胸を張ります。吐きながら、閉じます。',
    gentle: 'shrug', tip: '腰を反らせすぎず、胸だけを開く',
    frames: [
      { elL: [44, 22], haL: [47, 12], elR: [56, 22], haR: [53, 12] },
      { elL: [28, 20], haL: [46, 12], elR: [72, 20], haR: [54, 12], head: [50, 15] },
    ],
  },
  {
    id: 'reach-up', name: '両手を上に伸ばす', areas: ['back', 'shoulder'], sided: false, seconds: 20, posture: 'sit', quiet: false, motion: 'hold',
    cue: '両手を組んで、手のひらを天井に向けます。そのまま、頭の上に、ぐうっと伸ばします。',
    mid: '指先から、引っぱられるように。', gentle: 'breath', tip: '肩はすくめず、耳から離す',
    frames: [{}, { elL: [37, 14], haL: [46, 2], elR: [63, 14], haR: [54, 2] }],
  },
  {
    id: 'side-bend', name: '体の横を伸ばす', areas: ['back', 'waist'], sided: true, seconds: 20, posture: 'sit', quiet: false, motion: 'hold',
    cue: '{side}手を上げて、反対側へ、ゆっくり体を倒します。{side}の脇腹が、伸びるのを感じましょう。',
    mid: 'お尻は、椅子から浮かせずに。', gentle: 'reach-up', tip: '前かがみにならず、真横に倒す',
    frames: [
      {},
      { head: [58, 18], neck: [55, 28], shL: [44, 30], shR: [64, 34], elL: [40, 14], haL: [52, 3], elR: [68, 47], haR: [62, 58] },
    ],
  },
  {
    id: 'twist', name: '上体をひねる', areas: ['waist', 'back'], sided: true, seconds: 20, posture: 'sit', quiet: true, motion: 'hold',
    cue: '背すじを伸ばしたまま、おへそを{side}に向けるように、ゆっくり上体をひねります。手は、椅子の背もたれや、太ももに添えて。',
    mid: '息を吐くたびに、少しずつ。', gentle: 'neck-turn', tip: '顔より先におへそから回す',
    frames: [{}, { head: [46, 16], shL: [43, 31], shR: [60, 32], elL: [38, 44], haL: [44, 58], elR: [52, 44], haR: [44, 56] }],
  },
  {
    id: 'cat', name: '背中を丸める', areas: ['back'], sided: false, seconds: 30, posture: 'sit', quiet: true, motion: 'loop', beats: { up: '丸めて', down: '戻して' },
    cue: '両手を前で組んで、腕を伸ばします。おへそを、のぞき込むように、背中を丸めます。戻るときは、胸を張って。',
    tip: '背中に大きなボールを抱えるイメージ',
    frames: [{}, { head: [50, 26], neck: [50, 33], shL: [41, 35], shR: [59, 35], elL: [44, 42], haL: [49, 44], elR: [56, 42], haR: [51, 44] }],
  },
  {
    id: 'wrist', name: '手首と指を伸ばす', areas: ['eyes'], sided: true, seconds: 15, posture: 'sit', quiet: true, motion: 'hold',
    cue: '{side}腕を、前に伸ばして、手のひらを前に向けます。反対の手で、指先を、やさしく手前に引きます。',
    tip: 'キーボードやマウスで固まった手に',
    frames: [{}, { elL: [42, 40], haL: [48, 36], elR: [56, 44], haR: [49, 37] }],
  },
  {
    id: 'eye-rest', name: '目を休める', areas: ['eyes'], sided: false, seconds: 30, posture: 'sit', quiet: true, motion: 'hold',
    cue: '手のひらをこすって、温めます。目を閉じて、そっと手で覆います。暗さと、温かさを感じましょう。',
    mid: '肩の力も抜いて、ゆっくり呼吸します。', tip: '画面から目を離す30秒',
    frames: [{}, { elL: [38, 34], haL: [45, 17], elR: [62, 34], haR: [55, 17] }],
  },
  {
    id: 'figure4', name: 'お尻を伸ばす', areas: ['waist', 'legs'], sided: true, seconds: 20, posture: 'sit', quiet: true, motion: 'hold',
    cue: '{side}足首を、反対の膝の上にのせます。背すじを伸ばしたまま、上体を少し前に倒します。',
    mid: '痛みが出たら、倒すのをやめましょう。', gentle: 'knee-lift', tip: '背中を丸めず、股関節から倒す',
    frames: [{}, { knL: [30, 70], ftL: [55, 76], head: [50, 19], neck: [50, 29], shL: [39, 33], shR: [61, 33] }],
  },
  {
    id: 'knee-lift', name: 'もも上げ', areas: ['legs', 'waist'], sided: false, seconds: 30, posture: 'sit', quiet: true, motion: 'loop', beats: { up: '上げて', down: '下ろして' },
    cue: '椅子に座ったまま、右、左、と交互に、膝を持ち上げます。リズムよく、軽めに。',
    tip: '背もたれに寄りかからずに',
    frames: [{}, { knL: [41, 68], ftL: [41, 88] }, {}, { knR: [59, 68], ftR: [59, 88] }],
  },
  {
    id: 'ankle', name: '足首を回す', areas: ['legs'], sided: true, seconds: 15, posture: 'sit', quiet: true, motion: 'loop', beats: { up: '回して' },
    cue: '{side}足を少し浮かせて、つま先で、ゆっくり大きな円を描きます。',
    tip: '足先がむくみやすい午後に',
    frames: [{ ftL: [41, 94] }, { ftL: [36, 92] }, { ftL: [41, 90] }, { ftL: [46, 92] }],
  },
  {
    id: 'heel-raise', name: 'かかとの上げ下げ', areas: ['legs'], sided: false, seconds: 30, posture: 'sit', quiet: true, motion: 'loop', beats: { up: '上げて', down: '下ろして' },
    cue: '座ったまま、両足のかかとを上げて、ゆっくり下ろします。ふくらはぎを、意識して。',
    tip: '机の下でこっそりできる',
    frames: [{}, { knL: [41, 74], ftL: [41, 95], knR: [59, 74], ftR: [59, 95] }],
  },
  {
    id: 'forward-fold', name: '前に体を倒す', areas: ['back', 'waist'], sided: false, seconds: 20, posture: 'sit', quiet: false, motion: 'hold',
    cue: '足を、腰幅に開きます。息を吐きながら、上体を前に倒して、腕を床のほうへ、だらんと下げます。',
    mid: '首の力も抜いて。起き上がるときは、ゆっくり。', gentle: 'cat', tip: '急に起き上がらない',
    frames: [{}, { head: [50, 44], neck: [50, 37], shL: [39, 38], shR: [61, 38], elL: [37, 61], haL: [40, 86], elR: [63, 61], haR: [60, 86] }],
  },
  {
    id: 'stand-reach', name: '立って背伸び', areas: ['back', 'legs'], sided: false, seconds: 20, posture: 'stand', quiet: false, motion: 'loop', beats: { up: '伸びて', down: '下ろして' },
    cue: '立ち上がって、両手を上に伸ばしながら、かかとを上げて、背伸びします。下ろすときは、ゆっくり。',
    gentle: 'reach-up', tip: 'ふらつく場合は机に手を添えて',
    frames: [{}, { elL: [36, 12], haL: [45, 0], elR: [64, 12], haR: [55, 0], head: [50, 13], neck: [50, 24], shL: [39, 28], shR: [61, 28], hip: [50, 55], hiL: [45, 56], hiR: [55, 56], knL: [44, 75], knR: [56, 75], ftL: [44, 96], ftR: [56, 96] }],
  },
  {
    id: 'hip-circle', name: '腰を回す', areas: ['waist'], sided: false, seconds: 30, posture: 'stand', quiet: false, motion: 'loop', beats: { up: '回して' },
    cue: '立って、両手を腰に当てます。腰で大きな円を描くように、ゆっくり回します。',
    mid: '途中で、反対回りにしても大丈夫です。', gentle: 'twist', tip: '上半身はなるべく動かさない',
    frames: [
      { elL: [32, 48], haL: [42, 58], elR: [68, 48], haR: [58, 58] },
      { elL: [30, 48], haL: [38, 58], elR: [66, 48], haR: [54, 58], hip: [46, 58], hiL: [41, 59], hiR: [51, 59] },
      { elL: [32, 48], haL: [42, 58], elR: [68, 48], haR: [58, 58], hip: [50, 60], hiL: [45, 61], hiR: [55, 61] },
      { elL: [34, 48], haL: [46, 58], elR: [70, 48], haR: [62, 58], hip: [54, 58], hiL: [49, 59], hiR: [59, 59] },
    ],
  },
  {
    id: 'calf-stretch', name: 'ふくらはぎを伸ばす', areas: ['legs'], sided: true, seconds: 20, posture: 'stand', quiet: false, motion: 'hold',
    cue: '机に手をついて、{side}足を、一歩後ろに引きます。かかとを床につけたまま、前の膝を曲げます。',
    gentle: 'heel-raise', tip: '後ろ足のつま先はまっすぐ前へ',
    frames: [{}, { knL: [40, 80], ftL: [36, 102], knR: [58, 76], ftR: [58, 99], elL: [36, 42], haL: [40, 52], elR: [64, 42], haR: [60, 52] }],
  },
];

export const MOVE_MAP = new Map(MOVES.map((m) => [m.id, m]));

export function getMove(id: string): Move | undefined {
  return MOVE_MAP.get(id);
}

export function framesFor(move: Move): Pose[] {
  const base = move.posture === 'stand' ? STAND : SIT;
  return move.frames.map((d) => applyDelta(base, d));
}
