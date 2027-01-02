"""The photo-look trainer: a new head shape, black hair in a high ponytail, natural skin, black sportswear, window light."""
import json, os
import bpy
import numpy as np

import face, mhair, mskin, ponytail, shoes, sportswear, trainer
from garments import normals, smoothstep
from figure import Figure, Mesh, Strands, material, srgb
from mh import Human
from rig import Rig

HERE = os.path.dirname(os.path.abspath(__file__))
SHAPE = json.load(open(os.environ.get('MUSE', HERE + '/muse_shape.json')))
LOOK = trainer.merge(trainer.LOOK, dict(hair='#17110F', locks=[], skin=dict(base='#DDB8A6', shade='#B58672', light='#EFD5C8', blush='#D4828A'), blush=.22,
    brow=dict(color='#5E483D', powder='#8A6857', fill=.60, hairs=1000, line=((.0112, .0095, .0023), (.020, .0133, .0034), (.030, .0160, .0036), (.041, .0170, .0030), (.050, .0156, .0019), (.057, .0128, .0005))), lash_up=1, iris=dict(r=.084, dark='#170D09', light='#5C3B28'), lash=dict(n=120, len=.0062),
    lips=dict(color='#C2636A', deep='#7E343C', light='#E6A0A2', amount=.80), scalp='#2A1D18'))
BALL, IRIS = .0018, .425      # how far forward the eyeballs sit; half angle of the iris
MARK = dict(zip(('tip', 'sub', 'ala', 'corner', 'utop', 'lbot', 'seam', 'chin'), (294, 343, 11673, 7185, 466, 492, 474, 780)))


def warp(h, F):
    """Small smooth moves, equal left and right, on top of the base mesh's own shape sliders."""
    c, s, k = (np.array(F[q]) for q in 'csk'); m = np.array([-1, 1, 1]); G = lambda x, c: np.exp(-(((x[:, None] - c[None]) ** 2).sum(2)) / (2 * s[None] ** 2)); i = np.where(h.v[:, 2] > 1.2)[0]; x = h.v[i]; h.v[i] = x + G(x, c) @ k + G(x, c * m) @ (k * m)


# our own touch-ups: where (from the middle between the eyes), how wide, which way (metres); mirrored to the other side
TWEAK = [((.0262, -.0053, -.0590), .0085, (-.0006, 0, -.0027)), ((.0500, .0080, -.0560), .0130, (.0030, -.0008, 0)), ((.0400, .0060, -.0800), .0120, (.0030, -.0008, 0)), ((0, .0010, -.0980), .0100, (0, 0, .0016)), ((.019, .0040, -.0940), .0085, (.0018, 0, .0004)), ((.0230, -.0050, -.0630), .0034, (0, -.0012, .0013)), ((0, -.0090, -.0725), .0100, (0, -.0042, .0002)), ((.012, -.0080, -.0700), .0080, (0, -.0026, 0)), ((0, -.0040, -.0880), .0150, (0, -.0034, 0)), ((.016, .0020, -.0880), .0160, (0, -.0024, 0)), ((.060, .022, -.070), .024, (-.0085, 0, .0010)), ((.063, .048, -.062), .018, (-.0060, 0, 0)), ((.0174, -.020, -.0418), .006, (-.0016, .0004, 0)), ((.0075, -.026, -.016), .0055, (-.0012, -.0012, 0)), ((0, -.0393, -.0378), .0060, (0, -.0012, 0)), ((.034, -.008, -.030), .014, (.0006, -.0016, 0)), ((.040, -.004, -.092), .016, (-.0022, 0, .0008))]


def tweak(h):
    e = (h.head['eye.L'] + h.head['eye.R']) / 2; i = np.where(h.v[:, 2] > 1.2)[0]
    for c, s, m in TWEAK:
        for sg in (1, -1):
            f = np.array([sg, 1, 1]); h.v[i] += np.exp(-((h.v[i] - e - np.array(c) * f) ** 2).sum(1) / (2 * s * s))[:, None] * (np.array(m) * f)


