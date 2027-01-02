"""The exercise figure: body, clothes, hair, chair and light, posed frame by frame and rendered with Blender (bpy)."""
import math, warnings
import bpy
import numpy as np
from mathutils import Matrix, Vector

from cloth import Cloth
from garments import make_shoe, make_sweater, make_trousers, nearest_weights, neck_height, normals, ring_band, smooth_ring, smoothstep
from hair import brows, grow, hairline, lashes, on_ear
from mh import DATA, MH, Human, read_obj, to_blender
from rig import Rig, axis_rot, blend, unit

warnings.filterwarnings('ignore')
M = 'macrodetails/'
EX = 'expression/units/asian/'
SHAPE = {
    M + 'asian-female-young': 1.0,
    M + 'universal-female-young-averagemuscle-averageweight': .45,
    M + 'universal-female-young-averagemuscle-minweight': .55,
    M + 'proportions/female-young-averagemuscle-averageweight-idealproportions': .5,
    # a soft, closed-mouth smile
    EX + 'mouth-corner-puller': .95,
    EX + 'eye-left-opened-up': .18,
    EX + 'eye-right-opened-up': .18,
    'mouth/mouth-upperlip-height-decr': .55,
    'mouth/mouth-lowerlip-height-decr': .75,
    'mouth/mouth-upperlip-volume-decr': .3,
    'mouth/mouth-lowerlip-volume-decr': .4,
}


def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)


