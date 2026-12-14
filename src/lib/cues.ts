import { loopPos, type PoseDelta } from './pose.ts';

export type Cue = 'up' | 'down';

/**
 * くり返す動き（loop）の拍。Figure と同じく segs 秒ごと（既定2秒）に次のフレームへ移る。
 * 休みの姿勢（差分なし）へ戻る拍は 'down'、そこから動き出す拍は 'up'。
 * 回す動き（休みの姿勢がない3コマ以上）は1周に1回だけ鳴らす。
 * beat 0 は開始の合図と重なるので呼び出し側で扱う。
 */
export function loopCue(frames: PoseDelta[], sec: number, segs: number[] = [2]): { beat: number; cue: Cue | null; target: number } {
  const n = frames.length;
  const { beat } = loopPos(sec, n, segs);
  const target = (beat + 1) % n;
  const isRest = (i: number) => Object.keys(frames[i] ?? {}).length === 0;
  const hasRest = frames.some((_, i) => isRest(i));
  // 休みの姿勢がない2コマ（開く・閉じる）は1コマ目を休みとみなす
  if (hasRest || n === 2) {
    const rest = hasRest ? isRest(target) : target === 0;
    return { beat, cue: rest ? 'down' : 'up', target };
  }
  // 回す動き：1周ごとに1回だけ合図
  return { beat, cue: target === 1 ? 'up' : null, target };
}