def ball_front(h, p):
    """How far forward the eyeballs reach behind each point (y)."""
    e = (h.head['eye.L'] + h.head['eye.R']) / 2; I = SHAPE['lids']['iris']; x = np.abs(p[:, 0]); z = p[:, 2] - e[2]; d = .0170 ** 2 - (x - I[0] - .0016) ** 2 - (z - I[2] + .0020) ** 2; q = 1 - ((x - .0324) / .0200) ** 2 - ((z + .0036) / .0150) ** 2
    return e[1] + np.minimum(np.where(d > 0, BALL - np.sqrt(np.maximum(d, 0)), 9), np.where(q > 0, BALL + .0007 - .0160 * np.sqrt(np.maximum(q, 0)), 9))


def closing(h):
    """How the skin moves when the eyes shut: the upper lid comes down to meet the lower one. Also how each lash line moves."""
    C, D, M = [], [], {}
    for s in 'lr':
        up, lo = h.lid[s]; k = lambda P: (np.abs(P[:, 0]) - np.abs(P[0, 0])) / (np.abs(P[-1, 0]) - np.abs(P[0, 0])); ku, kl = k(up), k(lo); lz = np.interp(ku, kl, lo[:, 2]); gap = up[:, 2] - lz; rise = .12 * np.interp(kl, ku, gap); du = np.zeros_like(up); dl = np.zeros_like(lo); du[:, 2] = -gap * 1.22; dl[:, 2] = rise; M[s] = (up, lo)
        for P, d in ((up, du), (lo, dl)):
            C.append(P[::3]); D.append(d[::3])
    C, D = np.concatenate(C), np.concatenate(D); w = .0030; G = lambda a: np.exp(-((a[:, None] - C[None]) ** 2).sum(2) / (2 * w * w)); co = np.linalg.solve(G(C) + .003 * np.eye(len(C)), D); M = {s: (G(L[0]) @ co * .80, G(L[1]) @ co) for s, L in M.items()}; out = np.zeros_like(h.v); e = (h.head['eye.L'] + h.head['eye.R']) / 2; i = np.where(np.linalg.norm(np.abs(h.v) - np.abs(e + [.033, 0, 0]), axis=1) < .05)[0]; out[i] = G(h.v[i]) @ co; return out, M, i


def over_eyes(h, gap=.0010):
    """Lays the lids just outside the eyeballs, and eases the skin beside them along."""
    e = (h.head['eye.L'] + h.head['eye.R']) / 2; I = SHAPE['lids']['iris']; body = h.idx('body')
    for sg in (1, -1):
        p = h.v[body] - e; x = p[:, 0] * sg; z = p[:, 2]; r = .0170; d = r * r - (x - I[0] - .0016) ** 2 - (z - I[2] + .0020) ** 2; y1 = np.where(d > 0, BALL - np.sqrt(np.maximum(d, 0)), 9); q = 1 - ((x - .0324) / .0200) ** 2 - ((z + .0036) / .0150) ** 2; y2 = np.where(q > 0, BALL + .0007 - .0160 * np.sqrt(np.maximum(q, 0)), 9); want = np.minimum(y1, y2) - gap
        near = (np.abs(x - .032) < .0185) & (np.abs(z + .0036) < .0125) & (p[:, 1] < want + .0055); need = np.where(near, np.clip(p[:, 1] - want, 0, .006), 0); hot = need > 0
        from scipy.spatial import cKDTree
        k = np.where((np.abs(x - .032) < .035) & (np.abs(z) < .03) & (p[:, 1] < .01))[0]; T = cKDTree(p[hot]); dist, j = T.query(p[k]); ease = need[hot][j] * np.exp(-(dist / .0045) ** 2); h.v[body[k], 1] -= np.maximum(need[k], ease)
    return h


