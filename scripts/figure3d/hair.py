"""Our own short haircut, eyebrows and lashes: strands grown from the scalp, combed by a few simple rules."""
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def skull(human):
    eye = (human.head['eye.L'] + human.head['eye.R']) / 2
    return eye, np.array([0, eye[1] + .092, eye[2] + .027])


def hairline(human, p):
    """>0 inside the hair area."""
    eye, cen = skull(human); f = -(p[:, 1] - cen[1]) / .107       # 1 = face side, -1 = back of the head
    return p[:, 2] - eye[2] - np.interp(f, [-1, -.45, -.1, .15, .32, .5, .72, 1.05], [-.077, -.064, -.018, .004, .022, .046, .058, .062])


def on_ear(human, p):
    eye, _ = skull(human)
    return (np.abs(p[:, 0]) > .071) & (np.abs(p[:, 2] - eye[2] + .005) < .043) & (p[:, 1] > eye[1] + .064)


def grow(human, body_faces, seed=3, guides=1700, strands=26000, pts=13):
    rng = np.random.default_rng(seed); v = human.v
    eye, cen = skull(human)
    top = v[human.idx('body'), 2].max()
    tris = np.array([t for f in body_faces for t in ((f[0], f[1], f[2]), (f[0], f[2], f[3]))])
    tris = tris[v[tris].mean(1)[:, 2] > eye[2] - .12]
    tree = BVHTree.FromPolygons(v.tolist(), tris.tolist())
    crown = np.array([.012, cen[1] + .045, top])             # whorl
    part_x = .022                                            # parting, on the character's left

    def sample(n):
        a, b, c = (v[tris[:, i]] for i in range(3)); ar = np.linalg.norm(np.cross(b - a, c - a), axis=1)
        mid = (a + b + c) / 3; ar = ar * np.where((mid[:, 1] < cen[1] - .055) & (mid[:, 2] > eye[2] + .04), 2.2, 1); k = rng.choice(len(tris), n * 4, p=ar / ar.sum()); r1, r2 = np.sqrt(rng.random(n * 4)), rng.random(n * 4)
        p = a[k] * (1 - r1)[:, None] + b[k] * (r1 * (1 - r2))[:, None] + c[k] * (r1 * r2)[:, None]
        ear = on_ear(human, p)
        return p[(hairline(human, p) + .0025 * np.sin(p[:, 0] * 300) > 0) & ~ear][:n]

    def near(p):
        loc, nrm, _, d = tree.find_nearest(Vector(p)); return np.array(loc), np.array(nrm)

    G = sample(guides); paths = []
    for r in G:
        f = -(r[1] - cen[1]) / .1; side = np.sign(r[0] - part_x) or 1; front = f > .28 and r[2] > eye[2] + .035
        _, n0 = near(r)
        if front:
            flow = np.array([side * (1.0 if side < 0 else .9), -.55, -.25]); L = .098 if side < 0 else .075
            L *= 1 - .15 * abs(r[0] - part_x) / .07
        else:
            d = r - crown; d[2] = 0; flow = d / (np.linalg.norm(d) + 1e-6) + np.array([0, .10, -.7])
            low = np.clip((eye[2] - .01 - r[2]) / .06, 0, 1)
            L = np.interp(f, [-1, -.2, .3, 1], [.092, .090, .088, .08]) * (1 - .62 * low)
        L *= rng.uniform(.90, 1.08); st = L / (pts - 1); p = r.copy(); path = [p.copy()]; d = n0 * .9 + flow * .5
        vol = (.013 if r[2] > eye[2] + .02 else .008) * rng.uniform(.75, 1.2)
        for i in range(1, pts):
            t = i / (pts - 1); want = flow * (1 - .55 * t) + np.array([0, 0, -1.25 * t])
            if front:                                    # the fringe sweeps aside, clear of the eyes
                want = want + np.array([side * .5 * t, .25 * t, -.1 * t])
            d = d / np.linalg.norm(d) * .62 + want / np.linalg.norm(want) * .55; d /= np.linalg.norm(d)
            p = p + d * st; q, n = near(p); h = (p - q) @ n
            lift = vol * np.sin(np.pi * min(1, .15 + t * .75)) ** .7 + .0015
            if h < lift:
                p = q + n * (h + (lift - h) * .75)
            elif h > lift * 1.35:
                p = p - n * (h - lift * 1.35) * .5
            path.append(p.copy())
        paths.append(path)
    paths = np.array(paths)
    # children: follow three neighbouring guides on the same side of the parting, then gather into locks
    R = sample(strands); d = np.linalg.norm(R[:, None] - G[None], axis=2)
    sideR, sideG = R[:, 0] > part_x, G[:, 0] > part_x; frontR, frontG = R[:, 1] < cen[1] - .02, G[:, 1] < cen[1] - .02
    d = d + .08 * ((sideR[:, None] != sideG[None]) & frontR[:, None] & frontG[None])
    k = np.argsort(d, 1)[:, :3]; w = 1 / (np.take_along_axis(d, k, 1) + .0015) ** 1.5; w /= w.sum(1, keepdims=True)
    off = paths[:, :, :] - paths[:, :1, :]; S = R[:, None] + np.einsum('sk,skpc->spc', w, off[k])
    lock = paths[k[:, 0]]; t = np.linspace(0, 1, pts)[None, :, None]; am = rng.uniform(.25, .75, (len(R), 1, 1))
    S = S * (1 - am * t ** 1.3) + lock * (am * t ** 1.3)
    ph = rng.uniform(0, 6.28, (len(R), 3)); fr = rng.uniform(.0004, .0016, (len(R), 1, 1))
    S += fr * np.sin(t * rng.uniform(2, 5, (len(R), 1, 1)) + ph[:, None]) * t
    cut = rng.uniform(.84, 1, (len(R), 1)); u = np.linspace(0, 1, pts)[None] * cut * (pts - 1); i = np.minimum(u.astype(int), pts - 2); fx = (u - i)[..., None]
    S = np.take_along_axis(S, i[..., None].repeat(3, 2), 1) * (1 - fx) + np.take_along_axis(S, (i + 1)[..., None].repeat(3, 2), 1) * fx
    return S


