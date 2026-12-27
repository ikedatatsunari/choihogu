"""The gym trainer: face looks, body shape, hair and training clothes on top of the exercise figure."""
import bpy
import numpy as np

import face, ponytail
from figure import Figure, Mesh, Strands, material, srgb
from scipy.spatial import cKDTree

from cloth import Cloth
from garments import along_arm, make_leggings, make_shoe, make_tee, nearest_weights, neck_height, normals, ring_band, sleeve_w, smooth_ring, smoothstep
from mh import Human
from rig import Rig

M = 'macrodetails/'; EX = 'expression/units/'
both = lambda n, w: {n.replace('*', s): w for s in ('l', 'r')}
BODY = {M + 'universal-female-young-averagemuscle-averageweight': .30, M + 'universal-female-young-averagemuscle-minweight': .66, M + 'universal-female-young-maxmuscle-averageweight': .04,
        M + 'proportions/female-young-averagemuscle-averageweight-idealproportions': .9, 'torso/measure-shoulder-dist-decr': 1.0, 'eyes/l-eye-bag-decr': .8, 'eyes/r-eye-bag-decr': .8}
SMILE = {EX + 'asian/mouth-corner-puller': .42, EX + 'asian/eye-left-closure': .10, EX + 'asian/eye-right-closure': .10, 'mouth/mouth-angles-up': .25}
LOOK = dict(skin=dict(base='#F0C2A8', shade='#C98F70', light='#FBE0CC', blush='#E58E7C'), blush=.24, hair='#4B3225',
            eyes=dict(shadow='#C98D71', deep='#7A4A3A', fold='#8E5C49', liner='#231714', amount=1.0), iris=dict(r=.131, dark='#2C1910', light='#6F482C'),
            brow=dict(color='#7A5A48', len=.0400, z=.0190, arch=.0036, tail=.0030, up=.0026, w=.0022, fill=.60, hairs=400), lash=dict(n=64, len=.0076), lips=dict(color='#C8746A', deep='#95483F', light='#EBA498', amount=.74), locks=[],
            wear=dict(top='#23987C', trim='#F6FAF8', legs='#23272C', stripe='#5CC7AC', shoe='#E9EEF0'))
