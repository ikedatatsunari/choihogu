"""render_move.py OUT FPS SECONDS SCALE MOVE...  Renders the go-to part of hold moves in both looks (frames that exist are kept)."""
import os, sys, time
import numpy as np

import develop, poses
from figure import Figure

out, fps, secs, scale = sys.argv[1], int(sys.argv[2]), float(sys.argv[3]), float(sys.argv[4]); W, H = 690, 759; SIM = 48
f = Figure(samples=9); M = poses.moves(f.rig); f.camera(size=(round(W * scale), round(H * scale)))
for m in sys.argv[5:]:
    d = f'{out}/{m}'; os.makedirs(d, exist_ok=True); f.settle(M[m][0][0]); n = round(secs * SIM)
    for i in range(n + 1):
        q = poses.at_time(M[m], 'hold', i / SIM, [2], f.rig); due = i % (SIM // fps) == 0; k = i // (SIM // fps); name = f'{d}/{k:03d}'
        todo = due and not os.path.exists(f'{name}_illust.png'); f.step(q, show=todo)
        if todo:
            t = time.time(); f.render(name + '.exr'); L = develop.load(name + '.exr'); os.remove(name + '.exr')
            for look, fn in develop.LOOKS.items():
                develop.save(develop.shrink(fn(L), (W, H)), f'{name}_{look}.png')
            print(m, k, round(time.time() - t, 1), flush=True)