def lid_edges(h):
    """The lash lines laid exactly on the edge of the lids."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    T = BVHTree.FromPolygons(h.v.tolist(), [f for f, _ in h.groups['body']]); R = {}
    for s in 'lr':
        R[s] = []
        for side, L in enumerate(face.lash_roots(h, s)):
            Q = np.array([np.array(T.find_nearest(Vector(p))[0]) for p in face.along(L, 40)])
            for _ in range(6):
                Q[1:-1] = (Q[:-2] + 2 * Q[1:-1] + Q[2:]) / 4
            # the rim one sees from the front: where the skin ends and the eyeball begins
            way = -1 if side == 0 else 1
            for n in range(1, len(Q) - 1):
                zs = Q[n, 2] - way * .0015 + way * np.arange(0, .0045, .0001); hit = [T.ray_cast(Vector((Q[n, 0], Q[n, 1] - .1, z)), Vector((0, 1, 0)))[0] for z in zs]; y = np.array([p.y if p else 9. for p in hit]); gone = np.where(y > ball_front(h, np.stack([np.full(len(zs), Q[n, 0]), 0 * zs, zs], 1)))[0]
                if len(gone) and gone[0]:
                    Q[n, 1:] = y[gone[0] - 1], zs[gone[0] - 1]
            for _ in range(5):
                Q[1:-1] = (Q[:-2] + 2 * Q[1:-1] + Q[2:]) / 4
            R[s].append(Q)
    h.lid = R; return h


def seam(h):
    """Where the lips meet, as height over the width, read off the finished shape from the front."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    e = (h.head['eye.L'] + h.head['eye.R']) / 2; T = BVHTree.FromPolygons(h.v.tolist(), [f for f, _ in h.groups['body']]); c = h.v[MARK['corner']]; xs = np.linspace(0, .024, 25); zs = np.arange(-.078, -.053, .0002); Z = []
    for x in xs:
        y = np.array([(lambda q: q.y if q else 9.)(T.ray_cast(Vector((x, e[1] - .2, e[2] + z)), Vector((0, 1, 0)))[0]) for z in zs]); y = np.minimum(y, np.median(y) + .012); d = np.convolve(y, np.r_[np.ones(4), -np.ones(4)], 'valid'); Z.append(e[2] + zs[int(np.abs(d).argmax()) + 4])
    k = np.polyfit(np.r_[-xs, xs], np.r_[Z, Z], 4, w=np.r_[1.2 - xs * 20, 1.2 - xs * 20]); x = np.linspace(-.032, .032, 65); z = np.polyval(k, np.clip(x, -.024, .024)); w = np.clip((np.abs(x) - .021) / (abs(c[0]) - .021), 0, 1); h.seam = np.stack([x, z * (1 - w) + c[2] * w], 1); print('seam mm', ((np.array(Z) - e[2]) * 1000).round(1).tolist()); return h


def set_lids(h):
    """Brings the lash lines onto the wanted eye shape (curves from the inner to the outer corner), skin round them following softly."""
    e = (h.head['eye.L'] + h.head['eye.R']) / 2
    for w in (.0075, .006, .005, .0045, .0045):
        C, D = [], []
        for s, sg in (('l', 1), ('r', -1)):
            for P, Q in zip(face.lash_roots(h, s), (SHAPE['lids']['up'], SHAPE['lids']['lo'])):
                Q = np.array(Q); k = (np.abs(P[:, 0]) - abs(P[0, 0])) / (abs(P[-1, 0]) - abs(P[0, 0])); t = np.linspace(0, 1, len(Q)); W = np.stack([np.interp(k, t, Q[:, j]) for j in range(3)], 1) * [sg, 1, 1] + e; W[:, 1] = P[:, 1]; C.append(P); D.append(W - P)
        C, D = np.concatenate(C), np.concatenate(D); G = lambda a, s: np.exp(-((a[:, None] - C[None]) ** 2).sum(2) / (2 * s * s)); A = G(C, w); co = np.linalg.solve(A + .05 * np.eye(len(C)), D); i = np.where(np.linalg.norm(np.abs(h.v) - np.abs(e + [.033, 0, 0]), axis=1) < .05)[0]; h.v[i] += G(h.v[i], w) @ co
    return np.abs(D).max()


def human():
    h = Human(SHAPE['shape']); warp(h, SHAPE['field']); h.v = h.v + .65 * h.delta('neck/measure-neck-height-decr')
    c = h.v[h.idx('joint-neck')].mean(0); jaw = h.v[h.idx('joint-head')].mean(0)[2]; t = np.clip((h.v[:, 2] - c[2]) / (jaw - c[2]), 0, 1); t = np.where(np.abs(h.v[:, 0]) < .14, t * t * (3 - 2 * t), 0)[:, None]; h.v = h.v + t * (h.v - c) * .075; h._bones(); tweak(h); print('lids left over mm', round(1000 * set_lids(h), 2)); h._bones()
    return lid_edges(over_eyes(seam(trainer.sculpt(h, dict(jaw=0, cheek=0, eyes=0, open=1, neck=.25, arm=.20, shoulder=.028, lips=0)))))


