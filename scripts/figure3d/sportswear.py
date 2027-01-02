"""A racerback training tank and high-waist leggings: snug cloth cut out of the base mesh's own clothing helper along smooth lines."""
import numpy as np

from garments import catmull, compact, normals, smoothstep


def arm_w(h, W):
    return W[..., [i for i, b in enumerate(h.order) if b.startswith(('lowerarm', 'wrist', 'finger', 'metac'))]].sum(-1)


def on_arm(h, p, W):
    u = np.abs(p[..., 0]); up = W[..., [i for i, b in enumerate(h.order) if b.startswith('upperarm')]].sum(-1); return (up > .45) & (p[..., 2] < 1.135) | (up > .30) & (u > .150)


def tank(h, p):
    """>0 where the tank covers the body (rest pose, metres from its edge, roughly)."""
    u, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]; b = smoothstep(-.035, .015, y)
    def neck(zb, w, rise, pw):
        t = np.clip((z - zb) / rise, 0, 1); return np.where(z < zb, np.hypot(np.maximum(u - .03, 0) * .2, zb - z), u - w * t ** pw)
    f, k = neck(1.178, .064, .070, .42), neck(1.212, .054, .040, .45); n = f * (1 - b) + k * b
    af = np.interp(z, [1.06, 1.090, 1.105, 1.120, 1.140, 1.165, 1.20, 1.26], [.24, .160, .130, .115, .106, .100, .097, .095]); ab = np.interp(z, [1.06, 1.085, 1.10, 1.12, 1.145, 1.17, 1.20, 1.225, 1.26], [.24, .150, .120, .094, .078, .072, .074, .084, .094]); a = (af * (1 - b) + ab * b) - u
    return np.minimum(np.minimum(n, a), z - .885)


def tights(h, p):
    z, y = p[..., 2], p[..., 1]; return np.minimum(.932 + .004 * np.cos(np.abs(p[..., 0]) * 20) - z, z - .088)


def cut(V, F, cols, f):
    """Keeps the part of a mesh where f > 0, with new points exactly on the line. Returns points, faces, columns and the edge runs."""
    new, pts, C = {}, [], []; old = {}; faces, segs = [], []
    def keep(i):
        if i not in old:
            old[i] = len(pts); pts.append(V[i]); C.append(cols[i])
        return old[i]
    def split(a, b):
        k = (min(a, b), max(a, b))
        if k not in new:
            a, b = k; t = np.clip(f[a] / (f[a] - f[b]), .002, .998); new[k] = len(pts); pts.append(V[a] * (1 - t) + V[b] * t); C.append(cols[a] * (1 - t) + cols[b] * t)
        return new[k]
    for q in F:
        s = [f[i] > 0 for i in q]
        if not any(s):
            continue
        if all(s):
            faces.append([keep(i) for i in q]); continue
        poly, cutp = [], []
        for i, j in zip(q, list(q[1:]) + [q[0]]):
            if f[i] > 0:
                poly.append(keep(i))
            if (f[i] > 0) != (f[j] > 0):
                k = split(i, j); poly.append(k); cutp.append(k)
        if len(poly) > 2:
            faces.append(poly)
        if len(cutp) == 2:
            segs.append(cutp)
    nb = {}
    for a, b in segs:
        nb.setdefault(a, []).append(b); nb.setdefault(b, []).append(a)
    loops, seen = [], set()
    for s in nb:
        if s in seen:
            continue
        l = [s]; seen.add(s)
        while True:
            n = [x for x in nb[l[-1]] if x not in seen]
            if not n:
                break
            l.append(n[0]); seen.add(n[0])
        if len(l) > 12:
            loops.append(l)
    return np.array(pts), faces, np.array(C), loops


def tube(P, N, W, half, high, n=None, round_=10):
    """A flat, softly rounded band that runs along a closed line on the cloth."""
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.r_[P, P[:1]], axis=0), axis=1))]; n = n or max(40, int(L[-1] / .004)); t = np.linspace(0, L[-1], n, endpoint=False); I = lambda A: np.stack([np.interp(t, L, np.r_[A[:, k], A[:1, k]]) for k in range(A.shape[1])], 1); P, N, W = I(P), I(N), I(W)
    for _ in range(8):
        P = (np.roll(P, 1, 0) + 2 * P + np.roll(P, -1, 0)) / 4; N = (np.roll(N, 1, 0) + 2 * N + np.roll(N, -1, 0)) / 4
    N /= np.linalg.norm(N, axis=1, keepdims=True); T = np.roll(P, -1, 0) - np.roll(P, 1, 0); T /= np.linalg.norm(T, axis=1, keepdims=True); S = np.cross(N, T); a = np.linspace(0, 2 * np.pi, round_, endpoint=False); c = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .7 * half; s = np.sin(a) * high
    V = (P[:, None] + S[:, None] * c[None, :, None] + N[:, None] * s[None, :, None]).reshape(-1, 3); F = [[i * round_ + j, ((i + 1) % n) * round_ + j, ((i + 1) % n) * round_ + (j + 1) % round_, i * round_ + (j + 1) % round_] for i in range(n) for j in range(round_)]; return V, F, np.repeat(W, round_, 0)


