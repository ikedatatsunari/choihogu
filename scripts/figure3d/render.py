"""render.py OUT MOVE...  Renders a move's pictures once each and writes OUT/MOVE/plan.json: which picture shows at every
1/24 second. The clock is the one in src/lib/pose.ts. Pictures that exist are kept, so an interrupted run can go on."""
import json, os, re, sys, time

import bpy
import numpy as np

import develop, poses
from check import MOTION
from figure import Figure

W, H, FPS = 860, 946, 24
SRC = open(os.path.dirname(os.path.abspath(__file__)) + '/../../src/lib/moves.ts').read()


def move_data(m):
    s = SRC[SRC.index(f"id: '{m}'"):]; s = s[:s.index('frames:')]; g = re.search(r'segs: \[([\d., ]+)\]', s)
    return dict(motion=MOTION[m], segs=[float(x) for x in g[1].split(',')] if g else [2.0], glide='glide: true' in s, seconds=int(re.search(r'seconds: (\d+)', s)[1]))


def spread(q):
    P, e = q[1], q[2]; return np.concatenate([np.stack(list(P.values())), [P['head'] + q[0]['head'] @ [0, -.1, .15]], [e[:3] * .02]])


class Job:
    def __init__(self, f, out, m):
        self.f, self.m, self.d, self.n = f, m, f'{out}/{m}', 0; os.makedirs(self.d, exist_ok=True); self.keys = poses.moves(f.rig)[m]; self.info = move_data(m)
        f.scene(m, (W, H)); self.thr = .0011 * bpy.context.scene.camera.data.lens ** -1 * (24 * 6.2 / 1.70)

    def shoot(self, q):
        p = f'{self.d}/{self.n:03d}.png'; self.n += 1
        if not os.path.exists(p):
            self.f.step_show(q); t = time.time(); x = p.replace('.png', '.exr'); self.f.render(x); develop.save(develop.real(develop.load(x)), p + '.tmp.png'); os.replace(p + '.tmp.png', p); os.remove(x); print(self.m, self.n - 1, round(time.time() - t, 1), flush=True)
        return self.n - 1

    def leg(self, path, ks, shots=True):
        """Walks path(k) through ks (rising), and returns [(k, picture)]; tiny steps reuse the last picture."""
        got, last = [], None
        for i, k in enumerate(ks):
            for h in ([] if i == 0 else [(ks[i - 1] + k) / 2]):
                self.f.step(path(h), show=False)
            q = path(k); self.f.step(q, show=False)
            if shots and (last is None or i == len(ks) - 1 or np.abs(spread(q) - last).max() > self.thr):
                got.append((k, self.shoot(q))); last = spread(q)
        return got

    def run(self):
        f, K, I = self.f, self.keys, self.info; n = len(K); f.settle(K[0][0]); e = poses.ease; plan = []; near = lambda got, k: min(got, key=lambda g: abs(g[0] - k))[1]
        if I['motion'] == 'hold':
            go = self.leg(lambda k: poses.between(K[0][0], K[1][0], K[1][1], k, f.rig), [e(i / 48) for i in range(49)])
            br = self.leg(lambda k: poses.blend(K[1][0], K[0][0], .035 * k, f.rig), [e(i / 20) for i in range(21)])
            plan = [near(go, e(i / 48)) for i in range(48)]; loop = len(plan)
            while len(plan) < 24 * 32:
                plan += [near(br, (1 - np.cos(i / 120 * 2 * np.pi)) / 2) for i in range(120)]
        else:
            loop = 0; seen = {}; sg = [I['segs'][j % len(I['segs'])] for j in range(n)]; same = lambda a, b: all(np.allclose(a[1][k], b[1][k]) for k in a[1]) and np.allclose(a[2], b[2])
            names = [next(j for j in range(n) if same(K[j][0], K[i][0])) for i in range(n)]; ring = len(set(names)) == n and n > 2
            for lap in ((0, 1) if ring else (1,)):      # a closed circle runs once first, so that the cloth meets itself at the seam
                for i in range(n):
                    a, b = names[i], names[(i + 1) % n]; mv = sg[i] if I['glide'] else min(sg[i], 2.5); ts = [e(min(1, j / (mv * FPS))) for j in range(round(sg[i] * FPS))]
                    if (b, a) in seen:
                        plan += [near(seen[b, a], 1 - k) for k in ts]; continue
                    if (a, b) not in seen or ring:
                        c = K[(i + 1) % n][1]
                        if seen and not ring:       # back at a pose shown before: dress afresh, so that the cloth lies just as it did then
                            f.settle(K[i][0])
                        got = self.leg(lambda k: poses.between(K[i][0], K[(i + 1) % n][0], c, k, f.rig), [e(j / 48) for j in range(49)], shots=lap == 1)
                        if lap == 1:
                            seen[a, b] = got
                    if lap == 1:
                        plan += [near(seen[a, b], k) for k in ts]
        json.dump(dict(fps=FPS, loop=loop, peak=plan[round(sg[0] * FPS) - 1] if not loop else 0, plan=plan, pictures=self.n), open(f'{self.d}/plan.json', 'w')); print('done', self.m, self.n, len(plan), flush=True)


if __name__ == '__main__':
    out = sys.argv[1]; f = Figure(samples=8); t = int(os.environ.get('THREADS', 0)); sc = bpy.context.scene
    if t:
        sc.render.threads_mode = 'FIXED'; sc.render.threads = t
    for m in sys.argv[2:]:
        if not os.path.exists(f'{out}/{m}/plan.json'):
            Job(f, out, m).run()
