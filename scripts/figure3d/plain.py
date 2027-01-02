"""The trainer as a simplified figure: no drawn face, a smooth head with a soft nose ridge, sculpted hair, one calm finish."""
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter

import mhair, muse, ponytail, sportswear, trainer
from figure import Mesh, material, srgb

LOOKS = {
    # A: matte, warm skin and satin black hair
    'matte': dict(skin='#E9C4B0', blush='#DF9683', blush_w=.30, hand=.14, rough=.58, sss=.35, spec=.32, coat=0, hair='#1C1715', hair_rough=.60),
    # B: one pale, glazed tone for the whole body, like a porcelain figure
    'porcelain': dict(skin='#EADCCF', blush='#EADCCF', blush_w=0, hand=0, rough=.34, sss=.35, spec=.5, coat=.35, hair='#22262A', hair_rough=.34)}
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
_HL = PchipInterpolator([0, 10, 22, 34, 44, 52, 62, 72, 84, 98, 112, 126, 142, 160, 180], [.0640, .0585, .0440, .0225, .0060, -.0030, -.0075, -.0080, -.0060, -.0170, -.0330, -.046, -.056, -.063, -.066])


def hairline(h, p):
    """>0 inside the hair (metres from its edge): an even line, arched round the ear."""
    e, c = mhair.skull(h); x = p[..., 0] - mhair.PART * sm(.03, -.05, p[..., 1] - c[1]); a = np.degrees(np.arctan2(np.abs(x), -(p[..., 1] - c[1]))); a = np.hypot(a, 3) - 3 * np.exp(-a / 20); f = (p[..., 2] - e[2] - _HL(a)) * np.interp(a, [0, 30, 50, 70], [1, .85, .7, 1]); y, z = p[..., 1] - e[1], p[..., 2] - e[2]
    ear = np.where(np.abs(p[..., 0]) > .045, (np.hypot((y - .0680) / .0262, (z + .0170) / .0330) - 1) * .024, 1); return np.minimum(f, ear)