def make(h, levels=2):
    """Returns (name, kind, V, F, W) for the cloth, its bindings and its stitched lines."""
    out = []; base = [f for f, _ in h.groups['helper-tights']]; A = arm_w(h, h.W)
    for name, field, lift, lo, hi in (('tank', tank, .0026, .84, 1.34), ('tights', tights, .0024, -.05, .99)):
        F = [f for f in base if lo < h.v[f][:, 2].mean() < hi and A[f].mean() < .35 and not (name == 'tank' and on_arm(h, h.v[f], h.W[f]).all()) and np.abs(h.v[f][:, 0]).max() < .26]; used, F = compact(F); v, W = h.v[used], h.W[used].astype(float)
        for _ in range(levels):
            F, S = catmull(F, len(v)); v, W = S @ v, S @ W
        n = normals(v, F)
        if name == 'tank':      # the cloth bridges hollows: eased over the breastbone and the small of the back
            m = smoothstep(1.00, 1.06, v[:, 2]) * smoothstep(1.17, 1.13, v[:, 2]) * (np.abs(v[:, 0]) < .05); v = v - np.stack([0 * m, .004 * m, 0 * m], 1)
            import scipy.sparse as sp
            g = np.asarray(F); a = np.concatenate([g[:, [0, 1]], g[:, [1, 2]], g[:, [2, 3]], g[:, [3, 0]]]); M = sp.coo_matrix((np.ones(2 * len(a)), (np.r_[a[:, 0], a[:, 1]], np.r_[a[:, 1], a[:, 0]])), shape=(len(v),) * 2).tocsr(); M = sp.diags(1 / np.asarray(M.sum(1)).ravel()) @ M; w = (smoothstep(.93, 1.00, v[:, 2]) * smoothstep(1.19, 1.14, v[:, 2]) * smoothstep(-.02, -.06, v[:, 1]))[:, None]
            for _ in range(170):
                v = v * (1 - .6 * w) + (M @ v) * .6 * w
            v = v + normals(v, F) * .0075 * w
        else:
            lift = lift + .0030 * smoothstep(.86, .90, v[:, 2])[:, None]
        if name == 'tank':      # the cloth stays on the body when the arms go up
            O = h.order; up = [i for i, b in enumerate(O) if b.startswith('upperarm')]; gone = W[:, up].sum(1) * .22; W[:, up] *= .78; W[:, O.index('spine01')] += gone
        V, G, C, loops = cut(v + n * lift, F, np.concatenate([n, W], 1), field(h, v)); N, K = C[:, :3], C[:, 3:]; N = N / np.linalg.norm(N, axis=1, keepdims=True); K = K / K.sum(1, keepdims=True); out.append((name, name, V, G, K))
        if name == 'tank':
            print('tank loops', [(len(l), V[l].mean(0).round(2).tolist()) for l in loops], flush=True)
        for i, l in enumerate(loops):
            wide = name == 'tights' and V[l][:, 2].mean() > .5; P, B, X = tube(V[l], N[l], K[l], .0045 if not wide else .0016, .0011 if not wide else .0010); out.append((f'{name}edge{i}', name, P, B, X))
        for z0 in ((.866,) if name == 'tights' else ()):
            f = z0 - .012 * np.cos(np.clip(V[:, 0] * 9, -1.5, 1.5)) * (V[:, 1] < 0) - V[:, 2]; _, _, C2, ls = cut(V, G, np.concatenate([V, N, K], 1), f)
            for i, l in enumerate(ls):
                P, B, X = tube(C2[l][:, :3] + C2[l][:, 3:6] * .0002, C2[l][:, 3:6], C2[l][:, 6:], .0011, .0006); out.append((f'{name}seam{i}', 'seam', P, B, X))
    return out
