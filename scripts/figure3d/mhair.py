"""Black hair drawn back into a high ponytail: fine strands over the skull, loose baby hairs at the edge, a long tail."""
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def skull(h):
    e = (h.head['eye.L'] + h.head['eye.R']) / 2; return e, np.array([0, e[1] + .096, e[2] + .030])


def edge(h, p):
    """>0 inside the hair area (metres above the hairline)."""
    e, c = skull(h); p = np.asarray(p); a = np.degrees(np.arctan2(np.abs(p[..., 0]), -(p[..., 1] - c[1])))
    z = np.interp(a, [0, 8, 16, 22, 27, 32, 37, 41, 45, 47.5, 51, 58, 64, 69, 75, 86, 100, 112, 122, 135, 155, 180], [.0630, .0600, .0520, .0430, .0320, .0205, .0110, .0020, -.0070, -.0130, -.0165, -.0200, -.0190, -.0100, .0020, -.0060, -.0300, -.0450, -.052, -.058, -.063, -.066])
    return p[..., 2] - e[2] - z


def on_ear(h, p):
    e, c = skull(h); p = np.asarray(p); y = p[..., 1] - e[1]; z = p[..., 2] - e[2]; return (np.abs(p[..., 0]) > .0655) & (z < .0115) & (z > -.048) & (y > .0485 + .0011 * np.maximum(z / .001 + 10, 0) * .4) & (y < .089)


PART = -.007       # the hair falls to both sides from here (a little to one side of the middle)


def sweep(h, p):
    """Way along the hairline, out from the parting and down to the temple, and how strongly the hair takes it."""
    e, c = skull(h); u = p - c; u = u / np.linalg.norm(u, axis=-1, keepdims=True); s = np.tanh((p[..., 0] - PART) / .007); o = np.stack([s, 0 * s, -.50 * np.abs(s)], -1); o = o - u * (o * u).sum(-1, keepdims=True); o /= np.linalg.norm(o, axis=-1, keepdims=True) + 1e-9
    a = np.degrees(np.arctan2(np.abs(p[..., 0]), -(p[..., 1] - c[1]))); return o, np.exp(-np.clip(edge(h, p), 0, 1) / .016) * np.interp(a, [0, 30, 42, 52, 62], [1, 1, .6, .25, 0]) * np.abs(s)


def tie(h):
    e, c = skull(h); D = np.array([0, .74, .67]); D /= np.linalg.norm(D); v = h.v[h.idx('body')]; r = v - c; k = (r @ D) / np.linalg.norm(r, axis=1) > .985; return c + D * ((r[k] @ D).max() + .010), np.array([0, .62, .78])


def tree_of(h, faces):
    e, c = skull(h); v = h.v; t = np.array([t for f in faces for t in ((f[0], f[1], f[2]), (f[0], f[2], f[3]))]); t = t[v[t].mean(1)[:, 2] > e[2] - .10]; t = t[~on_ear(h, v[t]).any(1)]; return BVHTree.FromPolygons(v.tolist(), t.tolist()), t


def scatter(h, tris, n, rng, near_boost=2.0):
    v = h.v; a, b, c = (v[tris[:, i]] for i in range(3)); ar = np.linalg.norm(np.cross(b - a, c - a), axis=1); ed = edge(h, (a + b + c) / 3); ar = ar * np.where((ed > -.01) & (ed < .020), near_boost, 1) * (ed > -.02)
    k = rng.choice(len(tris), n * 2, p=ar / ar.sum()); r1, r2 = np.sqrt(rng.random(len(k))), rng.random(len(k)); return (a[k] * (1 - r1)[:, None] + b[k] * (r1 * (1 - r2))[:, None] + c[k] * (r1 * r2)[:, None])


