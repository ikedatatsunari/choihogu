"""Loads the MakeHuman base mesh, shape targets, bones and weights (all CC0 data) into numpy."""
import gzip, json, os
import numpy as np

DATA = os.environ.get('MPFB_DATA', '/home/claude/makehumancommunity/mpfb2/src/mpfb/data')
MH = os.environ.get('MH_DATA', '/home/claude/makehumancommunity/makehuman/makehuman/data')


def to_blender(v):
    """MakeHuman (decimetres, y up, face +z) to Blender (metres, z up, face -y)."""
    v = np.asarray(v, float)
    return np.stack([v[..., 0], -v[..., 2], v[..., 1]], -1) * 0.1


def read_obj(path):
    vs, vts, groups, g = [], [], {}, None
    for line in open(path):
        t = line.split()
        if not t:
            continue
        if t[0] == 'v':
            vs.append([float(x) for x in t[1:4]])
        elif t[0] == 'vt':
            vts.append([float(x) for x in t[1:3]])
        elif t[0] == 'g':
            g = t[1]
        elif t[0] == 'f':
            idx = [p.split('/') for p in t[1:]]
            groups.setdefault(g, []).append(([int(p[0]) - 1 for p in idx], [int(p[1]) - 1 if len(p) > 1 and p[1] else 0 for p in idx]))
    return np.array(vs), np.array(vts), groups


class Human:
    def __init__(self, targets, head=1.0):
        self.raw, self.vt, self.groups = read_obj(f'{DATA}/3dobjs/base.obj')
        for name, w in targets.items():
            self.raw = self.raw + w * self.target(name)
        self.v = to_blender(self.raw)
        self.meta = json.load(open(f'{DATA}/mesh_metadata/basemesh_vertex_groups.json'))
        self.floor = self.v[self.idx('body'), 2].min()
        self.v[:, 2] -= self.floor
        if head != 1.0:   # a slightly larger head reads better at phone size
            c = self.v[self.idx('joint-neck')].mean(0); jaw = self.v[self.idx('joint-head')].mean(0)[2]
            t = np.clip((self.v[:, 2] - c[2]) / (jaw - c[2]), 0, 1); t = np.where(np.abs(self.v[:, 0]) < .14, t * t * (3 - 2 * t), 0)[:, None]
            self.v = self.v + t * (self.v - c) * (head - 1); self.head_scale = (c, head)
        self._bones()

    def target(self, name):
        d = np.zeros_like(self.raw)
        with gzip.open(f'{DATA}/targets/{name}.target.gz', 'rt') as f:
            for line in f:
                t = line.split()
                if len(t) == 4 and not line.startswith('#'):
                    d[int(t[0])] = [float(x) for x in t[1:]]
        return d

    def delta(self, name):
        return to_blender(self.target(name))

    def idx(self, group):
        return np.concatenate([np.arange(a, b + 1) for a, b in self.meta[group]])

    def _bones(self):
        rig = json.load(open(f'{DATA}/rigs/standard/rig.default.json'))
        def pt(e):
            if e['strategy'] == 'CUBE':
                return self.v[self.idx(e['cube_name'])].mean(0)
            if e['strategy'] == 'VERTEX':
                return self.v[e['vertex_index']]
            return self.v[e['vertex_indices']].mean(0)
        self.parent = {k: b['parent'] or None for k, b in rig.items()}
        self.head = {k: pt(b['head']) for k, b in rig.items()}
        self.tail = {k: pt(b['tail']) for k, b in rig.items()}
        order, seen = [], set()
        def visit(k):
            if k in seen:
                return
            if self.parent[k]:
                visit(self.parent[k])
            seen.add(k); order.append(k)
        for k in rig:
            visit(k)
        self.order = order
        w = json.load(open(f'{DATA}/rigs/standard/weights.default.json'))['weights']
        self.W = np.zeros((len(self.v), len(order)), np.float32)
        for j, k in enumerate(order):
            for i, x in w.get(k, []):
                self.W[i, j] = x
        s = self.W.sum(1, keepdims=True)
        self.W = np.divide(self.W, s, out=np.zeros_like(self.W), where=s > 0)
        # the foot of the neck stays with the spine when the arms go up, so that a collar keeps its shape
        r = np.hypot(self.v[:, 0], self.v[:, 1] + .01); t = np.clip((r - .068) / .045, 0, 1); k = (1 - t * t * (3 - 2 * t)) * (self.v[:, 2] > self.head['neck01'][2] - .09)
        girdle = [i for i, b in enumerate(order) if b.startswith(('clavicle', 'shoulder', 'upperarm'))]; moved = self.W[:, girdle].sum(1) * k
        self.W[:, girdle] *= (1 - k)[:, None]; self.W[:, order.index('spine01')] += moved
