// scripts/figure3d/encode.py が書き出す。手で直さない
export type MoveMedia = {
  /** 右側の動きの動画（左側は左右を返して使う） */
  clip: number;
  /** 動画の最初のコマ */
  start: number;
  /** 動きのいちばん大きいところ */
  full: number;
  /** 一覧用の小さい絵 */
  small: number;
  /** 最後まで流れたら戻る秒 */
  loopFrom: number;
  /** 動画の長さ（秒） */
  sec: number;
};

/* eslint-disable @typescript-eslint/no-require-imports */
export const MOVE_MEDIA: Record<string, MoveMedia> = {
  'ankle': { clip: require('@/assets/moves/ankle.mp4'), start: require('@/assets/moves/ankle-start.jpg'), full: require('@/assets/moves/ankle.jpg'), small: require('@/assets/moves/ankle-small.jpg'), loopFrom: 0, sec: 8 },
  'breath': { clip: require('@/assets/moves/breath.mp4'), start: require('@/assets/moves/breath-start.jpg'), full: require('@/assets/moves/breath.jpg'), small: require('@/assets/moves/breath-small.jpg'), loopFrom: 0, sec: 10 },
  'calf-stretch': { clip: require('@/assets/moves/calf-stretch.mp4'), start: require('@/assets/moves/calf-stretch-start.jpg'), full: require('@/assets/moves/calf-stretch.jpg'), small: require('@/assets/moves/calf-stretch-small.jpg'), loopFrom: 2, sec: 12 },
  'cat': { clip: require('@/assets/moves/cat.mp4'), start: require('@/assets/moves/cat-start.jpg'), full: require('@/assets/moves/cat.jpg'), small: require('@/assets/moves/cat-small.jpg'), loopFrom: 0, sec: 10 },
  'chest-open': { clip: require('@/assets/moves/chest-open.mp4'), start: require('@/assets/moves/chest-open-start.jpg'), full: require('@/assets/moves/chest-open.jpg'), small: require('@/assets/moves/chest-open-small.jpg'), loopFrom: 0, sec: 8 },
  'eye-rest': { clip: require('@/assets/moves/eye-rest.mp4'), start: require('@/assets/moves/eye-rest-start.jpg'), full: require('@/assets/moves/eye-rest.jpg'), small: require('@/assets/moves/eye-rest-small.jpg'), loopFrom: 2, sec: 12 },
  'figure4': { clip: require('@/assets/moves/figure4.mp4'), start: require('@/assets/moves/figure4-start.jpg'), full: require('@/assets/moves/figure4.jpg'), small: require('@/assets/moves/figure4-small.jpg'), loopFrom: 2, sec: 12 },
  'forward-fold': { clip: require('@/assets/moves/forward-fold.mp4'), start: require('@/assets/moves/forward-fold-start.jpg'), full: require('@/assets/moves/forward-fold.jpg'), small: require('@/assets/moves/forward-fold-small.jpg'), loopFrom: 2, sec: 12 },
  'heel-raise': { clip: require('@/assets/moves/heel-raise.mp4'), start: require('@/assets/moves/heel-raise-start.jpg'), full: require('@/assets/moves/heel-raise.jpg'), small: require('@/assets/moves/heel-raise-small.jpg'), loopFrom: 0, sec: 4 },
  'hip-circle': { clip: require('@/assets/moves/hip-circle.mp4'), start: require('@/assets/moves/hip-circle-start.jpg'), full: require('@/assets/moves/hip-circle.jpg'), small: require('@/assets/moves/hip-circle-small.jpg'), loopFrom: 0, sec: 8 },
  'knee-lift': { clip: require('@/assets/moves/knee-lift.mp4'), start: require('@/assets/moves/knee-lift-start.jpg'), full: require('@/assets/moves/knee-lift.jpg'), small: require('@/assets/moves/knee-lift-small.jpg'), loopFrom: 0, sec: 8 },
  'neck-nod': { clip: require('@/assets/moves/neck-nod.mp4'), start: require('@/assets/moves/neck-nod-start.jpg'), full: require('@/assets/moves/neck-nod.jpg'), small: require('@/assets/moves/neck-nod-small.jpg'), loopFrom: 0, sec: 10 },
  'neck-tilt': { clip: require('@/assets/moves/neck-tilt.mp4'), start: require('@/assets/moves/neck-tilt-start.jpg'), full: require('@/assets/moves/neck-tilt.jpg'), small: require('@/assets/moves/neck-tilt-small.jpg'), loopFrom: 2, sec: 12 },
  'neck-turn': { clip: require('@/assets/moves/neck-turn.mp4'), start: require('@/assets/moves/neck-turn-start.jpg'), full: require('@/assets/moves/neck-turn.jpg'), small: require('@/assets/moves/neck-turn-small.jpg'), loopFrom: 0, sec: 8 },
  'p-arm-cross': { clip: require('@/assets/moves/p-arm-cross.mp4'), start: require('@/assets/moves/p-arm-cross-start.jpg'), full: require('@/assets/moves/p-arm-cross.jpg'), small: require('@/assets/moves/p-arm-cross-small.jpg'), loopFrom: 2, sec: 12 },
  'p-arm-raise': { clip: require('@/assets/moves/p-arm-raise.mp4'), start: require('@/assets/moves/p-arm-raise-start.jpg'), full: require('@/assets/moves/p-arm-raise.jpg'), small: require('@/assets/moves/p-arm-raise-small.jpg'), loopFrom: 0, sec: 4 },
  'p-back-arch': { clip: require('@/assets/moves/p-back-arch.mp4'), start: require('@/assets/moves/p-back-arch-start.jpg'), full: require('@/assets/moves/p-back-arch.jpg'), small: require('@/assets/moves/p-back-arch-small.jpg'), loopFrom: 0, sec: 10 },
  'p-blade': { clip: require('@/assets/moves/p-blade.mp4'), start: require('@/assets/moves/p-blade-start.jpg'), full: require('@/assets/moves/p-blade.jpg'), small: require('@/assets/moves/p-blade-small.jpg'), loopFrom: 0, sec: 4 },
  'p-desk-back': { clip: require('@/assets/moves/p-desk-back.mp4'), start: require('@/assets/moves/p-desk-back-start.jpg'), full: require('@/assets/moves/p-desk-back.jpg'), small: require('@/assets/moves/p-desk-back-small.jpg'), loopFrom: 2, sec: 12 },
  'p-eye-move': { clip: require('@/assets/moves/p-eye-move.mp4'), start: require('@/assets/moves/p-eye-move-start.jpg'), full: require('@/assets/moves/p-eye-move.jpg'), small: require('@/assets/moves/p-eye-move-small.jpg'), loopFrom: 0, sec: 10 },
  'p-finger': { clip: require('@/assets/moves/p-finger.mp4'), start: require('@/assets/moves/p-finger-start.jpg'), full: require('@/assets/moves/p-finger.jpg'), small: require('@/assets/moves/p-finger-small.jpg'), loopFrom: 0, sec: 4 },
  'p-hands-back': { clip: require('@/assets/moves/p-hands-back.mp4'), start: require('@/assets/moves/p-hands-back-start.jpg'), full: require('@/assets/moves/p-hands-back.jpg'), small: require('@/assets/moves/p-hands-back-small.jpg'), loopFrom: 2, sec: 12 },
  'p-hip-sway': { clip: require('@/assets/moves/p-hip-sway.mp4'), start: require('@/assets/moves/p-hip-sway-start.jpg'), full: require('@/assets/moves/p-hip-sway.jpg'), small: require('@/assets/moves/p-hip-sway-small.jpg'), loopFrom: 0, sec: 4 },
  'p-knee-hug': { clip: require('@/assets/moves/p-knee-hug.mp4'), start: require('@/assets/moves/p-knee-hug-start.jpg'), full: require('@/assets/moves/p-knee-hug.jpg'), small: require('@/assets/moves/p-knee-hug-small.jpg'), loopFrom: 2, sec: 12 },
  'p-leg-extend': { clip: require('@/assets/moves/p-leg-extend.mp4'), start: require('@/assets/moves/p-leg-extend-start.jpg'), full: require('@/assets/moves/p-leg-extend.jpg'), small: require('@/assets/moves/p-leg-extend-small.jpg'), loopFrom: 2, sec: 12 },
  'p-near-far': { clip: require('@/assets/moves/p-near-far.mp4'), start: require('@/assets/moves/p-near-far-start.jpg'), full: require('@/assets/moves/p-near-far.jpg'), small: require('@/assets/moves/p-near-far-small.jpg'), loopFrom: 0, sec: 4 },
  'p-neck-diag': { clip: require('@/assets/moves/p-neck-diag.mp4'), start: require('@/assets/moves/p-neck-diag-start.jpg'), full: require('@/assets/moves/p-neck-diag.jpg'), small: require('@/assets/moves/p-neck-diag-small.jpg'), loopFrom: 2, sec: 12 },
  'p-neck-front': { clip: require('@/assets/moves/p-neck-front.mp4'), start: require('@/assets/moves/p-neck-front-start.jpg'), full: require('@/assets/moves/p-neck-front.jpg'), small: require('@/assets/moves/p-neck-front-small.jpg'), loopFrom: 2, sec: 12 },
  'p-neck-roll': { clip: require('@/assets/moves/p-neck-roll.mp4'), start: require('@/assets/moves/p-neck-roll-start.jpg'), full: require('@/assets/moves/p-neck-roll.jpg'), small: require('@/assets/moves/p-neck-roll-small.jpg'), loopFrom: 0, sec: 8 },
  'p-palm-press': { clip: require('@/assets/moves/p-palm-press.mp4'), start: require('@/assets/moves/p-palm-press-start.jpg'), full: require('@/assets/moves/p-palm-press.jpg'), small: require('@/assets/moves/p-palm-press-small.jpg'), loopFrom: 2, sec: 12 },
  'p-pelvis': { clip: require('@/assets/moves/p-pelvis.mp4'), start: require('@/assets/moves/p-pelvis-start.jpg'), full: require('@/assets/moves/p-pelvis.jpg'), small: require('@/assets/moves/p-pelvis-small.jpg'), loopFrom: 0, sec: 6 },
  'p-quad': { clip: require('@/assets/moves/p-quad.mp4'), start: require('@/assets/moves/p-quad-start.jpg'), full: require('@/assets/moves/p-quad.jpg'), small: require('@/assets/moves/p-quad-small.jpg'), loopFrom: 2, sec: 12 },
  'p-toe-raise': { clip: require('@/assets/moves/p-toe-raise.mp4'), start: require('@/assets/moves/p-toe-raise-start.jpg'), full: require('@/assets/moves/p-toe-raise.jpg'), small: require('@/assets/moves/p-toe-raise-small.jpg'), loopFrom: 0, sec: 4 },
  'p-triceps': { clip: require('@/assets/moves/p-triceps.mp4'), start: require('@/assets/moves/p-triceps-start.jpg'), full: require('@/assets/moves/p-triceps.jpg'), small: require('@/assets/moves/p-triceps-small.jpg'), loopFrom: 2, sec: 12 },
  'reach-up': { clip: require('@/assets/moves/reach-up.mp4'), start: require('@/assets/moves/reach-up-start.jpg'), full: require('@/assets/moves/reach-up.jpg'), small: require('@/assets/moves/reach-up-small.jpg'), loopFrom: 2, sec: 12 },
  'shoulder-roll': { clip: require('@/assets/moves/shoulder-roll.mp4'), start: require('@/assets/moves/shoulder-roll-start.jpg'), full: require('@/assets/moves/shoulder-roll.jpg'), small: require('@/assets/moves/shoulder-roll-small.jpg'), loopFrom: 0, sec: 8 },
  'shrug': { clip: require('@/assets/moves/shrug.mp4'), start: require('@/assets/moves/shrug-start.jpg'), full: require('@/assets/moves/shrug.jpg'), small: require('@/assets/moves/shrug-small.jpg'), loopFrom: 0, sec: 4 },
  'side-bend': { clip: require('@/assets/moves/side-bend.mp4'), start: require('@/assets/moves/side-bend-start.jpg'), full: require('@/assets/moves/side-bend.jpg'), small: require('@/assets/moves/side-bend-small.jpg'), loopFrom: 2, sec: 12 },
  'stand-reach': { clip: require('@/assets/moves/stand-reach.mp4'), start: require('@/assets/moves/stand-reach-start.jpg'), full: require('@/assets/moves/stand-reach.jpg'), small: require('@/assets/moves/stand-reach-small.jpg'), loopFrom: 0, sec: 8 },
  'twist': { clip: require('@/assets/moves/twist.mp4'), start: require('@/assets/moves/twist-start.jpg'), full: require('@/assets/moves/twist.jpg'), small: require('@/assets/moves/twist-small.jpg'), loopFrom: 2, sec: 12 },
  'wrist': { clip: require('@/assets/moves/wrist.mp4'), start: require('@/assets/moves/wrist-start.jpg'), full: require('@/assets/moves/wrist.jpg'), small: require('@/assets/moves/wrist-small.jpg'), loopFrom: 2, sec: 12 },
};