def comb(h, faces, guides=9000, kids=9, pts=18, seed=3):
    """Strands from the scalp to the tie. Each guide follows the skull; its neighbours run beside it."""
    rng = np.random.default_rng(seed); e, cen = skull(h); T, D = tie(h); tree, tris = tree_of(h, faces); p = scatter(h, tris, guides * 2, rng)
    ragged = .0030 * np.sin(p[:, 0] * 190 + 1) + .0020 * np.sin(p[:, 0] * 430 + 2) + .0015 * np.sin(p[:, 1] * 410); ed = edge(h, p) + ragged + rng.normal(0, .0030, len(p)); p = p[(rng.random(len(p)) < np.clip((ed + .0020) / np.interp(np.degrees(np.arctan2(np.abs(p[:, 0]), -(p[:, 1] - cen[1]))), [38, 48, 70, 80], [.014, .034, .034, .014]), 0, 1) ** 1.15) & ~on_ear(h, p)][:guides]; n = len(p); ed = np.clip(edge(h, p), 0, 1)
    tt = np.linspace(0, 1, pts) ** .95; S = np.zeros((n, pts, 3)); side = np.arctan2(p[:, 0], p[:, 2] - T[2] + .05); front = np.clip(-(p[:, 1] - cen[1]) / .09, 0, 1)
    wave = np.sin(side * 31 + 1.3 * np.sin(side * 9)) * .5 + np.sin(side * 67 + p[:, 1] * 40) * .3; own = lock_of(p, rng); puff = rng.uniform(.72, 1.22, own.max() + 1)[own]; way, much = sweep(h, p); much = much * rng.uniform(.16, .30, n); lift = puff * (.0018 + .0160 * np.clip(ed / .05, 0, 1) * (.55 + .45 * front)) * rng.uniform(.70, 1.0, n) + .0010 * wave * np.clip(ed / .02, 0, 1); ce = cen + [0, 0, .004]
    spread = .0070
    for i in range(n):
        a = side[i]; end = T + np.array([np.sin(a), 0, 0]) * spread * .8 + np.array([0, -D[2], D[1]]) * np.cos(a) * spread * .5 + rng.normal(0, .0016, 3); u, w = p[i] - ce, end - ce; lu, lw = np.linalg.norm(u), np.linalg.norm(w); an = np.arccos(np.clip(u @ w / lu / lw, -1, 1)); S[i, 0] = p[i] - u / lu * .0004
        for j in range(1, pts):
            t = tt[j]; d = (np.sin((1 - t) * an) * u / lu + np.sin(t * an) * w / lw) / max(np.sin(an), 1e-3) + way[i] * much[i] * 9.5 * t * (1 - t) ** 3; d /= np.linalg.norm(d); loc, nn, _, _ = tree.ray_cast(Vector(ce + d * .3), Vector(-d), .3)
            if loc is None:
                S[i, j] = np.nan; continue
            g = lift[i] * np.sin(np.pi * min(1, t * .78 + .10)) ** .75; S[i, j] = np.array(loc) + np.array(nn) * (g * min(1, t * 9) + .0006); x = np.clip((t - .82) / .18, 0, 1); x = x * x * (3 - 2 * x); S[i, j] = S[i, j] * (1 - x) + (end - D * .012 * (1 - t) / .18) * x
        S[i, -1] = end; bad = np.isnan(S[i, :, 0])
        if bad.any():
            r = np.linalg.norm(S[i] - ce, axis=1); r[bad] = np.interp(tt[bad], tt[~bad], r[~bad])
            for j in np.where(bad)[0]:
                t = tt[j]; d = (np.sin((1 - t) * an) * u / lu + np.sin(t * an) * w / lw) / max(np.sin(an), 1e-3); S[i, j] = ce + d * r[j]
    # neighbours lean together into locks
    cnt = np.bincount(own, minlength=own.max() + 1); mid = np.stack([np.stack([np.bincount(own, S[:, j, k], own.max() + 1) for k in range(3)], -1) for j in range(pts)], 1) / np.maximum(cnt, 1)[:, None, None]
    S += (mid[own] - S) * (.50 * np.sin(np.pi * np.clip(tt * 1.15, 0, 1)) ** .8)[None, :, None]
    # hair in front of the ear goes up beside it before it turns back
    y, z = S[..., 1] - e[1], S[..., 2] - e[2]; lim = np.interp(z, [-.05, -.010, .004, .013, .020], [.0455, .0475, .0540, .0640, .30]); ahead = (p[:, 1] - e[1] < .060)[:, None] & (np.abs(S[..., 0]) > .050); S[..., 1] = np.where(ahead & (y > lim), lim + e[1], S[..., 1])
    for _ in range(2):
        S[:, 1:-1] = (S[:, :-2] + 2 * S[:, 1:-1] + S[:, 2:]) / 4
    tan = np.gradient(S, axis=1); tan /= np.linalg.norm(tan, axis=2, keepdims=True) + 1e-9; out = S - cen; out /= np.linalg.norm(out, axis=2, keepdims=True); x = np.cross(tan, out); x /= np.linalg.norm(x, axis=2, keepdims=True) + 1e-9; w = 1 - .62 * tt ** 2; K = [S]; t = tt[None, :, None]
    for _ in range(kids):
        a = rng.normal(0, 1, (n, 1, 1)) * .00115; b = rng.normal(0, 1, (n, 1, 1)) * .00045; ph = rng.uniform(0, 6.28, (n, 1, 1)); wob = np.sin(t * rng.uniform(3, 9, (n, 1, 1)) + ph) * .00035; s = S + x * ((a + wob) * w[None, :, None]) + out * (b * np.minimum(1, t * 8)) + tan * rng.normal(0, 1, (n, 1, 1)) * .0015 * (t < .02); K.append(s)
    return np.concatenate(K)


def lock_of(p, rng, n=520):
    from scipy.spatial import cKDTree
    return cKDTree(p[rng.choice(len(p), min(n, len(p)), replace=False)]).query(p)[1]