class Plain(muse.Muse):
    TAIL = None

    def __init__(self, samples=24, look='matte', dressed=True):
        self.pl = LOOKS[look]; self.TAIL = self._tail; super().__init__(samples, 0, dressed)

    # --- skin and head ----------------------------------------------------
    def _skin_material(self):
        k = self.pl; m, b = material('skin', rough=k['rough'], Subsurface_Weight=k['sss'], Subsurface_Scale=.006, Coat_Weight=k['coat'], Coat_Roughness=.22); b.subsurface_method = 'RANDOM_WALK'; b.inputs['Subsurface Radius'].default_value = (1, .42, .26); b.inputs['Specular IOR Level'].default_value = k['spec']
        a = m.node_tree.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'tone'; m.node_tree.links.new(a.outputs[0], b.inputs['Base Color']); return m

    def _body(self):
        h = self.h; k = self.pl; self._head(); super()._body(); O = h.order; hand = h.W[:, [i for i, b in enumerate(O) if b.startswith('finger') and b[8] in '23']].sum(1)[:, None] * k['hand']
        base = np.tile(srgb(k['skin']), (len(h.v), 1)); self.body.colors('tone', base * (1 - hand) + np.array(srgb(k['blush'])) * hand)
        V, F = self.faceV, self.faceF; me = Mesh('face', V, F, self.body.o.data.materials[0]); e = self.e; X, Z = np.abs(V[:, 0]), V[:, 2] - e[2]; w = (k['blush_w'] * np.exp(-((X - .046) / .020) ** 2 - ((Z + .034) / .014) ** 2))[:, None]; c = np.array(srgb(k['skin'])) * (1 - w) + np.array(srgb(k['blush'])) * w; r = (.22 * np.exp(-np.clip(-hairline(h, V), 0, 1) / .0016))[:, None]; me.colors('tone', c * (1 - r) + np.array(srgb('#7A5647')) * r)      # roots: the skin darkens softly into the hair
        d, j = self.tree0.query(V, k=6); w6 = 1 / (d + .0006) ** 2; W = (h.W[self.bi0[j]] * (w6 / w6.sum(1, keepdims=True))[..., None]).sum(1); n = int(len(V) ** .5); W = gaussian_filter(W.reshape(n, n, -1), (2.2, 2.2, 0), mode='nearest').reshape(len(V), -1); W /= W.sum(1, keepdims=True); self.faceM = (me, V, W)

    def _head(self):
        """A calm face surface: the real head's shape with eyes, lips and nostrils smoothed away and a soft nose ridge put back."""
        h = self.h; from scipy.spatial import cKDTree; self.bi0 = h.idx('body'); self.tree0 = cKDTree(h.v[self.bi0]); e = self.e = (h.head['eye.L'] + h.head['eye.R']) / 2; c = e + [0, .085, -.030]; T = BVHTree.FromPolygons(h.v.tolist(), [f for f, _ in h.groups['body']]); n = 221
        az = np.radians(np.linspace(-64, 64, n)); el = np.radians(np.linspace(-62, 56, n)); A, E = np.meshgrid(az, el); D = np.stack([np.sin(A) * np.cos(E), -np.cos(A) * np.cos(E), np.sin(E)], -1); R0 = np.zeros((n, n))
        for i in range(n):
            for j in range(n):
                d = D[i, j]; q = T.ray_cast(Vector(c + d * .3), Vector(-d), .3)[0]; R0[i, j] = np.linalg.norm(np.array(q) - c) if q else np.nan
        R0 = np.where(np.isnan(R0), np.nanmedian(R0), R0); P = D * R0[..., None] + c - e; X, Z = np.abs(P[..., 0]), P[..., 2]
        w = np.ones((n, n)); w *= 1 - .9998 * ((X < .024) & (Z < .002) & (Z > -.058)); w *= 1 - .9995 * (((X - .032) / .027) ** 2 + ((Z + .001) / .022) ** 2 < 1); w *= 1 - .9998 * ((X < .037) & (Z < -.046) & (Z > -.084))
        s = 17; Rs = gaussian_filter(R0 * w, s) / gaussian_filter(w, s); Rs = gaussian_filter(Rs, 9); Q = D * Rs[..., None] + c - e; X, Z = np.abs(Q[..., 0]), Q[..., 2]
        zt = -.0400; up = sm(.004, zt, Z) ** 1.25; low = sm(zt - .0125, zt + .001, Z); hgt = np.where(Z > zt, up, low); wid = np.interp(Z, [-.055, zt, -.02, .004], [.0105, .0095, .0068, .0075]); nose = gaussian_filter(.0165 * hgt * np.exp(-(X / wid) ** 2 * .9), 2.2)
        brow = .0008 * np.exp(-((X - .024) / .028) ** 2 - ((Z - .018) / .012) ** 2) - .0018 * np.exp(-((X - .032) / .021) ** 2 - ((Z + .004) / .014) ** 2)      # a hint of brow and eye hollow
        a, b = np.degrees(np.abs(A)), np.degrees(E); m = sm(58, 42, a) * sm(-62, -48, b) * sm(56, 46, b); R = R0 * (1 - m) + (Rs + nose + brow) * m + .0002
        from scipy.ndimage import maximum_filter, minimum_filter; calm = maximum_filter(R0, 7) - minimum_filter(R0, 7) < .012; calm = calm | (m > .6); calm = minimum_filter(calm.astype(float), 3)      # not where the look jumps from the jaw to the neck
        self.faceV = (D * R[..., None] + c).reshape(-1, 3); self.faceF = [[i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j] for i in range(n - 1) for j in range(n - 1) if m[i:i + 2, j:j + 2].max() > .012 and calm[i:i + 2, j:j + 2].min() > 0]
        # the mesh below gives way
        i = np.where(h.v[:, 2] > e[2] - .16)[0]; r = h.v[i] - c; l = np.linalg.norm(r, axis=1); u = r / l[:, None]; ua, ue = np.degrees(np.arctan2(u[:, 0], -u[:, 1])), np.degrees(np.arcsin(u[:, 2])); ok = (np.abs(ua) < 63.5) & (ue > -61.5) & (ue < 55.5) & (np.abs(h.v[i, 0]) < .2); from scipy.ndimage import map_coordinates
        co = [(ue + 62) / 118 * (n - 1), (ua + 64) / 128 * (n - 1)]; rr, mm = map_coordinates(R, co, order=1, mode='nearest'), map_coordinates(m, co, order=1, mode='nearest'); new = np.minimum(l, np.where(mm > .10, rr - .0012, l)); new = new - .0006 * sm(.0, .03, mm) * (mm < .10); h.v[i[ok]] = (c + u * new[:, None])[ok]; self.sunk = np.zeros(len(h.v), bool); self.sunk[i[ok & (mm > .05) & (map_coordinates(calm, co, order=1, mode='nearest') > .99)]] = True      # under the new face nothing is drawn

    def _hidden(self):
        return super()._hidden() | self.sunk

    def lids(self, closed):
        return 0

    def _eyes(self):
        self.eyes = Mesh('eyes', self.h.v[:3] * 0 + self.e + [0, .08, 0], [[0, 1, 2]], material('none')[0]); self.eyes.o.hide_render = True

    # --- hair -------------------------------------------------------------
    def _hair(self, n):
        h = self.h; k = self.pl; e, cen = mhair.skull(h); T, D = mhair.tie(h); D = D / np.linalg.norm(D); ax = (T - cen) / np.linalg.norm(T - cen); tree, _ = mhair.tree_of(h, self.bodyF); front_ = BVHTree.FromPolygons(self.faceV.tolist(), self.faceF); nt, np_ = 330, 960
        x = np.array([1., 0, 0]); y = np.cross(ax, x); th = np.linspace(.02, np.pi * .93, nt); ph = np.linspace(0, 2 * np.pi, np_, endpoint=False); TH, PH = np.meshgrid(th, ph, indexing='ij'); d = ax * np.cos(TH)[..., None] + (x * np.cos(PH)[..., None] + y * np.sin(PH)[..., None]) * np.sin(TH)[..., None]; r = np.full((nt, np_), np.nan)
        for i in range(0, nt, 3):
            for j in range(0, np_, 3):
                q = tree.ray_cast(Vector(cen + d[i, j] * .3), Vector(-d[i, j]), .3)[0]
                p = front_.ray_cast(Vector(cen + d[i, j] * .3), Vector(-d[i, j]), .3)[0]; p = p if p and np.linalg.norm(np.array(p) - cen) > .05 else None
                if q or p:
                    r[i, j] = max(np.linalg.norm(np.array(x) - cen) for x in (q, p) if x)
        g = r[::3, ::3]; bad = np.isnan(g); w = (~bad).astype(float); g0 = np.where(bad, 0, g); f = lambda a: gaussian_filter(a, 4, mode=('nearest', 'wrap')); g = np.where(bad, f(g0) / np.maximum(f(w), 1e-6), g); g = gaussian_filter(g, 1.2, mode=('nearest', 'wrap')); from scipy.ndimage import map_coordinates
        I, J = np.meshgrid(np.arange(nt) / 3, np.arange(np_) / 3, indexing='ij'); r = map_coordinates(np.concatenate([g, g[:, :2]], 1), [np.minimum(I, g.shape[0] - 1), J], order=1); P = cen + d * r[..., None]; ed = hairline(h, P)
        front = sm(.02, -.06, P[..., 1] - cen[1]); q = PH + .55 * np.tanh((P[..., 0] - mhair.PART) / .045) * np.exp(-np.clip(ed, 0, 1) / .020) * front * -1
        wob = .9 * np.sin(3 * q + 1) + .6 * np.sin(7 * q + 2); lock = np.abs(np.sin(14 * q + wob)) ** .75 - .7; fine = np.abs(np.sin(47 * q + 2.1 * np.sin(5 * q) + .8 * np.sin(3 * TH))) ** .8 - .65; hair = np.sin(150 * q + 3 * np.sin(9 * q)); near = np.exp(-np.abs(ed) / .006); ed = ed + near * (.0030 * (lock + .25) + .0024 * (fine + .25) + .0009 * hair); t = np.clip(ed / .036, 0, 1); body = 1 - (1 - t) ** 2.2; deep = np.clip(ed / .022, 0, 1) * sm(.05, .35, TH)
        thick = (.0085 + .0060 * front * sm(.0, .05, ed)) * body + .0007 * np.clip(ed / .002, 0, 1) - .0007 + deep * (.0021 * lock + .00085 * fine + .00016 * hair); top = np.linalg.norm(T - cen) + .002; s = sm(.30, .03, TH); r2 = (r + thick) * (1 - s) + top * s; V = cen + d * r2[..., None]
        F = [[i * np_ + j, (i + 1) * np_ + j, (i + 1) * np_ + (j + 1) % np_, i * np_ + (j + 1) % np_] for i in range(nt - 1) for j in range(np_)]; V, F, _, _ = sportswear.cut(V.reshape(-1, 3), F, np.zeros((nt * np_, 1)), ed.ravel() + .0004)
        m, b = material('hair', srgb(k['hair']), k['hair_rough'], Sheen_Weight=.12, Sheen_Roughness=.4); b.inputs['Specular IOR Level'].default_value = .38; self.shell = Mesh('hair', V, F, m); self.hair = [(V, self.shell)]
        self.lock_own = np.zeros(0, int); self.lock_v = np.zeros((0, 18, 3)); self.lock_g = np.zeros((0, 18, 3)); self.locks = type('None_', (), dict(set=lambda s, v: None))()
        self.tailO = None; self.tailL = mhair.tail_rest(h, length=.37); V = self._tail(self.tailL, None, (1., 0, 0)); a, c = self.tailN; self.tail = Mesh('tail', V, [[i * c + j, i * c + (j + 1) % c, (i + 1) * c + (j + 1) % c, (i + 1) * c + j] for i in range(a - 1) for j in range(c)], m)
        V, Fb = ponytail.band(h, at=mhair.tie(h)); V = T + (V - T) * 1.25; bm, _ = material('tie', srgb('#2FA584'), .55); self.band = Mesh('band', V, Fb, bm, 1); self.band_v = V; self.cap = type('Nothing', (), dict(o=bpy.data.objects.new('nothing', None)))

    def _tail(self, L, O, side):
        n, c = 120, 150; self.tailN = (n, c); k = np.linspace(0, 1, len(L)); s = np.linspace(0, 1, n); C = np.stack([PchipInterpolator(k, L[:, i])(s) for i in range(3)], 1); C = gaussian_filter(C, (2.5, 0), mode='nearest'); X, Y = ponytail.frame(C, side); a = np.linspace(0, 2 * np.pi, c, endpoint=False); S, A = np.meshgrid(s, a, indexing='ij')
        R = PchipInterpolator([0, .04, .12, .26, .48, .70, .87, .96, 1], [.0090, .0125, .0240, .0325, .0335, .0270, .0160, .0070, .0006])(S); q = A + 1.1 * S + .25 * np.sin(5 * S); deep = sm(.01, .15, S); R = R * (1 + deep * (.15 * (np.abs(np.sin(3.5 * q + .8 * np.sin(2 * q))) ** .7 - .7) + .055 * (np.abs(np.sin(11.5 * q + np.sin(3 * q + 4 * S))) ** .8 - .6) + .010 * np.sin(44 * q)))
        sway = .010 * np.sin(5.2 * s + .4) * s; return (C[:, None] + X[:, None] * (R * np.cos(A) * 1.06 + sway[:, None])[..., None] + Y[:, None] * (R * np.sin(A) * .84)[..., None]).reshape(-1, 3)

    def step_show(self, q):
        self.gaze = (float(q[2][1]), float(q[2][2])); trainer.Trainer.step_show(self, q); me, V, W = self.faceM; me.set(self.rig.skin(V, W, *q[:2]))