SIDE = lambda sg: (sg, [(.012, .086), (.022, .072), (.040, .058), (.058, .030), (.067, -.005), (.066, -.045), (.060, -.078)], (-.003, .008, .008, .009, .008, .007, .006), .0085, 170, .55)
BANG = lambda sg, x0, x1: (sg, [(x0 * .8, .084), (x0, .068), (x0 + (x1 - x0) * .3, .052), (x0 + (x1 - x0) * .7, .034), (x1, .014)], (-.003, .008, .009, .009, .007), .0050, 60, .3)
WISP = lambda sg: (sg, [(.008, .086), (.014, .070), (.030, .052), (.048, .024), (.060, -.010), (.063, -.040)], (-.003, .007, .007, .007, .006, .005), .0060, 60, .5)
SWEEP = lambda sg: (sg, [(-.004, .088), (.004, .074), (.024, .054), (.046, .030), (.062, .002), (.067, -.030)], (-.003, .010, .011, .010, .008, .006), .0080, 170, .5)
FACES = {
    'A': dict(shape={M + 'asian-female-young': .55, M + 'caucasian-female-young': .45, **both('eyes/*-eye-scale-incr', .95), **both('eyes/*-eye-height2-incr', .35), 'nose/nose-scale-horiz-decr': .5, 'nose/nose-volume-decr': .35, 'nose/nose-point-up': .35, 'nose/nose-scale-vert-decr': .35, 'chin/chin-height-decr': .6, 'head/head-scale-vert-decr': .25,
                     'chin/chin-width-decr': .75, 'chin/chin-triangle': .55, 'head/head-oval': .6, 'head/head-fat-decr': .5, 'head/head-scale-horiz-decr': .25, **both('cheek/*-cheek-bones-incr', .3), 'mouth/mouth-upperlip-volume-incr': .15, 'mouth/mouth-lowerlip-height-decr': .7, 'mouth/mouth-scale-horiz-decr': .3, **both('ears/*-ear-rot-backward', .5), 'mouth/mouth-upperlip-height-decr': .3}, look=dict(locks=[SIDE(1), SIDE(-1), WISP(1)])),
    'B': dict(shape={M + 'asian-female-young': .85, M + 'caucasian-female-young': .15, **both('eyes/*-eye-scale-incr', 1.0), **both('eyes/*-eye-height2-incr', .75), 'nose/nose-scale-horiz-decr': .55, 'nose/nose-volume-decr': .35, 'nose/nose-point-up': .4, 'nose/nose-scale-vert-decr': .45, 'chin/chin-height-decr': .75, 'head/head-scale-vert-decr': .35,
                     'chin/chin-width-decr': .75, 'chin/chin-triangle': .45, 'head/head-oval': .75, 'head/head-fat-decr': .35, 'head/head-scale-horiz-decr': .35, 'mouth/mouth-lowerlip-height-decr': .6, 'mouth/mouth-scale-horiz-decr': .45, 'mouth/mouth-upperlip-height-decr': .2, **both('ears/*-ear-rot-backward', .5)}, sculpt=dict(jaw=.04, eyes=.25),
              look=dict(hair='#5E3F2E', blush=.30, iris=dict(r=.134, dark='#34200F', light='#7D5433'), brow=dict(color='#7F5F4B', arch=.0018, up=.0022, tail=.0026, w=.0026, len=.0385), lips=dict(color='#D67F78', deep='#A2524C', light='#F2AFA6', amount=.70), eyes=dict(shadow='#D49C86', amount=.9),
                        locks=[SIDE(1), SIDE(-1), BANG(1, .004, .012), BANG(1, .010, .026), BANG(-1, .003, .008), BANG(-1, .008, .022), BANG(-1, .014, .036), BANG(1, .016, .040)])),
    'C': dict(shape={M + 'asian-female-young': .40, M + 'caucasian-female-young': .60, **both('eyes/*-eye-scale-incr', .9), **both('eyes/*-eye-height2-incr', .25), 'nose/nose-scale-horiz-decr': .55, 'nose/nose-volume-decr': .4, 'nose/nose-point-up': .25, 'nose/nose-scale-vert-decr': .4, 'chin/chin-height-decr': .6, 'head/head-scale-vert-decr': .2,
                     'chin/chin-width-decr': .7, 'chin/chin-triangle': .7, 'head/head-oval': .5, 'head/head-fat-decr': .65, 'head/head-scale-horiz-decr': .25, **both('cheek/*-cheek-bones-incr', .45), 'mouth/mouth-lowerlip-height-decr': .6, 'mouth/mouth-scale-horiz-decr': .3, 'mouth/mouth-upperlip-height-decr': .2, **both('ears/*-ear-rot-backward', .5)}, sculpt=dict(jaw=.045, cheek=.02, eyes=.19),
              look=dict(skin=dict(base='#E6B392', shade='#BD8060', light='#F6D3BD', blush='#D97F69'), hair='#33221B', brow=dict(color='#5E4538', arch=.0034, up=.0025, tail=.0032, w=.0025), lips=dict(color='#BF6960', deep='#883E38', light='#E0958A', amount=.74), locks=[SWEEP(1), SWEEP(1), SIDE(1), SIDE(-1), WISP(-1)])),
}


def merge(a, b):
    return {k: merge(a[k], b[k]) if isinstance(a.get(k), dict) and k in b else b.get(k, a.get(k)) for k in {**a, **b}}