def baby(h, faces, n=1500, pts=8, seed=12):
    """Short fine hairs at the forehead, the temples and in front of the ears; a few stray ones over the skull."""
    rng = np.random.default_rng(seed); e, cen = skull(h); T, D = tie(h); tree, tris = tree_of(h, faces); p = scatter(h, tris, n * 9, rng, 9); ed = edge(h, p); p = p[(ed > -.0055) & (ed < .005) & ~on_ear(h, p) & (rng.random(len(p)) < np.exp(-np.clip(-ed, 0, 1) / .0024))][:n]; S = []
    W, M = sweep(h, p)
    for q, wy, mu in zip(p, W, M):
        u = (T - q) / np.linalg.norm(T - q); loc, nn, _, _ = tree.ray_cast(Vector(q + (q - cen)), Vector(cen - q), 1); nn = np.array(nn) if nn else (q - cen) / np.linalg.norm(q - cen); d = u - nn * (u @ nn); sg = np.sign(q[0]) or 1; d = d / np.linalg.norm(d) + np.array([sg, 0, 0]) * rng.normal(.10, .22) + np.array([0, 0, -1]) * 0; d = d * (1 - .75 * mu) + wy * mu * 1.1; d -= nn * (d @ nn); d /= np.linalg.norm(d); l = rng.uniform(.012, .034); cu = np.cross(nn, d) * rng.normal(0, .35)
        S.append([q + d * l * t + nn * l * .16 * t * (1.25 - t) + cu * l * t * t for t in np.linspace(0, 1, pts)])
    return np.array(S)


def stray(S, n=420, seed=14):
    """Single hairs that stand a little off the combed surface."""
    rng = np.random.default_rng(seed); k = rng.choice(len(S), n); L = S[k].copy(); t = np.linspace(0, 1, L.shape[1]); a = rng.uniform(0, .6, n)[:, None]; w = np.exp(-((t[None] - a - .2) / .16) ** 2); o = L - L.mean(1, keepdims=True); c = L[:, :1] * 0 + S[:, :, :].mean((0, 1)); d = L - c; d /= np.linalg.norm(d, axis=2, keepdims=True); x = rng.normal(0, .003, (n, 1, 3)); return L + d * (w * rng.uniform(.002, .0065, n)[:, None])[..., None] + x * w[..., None]


def tail_rest(h, n=18, length=.40):
    T, D = tie(h); D = D / np.linalg.norm(D); P = [T - D * .002]; d = D.copy(); s = length / (n - 1)
    for i in range(1, n):
        P.append(P[-1] + d * s); d = d + np.array([0, .06 if i < 3 else -.07, -.62]) * (1. if i < 6 else .6); d /= np.linalg.norm(d)
    return np.array(P)


def tail_offsets(strands=26000, pts=30, seed=8):
    rng = np.random.default_rng(seed); a = rng.uniform(0, 6.283, strands); r = rng.random(strands) ** .5; m = 70; la, lr = rng.uniform(0, 6.283, m), rng.random(m) ** .5; k = rng.integers(0, m, strands); base = np.stack([np.cos(a) * r, np.sin(a) * r], 1); goal = np.stack([np.cos(la[k]) * lr[k], np.sin(la[k]) * lr[k]], 1) + rng.normal(0, .10, (strands, 2))
    cut = np.clip(rng.normal(.83, .12, strands), .40, 1.0); out = rng.random(strands) < .06; goal[out] *= rng.uniform(1.1, 1.9, (out.sum(), 1)); return dict(base=base, goal=goal, cut=cut, ph=rng.uniform(0, 6.283, (strands, 2)), lp=np.stack([la[k] * 3, lr[k] * 9], 1), pts=pts)


def tail(L, O, side=(1., 0, 0)):
    from ponytail import frame
    n = len(L); t = np.linspace(0, 1, O['pts']); w = O['cut'][:, None] * t; s = np.linspace(0, 1, n); X, Y = frame(L, side); I = lambda M: np.stack([np.interp(w, s, M[:, k]) for k in range(3)], -1); c, fx, fy = I(L), I(X), I(Y)
    R = np.interp(w, [0, .03, .10, .25, .5, .75, .92, 1.], [.0085, .0120, .0260, .0370, .0385, .0330, .0235, .0110]); g = np.clip(w * 1.5, 0, 1)[..., None] * .66; q = O['base'][:, None] * (1 - g) + O['goal'][:, None] * g; q = q + .17 * np.sin(w[..., None] * 5.5 + O['lp'][:, None]) * w[..., None] + .05 * np.sin(w[..., None] * 12 + O['ph'][:, None]) * w[..., None]
    return c + (fx * q[..., :1] * 1.05 + fy * q[..., 1:] * .80) * R[..., None]


# loose strands by the temples: side, way down as (x, height from the eye line), distance from the skin, width, number, taper
WISPS = [(1, [(.042, .050), (.0525, .031), (.0575, .006), (.0610, -.016), (.0665, -.036)], (-.001, .003, .005, .006, .007), .0022, 15, .2), (1, [(.046, .044), (.056, .022), (.061, -.002), (.067, -.020)], (-.001, .004, .006, .007), .0016, 8, .2),
         (-1, [(.046, .046), (.058, .030), (.066, .004), (.068, -.026), (.063, -.056), (.060, -.084)], (-.001, .005, .009, .011, .012, .016), .0030, 20, .2), (-1, [(.050, .040), (.062, .018), (.067, -.012), (.070, -.046)], (-.001, .006, .010, .013), .0024, 10, .2)]
