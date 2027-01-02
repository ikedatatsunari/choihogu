"""Small signs that show where to look, for the eye exercises of the figure without a drawn face."""
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

from figure import Mesh, material, srgb

MINT, PALE = '#2FA584', '#A9D8C8'


def _ball(n=32):
    a = np.linspace(0, np.pi, n // 2 + 1); b = np.linspace(0, 2 * np.pi, n, endpoint=False); V = np.array([(np.sin(i) * np.cos(j), np.sin(i) * np.sin(j), np.cos(i)) for i in a for j in b]); return V, [[i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n] for i in range(n // 2) for j in range(n)]


class Guide:
    def __init__(self, f):
        self.f = f; self.o = []; self.m = {}
        for k, c in (('mint', MINT), ('pale', PALE), ('hill', '#8CC9B5'), ('snow', '#F7FBF9'), ('dark', '#2A211E')):
            m, b = material('sign' + k, srgb(c), .45); b.inputs['Emission Color'].default_value = (*srgb(c), 1); b.inputs['Emission Strength'].default_value = 0 if k == 'dark' else .35; self.m[k] = m

    def clear(self):
        for o in self.o:
            bpy.data.objects.remove(o)
        self.o = []

    def ball(self, p, r, k='mint', s=(1, 1, 1)):
        V, F = _ball(); me = Mesh('sign', V * r * np.array(s) + np.array(p), F, self.m[k]); me.o.pass_index = 1; me.o.visible_shadow = False; self.o.append(me.o); return me

    def line(self, a, b, n=7, r=.0042, k='mint', skip=(.10, .93)):
        for t in np.linspace(*skip, n):
            self.ball(a + (b - a) * t, r * (.8 + .4 * t), k)

    def eye(self, q):
        """The point between the eyes, just in front of the face, and the way the head looks."""
        R, P = q[0]['head'], q[1]['head']; h = self.f.h; to = lambda p: P + R @ (np.asarray(p) - h.head['head']); return to(self.f.e + [0, -.030, 0]), R

    def around(self, q, which):
        """One big ball at the side to look at (0 up, 1 down, 2 and 3 the sides), small ones at the others."""
        c, R = self.eye(q); off = [(0, -.085, .178), (0, -.085, -.158), (-.165, -.085, 0), (.165, -.085, 0)]
        for i, o in enumerate(off):
            p = c + R @ np.array(o); self.ball(p, .0165 if i == which else .0062, 'mint' if i == which else 'pale')
        self.line(c, c + R @ np.array(off[which]), 4, .0036, skip=(.30, .80))

    def eyes(self, q, gx, gz, shut=0):
        """Two plain oval eyes laid on the face."""
        c, R = self.eye(q); h = self.f.h; V = self.f.faceV; T = BVHTree.FromPolygons(V.tolist(), self.f.faceF); P = q[1]['head']
        for sg in (1, -1):
            x, z = sg * .0300 + gx * .0085, -.004 + gz * .0085; hit, n, _, _ = T.ray_cast(Vector(self.f.e + [x, -.2, z]), Vector((0, 1, 0))); n = np.array(n); n = n if n[1] < 0 else -n; t = np.cross([0, 0, 1.], n); t /= np.linalg.norm(t); u = np.cross(n, t); B, F = _ball(); W = np.array(hit) + (B[:, :1] * t * .0058 + B[:, 1:2] * n * .0012 + B[:, 2:] * u * .0088 * (1 - shut)); W = P + (W - h.head['head']) @ R.T; me = Mesh('sign', W, F, self.m['dark']); me.o.pass_index = 1; me.o.visible_shadow = False; self.o.append(me.o)

    def thumb(self, q):
        b = [k for k in q[1] if k.startswith('finger1-3') and k.endswith('R')][0]; R = q[0][b]; h = self.f.h; i = h.idx('body'); w = h.W[i][:, h.order.index(b)] > .6; V = self.f.rig.skin(h.v[i][w], h.W[i][w], *q[:2]); return V[V[:, 2].argmax()]

    def near(self, q):
        c, _ = self.eye(q); t = self.thumb(q) + [0, 0, .022]; self.ball(t, .0135); self.line(c, t, 5, .0040, skip=(.14, .88))

    def far(self, q):
        """A small hill with a snowy top, well beyond the hand."""
        c, _ = self.eye(q); p = np.array([-.02, -1.0, c[2] + .055]); self.line(c, p, 13, .0042, skip=(.05, .84)); n = 64; a = np.linspace(0, 2 * np.pi, n, endpoint=False)
        for (dy, w, ht, k) in ((-.045, .085, .110, 'hill'), (.045, .065, .072, 'pale')):
            b = p + [0, dy, -.085]; r = np.linspace(1, 0, 24); prof = lambda s: 1 - s ** 1.15; V = np.array([(w * s * np.cos(j), w * s * np.sin(j), ht * prof(s)) for s in r for j in a]) + b; F = [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(23) for j in range(n)]
            me = Mesh('sign', V, F, self.m[k]); me.o.pass_index = 1; me.o.visible_shadow = False; self.o.append(me.o)
            if k == 'hill':
                V2 = (V - b)[14 * n:] * [1.05, 1.05, 1.01] + b + [0, 0, .0006]; me = Mesh('sign', V2, [[x - 0 for x in f] for f in F if max(f) < len(V2)], self.m['snow']); me.o.pass_index = 1; me.o.visible_shadow = False; self.o.append(me.o)