def sculpt(h, k):
    """Our own changes to the base face, made on the whole mesh so that eyes and lashes follow: bigger eyes, a slimmer lower face and neck."""
    v = h.v; e = {s: v[h.idx(f'joint-{s}-eye')].mean(0) for s in 'lr'}; ez = e['l'][2]; ey = e['l'][1]; g = np.exp
    front = smoothstep(ey + .075, ey + .02, v[:, 1]); headz = smoothstep(ez - .150, ez - .115, v[:, 2])
    w = 1 - k['jaw'] * smoothstep(ez - .012, ez - .075, v[:, 2]) * smoothstep(ey + .10, ey + .03, v[:, 1]) * headz - k['cheek'] * g(-((v[:, 2] - ez + .030) / .030) ** 2) * smoothstep(ey + .10, ey + .03, v[:, 1])
    v = v * np.stack([w, np.ones(len(v)), np.ones(len(v))], 1)
    for s, c in e.items():
        d = v - c; f = g(-((d[:, 0] / .034) ** 2 + (d[:, 2] / .030) ** 2)) * smoothstep(.045, .02, d[:, 1]); f = np.maximum(f, smoothstep(.034, .0165, np.linalg.norm(d, axis=1))); v = v + (d * [k['eyes'], k['eyes'] * .6, k['eyes'] * k['open']]) * f[:, None]
    n0, n1 = v[h.idx('joint-neck')].mean(0), v[h.idx('joint-head')].mean(0); t = np.clip((v[:, 2] - n0[2]) / (n1[2] - n0[2]), -1, 2); c = n0 + (n1 - n0) * t[:, None]; r = np.linalg.norm(v[:, :2] - c[:, :2], axis=1); f = smoothstep(-.35, .25, t) * smoothstep(1.25, .75, t) * smoothstep(.095, .070, r)
    v[:, :2] = v[:, :2] - (v[:, :2] - c[:, :2]) * (k['neck'] * f)[:, None]; v = v * (1.266 / h.head['neck01'][2]); h.v = v; h._bones(); b = v + [0, 0, h.floor]; h.raw = np.stack([b[:, 0], b[:, 2], -b[:, 1]], 1) * 10; h.head_scale = (np.zeros(3), 1.0); return h