def clump(U, seed=6):
    """Lashes lean together in twos and threes and differ in length."""
    rng = np.random.default_rng(seed); U = U.copy(); i = 0; t = np.linspace(0, 1, U.shape[1])[:, None]
    while i < len(U):
        k = int(rng.integers(2, 5)); g = U[i:i + k]; near = np.linalg.norm(g[:, 0] - g[:1, 0], axis=1) < .004; g = g[near]; w = rng.uniform(.45, .9) * t ** 1.6; g = g[:, :1] + (g - g[:, :1]) * rng.uniform(.62, 1.12, (len(g), 1, 1)); U[i:i + len(g)] = g * (1 - w) + g.mean(0) * w + np.array([rng.normal(0, .0007), 0, rng.normal(0, .0004)]) * t ** 2; i += len(g)
    return U


class Muse(trainer.Trainer):
    EDGE, ONEAR, TAIL = staticmethod(mhair.edge), staticmethod(mhair.on_ear), staticmethod(mhair.tail)

    def __init__(self, samples=24, hair_strands=42000, dressed=True):
        bpy.ops.wm.read_factory_settings(use_empty=True); self.look = LOOK; h = self.h = human(); self.rig = Rig(h)
        self.dressed = dressed; self.cloth = []; self.bands = []; self._body(); self._eyes(); self._hair(hair_strands)
        if dressed:
            self._clothes()
        self._stage(samples); self.gaze = (0, 0); self.rest = self.rig.pose({})
        for o in bpy.data.objects:
            o.pass_index = 0 if o.name == 'floor' else 9 if o.name.startswith(('hair', 'cap', 'tail')) else 1

    def _skin_material(self):
        h = self.h; m, b = material('skin', rough=.45, Subsurface_Weight=1., Subsurface_Scale=.0032); b.subsurface_method = 'RANDOM_WALK_SKIN'; b.inputs['Subsurface Radius'].default_value = (1, .30, .16); b.inputs['Specular IOR Level'].default_value = .45; nt = m.node_tree; L = nt.links.new; N = nt.nodes.new
        col, rough, cover, relief = mskin.paint(h, self.look, MARK); uv = N('ShaderNodeUVMap'); uv.uv_map = 'face'; tex = []
        for n, a, c in (('facecol', col, True), ('facerough', rough, False), ('facecover', cover, False), ('facerelief', relief, False)):
            t = N('ShaderNodeTexImage'); t.image = face.image(n, a, c); t.extension = 'CLIP'; t.interpolation = 'Cubic'; L(uv.outputs[0], t.inputs[0]); tex.append(t)
        a = N('ShaderNodeVertexColor'); a.layer_name = 'col'; x = N('ShaderNodeMix'); x.data_type = 'RGBA'; L(tex[2].outputs[0], x.inputs[0]); L(a.outputs[0], x.inputs[6]); L(tex[0].outputs[0], x.inputs[7]); L(x.outputs[2], b.inputs['Base Color'])
        r = N('ShaderNodeMix'); L(tex[2].outputs[0], r.inputs[0]); r.inputs[2].default_value = .46; L(tex[1].outputs[0], r.inputs[3]); L(r.outputs[0], b.inputs['Roughness'])
        at = N('ShaderNodeAttribute'); at.attribute_name = 'rest'; b0 = N('ShaderNodeBump'); b0.inputs['Strength'].default_value = .6; b0.inputs['Distance'].default_value = .0012; L(tex[3].outputs[0], b0.inputs['Height']); v = N('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 1500; L(at.outputs['Vector'], v.inputs['Vector']); b1 = N('ShaderNodeBump'); b1.inputs['Strength'].default_value = .16; b1.inputs['Distance'].default_value = .00018; L(v.outputs[0], b1.inputs['Height']); L(b0.outputs[0], b1.inputs['Normal']); L(b1.outputs[0], b.inputs['Normal'])
        return m

    def _hair(self, n):
        h = self.h; m = bpy.data.materials.new('hair'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); out = nt.nodes.new('ShaderNodeOutputMaterial'); b = nt.nodes.new('ShaderNodeBsdfHairPrincipled'); b.parametrization = 'MELANIN'
        b.inputs['Melanin'].default_value = .97; b.inputs['Melanin Redness'].default_value = .12; b.inputs['Roughness'].default_value = .20; b.inputs['Radial Roughness'].default_value = .35; b.inputs['Random Color'].default_value = .25; b.inputs['Random Roughness'].default_value = .2; nt.links.new(b.outputs[0], out.inputs[0])
        dk, _ = material('lash', srgb('#0E0908'), .5); br, _ = material('brow', srgb(self.look['brow']['color']), .6); B, U = face.hairs(h, self.bodyF, self.look); U = clump(U); k = max(2, round(n / 9000) - 1); S = mhair.comb(h, self.bodyF, kids=k); thick = (80000 / max(len(S), 1)) ** .5
        U, self.lashT = self._lashes(U)
        self.hair = [(S, Strands('hair', S, m, .000085 * thick, .7, .6)), (B, Strands('brow', B, br, .000034)), (U, Strands('lash', U, dk, .000085, .15))]; self.lash0 = U; self.lashS = self.hair[-1][1]; LN = np.array([face.along(h.lid[s][0], 40)[3:] + [0, -.00015, .0001] for s in 'lr']); self.liner = Strands('lashliner', LN, dk, .00030, .9, .1); self.hair.append((LN, self.liner)); self.liner0 = LN
        for name, V, r in (('hairbaby', mhair.baby(h, self.bodyF), .000038), ('hairstray', mhair.stray(S), .000040)):
            self.hair.append((V, Strands(name, V, m, r, .4, .6)))
        self.look = {**self.look, 'locks': mhair.WISPS}; LK, self.lock_own = ponytail.locks(h, self.bodyF, mhair.WISPS); self.lock_v = LK; self.lock_g = np.array([LK[self.lock_own == k].mean(0) for k in range(len(mhair.WISPS))]); self.locks = Strands('hair_locks', LK, m, .000060, .35)
        self.tailO = mhair.tail_offsets(max(8000, n // 3)); self.tailL = mhair.tail_rest(h); self.tail = Strands('tail', mhair.tail(self.tailL, self.tailO), m, .000085 * (26000 / max(8000, n // 3)) ** .5, .5)
        V, Fb = ponytail.band(h, at=mhair.tie(h)); bm, _ = material('tie', srgb('#15120F'), .6); self.band = Mesh('band', V, Fb, bm, 1); self.band_v = V; self.cap = type('Nothing', (), dict(o=bpy.data.objects.new('nothing', None)))

    def _lashes(self, U):
        """For each lash, the place on its lid: side, upper or lower, nearest point of the lash line."""
        T = []
        for r in U[:, 0]:
            s = 'l' if r[0] > 0 else 'r'; d = [np.linalg.norm(L - r, axis=1) for L in self.h.lid[s]]; k = int(d[1].min() < d[0].min()); T.append((s, k, int(d[k].argmin())))
        return U, T

    def _ride(self, p, d):
        a, b = ball_front(self.h, p), ball_front(self.h, p + d); return np.where((a < .5) & (b < .5), np.clip(b - a, -.006, .002), 0)

    def lids(self, closed):
        h = self.h
        if not hasattr(self, 'shut'):
            self.shut, self.shutM, self.shutI = closing(h)
        D = self.shut * closed
        i = self.shutI; D = D.copy(); D[i, 1] += self._ride(h.v[i], D[i])      # the lid slides over the ball, every layer of it keeping its depth
        mv = {s: [m * closed + np.array([0, 1., 0]) * self._ride(L, m * closed)[:, None] for m, L in zip(self.shutM[s], h.lid[s])] for s in 'lr'}
        for s in 'lr':
            for P in mv[s]:
                for _ in range(8):
                    P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4
        U = self.lash0.copy(); a = np.radians(62) * np.clip(closed, -.2, 1)
        for n, (s, k, j) in enumerate(self.lashT):
            r = U[n, 0].copy(); d = U[n] - r
            if k == 0:
                y, z = d[:, 1].copy(), d[:, 2].copy(); d[:, 1] = y * np.cos(a) + z * np.sin(a) * -1 * 0 + y * 0 - np.abs(z) * np.sin(a) * .6; d[:, 2] = z * np.cos(a) + y * np.sin(a)
            U[n] = r + mv[s][k][j] + d
        self.lashS.set(U); self.liner.set(self.liner0 + np.array([mv[s][0][3:] for s in 'lr'])); return D

    def _stage(self, samples):
        """Bright room with windows: a large soft light in front, strong light from both sides behind."""
        from mathutils import Vector
        super()._stage(samples); sc = bpy.context.scene; c = sc.cycles; c.denoising_quality = 'HIGH'; c.denoising_prefilter = 'ACCURATE'; c.max_bounces = 8; c.diffuse_bounces = 2; c.glossy_bounces = 3; c.transmission_bounces = 6; c.transparent_max_bounces = 16; c.use_adaptive_sampling = samples < 64
        L = bpy.data.lights; O = bpy.data.objects; bg = sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (.88, .94, 1, 1); bg.inputs[1].default_value = .26
        def put(n, loc, power, size, col, tgt=(0, 0, 1.15)):
            if n not in L:
                L.new(n, 'AREA'); O.new(n, L[n]); sc.collection.objects.link(O[n])
            l, o = L[n], O[n]; l.energy, l.size, l.color = power, size, col; o.location = loc; o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        put('key', (-1.3, -2.4, 3.0), 112, .9, (1, .975, .95)); put('fill', (2.4, -2.4, 1.4), 9, 2.4, (.92, .96, 1)); put('rim', (2.1, 1.5, 2.3), 95, 1.3, (.96, .98, 1)); put('rim2', (-2.2, .9, 1.8), 80, 1.0, (1, .99, .97)); put('top', (0, .9, 3.3), 40, 1.4, (.95, .97, 1))

    def _eyes(self):
        """Our own eyeballs: a painted ball and a clear, wet outer layer that bulges over the iris."""
        h = self.h; e = (h.head['eye.L'] + h.head['eye.R']) / 2; I = SHAPE['lids']['iris']; r = .0170; self.ball = {s: e + np.array([sg * (I[0] + .0016), BALL, I[2] - .0020]) for s, sg in (('L', 1), ('R', -1))}; n, m = 96, 64
        th = np.linspace(0, np.pi * .62, m); ph = np.linspace(0, 2 * np.pi, n, endpoint=False); T, H = np.meshgrid(th, ph, indexing='ij'); D = np.stack([np.sin(T) * np.cos(H), -np.cos(T), np.sin(T) * np.sin(H)], -1).reshape(-1, 3); F = [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(m - 1) for j in range(n)]
        t = T.ravel(); flat = np.where(t < IRIS, np.cos(IRIS) / np.cos(t) * .5 + .5, 1)[:, None]; bulge = (1 - .006 * np.clip((t - .42) / .2, 0, 1) + .003 + .066 * np.clip(1 - (t / (IRIS * 1.18)) ** 2, 0, 1) ** 1.25)[:, None]; self.ballD = (D * r * flat, D * r * bulge)
        m1, b = material('eye', rough=.16); b.inputs['Specular IOR Level'].default_value = .45; b.inputs['Subsurface Weight'].default_value = .25; b.inputs['Subsurface Scale'].default_value = .002; nt = m1.node_tree; tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = face.image('iris', mskin.eye(self.look, IRIS)); nt.links.new(tx.outputs[0], b.inputs['Base Color'])
        m2 = bpy.data.materials.new('wet'); m2.use_nodes = True; nt = m2.node_tree; nt.nodes.clear(); N = nt.nodes.new; o = N('ShaderNodeOutputMaterial'); mx = N('ShaderNodeMixShader'); fr = N('ShaderNodeFresnel'); fr.inputs[0].default_value = 1.40; tr = N('ShaderNodeBsdfTransparent'); gl = N('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value = .035; L = nt.links.new; L(fr.outputs[0], mx.inputs[0]); L(tr.outputs[0], mx.inputs[1]); L(gl.outputs[0], mx.inputs[2]); L(mx.outputs[0], o.inputs[0])
        k = len(D); cap = [f for f in F if t[f[0]] < .62]; self.eyes = Mesh('eyes', np.concatenate([self.ball[s] + self.ballD[0] for s in 'LR']), F + [[i + k for i in f] for f in F], m1); self.wet = Mesh('eyeswet', np.concatenate([self.ball[s] + self.ballD[1] for s in 'LR']), cap + [[i + k for i in f] for f in cap], m2); self.wet.o.visible_shadow = False
        S0 = [np.array([  .0200 * np.sin(a) * np.cos(b), -.0160 * np.cos(a), .0150 * np.sin(a) * np.sin(b)]) for a in np.linspace(0, np.pi * .62, 40) for b in np.linspace(0, 2 * np.pi, 64, endpoint=False)]; Fs = [[i * 64 + j, i * 64 + (j + 1) % 64, (i + 1) * 64 + (j + 1) % 64, (i + 1) * 64 + j] for i in range(39) for j in range(64)]; ms, bs = material('sclera', srgb('#C6B7B1'), .16, Subsurface_Weight=.3, Subsurface_Scale=.002)
        self.white = Mesh('eyeswhite', np.concatenate([e + np.array([sg * .0324, BALL + .0007, -.0036]) + np.array(S0) * [1, 1, 1] for sg in (1, -1)]), Fs + [[i + len(S0) for i in f] for f in Fs], ms)
        self.white0 = np.concatenate([e + np.array([sg * .0324, BALL + .0007, -.0036]) + np.array(S0) for sg in (1, -1)])
        # the inside of the closed mouth, seen only as the thin line between the lips
        from mathutils import Vector
        from mathutils.bvhtree import BVHTree
        T = BVHTree.FromPolygons(h.v.tolist(), [f for f, _ in h.groups['body']]); xs = np.linspace(-.0262, .0262, 41); zs = np.interp(xs, h.seam[:, 0], h.seam[:, 1]); ys = np.array([min(T.ray_cast(Vector((x, e[1] - .2, z + d)), Vector((0, 1, 0)))[0].y for d in (-.0035, -.0025, -.0015)) for x, z in zip(xs, zs)]); ys = np.convolve(np.pad(ys, 3, 'edge'), np.ones(7) / 7, 'valid') + .0016; mp, _ = material('plug', srgb('#7A3038'), .5); self.plug = Mesh('eyesplug', [(x, y + .0004 * abs(d), z + d * .001) for d in (-2, 0, 2.5) for x, y, z in zip(xs, ys, zs)], [[r * 41 + i, r * 41 + i + 1, (r + 1) * 41 + i + 1, (r + 1) * 41 + i] for r in range(2) for i in range(40)], mp)
        V, Fc = [], []
        for sg in (1, -1):      # the small pink corner by the nose
            c0 = e + np.array([sg * .0196, -.0106, -.0068]); o = len(V); V += [c0 + np.array([  .0042 * np.sin(a) * np.cos(b), -.0026 * np.cos(a), .0021 * np.sin(a) * np.sin(b)]) for a in np.linspace(0, np.pi, 12) for b in np.linspace(0, 2 * np.pi, 20, endpoint=False)]; Fc += [[o + i * 20 + j, o + i * 20 + (j + 1) % 20, o + (i + 1) * 20 + (j + 1) % 20, o + (i + 1) * 20 + j] for i in range(11) for j in range(20)]
        mc, _ = material('corner', srgb('#D08E82'), .22, Subsurface_Weight=.5, Subsurface_Scale=.002); self.corner = Mesh('eyescorner', np.array(V), Fc, mc)
        U = np.stack([.5 + .5 * np.sin(t / 2) / np.sin(np.pi * .31) * np.cos(H.ravel()), .5 + .5 * np.sin(t / 2) / np.sin(np.pi * .31) * np.sin(H.ravel())], 1); uv = self.eyes.o.data.uv_layers.new(name='uv'); uv.data.foreach_set('uv', np.array([U[i % k] for f in F + F for i in f], np.float32).ravel())

    def step_show(self, q):
        from rig import axis_rot
        g = (float(q[2][1]), float(q[2][2])); self.gaze = g; super().step_show(q); R = axis_rot((0, 0, 1), g[0] * 24) @ axis_rot((1, 0, 0), -g[1] * 18)
        flat = min(1., max(0., float(q[2][0])) * 4)
        back = np.zeros(3); shut = float(q[2][0]) > .8
        if not hasattr(self, 'under'):      # behind a shut lid: warm tissue in place of the eyeball, so that no white shines through
            mu, _ = material('under', srgb('#C98F7C'), .6); k = len(self.ballD[0]); self.under = Mesh('eyesunder', np.concatenate([self.ball[s] + self.ballD[0] * .99 for s in 'LR']), [list(p.vertices) for p in self.eyes.o.data.polygons], mu)
        self.under.o.matrix_world = self.eyes.o.matrix_world; self.under.o.hide_render = not shut
        for m in (self.eyes, self.wet, self.white, self.corner):
            m.o.hide_render = shut
        for me, D in ((self.eyes, self.ballD[0]), (self.wet, self.ballD[1] * (1 - flat) + self.ballD[0] * .97 * flat)):
            me.set(np.concatenate([self.ball[s] + back + D @ R.T for s in 'LR'])); me.o.matrix_world = self.eyes.o.matrix_world
        self.plug.o.matrix_world = self.corner.o.matrix_world = self.white.o.matrix_world = self.eyes.o.matrix_world

    def _hidden(self):
        h = self.h; v = h.v
        if not self.dressed:
            return np.zeros(len(v), bool)
        arm = (sportswear.arm_w(h, h.W) > .1) | sportswear.on_arm(h, v, h.W); return (~arm & (np.maximum(sportswear.tank(h, v), np.where(v[:, 2] < .95, sportswear.tights(h, v), -1)) > .016) & (np.abs(v[:, 0]) < .30)) | (v[:, 2] < .05)

    def _body(self):
        super()._body(); h = self.h; v = h.v
        if self.dressed:
            arm = (sportswear.arm_w(h, h.W) > .1) | sportswear.on_arm(h, v, h.W); f = np.maximum(sportswear.tank(h, v), np.where(v[:, 2] < .95, sportswear.tights(h, v), -1)); self.tuck = -normals(v, self.bodyF) * (.0045 * smoothstep(.001, .010, f) * ~arm * (v[:, 2] < 1.30))[:, None]
        else:
            self.tuck = np.zeros_like(v)

    def _knit(self, name, color):
        """Matte stretch knit: a very fine rib, soft pulls across it, a faint sheen at the edges."""
        m, b = material(name, srgb(color), .80); b.inputs['Sheen Weight'].default_value = .22; b.inputs['Sheen Roughness'].default_value = .35; b.inputs['Specular IOR Level'].default_value = .26; nt = m.node_tree; N = nt.nodes.new; L = nt.links.new; at = N('ShaderNodeAttribute'); at.attribute_name = 'rest'; prev = None
        for size, strength, dist, squash in ((9, .40, .0045, (.9, .9, 2.6)), (34, .22, .0018, (.8, .8, 2.4)), (1500, .25, .00025, (1, 1, .55))):
            mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = squash; L(at.outputs['Vector'], mp.inputs[0]); n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = size; n.inputs['Detail'].default_value = 2; L(mp.outputs[0], n.inputs['Vector']); bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = strength; bp.inputs['Distance'].default_value = dist; L(n.outputs[0], bp.inputs['Height'])
            if prev:
                L(prev.outputs[0], bp.inputs['Normal'])
            prev = bp
        L(prev.outputs[0], b.inputs['Normal']); return m

    def _clothes(self):
        h = self.h; self.cloth = []; self.bands = []; mats = dict(tank=self._knit('tank', '#24262B'), tights=self._knit('tights', '#212328'), seam=material('seam', srgb('#15161A'), .7)[0])
        for n, k, V, F, W in sportswear.make(h):
            me = Mesh(n, V, F, mats[k], 1 if n == k else 0); self._rest_attr(me, V); self.bands.append((me, V, W))
        sm, sb = material('shoe', srgb('#E9ECEE'), .6); nt = sm.node_tree; at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'paint'; nt.links.new(at.outputs[0], sb.inputs['Base Color']); L = lambda k: np.array(srgb(k))
        for sd in 'LR':
            for n, V, F, K, W in shoes.make(h, sd, dict(upper=L('#E9ECEE'), shade=L('#C9CED2'), accent=L('#2A2D33'), dark=L('#212328'), sole=L('#FBFBFA'))):
                me = Mesh('shoe' + n + sd, V, F, sm, 1); me.colors('paint', K); self.bands.append((me, V, W))
