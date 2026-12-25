import { applyDelta, SIT, STAND, type ArmLayer, type Pose, type PoseDelta } from './pose.ts';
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
  /** コマごとの腕の前後（frames と同じ順。省略したコマは front） */
  layers?: ArmLayer[];
  /** くり返す動きのかけ声（up=動き出す拍、down=戻す拍。回す動きは up のみ） */
  beats?: { up: string; down?: string };
  /** Plus 専用の動き */
  plus?: boolean;
  /** くり返す動きの1コマの秒数（既定 [2]）。[4, 6] なら4秒で動いて6秒で戻る */
  segs?: number[];
  /** 1コマかけてゆっくり動き続ける（呼吸など） */
  glide?: boolean;
  /** コマごとのかけ声（着くコマの番号で引く）。あれば毎拍こちらを使う */
  words?: string[];
};

export const MOVES: Move[] = [
  {
    id: 'breath', name: '深呼吸', areas: ['back', 'shoulder'], sided: false, seconds: 30, posture: 'sit', quiet: true, motion: 'loop', segs: [4, 6], glide: true, beats: { up: '吸って', down: '吐いて' },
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
    id: 'neck-nod', name: 'あごを引いてうなずく', areas: ['neck'], sided: false, seconds: 30, posture: 'sit', quiet: true, motion: 'loop', segs: [5], beats: { up: '下を向いて', down: '戻して' },
    cue: '頭を後ろに引くように、あごを引きます。そこから、ゆっくり下を向きます。首の後ろが、伸びるのを感じましょう。',
    gentle: 'neck-turn', tip: '二重あごをつくるイメージ',
    frames: [{}, { head: [50, 22], neck: [50, 28] }],
  },
  {
    id: 'shrug', name: '肩をすくめて落とす', areas: ['shoulder', 'neck'], sided: false, seconds: 30, posture: 'sit', quiet: true, motion: 'loop', beats: { up: '上げて', down: '落として' },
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
      { elL: [33, 21], haL: [39, 30], elR: [67, 21], haR: [61, 30] },
      { elL: [26, 32], haL: [38, 30], elR: [74, 32], haR: [62, 30] },
      { elL: [32, 46], haL: [38, 31], elR: [68, 46], haR: [62, 31] },
    ],
  },
  {
    id: 'chest-open', name: '胸を開く', areas: ['shoulder', 'back'], sided: false, seconds: 30, posture: 'sit', quiet: false, motion: 'loop', segs: [4], beats: { up: '開いて', down: '閉じて' },
    cue: '両手を、頭の後ろで組みます。息を吸いながら、ひじを大きく横に開いて、胸を張ります。吐きながら、閉じます。',
    gentle: 'shrug', tip: '腰を反らせすぎず、胸だけを開く',
    frames: [
      { elL: [35, 20], haL: [47, 12], elR: [65, 20], haR: [53, 12] },
      { elL: [28, 20], haL: [46, 12], elR: [72, 20], haR: [54, 12], head: [50, 15] },
    ],
  },
  {
    id: 'reach-up', name: '両手を上に伸ばす', areas: ['back', 'shoulder'], sided: false, seconds: 20, posture: 'sit', quiet: false, motion: 'hold',
    cue: '両手を組んで、手のひらを天井に向けます。そのまま、頭の上に、ぐうっと伸ばします。',
    mid: '指先から、引っぱられるように。', gentle: 'breath', tip: '肩はすくめず、耳から離す',
    // 腕を上へ伸ばし、頭の上で両手を合わせる
    frames: [{}, { elL: [34.5, 12], haL: [48, 0], elR: [65.5, 12], haR: [52, 0] }],
  },
  {
    id: 'side-bend', name: '体の横を伸ばす', areas: ['back', 'waist'], sided: true, seconds: 20, posture: 'sit', quiet: false, motion: 'hold',
    cue: '{side}手を上げて、体を横へ、ゆっくり倒します。{side}の脇腹が、伸びるのを感じましょう。',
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
    id: 'cat', name: '背中を丸める', areas: ['back'], sided: false, seconds: 30, posture: 'sit', quiet: true, motion: 'loop', segs: [5], beats: { up: '丸めて', down: '戻して' },
    cue: '両手を前で組んで、腕を伸ばします。おへそを、のぞき込むように、背中を丸めます。戻るときは、胸を張って。',
    tip: '背中に大きなボールを抱えるイメージ',
    // 頭は腕にかからない高さまで下げる
    frames: [{}, { head: [50, 23], neck: [50, 33], shL: [39, 35], shR: [61, 35], elL: [44, 42], haL: [49, 44], elR: [56, 42], haR: [51, 44] }],
  },
  {
    id: 'wrist', name: '手首と指を伸ばす', areas: ['eyes'], sided: true, seconds: 15, posture: 'sit', quiet: true, motion: 'hold',
    cue: '{side}腕を、前に伸ばして、手のひらを前に向けます。反対の手で、指先を、やさしく手前に引きます。',
    tip: 'キーボードやマウスの合間に',
    frames: [{}, { elL: [42, 40], haL: [48, 36], elR: [56, 44], haR: [49, 37] }],
  },
  {
    id: 'eye-rest', name: '目を休める', areas: ['eyes'], sided: false, seconds: 30, posture: 'sit', quiet: true, motion: 'hold',
    cue: '手のひらをこすって、温めます。目を閉じて、そっと手で覆います。暗さと、温かさを感じましょう。',
    mid: '肩の力も抜いて、ゆっくり呼吸します。', tip: '画面から目を離す30秒',
    frames: [{}, { elL: [38, 34], haL: [45, 17], elR: [62, 34], haR: [55, 17] }],
    layers: ['front', 'over'],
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
    tip: '座りっぱなしの午後に',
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
    id: 'stand-reach', name: '立って背伸び', areas: ['back', 'legs'], sided: false, seconds: 20, posture: 'stand', quiet: false, motion: 'loop', segs: [4], beats: { up: '伸びて', down: '下ろして' },
    cue: '立ち上がって、両手を上に伸ばしながら、かかとを上げて、背伸びします。下ろすときは、ゆっくり。',
    gentle: 'reach-up', tip: 'ふらつく場合は机に手を添えて',
    // 腕を上へ伸ばし、頭の上で両手を合わせる（手が絵の枠に入るよう、背伸びの浮き上がりは控えめに）
    frames: [{}, { elL: [34, 11], haL: [48, -0.5], elR: [66, 11], haR: [52, -0.5], head: [50, 15], neck: [50, 26], shL: [39, 30], shR: [61, 30], hip: [50, 57], hiL: [45, 58], hiR: [55, 58], knL: [44, 77], knR: [56, 77], ftL: [44, 96], ftR: [56, 96] }],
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
  // ---- ここから Plus 専用の動き ----
  {
    id: 'p-neck-diag', plus: true, name: '首をななめに倒す', areas: ['neck'], sided: true, seconds: 20, posture: 'sit', quiet: true, motion: 'hold',
    cue: '{side}のひざを、のぞき込むように、ゆっくり頭を、ななめ前へ倒します。',
    mid: '首の後ろが、伸びるのを感じましょう。', gentle: 'neck-tilt', tip: '肩が上がらないように、ストンと下げたまま',
    frames: [{}, { head: [45, 22], neck: [49, 28] }],
  },
  {
    id: 'p-neck-roll', plus: true, name: '首をゆっくり回す', areas: ['neck'], sided: false, seconds: 30, posture: 'sit', quiet: true, motion: 'loop', beats: { up: '回して' },
    cue: '肩の力を抜いて、頭で、ゆっくり円を描きます。',
    mid: '途中で、反対回りにしても大丈夫です。', gentle: 'neck-turn', tip: '大きく回すより、ゆっくり回すのがコツ',
    frames: [{ head: [46, 17] }, { head: [50, 21] }, { head: [54, 17] }, { head: [50, 13] }],
  },
  {
    id: 'p-neck-front', plus: true, name: '首の前を伸ばす', areas: ['neck'], sided: false, seconds: 20, posture: 'sit', quiet: true, motion: 'hold',
    cue: '両手を、鎖骨の下に重ねます。あごを、ゆっくり天井に向けて、首の前を伸ばします。',
    mid: '口は、軽く閉じたままで。', gentle: 'neck-nod', tip: 'うつむき続けたあとに',
    frames: [{ elL: [38, 42], haL: [47, 34], elR: [62, 42], haR: [53, 34] }, { head: [50, 12], neck: [50, 25], elL: [38, 42], haL: [47, 34], elR: [62, 42], haR: [53, 34] }],
  },
  {
    id: 'p-arm-cross', plus: true, name: '腕を胸の前で伸ばす', areas: ['shoulder'], sided: true, seconds: 20, posture: 'sit', quiet: true, motion: 'hold',
    cue: '{side}腕を、胸の前に、まっすぐ伸ばします。反対の腕で、ひじを抱えて、胸に引き寄せます。',
    mid: '肩をすくめずに、呼吸を続けて。', gentle: 'shrug', tip: '伸ばしている側の肩を下げたまま',
    frames: [{}, { elL: [52, 36], haL: [68, 34], elR: [62, 42], haR: [52, 37] }],
  },
  {
    id: 'p-triceps', plus: true, name: '二の腕を伸ばす', areas: ['shoulder'], sided: true, seconds: 20, posture: 'sit', quiet: false, motion: 'hold',
    cue: '{side}手を上げて、ひじを曲げ、手のひらを、背中に下ろします。反対の手で、ひじを、やさしく押さえます。',
    mid: '胸を、軽く張ったままで。', gentle: 'reach-up', tip: '頭を前に押し出さない',
    frames: [{}, { elL: [43, 1], haL: [52, 10], elR: [63, 18], haR: [46, 4] }],
  },
  {
    id: 'p-arm-raise', plus: true, name: '腕を上げ下げ', areas: ['shoulder', 'back'], sided: false, seconds: 30, posture: 'sit', quiet: false, motion: 'loop', beats: { up: '上げて', down: '下げて' },
    cue: 'ひじを直角に曲げて、肩の高さに上げます。そのまま、腕を、ゆっくり上下させます。',
    mid: '背中を、背もたれから離して。', gentle: 'shrug', tip: '肩甲骨の動きを感じながら',
    frames: [
      { elL: [28, 31], haL: [28, 18], elR: [72, 31], haR: [72, 18] },
      { elL: [32, 16], haL: [38, 3], elR: [68, 16], haR: [62, 3] },
    ],
  },
  {
    id: 'p-blade', plus: true, name: '肩甲骨を寄せる', areas: ['shoulder', 'back'], sided: false, seconds: 30, posture: 'sit', quiet: true, motion: 'loop', beats: { up: '寄せて', down: 'ゆるめて' },
    cue: 'ひじを曲げて、脇をしめます。胸を張りながら、ひじを後ろに引いて、肩甲骨を寄せます。',
    gentle: 'shrug', tip: '腰を反らさず、胸を開く',
    frames: [
      { elL: [36, 45], haL: [37, 35], elR: [64, 45], haR: [63, 35] },
      { elL: [33, 46], haL: [30, 36], elR: [67, 46], haR: [70, 36], head: [50, 15] },
    ],
  },
  {
    id: 'p-desk-back', plus: true, name: '机で背中を伸ばす', areas: ['back'], sided: false, seconds: 20, posture: 'sit', quiet: false, motion: 'hold',
    cue: '両手を、机のふちに置きます。腕を伸ばしたまま、上体を前に倒して、背中を、まっすぐ伸ばします。',
    mid: '頭は、腕のあいだに。', gentle: 'cat', tip: 'お尻を少し後ろに引くと伸びやすい',
    frames: [{}, { head: [50, 28], neck: [50, 33], shL: [40, 36], shR: [60, 36], elL: [38, 30], haL: [40, 22], elR: [62, 30], haR: [60, 22] }],
  },
  {
    id: 'p-back-arch', plus: true, name: '胸を天井に向ける', areas: ['back'], sided: false, seconds: 30, posture: 'sit', quiet: true, motion: 'loop', segs: [5], beats: { up: '吸って', down: '吐いて' },
    cue: '両手を、腰に当てます。息を吸いながら、胸を天井に向けて、軽く反らします。吐きながら、戻します。',
    gentle: 'breath', tip: '首だけで反らない',
    frames: [
      { elL: [32, 48], haL: [42, 58], elR: [68, 48], haR: [58, 58] },
      { elL: [32, 48], haL: [42, 58], elR: [68, 48], haR: [58, 58], head: [50, 11], neck: [50, 23] },
    ],
  },
  {
    id: 'p-hands-back', plus: true, name: '後ろで手を組む', areas: ['back', 'shoulder'], sided: false, seconds: 20, posture: 'sit', quiet: false, motion: 'hold',
    cue: '両手を、背中の後ろで組みます。胸を張って、組んだ手を、ゆっくり下に伸ばします。',
    mid: 'あごは、軽く引いたままで。', gentle: 'chest-open', tip: '背もたれから離れて座る',
    // 手は体の横を通ってから背中へ回す（前後の切り替えは、手が胴から離れた2コマ目で）
    frames: [{}, { elL: [32, 46], haL: [35, 58], elR: [68, 46], haR: [65, 58] }, { elL: [37, 48], haL: [47, 60], elR: [63, 48], haR: [53, 60], head: [50, 14] }],
    layers: ['front', 'back', 'back'],
  },
  {
    id: 'p-pelvis', plus: true, name: '骨盤を前後に動かす', areas: ['waist'], sided: false, seconds: 30, posture: 'sit', quiet: true, motion: 'loop', segs: [3], beats: { up: '立てて', down: '丸めて' },
    cue: '浅く座って、両手を、膝に置きます。骨盤を、前に立てたり、後ろに倒したり、ゆっくり動かします。',
    gentle: 'cat', tip: '腰の下のほうから動かすイメージ',
    frames: [
      { elL: [37, 48], haL: [42, 66], elR: [63, 48], haR: [58, 66] },
      { elL: [37, 48], haL: [42, 66], elR: [63, 48], haR: [58, 66], head: [50, 20], neck: [50, 30] },
    ],
  },
  {
    id: 'p-hip-sway', plus: true, name: '座って腰をゆらす', areas: ['waist'], sided: false, seconds: 30, posture: 'sit', quiet: true, motion: 'loop', beats: { up: '右へ', down: '左へ' },
    cue: '座ったまま、お尻の、右と左に、交互に体重をのせます。腰を、やさしく揺らすように。',
    gentle: 'twist', tip: '上半身はリラックスしたまま',
    frames: [
      { head: [47, 16], neck: [48, 27], shL: [37, 32], shR: [59, 30], hip: [48, 60] },
      { head: [53, 16], neck: [52, 27], shL: [41, 30], shR: [63, 32], hip: [52, 60] },
    ],
  },
  {
    id: 'p-knee-hug', plus: true, name: '膝を抱える', areas: ['waist', 'legs'], sided: true, seconds: 20, posture: 'sit', quiet: false, motion: 'hold',
    cue: '{side}膝を、両手で抱えて、胸に引き寄せます。背中は、まっすぐのままで。',
    mid: 'お尻の、伸びを感じましょう。', gentle: 'knee-lift', tip: '椅子が動かないように注意',
    frames: [{}, { knL: [44, 50], ftL: [42, 70], elL: [34, 44], haL: [43, 52], elR: [58, 44], haR: [50, 52] }],
  },
  {
    id: 'p-leg-extend', plus: true, name: '膝を伸ばす', areas: ['legs'], sided: true, seconds: 20, posture: 'sit', quiet: true, motion: 'hold',
    cue: '{side}足を、前に伸ばして、つま先を、手前に向けます。太ももの裏が、伸びるのを感じましょう。',
    gentle: 'heel-raise', tip: '背すじを伸ばすと、伸びを感じやすい',
    frames: [{}, { knL: [41, 72], ftL: [40, 82] }],
  },
  {
    id: 'p-toe-raise', plus: true, name: 'つま先の上げ下げ', areas: ['legs'], sided: false, seconds: 30, posture: 'sit', quiet: true, motion: 'loop', beats: { up: '上げて', down: '下ろして' },
    cue: 'かかとを、床につけたまま、つま先を、上げ下げします。すねの前を、意識して。',
    tip: '机の下でこっそりできる',
    frames: [{}, { ftL: [41, 95], ftR: [59, 95] }],
  },
  {
    id: 'p-quad', plus: true, name: '太ももの前を伸ばす', areas: ['legs'], sided: true, seconds: 20, posture: 'stand', quiet: false, motion: 'hold',
    cue: '机に手をついて、{side}足首を、後ろでつかみます。膝を下に向けたまま、かかとを、お尻に近づけます。',
    gentle: 'calf-stretch', tip: 'ふらつく場合は壁や机に手を添えて',
    frames: [{}, { knL: [44, 80], ftL: [46, 66], elL: [38, 52], haL: [45, 64] }],
  },
  {
    id: 'p-eye-move', plus: true, name: '目を上下左右に動かす', areas: ['eyes'], sided: false, seconds: 30, posture: 'sit', quiet: true, motion: 'loop', segs: [2.5], words: ['うえ', 'した', 'みぎ', 'ひだり'],
    cue: '顔は動かさずに、目だけで、上、下、右、左を、ゆっくり見ます。',
    mid: 'ときどき、まばたきを。', gentle: 'eye-rest', tip: 'コンタクトの日は、ゆっくり小さめに',
    frames: [{ head: [50, 14.5] }, { head: [50, 17] }, { head: [48.5, 16] }, { head: [51.5, 16] }],
  },
  {
    id: 'p-near-far', plus: true, name: '近くと遠くを見る', areas: ['eyes'], sided: false, seconds: 30, posture: 'sit', quiet: true, motion: 'loop', beats: { up: '近く', down: '遠く' },
    cue: '親指を立てて、目の前に出します。指先と、遠くの景色を、交互に見ます。',
    gentle: 'eye-rest', tip: '窓の外など、なるべく遠くを',
    frames: [
      { elL: [40, 40], haL: [48, 26] },
      { elL: [38, 44], haL: [44, 34] },
    ],
    // 親指を目の前に出す（顔の前）
    layers: ['over', 'over'],
  },
  {
    id: 'p-palm-press', plus: true, name: '手のひらを合わせる', areas: ['eyes'], sided: false, seconds: 20, posture: 'sit', quiet: true, motion: 'hold',
    cue: '胸の前で、手のひらを合わせます。指を上に向けたまま、手首を、ゆっくり下げます。',
    mid: '手首の内側が、伸びるのを感じましょう。', gentle: 'wrist', tip: 'マウスを握り続けたあとに',
    frames: [{ elL: [36, 42], haL: [49, 34], elR: [64, 42], haR: [51, 34] }, { elL: [34, 46], haL: [49, 42], elR: [66, 46], haR: [51, 42] }],
  },
  {
    id: 'p-finger', plus: true, name: '指をグーパー', areas: ['eyes'], sided: false, seconds: 20, posture: 'sit', quiet: true, motion: 'loop', beats: { up: '開いて', down: 'にぎって' },
    cue: '両手を前に出して、指を、ぐっと大きく開きます。次に、ぎゅっと握ります。',
    gentle: 'wrist', tip: 'タイピングの合間に',
    frames: [
      { elL: [38, 40], haL: [41, 31], elR: [62, 40], haR: [59, 31] },
      { elL: [38, 40], haL: [37, 29], elR: [62, 40], haR: [63, 29] },
    ],
  },
];

export const MOVE_MAP = new Map(MOVES.map((m) => [m.id, m]));

/** 使える動き（Plus でなければ Plus 専用の動きを除く） */
export function availableMoves(plus: boolean): Move[] {
  return plus ? MOVES : MOVES.filter((m) => !m.plus);
}

export function getMove(id: string): Move | undefined {
  return MOVE_MAP.get(id);
}

export function layersFor(move: Move): ArmLayer[] {
  return move.frames.map((_, i) => move.layers?.[i] ?? 'front');
}

export function framesFor(move: Move): Pose[] {
  const base = move.posture === 'stand' ? STAND : SIT;
  return move.frames.map((d) => applyDelta(base, d));
}
