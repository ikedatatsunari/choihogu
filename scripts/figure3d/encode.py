"""encode.py PICTURES ASSETS [MOVE...]  Packs each finished move into ASSETS/MOVE.mp4 plus small still pictures."""
import glob, json, os, subprocess, sys

from PIL import Image


def short(P):
    """A held pose goes in once and then breathes twice (10 s) before it goes round again: half the size, same picture."""
    if P['loop']:
        P['plan'] = P['plan'][:P['loop'] + 10 * P['fps']]
    return P


src, dst = sys.argv[1:3]; os.makedirs(dst, exist_ok=True)
for p in sorted(glob.glob(f'{src}/*/plan.json')):
    d = os.path.dirname(p); m = os.path.basename(d)
    if (sys.argv[3:] and m not in sys.argv[3:]) or os.path.exists(f'{dst}/{m}.mp4'):
        continue
    P = short(json.load(open(p))); im = {i: Image.open(f'{d}/{i:03d}.png').convert('RGB') for i in set(P['plan'])}; w, h = im[0].size; raw = {i: x.tobytes() for i, x in im.items()}
    f = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{w}x{h}', '-r', str(P['fps']), '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
                          '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.0', '-preset', 'veryslow', '-crf', '21', '-aq-mode', '3', '-bf', '2', '-g', '96', '-force_key_frames', f"{P['loop'] / P['fps']:.4f}", '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'iec61966-2-1', '-color_range', 'tv',
                          '-movflags', '+faststart', '-an', f'{dst}/{m}.tmp.mp4'], stdin=subprocess.PIPE)
    for i in P['plan']:
        f.stdin.write(raw[i])
    f.stdin.close()
    if f.wait():
        sys.exit(f'{m}: ffmpeg failed')
    # still pictures: the start (shown until the clip plays) and the move at its fullest (lists, reduced motion)
    key = P['plan'][P['loop']] if P['loop'] else P['peak']
    im[P['plan'][0]].save(f'{dst}/{m}-start.jpg', quality=88, optimize=True); im[key].save(f'{dst}/{m}.jpg', quality=88, optimize=True); im[key].resize((258, 284), Image.LANCZOS).save(f'{dst}/{m}-small.jpg', quality=88, optimize=True)
    os.replace(f'{dst}/{m}.tmp.mp4', f'{dst}/{m}.mp4'); print(m, os.path.getsize(f'{dst}/{m}.mp4') // 1024, 'KB', len(P['plan']) / P['fps'], 's', flush=True)

if os.environ.get('NO_TS'):
    sys.exit()
# src/lib/move-media.ts : every clip that exists, with the second its loop goes back to
have = [m for m in sorted(os.listdir(src)) if os.path.exists(f'{dst}/{m}.mp4')]
rows = []
for m in have:
    P = short(json.load(open(f'{src}/{m}/plan.json'))); r = lambda x: f"require('@/assets/moves/{m}{x}')"
    rows.append(f"  '{m}': {{ clip: {r('.mp4')}, start: {r('-start.jpg')}, full: {r('.jpg')}, small: {r('-small.jpg')}, loopFrom: {round(P['loop'] / P['fps'], 4):g}, sec: {round(len(P['plan']) / P['fps'], 4):g} }},")
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/lib/move-media.ts'), 'w').write('''// scripts/figure3d/encode.py が書き出す。手で直さない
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
''' + '\n'.join(rows) + '\n};\n')
