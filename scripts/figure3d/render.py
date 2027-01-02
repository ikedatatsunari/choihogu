"""render.py OUT MOVE...  Renders a move's pictures once each and writes OUT/MOVE/plan.json: which picture shows at every
1/24 second. The clock is the one in src/lib/pose.ts. Pictures that exist are kept, so an interrupted run can go on."""
import json, os, re, sys, time

import bpy
import numpy as np

import develop, poses
from check import MOTION
from plain import Plain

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
            self.f.step_show(q); t = time.time(); x = p.replace('.png', '.exr'); self.f.render(x); develop.save(develop.photo(develop.load(x)), p + '.tmp.png'); os.replace(p + '.tmp.png', p); os.remove(x); print(self.m, self.n - 1, round(time.time() - t, 1), flush=True)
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


def eye_move(f, out, m='p-eye-move'):
    """The figure keeps still; only a ball glides to where the voice says (up, down, right, left as the viewer sees it).
    Figure and ball are kept as separate pictures (figure.png, ball.png), so the ball can be taken out again."""
    import guide
    from bpy_extras.object_utils import world_to_camera_view
    from mathutils import Vector
    from PIL import Image
    d = f'{out}/{m}'; os.makedirs(d, exist_ok=True); q = poses.moves(f.rig)[m][0][0]; f.scene(m, (W, H)); f.settle(q); f.step_show(q); sc = bpy.context.scene; n = sc.cycles.samples; sc.cycles.samples = 32
    f.render(f'{d}/a.exr'); develop.save(develop.photo(develop.load(f'{d}/a.exr')), f'{d}/figure.png'); G = guide.Guide(f); c, R = G.eye(q); at = [c + R @ np.array(o) for o in ((0, -.085, .182), (0, -.085, -.150), (.172, -.085, 0), (-.172, -.085, 0))]
    see = [world_to_camera_view(sc, sc.camera, Vector(p)) for p in at]; P = np.array([(v.x * W, (1 - v.y) * H) for v in see]); G.ball(c, .0165); hide = [o for o in bpy.data.objects if o.type in ('MESH', 'CURVES') and o not in G.o and not o.hide_render]
    for o in hide:
        o.hide_render = True
    f.render(f'{d}/b.exr'); L = develop.load(f'{d}/b.exr'); a = np.clip(L['a'][..., 0], 0, 1); col = develop.enc(np.clip(develop.film(np.clip(L['rgb'] / np.maximum(L['a'], 1e-3), 0, 20)), 0, 1)); v = world_to_camera_view(sc, sc.camera, Vector(c)); s = 46; x, y = round(v.x * W), round((1 - v.y) * H); cut = np.concatenate([col, a[..., None]], -1)[y - s:y + s, x - s:x + s]; ball = Image.fromarray((cut * 255 + .5).astype(np.uint8), 'RGBA'); ball.save(f'{d}/ball.png')
    for o in hide:
        o.hide_render = False
    G.clear(); sc.cycles.samples = n; base = Image.open(f'{d}/figure.png').convert('RGB'); plan, seen = [], {}; seg = round(move_data(m)['segs'][0] * FPS)
    for i in range(4):
        for j in range(seg):
            k = poses.ease(min(1, max(0, (j - 3) / 24))); p = P[i] * (1 - k) + P[(i + 1) % 4] * k; mid = np.array([v.x * W, (1 - v.y) * H]); key = tuple(np.round(p * 2).astype(int))
            if key not in seen:
                big = ball.resize((8 * s, 8 * s), Image.BICUBIC); fx = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ox, oy = p[0] - s, p[1] - s; ix, iy = int(np.floor(ox)), int(np.floor(oy)); move = ball.transform(ball.size, Image.AFFINE, (1, 0, -(ox - ix), 0, 1, -(oy - iy)), Image.BICUBIC); fx.paste(move, (ix, iy)); pic = base.copy(); pic.paste(fx, (0, 0), fx); seen[key] = len(seen); pic.save(f'{d}/{seen[key]:03d}.png')
            plan.append(seen[key])
    json.dump(dict(fps=FPS, loop=0, peak=plan[seg - 1], plan=plan, pictures=len(seen)), open(f'{d}/plan.json', 'w')); print('done', m, len(seen), len(plan), flush=True)


def quick(f):
    c = bpy.context.scene.cycles; c.denoising_quality = 'FAST'; c.denoising_prefilter = 'FAST'; c.max_bounces = 4; c.diffuse_bounces = 1; c.glossy_bounces = 2; c.use_light_tree = False; return f


if __name__ == '__main__':
    out = sys.argv[1]; f = quick(Plain(samples=int(os.environ.get('SAMPLES', 10)))); t = int(os.environ.get('THREADS', 0)); sc = bpy.context.scene
    if t:
        sc.render.threads_mode = 'FIXED'; sc.render.threads = t
    for m in sys.argv[2:]:
        if not os.path.exists(f'{out}/{m}/plan.json'):
            eye_move(f, out) if m == 'p-eye-move' else Job(f, out, m).run()