def brows(human, body_faces, seed=5):
    rng = np.random.default_rng(seed); v = human.v; out = []
    eye = human.head['eye.L']; tris = [t for f in body_faces for t in ((f[0], f[1], f[2]), (f[0], f[2], f[3]))]
    tris = [t for t in tris if v[t[0], 1] < eye[1] + .05 and abs(v[t[0], 2] - eye[2]) < .08]
    tree = BVHTree.FromPolygons(v.tolist(), tris)
    for s in (1, -1):
        for _ in range(230):
            t = rng.random(); x = eye[0] - .017 + .040 * t; z = eye[2] + .0205 + .0042 * np.sin(np.pi * min(1, t * .8 + .12)) - .0045 * t ** 3
            z += rng.normal() * .0011 * (1 - .6 * t); loc, n, _, _ = tree.ray_cast(Vector((s * x, eye[1] - .2, z)), Vector((0, 1, 0)))
            if loc is None:
                continue
            p, n = np.array(loc), np.array(n); n = n if n[1] < 0 else -n
            d = np.array([s * (.75 + .3 * t), 0, .55 * (1 - t) - .15]); d = d / np.linalg.norm(d); L = rng.uniform(.004, .006)
            out.append([p + n * .0002 + (d * a + n * .22 * a * (1 - a)) * L for a in np.linspace(0, 1, 5)])
    return np.array(out)


def lashes(human, seed=6):
    """Upper lashes: from the lid edge outward, using the base mesh's lash guide strips."""
    rng = np.random.default_rng(seed); out = []; v = human.v
    for s, sg in (('l', 1), ('r', -1)):
        c = human.head['eye.L' if sg > 0 else 'eye.R']
        for g in ('1', '2'):
            for f, _ in human.groups[f'helper-{s}-eyelashes-{g}']:
                q = v[f]; d = np.linalg.norm(q - c, axis=1); o = np.argsort(d); a, b = q[o[:2]], q[o[2:]]
                if a[:, 2].mean() < c[2]:
                    continue
                if np.linalg.norm(a[0] - b[0]) > np.linalg.norm(a[0] - b[1]):
                    b = b[::-1]
                for _ in range(5):
                    t = rng.random(); r, e = a[0] * (1 - t) + a[1] * t, b[0] * (1 - t) + b[1] * t
                    out.append([r + (e - r) * k * .6 + np.array([0, 0, .0012 * k * k]) for k in np.linspace(0, 1, 5)])
    return np.array(out)