def material(name, color=(1, 1, 1), rough=.6, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough
    for k, v in kw.items():
        b.inputs[k.replace('_', ' ')].default_value = v
    return m, b


STANDING = {'stand-reach', 'hip-circle', 'calf-stretch', 'p-quad'}
DESK = {'calf-stretch': (-.40, .795), 'p-quad': (-.40, .795), 'p-desk-back': (-.80, .575)}      # middle (y), height of the table top
# how each move is best seen: angle, middle of the picture, height it covers (default: whole body, slightly from the figure's right)
VIEW = {'calf-stretch': dict(az=-58, target=(0, -.06, .80), height=1.90), 'p-quad': dict(az=-58, target=(0, -.06, .80), height=1.90), 'p-desk-back': dict(az=-58, target=(0, -.36, .66), height=1.70),
        'p-eye-move': dict(target=(0, -.1, 1.01), height=.60), 'p-near-far': dict(az=-52, target=(0, -.20, .90), height=1.08), **{m: dict(target=(0, -.12, .90), height=1.08) for m in ('wrist', 'eye-rest', 'p-palm-press', 'p-finger')}}

HIGH = {'reach-up', 'side-bend', 'p-triceps', 'p-arm-raise', 'stand-reach'}      # hands go above the head: these need the room overhead


class Mesh:
    def __init__(self, name, v, faces, mat, sub=0):
        me = bpy.data.meshes.new(name); me.from_pydata(np.asarray(v).tolist(), [], [list(map(int, f)) for f in faces]); me.shade_smooth()
        self.o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(self.o)
        for m in (mat if isinstance(mat, list) else [mat]):
            me.materials.append(m)
        if sub:
            s = self.o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = sub

    def set(self, v):
        self.o.data.vertices.foreach_set('co', np.asarray(v, np.float32).ravel()); self.o.data.update()

    def colors(self, name, c):
        a = self.o.data.attributes.new(name, 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([c, np.ones((len(c), 1))], 1).astype(np.float32).ravel())


class Strands:
    def __init__(self, name, S, mat, r0, r1=.15, root=1):
        n, p, _ = S.shape; cu = bpy.data.hair_curves.new(name); cu.add_curves([p] * n)
        self.o = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(self.o); cu.materials.append(mat)
        t = np.tile(np.linspace(0, 1, p), n); rad = r0 * (1 - (1 - r1) * t ** 2.2) * np.minimum(1, root + t * 12)
        (cu.attributes.get('radius') or cu.attributes.new('radius', 'FLOAT', 'POINT')).data.foreach_set('value', rad.astype(np.float32))
        self.set(S)

    def set(self, S):
        self.o.data.attributes['position'].data.foreach_set('vector', np.asarray(S, np.float32).ravel()); self.o.data.update_tag()


class Figure:
    def __init__(self, sweater='#23987C', samples=24, hair_strands=26000, face=None):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        h = self.h = Human({**SHAPE, **{EX + k: v for k, v in (face or {}).items()}}, head=1.07); self.rig = Rig(h)
        self._body(); self._eyes(); self._clothes(sweater); self._hair(hair_strands); self._stage(samples)
        self.gaze = (0, 0); self.rest = self.rig.pose({}); names = ['body', 'eyes', 'sweater', 'trousers', 'neckband', 'tee', 'shoe', 'brow', 'hair', 'lash', 'cap']
        for o in bpy.data.objects:   # numbers tell the drawing step what belongs together (0 = floor, 9 = hair)
            k = next((i for i, n in enumerate(names) if o.name.startswith(n)), 12); o.pass_index = 0 if o.name == 'floor' else 3 if k == 4 else 9 if k in (8, 10) else k + 1

    # --- body -------------------------------------------------------------
    def _body(self):
        h = self.h; F = h.groups['body']; self.bodyF = [f for f, _ in F]; self.bi = h.idx('body')
        uv = np.zeros((len(h.v), 2)); [uv.__setitem__(i, h.vt[t]) for f, ts in F for i, t in zip(f, ts)]
        def mask(n):
            im = bpy.data.images.load(f'{DATA}/textures/mpfb_{n}.jpg'); w, q = im.size; px = np.array(im.pixels[:]).reshape(q, w, -1)[..., 0]
            return px[np.clip((uv[:, 1] * q).astype(int), 0, q - 1), np.clip((uv[:, 0] * w).astype(int), 0, w - 1)]
        e = {s: h.head[f'eye.{s}'] for s in 'LR'}; v = h.v
        base = np.tile(srgb('#E8B498'), (len(v), 1)); pink, lip = np.array(srgb('#DE8F7E')), np.array(srgb('#C4685F'))
        def tint(w, c, k):
            nonlocal base
            w = np.clip(w * k, 0, 1)[:, None]; base = base * (1 - w) + c * w
        for s, sg in (('L', 1), ('R', -1)):
            tint(np.exp(-(np.linalg.norm((v - e[s] - [sg * .016, 0, -.036]) * [1, .3, 1.15], axis=1) / .017) ** 2) * (v[:, 1] < e[s][1] + .03), pink, .50)
        nose = np.array([0, e['L'][1] - .035, e['L'][2] - .035]); tint(np.exp(-(np.linalg.norm(v - nose, axis=1) / .014) ** 2), pink, .28)
        tint(mask('ears'), pink, .35); tint(mask('eyelids'), pink, .3); tint(mask('lips'), lip, .6); tint(mask('fingernails'), np.array(srgb('#F3C6B4')), .8)
        hand = h.W[:, [i for i, b in enumerate(h.order) if b.startswith('finger') and b[8] in '23']].sum(1); tint(hand, pink, .22)
        m, b = material('skin', rough=.46, Subsurface_Weight=.22, Subsurface_Scale=.012)
        b.inputs['Subsurface Radius'].default_value = (1, .35, .18); b.inputs['Specular IOR Level'].default_value = .35
        nt = m.node_tree; a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'col'; nt.links.new(a.outputs[0], b.inputs['Base Color'])
        # skin that the clothes hide is left out, so that it can never show through them
        O = h.order; hid = np.zeros(len(v), bool)
        d = np.array([min(np.linalg.norm(p - h.head[f'wrist.{s}']) for s in 'LR') for p in v]); arm = h.W[:, [i for i, b in enumerate(O) if b.startswith(('upperarm', 'lowerarm'))]].sum(1)
        hid |= (arm > .4) & (d > .105); hid |= (neck_height(v) < -.012) & (v[:, 2] > .11) & (arm < .5) & (np.abs(v[:, 0]) < .27) & (h.W[:, [i for i, b in enumerate(O) if b.startswith(('finger', 'wrist', 'metac'))]].sum(1) < .1)
        hid |= v[:, 2] < .05
        F = [f for f in self.bodyF if not all(hid[i] for i in f)]
        # the last skin under the collar is tucked in, so that it stays below the cloth when the back bends
        self.tuck = -normals(v, self.bodyF) * (.016 * smoothstep(0, -.014, neck_height(v)) * ((v[:, 2] > 1.1) & (np.abs(v[:, 0]) < .2)))[:, None]
        self.body = Mesh('body', v, F, m, 1); self.body.colors('col', base)
        # eyelids closing, used while the eyes rest
        self.close = sum(h.delta(f'expression/units/asian/eye-{s}-closure') for s in ('left', 'right'))
        self.blinkable = True

    def _eyes(self):
        h = self.h; d = f'{MH}/eyes'; v, vt, g = read_obj(f'{d}/high-poly/high-poly.obj'); raw = h.raw; sc = {}; rows = []; on = False
        for line in open(f'{d}/high-poly/high-poly.mhclo'):
            t = line.split()
            if len(t) == 4 and t[0].endswith('_scale'):
                k = 'xyz'.index(t[0][0]); sc[k] = abs(raw[int(t[1]), k] - raw[int(t[2]), k]) / float(t[3])
            elif t[:1] == ['verts']:
                on = True
            elif on and len(t) == 9:
                rows.append([float(x) for x in t])
            elif on and rows and len(t) != 9:
                break
        R = np.array(rows); I = R[:, :3].astype(int); P = np.einsum('ik,ikj->ij', R[:, 3:6], raw[I]) + R[:, 6:9] * [sc[0], sc[1], sc[2]]
        P = to_blender(P); P[:, 2] -= h.floor; c, k = h.head_scale; P = c + (P - c) * k; self.eye_v = P; F = [f for q in g.values() for f in q]
        m, b = material('eye', rough=.08); b.inputs['Coat Weight'].default_value = .6
        self.eyes = Mesh('eyes', P, [f for f, _ in F], m); me = self.eyes.o.data; uvl = me.uv_layers.new(name='uv')
        uvl.data.foreach_set('uv', np.array([vt[t] for _, ts in F for t in ts], np.float32).ravel())
        nt = m.node_tree; tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = bpy.data.images.load(f'{d}/materials/brown_eye.png'); hs = nt.nodes.new('ShaderNodeHueSaturation')
        hs.inputs['Saturation'].default_value = .8; hs.inputs['Value'].default_value = 1.25; nt.links.new(tx.outputs[0], hs.inputs['Color']); nt.links.new(hs.outputs[0], b.inputs['Base Color'])
        gt = nt.nodes.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = .9; nt.links.new(tx.outputs['Alpha'], gt.inputs[0]); nt.links.new(gt.outputs[0], b.inputs['Alpha'])   # the clear outer layer

    # --- clothes ----------------------------------------------------------
    def _fabric(self, name, color, scale, bump, rough=.88, sheen=.25):
        m, b = material(name, color, rough); b.inputs['Sheen Weight'].default_value = sheen; b.inputs['Sheen Roughness'].default_value = .4; b.inputs['Specular IOR Level'].default_value = .2
        nt = m.node_tree; a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'rest'; n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 3
        soft = nt.nodes.new('ShaderNodeTexNoise'); soft.inputs['Scale'].default_value = 26; soft.inputs['Detail'].default_value = 2; b2 = nt.nodes.new('ShaderNodeBump'); b2.inputs['Strength'].default_value = .55; b2.inputs['Distance'].default_value = .006
        nt.links.new(a.outputs['Vector'], soft.inputs['Vector']); nt.links.new(soft.outputs[0], b2.inputs['Height'])
        bp = nt.nodes.new('ShaderNodeBump'); nt.links.new(b2.outputs[0], bp.inputs['Normal']); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .002
        nt.links.new(a.outputs['Vector'], n.inputs['Vector']); nt.links.new(n.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
        return m

    def _rest_attr(self, mesh, v):
        a = mesh.o.data.attributes.new('rest', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', np.asarray(v, np.float32).ravel())

    def _neckline(self, sw):
        """Even out the cut edge at the neck, and let the cloth next to it follow."""
        l = [l for l in sw.loops if sw.tight[l].mean(0)[2] > 1.1 and abs(sw.tight[l].mean(0)[0]) < .05][0]; ring = smooth_ring(sw.tight[l]); d = np.linalg.norm(sw.tight[:, None] - ring[None], axis=2)
        near = d.min(1); self.neck_ring = ring; v = sw.tight.copy(); v[l] = ring[d[l].argmin(1)]; w = smoothstep(.06, .02, near)[:, None]; w[l] = 0
        for _ in range(12):
            v = v * (1 - w) + (sw.smooth @ v) * w
        sw.loose += v - sw.tight; sw.tight = v

    def _clothes(self, sweater):
        h = self.h; self.cloth = []
        green, navy, white = srgb(sweater), srgb('#36465C'), srgb('#F4F2EC')
        kn, de = self._fabric('knit', green, 260, .5), self._fabric('trousers', navy, 420, .25, .8, .12)
        sw, tr = make_sweater(h, 1, hem=.77), make_trousers(h, 1)
        self._neckline(sw)
        def pins(g, pick, r, base):
            p = np.full(len(g.tight), base)
            for l in g.loops:
                if pick(g.tight[l].mean(0)):
                    d = np.min(np.linalg.norm(g.tight[:, None] - g.tight[l][None], axis=2), 1); p = np.maximum(p, smoothstep(r, 0, d))
            return p
        n = len(sw.tight); arm = np.abs(sw.tight[:, 0]) > .19
        # the hem is snapped level so that its edge is clean
        for g, z in ((sw, .765), (tr, None)):
            for l in g.loops:
                c = g.loose[l].mean(0)
                if z and c[2] < .8 and abs(c[0]) < .05:
                    g.loose[l, 2] = z
                if g is tr and c[2] < .3:
                    g.loose[l, 2] = .062; g.tight[l, 2] = .062
        cs = Cloth(sw, pins(sw, lambda c: c[2] > 1.1, .055, .006), np.where(arm, .016, .026), np.where(arm & (np.min([np.linalg.norm(sw.tight - h.head[f'wrist.{s}'], axis=1) for s in 'LR'], 0) < .06), .0014, 0) + np.where(arm & (np.min([np.linalg.norm(sw.tight - h.head[f'wrist.{s}'], axis=1) for s in 'LR'], 0) < .06), 0, 1) * np.where(sw.tight[:, 2] < .90, .0035 + .009 * smoothstep(.92, .84, sw.tight[:, 2]), .0035), size=1.015, bend=.40, shear=.30)
        ct = Cloth(tr, pins(tr, lambda c: c[2] > .7, .05, .006), np.where(tr.tight[:, 2] > .74, .003, .028), np.full(len(tr.tight), .002), size=1.012, bend=.35)
        for c, m in ((cs, kn), (ct, de)):
            g = c.g; me = Mesh(g.name, g.loose, g.faces, m, 2); self._rest_attr(me, g.loose)
            so = me.o.modifiers.new('t', 'SOLIDIFY'); so.thickness = .0022; so.offset = -1
            self.cloth.append((c, me))
        # knitted neckband, a white T-shirt edge under it, cuffs and hem band
        self.bands = []; ring = self.neck_ring
        up = unit([0, -.42, 1]); wt, _ = material('tee', white, .8)
        def band(name, V, F, m, W, sub=1):
            me = Mesh(name, V, F, m, sub); self._rest_attr(me, V); self.bands.append((me, V, W))
        V, F = ring_band(h, ring, up, [(-.006, .002), (-.006, .0085), (.004, .0105), (.014, .0085), (.017, .0055), (.014, .002), (.004, .001)])
        band('neckband', V, F, kn, nearest_weights(sw, V))
        V, F = ring_band(h, ring, up, [(.006, -.006), (.010, .003), (.0235, .0005), (.0245, -.002), (.020, -.006)])
        band('tee', V, F, wt, nearest_weights(sw, V))
        lm, lb = material('shoe', srgb('#8F9BA6'), .7); sm, _ = material('sole', srgb('#FBFAF6'), .6)
        for s in 'LR':
            V, F, sole, W = make_shoe(h, s); me = Mesh('shoe' + s, V, F, [lm, sm], 1); me.o.data.polygons.foreach_set('material_index', sole.astype(np.int32)); self.bands.append((me, V, W))

    # --- hair -------------------------------------------------------------
    def _hair(self, n):
        h = self.h; m = bpy.data.materials.new('hair'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
        out = nt.nodes.new('ShaderNodeOutputMaterial'); b = nt.nodes.new('ShaderNodeBsdfHairPrincipled'); b.parametrization = 'COLOR' if hasattr(b, 'parametrization') else None
        b.inputs['Color'].default_value = (*srgb('#33241D'), 1); b.inputs['Roughness'].default_value = .34; b.inputs['Radial Roughness'].default_value = .5
        for k in ('Random Color', 'Random Roughness'):
            if k in b.inputs:
                b.inputs[k].default_value = .35
        nt.links.new(b.outputs[0], out.inputs[0]); dk, _ = material('lash', srgb('#2A1E1A'), .6); br, _ = material('brow', srgb('#4A352B'), .7)
        self.hair = [(S, Strands(nm, S, mt, r)) for nm, S, mt, r in (('hair', grow(h, self.bodyF, strands=n), m, .00042), ('brow', brows(h, self.bodyF), br, .00020), ('lash', lashes(h), dk, .00016))]
        # a dark cap under the strands keeps the scalp from showing
        F = [f for f in self.bodyF if hairline(h, h.v[f]).min() > .004 and h.v[f][:, 2].min() > h.head['eye.L'][2] - .08 and not on_ear(h, h.v[f]).any()]
        N = np.zeros_like(h.v); fa = np.array(self.bodyF); d = np.cross(h.v[fa[:, 2]] - h.v[fa[:, 0]], h.v[fa[:, 3]] - h.v[fa[:, 1]]); [np.add.at(N, fa[:, q], d) for q in range(4)]
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); cm, _ = material('cap', srgb('#33241E'), .8)
        self.cap_v = h.v + N * .0016; self.cap = Mesh('cap', self.cap_v, F, cm, 1)

    # --- room -------------------------------------------------------------
    def _stage(self, samples):
        sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles; c.samples = samples; c.use_denoising = True; c.denoising_quality = 'FAST'; c.denoising_prefilter = 'FAST'; c.use_adaptive_sampling = True; c.adaptive_threshold = .03
        c.max_bounces = 5; c.diffuse_bounces = 2; c.glossy_bounces = 2; c.transmission_bounces = 3; c.transparent_max_bounces = 6; c.caustics_reflective = c.caustics_refractive = False
        sc.render.use_persistent_data = True; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .0
        w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.86, .93, 1, 1); bg.inputs[1].default_value = .62
        def light(name, loc, tgt, power, size, col):
            l = bpy.data.lights.new(name, 'AREA'); l.energy = power; l.size = size; l.color = col; o = bpy.data.objects.new(name, l); o.location = loc
            o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
        light('key', (-2.3, -3.0, 2.9), (0, 0, .9), 135, 1.1, (1, .95, .88)); light('fill', (2.6, -2.2, 1.4), (0, 0, .9), 26, 2.2, (.88, .95, 1)); light('rim', (2.6, 1.0, 2.3), (0, 0, 1.0), 60, 1.0, (1, .97, .92))
        # the floor only catches the shadow; the picture is laid over the app's own background colour afterwards
        sc.render.film_transparent = True; fm, _ = material('floor', (.8, .8, .8), .9); fl = Mesh('floor', [(-9, -9, 0), (9, -9, 0), (9, 9, 0), (-9, 9, 0)], [[0, 1, 2, 3]], fm); fl.o.is_shadow_catcher = True
        self._chair()

    def _box(self, name, size, loc, mat, bevel, rot=(0, 0, 0), taper=1.0):
        x, y, z = (s / 2 for s in size); V = [(sx * x * (taper if sz < 0 else 1), sy * y * (taper if sz < 0 else 1), sz * z) for sz in (-1, 1) for sy in (-1, 1) for sx in (-1, 1)]
        F = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]]; me = Mesh(name, V, F, mat); o = me.o; o.location = loc; o.rotation_euler = rot
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 5; self.chair.append(o); return o

    def _chair(self, seat=.385):
        self.chair = []; wood, _ = material('wood', srgb('#D2A679'), .45); cu = self._fabric('cushion', srgb('#B9C9C2'), 300, .4)
        nt = wood.node_tree; tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (40, 40, 3); nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 2
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[6].default_value = (*srgb('#C8996B'), 1); mx.inputs[7].default_value = (*srgb('#DDB68C'), 1)
        nt.links.new(tc.outputs['Object'], mp.inputs[0]); nt.links.new(mp.outputs[0], nz.inputs['Vector']); nt.links.new(nz.outputs[0], mx.inputs[0]); nt.links.new(mx.outputs[2], nt.nodes['Principled BSDF'].inputs['Base Color'])
        y = .05; self._box('seat', (.46, .44, .055), (0, y, seat - .0275), cu, .026); self._box('pan', (.43, .41, .022), (0, y, seat - .062), wood, .008)
        self._desk(wood)
        for sx in (-1, 1):
            self._box('legF', (.036, .036, seat - .05), (sx * .20, y - .185, (seat - .05) / 2), wood, .010, (-.05, sx * .06, 0), .62)
            self._box('legB', (.036, .036, seat - .05), (sx * .20, y + .20, (seat - .05) / 2), wood, .010, (.10, sx * .06, 0), .62)
            self._box('post', (.030, .030, .46), (sx * .185, y + .235, seat + .16), wood, .010, (-.13, 0, 0))
        o = self._box('back', (.44, .045, .24), (0, y + .262, seat + .30), cu, .021, (-.13, 0, 0)); self.seat = seat

    def _desk(self, wood):
        """A light table, for the moves that lean on one."""
        keep, self.chair = self.chair, []; top, _ = material('desktop', srgb('#EFE9DF'), .5)
        self._box('desk', (.70, .36, .026), (0, 0, -.013), top, .009)
        for sx in (-1, 1):
            for sy in (-1, 1):
                self._box('deskleg', (.028, .028, 1), (sx * .31, sy * .145, -.526), wood, .009)
        self.desk, self.chair = self.chair, keep

    def scene(self, move, size=(690, 759)):
        """Chair for seated moves, table where the move leans on one, and a frame that fits the reach."""
        stand = move in STANDING; desk = DESK.get(move)
        for o in self.chair:
            o.hide_render = stand
        for i, o in enumerate(self.desk):
            o.hide_render = desk is None
            if desk:
                y, z = desk; o.location.y = y + (0 if i == 0 else (-.145, .145)[(i - 1) % 2])
                o.location.z = z - .013 if i == 0 else (z - .026) / 2
                if i:
                    o.scale.z = z - .026
        self.camera(size, **{'stand': stand, 'near': move not in HIGH, **VIEW.get(move, {})})

    def camera(self, size=(690, 759), az=-16, el=5, dist=6.2, target=None, height=None, stand=False, near=False):
        custom = target or height; target = target or ((0, -.05, .93) if stand else (0, -.12, .745)); height = height or (2.02 if stand else 1.70)
        """az: degrees towards the figure's right side. height: metres of the picture's height at the figure."""
        if near and not custom:       # nothing above the head: come closer, with the feet where they were
            target = (*target[:2], target[2] - height * .47 * (1 - 1 / 1.19)); height /= 1.19
        sc = bpy.context.scene; a, e = math.radians(az), math.radians(el); t = Vector(target)
        loc = t + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * dist
        c = bpy.data.cameras.new('cam'); c.sensor_fit = 'VERTICAL'; c.sensor_height = 24; c.lens = 24 * dist / height
        o = bpy.data.objects.new('cam', c); o.location = loc; o.rotation_euler = (t - loc).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o); sc.camera = o
        sc.render.resolution_x, sc.render.resolution_y = size

    # --- frames -----------------------------------------------------------
    def settle(self, q, frames=26, hold=14):
        """Dress the figure: ease from the rest pose into q and let the cloth calm down."""
        for k in range(frames + hold):
            self.step(blend(self.rest, q, min(1, (k + 1) / frames), self.rig), reset=k == 0, show=False)

    def step(self, q, reset=False, show=True):
        r = self.rig
        for c, _ in self.cloth:
            g = c.g; ti = r.skin(g.tight, g.W, *q[:2]); c.step(ti, normals(ti, g.faces), r.skin(g.loose, g.W, *q[:2]), reset=reset)
        if show:
            self.step_show(q)

    def lids(self, closed):
        return self.close * closed

    def step_show(self, q):
        """Puts the pose, with the cloth as it lies now, into the scene."""
        r = self.rig; h = self.h; closed, gx, gz, _ = q[2]
        for c, me in self.cloth:
            g = c.g; x = g.smooth @ c.x
            for _ in range(14):
                x = x * (1 - g.soft) + (g.smooth @ x) * g.soft
            for s, w in g.top.items():
                d = q[1][f'lowerarm01.{s}'] - q[1][f'upperarm01.{s}']; up = smoothstep(.0, .6, float((q[0]['spine01'].T @ d)[2] / np.linalg.norm(d)))
                across = getattr(self, 'round_cap', 0) * smoothstep(.10, .70, float((q[0]['spine01'].T @ d)[0] / np.linalg.norm(d)) * (-1 if s == 'L' else 1))
                if across > 0:      # an arm held across the chest: the sleeve's shoulder is eased flat
                    for _ in range(42):
                        x = x * (1 - g.cap[s] * across) + (g.smooth @ x) * g.cap[s] * across
                if up > 0:
                    for _ in range(60):
                        x = x * (1 - w * up) + (g.smooth @ x) * w * up
            for l in g.loops:       # the cut follows the mesh in small steps: draw hem and cuffs as one even line
                if g.tight[l].mean(0)[2] > 1.1 and abs(g.tight[l].mean(0)[0]) < .05:
                    continue        # the collar band sits on this one
                p = x[l]
                for _ in range(14):
                    for a in (.5, -.46):
                        p = p + a * ((np.roll(p, 1, 0) + np.roll(p, -1, 0)) / 2 - p)
                x[l] = p
            me.set(x)
        v = h.v + self.tuck + self.lids(closed)
        self.body.set(r.skin(v, h.W, *q[:2]))
        for me, V, W in self.bands:
            me.set(r.skin(V, W, *q[:2]))
        if (gx, gz) != self.gaze:   # the eyes alone turn
            v = self.eye_v.copy()
            for s, m in (('L', v[:, 0] > 0), ('R', v[:, 0] < 0)):
                c = h.head[f'eye.{s}']; v[m] = c + (v[m] - c) @ (axis_rot((0, 0, 1), gx * 32) @ axis_rot((1, 0, 0), -gz * 24)).T
            self.eyes.set(v); self.gaze = (gx, gz)
        R, P = q[0]['head'], q[1]['head']; T = np.eye(4); T[:3, :3] = R; T[:3, 3] = P - R @ h.head['head']; T = Matrix(T.tolist())
        for o in (self.eyes.o, self.cap.o, *(x.o for _, x in self.hair)):   # moves with the head as one piece
            o.matrix_world = T

    def render(self, path):
        """Writes a layered picture: the finished light, plus colour, light, normal and depth for the illustrated look."""
        sc = bpy.context.scene; vl = sc.view_layers[0]; vl.use_pass_normal = vl.use_pass_z = vl.use_pass_diffuse_color = vl.use_pass_diffuse_direct = vl.use_pass_diffuse_indirect = vl.use_pass_object_index = True; vl.cycles.use_pass_shadow_catcher = True
        im = sc.render.image_settings
        if hasattr(im, 'media_type'):
            im.media_type = 'MULTI_LAYER_IMAGE'
        im.file_format = 'OPEN_EXR_MULTILAYER'; im.color_depth = '16'; im.exr_codec = 'ZIP'; sc.render.filepath = path; bpy.ops.render.render(write_still=True)
