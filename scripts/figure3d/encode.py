"""encode.py PICTURES ASSETS [MOVE...]  Packs each finished move into ASSETS/MOVE.mp4 plus small still pictures."""
import glob, json, os, subprocess, sys

from PIL import Image

src, dst = sys.argv[1:3]; os.makedirs(dst, exist_ok=True)
for p in sorted(glob.glob(f'{src}/*/plan.json')):
    d = os.path.dirname(p); m = os.path.basename(d)
    if (sys.argv[3:] and m not in sys.argv[3:]) or os.path.exists(f'{dst}/{m}.mp4'):
        continue
    P = json.load(open(p)); im = {i: Image.open(f'{d}/{i:03d}.png').convert('RGB') for i in set(P['plan'])}; w, h = im[0].size; raw = {i: x.tobytes() for i, x in im.items()}
    f = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{w}x{h}', '-r', str(P['fps']), '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
                          '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.0', '-preset', 'veryslow', '-crf', '21', '-aq-mode', '3', '-bf', '2', '-g', '96', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
                          '-movflags', '+faststart', '-an', f'{dst}/{m}.tmp.mp4'], stdin=subprocess.PIPE)
    for i in P['plan']:
        f.stdin.write(raw[i])
    f.stdin.close()
    if f.wait():
        sys.exit(f'{m}: ffmpeg failed')
    # still pictures: the start (shown until the clip plays) and the move at its fullest (lists, reduced motion)
    key = P['plan'][P['loop']] if P['loop'] else P['peak']
    im[P['plan'][0]].save(f'{dst}/{m}-start.webp', quality=82, method=6); im[key].save(f'{dst}/{m}.webp', quality=82, method=6); im[key].resize((258, 284), Image.LANCZOS).save(f'{dst}/{m}-small.webp', quality=82, method=6)
    os.replace(f'{dst}/{m}.tmp.mp4', f'{dst}/{m}.mp4'); print(m, os.path.getsize(f'{dst}/{m}.mp4') // 1024, 'KB', len(P['plan']) / P['fps'], 's', flush=True)