class Trainer(Figure):
    def __init__(self, who='A', samples=24, hair_strands=42000, dressed=True):
        bpy.ops.wm.read_factory_settings(use_empty=True); w = FACES[who]; self.look = merge(LOOK, w['look'])
        h = self.h = Human({**BODY, **SMILE, **w['shape']}, head=1.075); sculpt(h, {**dict(jaw=.035, cheek=.015, eyes=.20, open=1.0, neck=.14), **w.get('sculpt', {})}); self.rig = Rig(h)
        self.dressed = dressed; self._body(); self._eyes(); self._hair(hair_strands)
        if dressed:
            self._clothes()
        self._stage(samples); self.gaze = (0, 0); self.rest = self.rig.pose({})
        for o in bpy.data.objects:
            o.pass_index = 0 if o.name == 'floor' else 9 if o.name.startswith(('hair', 'cap', 'tail')) else 1

    def _skin_material(self):
        m, b = material('skin', rough=.45, Subsurface_Weight=.16, Subsurface_Scale=.008); b.inputs['Subsurface Radius'].default_value = (1, .35, .2); b.inputs['Specular IOR Level'].default_value = .42; nt = m.node_tree; L = nt.links.new
        col, rough, cover = face.paint(self.h, self.look, lambda P: ponytail.edge(self.h, P))
        uv = nt.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'face'; tex = []
        for n, a, c in (('facecol', col, True), ('facerough', rough, False), ('facecover', cover, False)):
            t = nt.nodes.new('ShaderNodeTexImage'); t.image = face.image(n, a, c); t.extension = 'CLIP'; t.interpolation = 'Cubic'; L(uv.outputs[0], t.inputs[0]); tex.append(t)
        a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'col'; x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; L(tex[2].outputs[0], x.inputs[0]); L(a.outputs[0], x.inputs[6]); L(tex[0].outputs[0], x.inputs[7]); L(x.outputs[2], b.inputs['Base Color'])
        r = nt.nodes.new('ShaderNodeMix'); L(tex[2].outputs[0], r.inputs[0]); r.inputs[2].default_value = .47; L(tex[1].outputs[0], r.inputs[3]); L(r.outputs[0], b.inputs['Roughness'])
        return m

    def _body(self):
        h = self.h; F = h.groups['body']; self.bodyF = [f for f, _ in F]; v = h.v; hid = self._hidden(); keep = [i for i, f in enumerate(self.bodyF) if not all(hid[k] for k in f)]
        base = np.tile(srgb(self.look['skin']['base']), (len(v), 1)); O = h.order; hand = h.W[:, [i for i, b in enumerate(O) if b.startswith('finger') and b[8] in '23']].sum(1)[:, None] * .22; base = base * (1 - hand) + np.array(srgb('#DE8F7E')) * hand
        sc = ((v[:, 2] > h.head['eye.L'][2] - .1) * smoothstep(-.004, .006, ponytail.edge(h, v)) * ~ponytail.on_ear(h, v))[:, None]; base = base * (1 - sc) + np.array(srgb('#2E1F18')) * sc
        self.tuck = -normals(v, self.bodyF) * ((.014 * smoothstep(-.001, -.014, neck_height(v)) * ((v[:, 2] > 1.1) & (np.abs(v[:, 0]) < .2))) + .006 * (sleeve_w(h, h.W) > .3) * smoothstep(.62, .50, along_arm(h, v)))[:, None] if self.dressed else np.zeros_like(v); self.body = Mesh('body', v, [self.bodyF[i] for i in keep], self._skin_material(), 2); self.body.colors('col', base)
        u0, u1, v0, v1 = face.BOX; uv = self.body.o.data.uv_layers.new(name='face'); uv.data.foreach_set('uv', np.array([((h.vt[t][0] - u0) / (u1 - u0), (h.vt[t][1] - v0) / (v1 - v0)) for i in keep for t in F[i][1]], np.float32).ravel())
        self.close = sum(h.delta(f'expression/units/asian/eye-{s}-closure') for s in ('left', 'right'))

    def _hidden(self):
        h = self.h; v = h.v; n = len(v)
        if not self.dressed:
            return np.zeros(n, bool)
        O = h.order; arm = sleeve_w(h, h.W) > .3; hands = h.W[:, [i for i, b in enumerate(O) if b.startswith(('finger', 'wrist', 'metac'))]].sum(1) > .1; t = along_arm(h, v)
        return (arm & (t < .40) & (neck_height(v) < -.012)) | (~arm & ~hands & (neck_height(v) < -.016) & (v[:, 2] > .105) & (np.abs(v[:, 0]) < .27)) | (v[:, 2] < .05)

    def _clothes(self):
        """Training T-shirt, leggings with a side stripe, running shoes and a sports watch."""
        h = self.h; self.cloth = []; c = self.look['wear']; tee, leg = make_tee(h), make_leggings(h); self._neckline(tee)
        near = lambda g, l: np.min(np.linalg.norm(g.tight[:, None] - g.tight[l][None], axis=2), 1)
        def pins(g, pick, r, base):
            p = np.full(len(g.tight), base)
            for l in g.loops:
                if pick(g.tight[l].mean(0)):
                    p = np.maximum(p, smoothstep(r, 0, near(g, l)))
            return p
        mid = lambda c: abs(c[0]) < .05
        for l in tee.loops:
            if mid(tee.loose[l].mean(0)) and tee.loose[l, 2].mean() < .9:
                tee.loose[l, 2] = .765
        for l in leg.loops:
            if leg.tight[l, 2].mean() < .3:
                leg.loose[l, 2] = leg.tight[l, 2] = .070
        arm = sleeve_w(h, tee.W) > .3; t = along_arm(h, tee.tight)
        cs = Cloth(tee, pins(tee, lambda c: c[2] > 1.1 and mid(c), .055, .010), np.where(arm, .010, .016), np.where(arm, .0032, .0032 + .004 * smoothstep(.90, .82, tee.tight[:, 2])), size=1.010, bend=.40, shear=.30)
        ct = Cloth(leg, pins(leg, lambda c: c[2] > .7, .05, .30), np.full(len(leg.tight), .004), np.full(len(leg.tight), .0016), size=1.0, bend=.3)
        # trims are drawn from smooth values stored on the cloth, so that their edges stay crisp: sleeve end and hem on the shirt, the stripe down the leg
        edge = np.where(arm, 1 - smoothstep(0, .05, np.min([near(tee, l) for l in tee.loops if not mid(tee.tight[l].mean(0))], 0)), 0)
        P = leg.tight; sg = np.where(P[:, 0] > 0, 1, -1); q = P * np.stack([sg, np.ones_like(sg), np.ones_like(sg)], 1); H, K, A = (h.head[f'{b}.L'] for b in ('upperleg01', 'lowerleg01', 'foot')); z = q[:, 2]; ax = np.where(z[:, None] > K[2], K + (H - K) * ((z - K[2]) / (H[2] - K[2]))[:, None], A + (K - A) * ((z - A[2]) / (K[2] - A[2]))[:, None]); side = 1 - np.abs(q[:, 1] - ax[:, 1] - .004) / .03; side = np.where(q[:, 0] > ax[:, 0], side, 0)
        for cl, name, color, trim, val, cut, scale in ((cs, 'tee', c['top'], c['trim'], edge, .72, 520), (ct, 'leggings', c['legs'], c['stripe'], np.clip(side, 0, 1), .70, 700)):
            g = cl.g; m = self._fabric(name, srgb(color), scale, .18, .62, .10); nt = m.node_tree; b = nt.nodes['Principled BSDF']; at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'trim'; r = nt.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value = cut - .015; r.inputs[2].default_value = cut + .015; mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[6].default_value = (*srgb(color), 1); mx.inputs[7].default_value = (*srgb(trim), 1)
            nt.links.new(at.outputs['Fac'], r.inputs[0]); nt.links.new(r.outputs[0], mx.inputs[0]); nt.links.new(mx.outputs[2], b.inputs['Base Color']); b.inputs['Specular IOR Level'].default_value = .35
            me = Mesh(g.name, g.loose, g.faces, m, 2); self._rest_attr(me, g.loose); a = me.o.data.attributes.new('trim', 'FLOAT', 'POINT'); a.data.foreach_set('value', val.astype(np.float32)); so = me.o.modifiers.new('t', 'SOLIDIFY'); so.thickness = .0016; so.offset = -1; self.cloth.append((cl, me))
        self.bands = []
        def band(name, V, F, m, W, sub=1):
            me = Mesh(name, V, F, m, sub); self._rest_attr(me, V); self.bands.append((me, V, W))
        up = np.array([0, -.42, 1]) / np.hypot(1, .42); tm, _ = material('neck', srgb(c['trim']), .7); V, F = ring_band(h, self.neck_ring, up, [(-.005, .0015), (-.005, .0058), (.002, .0070), (.009, .0056), (.011, .0035), (.009, .0012), (.002, .0005)]); band('neckband', V, F, tm, nearest_weights(tee, V))
        # watch on the left wrist
        wr, el = h.head['wrist.L'], h.head['lowerarm01.L']; d = (el - wr) / np.linalg.norm(el - wr); cn = wr + d * .030; skin = h.v[h.idx('body')]; k = np.abs((skin - cn) @ d) < .010; k &= np.linalg.norm(skin - cn, axis=1) < .06; S = skin[k]; x = np.cross(d, [0, 1, 0]); x /= np.linalg.norm(x); y = np.cross(d, x); a = np.arctan2((S - cn) @ y, (S - cn) @ x); rad = np.linalg.norm((S - cn) - ((S - cn) @ d)[:, None] * d, axis=1); T = np.linspace(-np.pi, np.pi, 48, endpoint=False); R = np.array([rad[np.argsort(np.abs(np.angle(np.exp(1j * (a - u)))))[:6]].max() for u in T])
        for _ in range(6):
            R = (np.roll(R, 1) + 2 * R + np.roll(R, -1)) / 4
        ring = cn + (np.cos(T) * R)[:, None] * x + (np.sin(T) * R)[:, None] * y; bm, _ = material('strap', srgb('#20262B'), .55); V, F = ring_band(h, ring, d, [(-.0075, .0005), (-.0070, .0026), (0, .0032), (.0070, .0026), (.0075, .0005)]); W = np.zeros((1, len(h.order))); W[0] = h.W[h.idx('body')][np.argmin(np.linalg.norm(skin - cn, axis=1))]; band('strap', V, F, bm, np.repeat(W, len(V), 0))
        back = skin[h.W[h.idx('body')][:, [i for i, b in enumerate(h.order) if b.startswith('metacarpal') and b.endswith('.L')]].sum(1) > .5]; back = back.mean(0); fn = normals(h.v, self.bodyF); mc = [i for i in h.idx('body') if np.linalg.norm(h.v[i] - cn) < .035]; best = max(mc, key=lambda i: fn[i] @ np.array([.55, .55, .62])); o = fn[best] - d * (fn[best] @ d); o /= np.linalg.norm(o); s = np.cross(d, o); rr = max((S - cn) @ o); face_c = cn + o * (rr + .0042)
        V = [face_c + d * (i * .0155) + s * (j * .0135) + o * (k * .0038) for k in (-1, 1) for j in (-1, 1) for i in (-1, 1)]; F = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]]; gm, _ = material('watch', srgb('#14181C'), .18); band('watch', np.array(V), F, gm, np.repeat(W, 8, 0), 0); bv = self.bands[-1][0].o.modifiers.new('b', 'BEVEL'); bv.width = .0032; bv.segments = 4
        lm, lb = material('shoe', srgb(c['shoe']), .6); nt = lm.node_tree; at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'paint'; sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(at.outputs[0], sp.inputs[0])
        def ramp(i, lo, hi):        # 1 between lo and hi of one stored value
            r = nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.interpolation = 'LINEAR'; e = r.color_ramp.elements; e[0].position = lo - .004; e[0].color = (0, 0, 0, 1); e[1].position = lo + .004; e[1].color = (1, 1, 1, 1)
            for p, k in ((hi - .004, 1), (hi + .004, 0)):
                x = e.new(p); x.color = (k, k, k, 1)
            nt.links.new(sp.outputs[i], r.inputs[0]); return r.outputs[0]
        last = None
        for color, parts in ((c['top'], ((0, .40, .53), (1, .20, .62))), (c['legs'], ((2, -.1, .30), (1, .60, 1.1)))):
            f = nt.nodes.new('ShaderNodeMath'); f.operation = 'MULTIPLY'; [nt.links.new(ramp(*q), f.inputs[k]) for k, q in enumerate(parts)]; x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.inputs[6].default_value = (*srgb(c['shoe']), 1); x.inputs[7].default_value = (*srgb(color), 1); nt.links.new(f.outputs[0], x.inputs[0])
            if last:
                nt.links.new(last, x.inputs[6])
            last = x.outputs[2]
        nt.links.new(last, lb.inputs['Base Color']); sm, _ = material('sole', srgb('#FFFFFF'), .55)
        for sd in 'LR':
            V, F, sole, W = make_shoe(h, sd); V, F, sole, W, paint = self._trainers(V, F, sole, W, c); me = Mesh('shoe' + sd, V, F, [lm, sm], 1); me.colors('paint', paint); me.o.data.polygons.foreach_set('material_index', sole.astype(np.int32)); self.bands.append((me, V, W))

    def _trainers(self, V, F, sole, W, c):
        """Turns the plain shoe into a running shoe: finer mesh, a thick sole that flares a little, a slanted side band and a dark collar."""
        from garments import catmull
        q = [f for f in F if len(f) == 4]; keep = np.array([s for f, s in zip(F, sole) if len(f) == 4]); caps = [(f, s) for f, s in zip(F, sole) if len(f) != 4]
        z = V[:, 2].copy(); y0, y1 = V[:, 1].max(), V[:, 1].min(); t = (y0 - V[:, 1]) / (y0 - y1); V = V.copy(); V[:, 2] = np.where(z > .001, z + .007 * smoothstep(0, .02, z), 0); cx = V[:, 0].mean()
        col = np.stack([(t - (V[:, 2] - .03) * 3.2).clip(0, 1), (z * 10).clip(0, 1), t], 1)
        return V, F, sole, W, col

    # --- the swinging tail ------------------------------------------------
    def settle(self, q, frames=26, hold=14):
        super().settle(q, frames, hold); [self._swing(q, k == 0) for k in range(140)]

    def step(self, q, reset=False, show=True):
        self._swing(q, reset); super().step(q, reset, show)

    def _swing(self, q, reset=False):
        r = self.rig; h = self.h
        if not hasattr(self, 'swing'):
            i = h.idx('body'); O = h.order; low = h.W[:, [k for k, b in enumerate(O) if b.startswith(('lowerarm', 'wrist', 'finger', 'metac'))]].sum(1); self.near = np.array([k for k in i if h.v[k, 2] > .85 and low[k] < .2 and h.v[k, 1] > -.08 and np.linalg.norm(h.v[k] - self.tailL[0]) > .045][::2]); self.nrm0 = normals(h.v, self.bodyF); self.swing = ponytail.Swing(self.tailL); self.lock_s = [ponytail.Swing(g, keep=lambda t: .12 * (1 - t) + .016, r=.006, near=.03) for g in self.lock_g]; self.face_i = np.array([k for k in i if h.v[k, 2] > 1.27 and h.v[k, 1] < h.head['eye.L'][1] + .10][::2])
        # only the few body points the hair can touch are moved along, with their normals
        def near(i, gap):
            V = r.skin(np.concatenate([h.v[i], h.v[i] + self.nrm0[i] * .01]), np.concatenate([h.W[i]] * 2), *q[:2]); p, n = V[:len(i)], V[len(i):] - V[:len(i)]; n /= np.linalg.norm(n, axis=1, keepdims=True); return cKDTree(p + n * gap), n
        R = q[0]['head']; T = q[1]['head'] - R @ h.head['head']; self.swing.step(R, T, *near(self.near, .006 if self.dressed else 0), reset); f = near(self.face_i, 0); [w.step(R, T, *f, reset) for w in self.lock_s]

    def step_show(self, q):
        super().step_show(q); self.glint.location = q[1]['head'] + np.array([-.80, -2.0, .62]); R, T = q[0]['head'], q[1]['head'] - q[0]['head'] @ self.h.head['head']; self.band.set(self.band_v @ R.T + T); L = self.lock_v @ R.T + T; self.locks.set(L + np.array([w.x - (g @ R.T + T) for w, g in zip(self.lock_s, self.lock_g)])[self.lock_own]); self.tail.set(ponytail.tail(self.swing.x, self.tailO, R[:, 0]))

    def _eyes(self):
        super()._eyes(); m = self.eyes.o.data.materials[0]; nt = m.node_tree; b = nt.nodes['Principled BSDF']; t = next(n for n in nt.nodes if n.type == 'TEX_IMAGE'); hs = next(n for n in nt.nodes if n.type == 'HUE_SAT')
        alpha = t.image; t2 = nt.nodes.new('ShaderNodeTexImage'); t2.image = face.image('iris', face.eye_texture(self.look)[::1]); nt.links.new(t2.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .12; b.inputs['Coat Weight'].default_value = .5; b.inputs['Coat Roughness'].default_value = .02

    def _hair(self, n):
        h = self.h; m = bpy.data.materials.new('hair'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); out = nt.nodes.new('ShaderNodeOutputMaterial'); b = nt.nodes.new('ShaderNodeBsdfHairPrincipled'); b.parametrization = 'COLOR'
        b.inputs['Color'].default_value = (*srgb(self.look['hair']), 1); b.inputs['Roughness'].default_value = .30; b.inputs['Radial Roughness'].default_value = .42; nt.links.new(b.outputs[0], out.inputs[0])
        ml = m.copy(); ml.node_tree.nodes['Principled Hair BSDF'].inputs['Color'].default_value = (*(np.array(srgb(self.look['hair'])) * .62), 1); dk, _ = material('lash', srgb('#1A1210'), .5); br, _ = material('brow', srgb(self.look['brow']['color']), .7); B, U = face.hairs(h, self.bodyF, self.look); S = ponytail.grow(h, self.bodyF, n); LK, self.lock_own = ponytail.locks(h, self.bodyF, self.look['locks'])
        self.hair = [(S, Strands('hair', S, m, .00034, .6, .25)), (B, Strands('brow', B, br, .00011)), (U, Strands('lash', U, dk, .00021, .1))]
        self.lock_v = LK; self.lock_g = np.array([LK[self.lock_own == k].mean(0) for k in range(len(self.look['locks']))]); self.locks = Strands('hair_locks', LK, ml, .00026, .25)
        self.tailO = ponytail.tail_offsets(); self.tailL = ponytail.tail_rest(h); self.tail = Strands('tail', ponytail.tail(self.tailL, self.tailO), m, .00042, .35)
        V, Fb = ponytail.band(h); bm, _ = material('tie', srgb('#23987C'), .7); self.band = Mesh('band', V, Fb, bm, 1); self.band_v = V; self.cap = type('Nothing', (), dict(o=bpy.data.objects.new('nothing', None)))

    def _stage(self, samples):
        super()._stage(samples); bpy.context.scene.cycles.diffuse_bounces = 1
        # a soft window-like glint in the eyes: seen in reflections only
        l = bpy.data.lights.new('glint', 'AREA'); l.energy = 9; l.size = .55; l.color = (1, .98, .95); o = bpy.data.objects.new('glint', l); o.location = (-.80, -2.0, self.h.head['eye.L'][2] + .60); o.visible_diffuse = False
        from mathutils import Vector
        o.rotation_euler = (Vector(self.h.head['eye.L'] * [0, 1, 1]) - o.location).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.collection.objects.link(o); l.diffuse_factor = 0 if hasattr(l, 'diffuse_factor') else 1; self.glint = o
