"""The trainer's face: a painted skin (make-up included), eyes, brows and lashes. Everything is drawn here from the face's own landmarks."""
import numpy as np
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from numba import njit
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates

from mh import DATA, MH, read_obj, to_blender

BOX = (.735, .985, .345, .645)      # the part of the skin map that holds the face (u0, u1, v0, v1)
N = 2048


def srgb(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def st(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


@njit(cache=True)
def _raster(uv, tri, val, n, out, hit):
    for q in range(len(tri)):
        a, b, c = uv[q, 0], uv[q, 1], uv[q, 2]
        x0, x1 = max(0, int(min(a[0], b[0], c[0])) - 1), min(n - 1, int(max(a[0], b[0], c[0])) + 2); y0, y1 = max(0, int(min(a[1], b[1], c[1])) - 1), min(n - 1, int(max(a[1], b[1], c[1])) + 2)
        d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(d) < 1e-12:
            continue
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                l0 = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d; l1 = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d; l2 = 1 - l0 - l1
                if l0 > -.02 and l1 > -.02 and l2 > -.02:
                    hit[y, x] = 1
                    for k in range(val.shape[1]):
                        out[y, x, k] = l0 * val[tri[q, 0], k] + l1 * val[tri[q, 1], k] + l2 * val[tri[q, 2], k]


def lash_roots(h, s):
    """The lid edges as polylines from the inner to the outer corner: (upper, lower)."""
    c = h.head['eye.' + s.upper()]; sg = 1 if s == 'l' else -1; res = []
    for g in ('2', '1'):
        P = h.v[sorted({i for f, _ in h.groups[f'helper-{s}-eyelashes-{g}'] for i in f})]; x = (P[:, 0] - c[0]) * sg; d = np.linalg.norm(P - c, axis=1); keep = []
        for k in np.linspace(-.0135, .0128, 15) * (np.ptp(x) / .0334):
            j = np.where(np.abs(x - k) < .0016)[0]
            if len(j):
                keep.append(j[d[j].argmin()])
        keep = list(dict.fromkeys(keep)); L = P[keep]; o = np.argsort((L[:, 0] - c[0]) * sg); L = L[o]
        for _ in range(2):
            L[1:-1] = (L[:-2] + 2 * L[1:-1] + L[2:]) / 4
        res.append(L)
    return res


def along(L, n):
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]; t = np.linspace(0, s[-1], n); return np.stack([np.interp(t, s, L[:, k]) for k in range(3)], 1)


def curve_dist(P, L, n=160):
    """Distance from pixels to a polyline, and how far along it (0-1) the nearest point lies."""
    from scipy.spatial import cKDTree
    Q = along(L, n); d, i = cKDTree(Q).query(P.reshape(-1, 3)); return d.reshape(P.shape[:-1]), (i / (n - 1)).reshape(P.shape[:-1])


def brow_line(h, s, look):
    """Middle line of a brow (inner to outer) and its half height along it, just in front of the skin."""
    c = h.head['eye.' + s.upper()]; sg = 1 if s == 'l' else -1; t = np.linspace(0, 1, 24); b = look['brow']
    x = b.get('x0', -.0160) + b['len'] * t; z = b['z'] + b['arch'] * np.sin(np.pi * np.clip(t * .80 + .02, 0, 1)) ** 1.3 + b['up'] * t - b['tail'] * st(.60, 1.08, t)
    return np.stack([c[0] + sg * x, np.full(24, c[1]), c[2] + z], 1), b['w'] * (st(-.30, .36, t) * .90 + .10) * (1 - .80 * st(.42, 1.04, t))


def paint(h, look, hair_edge):
    """Returns colour, roughness and coverage images (N x N) for the face part of the skin map."""
    u0, u1, v0, v1 = BOX; F = h.groups['body']; uvs, tris = [], []; e = (h.head['eye.L'] + h.head['eye.R']) / 2
    for f, ts in F:
        uv = h.vt[ts]
        if uv[:, 0].min() < u0 or uv[:, 0].max() > u1 or uv[:, 1].min() < v0 or uv[:, 1].max() > v1 or h.v[f][:, 2].min() < e[2] - .16:
            continue
        q = np.stack([(uv[:, 0] - u0) / (u1 - u0), (uv[:, 1] - v0) / (v1 - v0)], 1) * (N - 1)
        for a in ((0, 1, 2), (0, 2, 3)):
            uvs.append(q[list(a)]); tris.append([f[k] for k in a])
    P = np.zeros((N, N, 3)); hit = np.zeros((N, N), np.uint8); _raster(np.array(uvs), np.array(tris), h.v, N, P, hit); hit = hit > 0
    idx = distance_transform_edt(~hit, return_distances=False, return_indices=True); P = P[idx[0], idx[1]]
    for k in range(3):
        P[..., k] = gaussian_filter(P[..., k], 3)
    rng = np.random.default_rng(2); noise = lambda s: (lambda g: g / g.std())(gaussian_filter(rng.standard_normal((N, N)), s))
    skin = look['skin']; col = np.tile(srgb(skin['base']), (N, N, 1)); X, Y, Z = np.abs(P[..., 0] - e[0]), P[..., 1] - e[1], P[..., 2] - e[2]; ex = h.head['eye.L'][0]
    def mix(c, w):
        nonlocal col
        w = np.clip(w, 0, 1)[..., None]; col = col * (1 - w) + srgb(c) * w
    blob = lambda x, z, rx, rz, a=0: (lambda dx, dz: np.exp(-((dx * np.cos(a) + dz * np.sin(a)) / rx) ** 2 - ((-dx * np.sin(a) + dz * np.cos(a)) / rz) ** 2))(X - x, Z - z)
    front = st(.075, .045, Y); so = look.get('soft', 0)      # so: how much of the tired-looking shade by nose, lids and mouth is left out
    # shape: warm shadow under the cheekbone, at the temple and beside the nose, light on the high points
    mix(skin['shade'], .42 * blob(ex + .026, -.050, .026, .011, .55) + .22 * blob(ex + .036, .030, .014, .030) + .14 * st(-.088, -.112, Z) * st(.052, .02, Y))
    mix(skin['shade'], .30 * (1 - so) * blob(.0105, -.022, .0035, .020) * front); mix(skin['light'], so * (.40 * blob(.022, -.030, .012, .013) + .30 * blob(ex, .011, .016, .007)) * front); mix(skin['light'], .34 * blob(0, -.018, .0042, .022) * front + .30 * blob(ex + .012, -.021, .015, .008, .35) + .22 * blob(0, .045, .022, .018))
    mix(skin['blush'], look['blush'] * blob(ex + .017, -.034, .020 * (1 - .32 * so), .013 * (1 - .28 * so), .5) * front + .16 * blob(0, -.043, .010, .007) * front)
    # life in the skin: a little red at the nose, nostrils and chin, across the cheeks, uneven like real skin; soft shade under lip, nose and brow
    mix(skin['blush'], (.20 * blob(0, -.046, .007, .006) + .16 * blob(.010, -.047, .004, .005) + .10 * blob(0, -.092, .013, .009) + .08 * (1 - so) * blob(ex * .6, -.026, .030, .010)) * front)
    mix(skin['shade'], (.34 * blob(0, -.0815, .0125, .0036) + .20 * blob(.0035, -.0535, .0060, .0022) + .16 * (1 - so) * blob(ex - .012, .009, .008, .007) + .15 * (1 - so) * blob(.026, -.056, .003, .012, -.5) + .07 * blob(ex + .018, -.070, .016, .016)) * front)
    mix(skin['blush'], np.clip(.025 + .018 * noise(26) + .016 * noise(9), 0, .10) * front); mix('#C98A70', np.clip(.05 * (noise(3.2) - 1.1), 0, .10) * front)
    col *= 1 + .007 * noise(14)[..., None] + .010 * noise(1.6)[..., None]
    rough = np.full((N, N), .47); rough -= .10 * blob(0, -.02, .008, .03) * front + .07 * blob(ex + .012, -.022, .016, .009, .35) + .05 * blob(0, .04, .03, .02); rough += .035 * noise(1.5) + .03 * noise(7)
    # eyes: shadow up to the fold, liner on the lash line with a small lift at the end, soft lower line
    for s in 'lr':
        up, lo = lash_roots(h, s); sg = 1 if s == 'l' else -1; c = h.head['eye.' + s.upper()]; near = np.linalg.norm(P - c, axis=-1) < .045; Q = P[near]; m = look['eyes']
        du, tu = curve_dist(Q, up); dl, tl = curve_dist(Q, lo); x = (Q[:, 0] - c[0]) * sg; above = Q[:, 2] > np.interp(x, (up[:, 0] - c[0]) * sg, up[:, 2]) - .0004
        def put(c_, w):
            full = np.zeros((N, N)); full[near] = w; mix(c_, full)
        put(m['shadow'], .50 * m['amount'] * st(.0125, .001, du) * above * (.55 + .45 * tu)); put(m['deep'], .55 * m['amount'] * st(.0060, .0005, du) * above * st(.25, .95, tu))
        fold = along(up, 40) + [0, 0, .0052] + np.stack([np.zeros(40), np.zeros(40), -.0016 * np.linspace(-1, 1, 40) ** 2], 1); df, tf = curve_dist(Q, fold); put(m['fold'], .58 * np.exp(-(df / .00070) ** 2) * st(0, .2, tf) * st(1.0, .85, tf))
        th = .00055 + .00085 * st(.1, .95, tu); put(m['liner'], .97 * st(th + .00035, th - .00025, du) * st(.02, .14, tu))
        end = up[-1]; wing = np.stack([end, end + [sg * .0026, .0016, .0009], end + [sg * .0048, .0036, .0023]]); dw, tw = curve_dist(Q, wing); put(m['liner'], .92 * st(.0010 * (1 - .8 * tw) + .0002, .0006 * (1 - .9 * tw), dw))
        put(m['deep'], .55 * st(.0022, .0004, dl) * st(.35, .95, tl) * (1 - .75 * so)); put('#E3A08F', .45 * st(.0011, .0002, dl) * st(.75, .3, tl))
        # brow: a soft powdered shape under the drawn hairs
        L, hw = brow_line(h, s, look); bx = (P[..., 0] - c[0]) * sg; xs = (L[:, 0] - c[0]) * sg; dz = np.abs(P[..., 2] - np.interp(bx, xs, L[:, 2])); w = np.interp(bx, xs, hw, left=0, right=0)
        mix(look['brow']['color'], look['brow']['fill'] * st(w * 1.12 + 1e-5, w * .45, dz) * st(xs[0] - .001, xs[0] + .010, bx) * (Y < .035))
    # lips
    from PIL import Image
    lip = np.asarray(Image.open(DATA + '/textures/mpfb_lips.jpg').convert('L'), float)[::-1] / 255; gy, gx = np.mgrid[0:N, 0:N] / (N - 1); q = lip.shape[0]
    lw = map_coordinates(gaussian_filter(lip, 1.0), [(v0 + gy * (v1 - v0)) * q - .5, (u0 + gx * (u1 - u0)) * q - .5], order=3); lw = gaussian_filter(st(.34, .80, lw), 5.0) * front; m = look['lips']
    lp = P[lw > .5]; zc = lp[:, 2].mean(); half = np.abs(lp[:, 0]).max(); mix(m['color'], lw * m['amount']); line = np.interp(P[..., 0], h.seam[:, 0], h.seam[:, 1]) if hasattr(h, 'seam') else h.v[h.idx('joint-mouth')].mean(0)[2]
    mix(m['deep'], lw * .42 * np.exp(-((P[..., 2] - line) / .0010) ** 2)); mix(m['light'], lw * .38 * np.exp(-((P[..., 2] - (line - .0044)) / .0022) ** 2 - (X / (half * .42)) ** 2)); mix(m['deep'], lw * .30 * st(half * .6, half, X))
    rough = rough * (1 - lw) + .30 * lw
    mix('#2E1F18', .95 * st(-.006, .008, hair_edge(P) + .0005 * noise(3)))
    for s in 'lr':     # ears a little warmer
        pass
    cover = st(0, 14, distance_transform_edt(hit)); edge = np.minimum(np.minimum(gx, 1 - gx), np.minimum(gy, 1 - gy)); cover *= st(0, .03, edge)
    return np.clip(col, 0, 1), np.clip(rough, .2, .7), cover


def image(name, a, color=True):
    im = bpy.data.images.new(name, a.shape[1], a.shape[0], float_buffer=not color); im.colorspace_settings.name = 'sRGB' if color else 'Non-Color'
    p = np.ones((*a.shape[:2], 4), np.float32); p[..., :3] = a if a.ndim == 3 else a[..., None]; im.pixels.foreach_set(p.ravel()); im.pack(); return im


def eye_texture(look):
    """White, iris with fine rays, a dark outer ring and the pupil, laid out like the base mesh's eye map."""
    n = 1024; y, x = np.mgrid[0:n, 0:n] / n; out = np.tile(srgb('#F3EFEC'), (n, n, 1)); rng = np.random.default_rng(4); i = look['iris']
    for cx, cy in ((.2905, .2895), (.7055, .7025)):
        dx, dy = x - cx, y - cy; r = np.hypot(dx, dy); a = np.arctan2(dy, dx); near = r < .29
        sh = np.tile(srgb('#DDD3CD'), (n, n, 1)) * (1 - .26 * st(.13, .27, r))[..., None]; sh = sh * (1 - .10 * st(.14, .25, r)[..., None] * np.array([0, .6, .7]))
        R = i['r']; k = np.arange(1, 90); ph = rng.uniform(0, 6.28, 89); am = rng.standard_normal(89) / np.sqrt(k); ray = (am[:, None] * np.sin(k[:, None] * np.linspace(-np.pi, np.pi, 720)[None] + ph[:, None])).sum(0); ray = np.interp(a, np.linspace(-np.pi, np.pi, 720), ray / ray.std())
        t = r / R; ir = srgb(i['dark']) * (1 - st(.95, .30, t))[..., None] + srgb(i['light']) * st(.95, .30, t)[..., None]; ir = ir * (1 + .13 * ray * st(.32, .5, t) * st(1, .8, t))[..., None]
        ir = ir * (1 + .55 * st(.1, .9, -dy / R) * st(.35, .6, t) * st(.98, .75, t))[..., None]      # lit from above, so the lower half glows
        ir = ir * (1 - .75 * st(.80, .98, t))[..., None]; ir = ir * (1 - .96 * st(.44, .36, t))[..., None]
        w = st(1.08, .93, t)[..., None]; lid = (1 - .42 * st(.015, .085, dy))[..., None]; out = np.where(near[..., None], (sh * (1 - w) + ir * w) * lid, out)      # the upper lid shades the eye
    return np.clip(out, 0, 1)


def hairs(h, faces, look, seed=5):
    """Brow hairs and lashes as strands."""
    rng = np.random.default_rng(seed); v = h.v; e = h.head['eye.L']; tris = [t for f in faces for t in ((f[0], f[1], f[2]), (f[0], f[2], f[3]))]
    tris = [t for t in tris if v[t[0], 1] < e[1] + .06 and abs(v[t[0], 2] - e[2]) < .08]; tree = BVHTree.FromPolygons(v.tolist(), tris); B, U = [], []
    for s, sg in (('l', 1), ('r', -1)):
        rng = np.random.default_rng(seed); L, hw = brow_line(h, s, look); t0 = np.linspace(0, 1, len(L))
        for _ in range(look['brow']['hairs']):
            t = rng.random(); t = t if t > .12 or rng.random() < .5 else rng.random(); q = rng.uniform(-1, 1); x = np.interp(t, t0, L[:, 0]); w = np.interp(t, t0, hw); z = np.interp(t, t0, L[:, 2]) + q * w * .92
            loc, n, _, _ = tree.ray_cast(Vector((x, e[1] - .2, z)), Vector((0, 1, 0)))
            if loc is None:
                continue
            p, n = np.array(loc), np.array(n); n = n if n[1] < 0 else -n; rise = .10 * (1 - st(0, .30, t)) + .36 * (1 - t) - .30 * t - .42 * q * st(.1, .4, t)
            d = np.array([sg, 0, rise]); d /= np.linalg.norm(d); d -= n * (d @ n); ln = rng.uniform(.0036, .0066) * (1 - .30 * t); B.append([p + n * .0002 + (d * a + n * .16 * a * (1 - a)) * ln for a in np.linspace(0, 1, 6)])
        rng = np.random.default_rng(seed + 1); up, lo = lash_roots(h, s); c = h.head['eye.' + s.upper()]
        for L, n, ln, upw in ((up, look['lash']['n'], look['lash']['len'], 1), *(() if look.get('soft') else ((lo, 26, .0015, -1),))):
            Q = along(L, 200)
            for i in range(n):
                t = np.clip((i + rng.uniform(-.35, .35)) / (n - 1), 0, 1); t = .07 + .86 * t if look.get('soft') else t; r = Q[int(t * 199)]; f = r - c; f[2] = 0; f /= np.linalg.norm(f); out = np.array([sg, 0, 0.]) * (t - .38) * 1.25
                l = ln * (.55 + .45 * np.sin(np.pi * np.clip(.12 + .72 * t, 0, 1))) * (1 + .22 * t * (upw > 0)) * rng.uniform(.82, 1.05); d0 = f + out * .5 + [0, 0, -.12 * upw]; d1 = f * .45 + out + [0, 0, 1.05 * upw]
                P = [r + f * .0002]
                for a in np.linspace(0, 1, 7)[1:]:
                    d = d0 * (1 - a) + d1 * a; P.append(P[-1] + d / np.linalg.norm(d) * l / 6)
                U.append(P)
    return np.array(B), np.array(U)
