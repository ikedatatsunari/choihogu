"""Clothes cut and shaped from the CC0 base mesh's own clothing helper. Everything else about them is our own work."""
import numpy as np
import scipy.sparse as sp


def compact(faces):
    used = np.unique(np.concatenate([np.asarray(f) for f in faces])); m = {int(u): i for i, u in enumerate(used)}
    return used, [[m[int(i)] for i in f] for f in faces]


def catmull(faces, n):
    """One smooth subdivision step. Returns new faces and a matrix that maps old vertex values to new ones."""
    edges, ef = {}, []
    for fi, f in enumerate(faces):
        for a, b in zip(f, f[1:] + f[:1]):
            k = (min(a, b), max(a, b))
            if k not in edges:
                edges[k] = len(edges); ef.append([])
            ef[edges[k]].append(fi)
    nf, ne = len(faces), len(edges); r, c, v = [], [], []
    def add(i, j, x):
        r.append(i); c.append(j); v.append(x)
    vf = [[] for _ in range(n)]; ve = [[] for _ in range(n)]
    for fi, f in enumerate(faces):
        for i in f:
            vf[i].append(fi); add(n + ne + fi, i, 1 / len(f))
    for (a, b), e in edges.items():
        ve[a].append((b, e)); ve[b].append((a, e))
        if len(ef[e]) == 2:
            add(n + e, a, .25); add(n + e, b, .25)
            for fi in ef[e]:
                for i in faces[fi]:
                    add(n + e, i, .25 / len(faces[fi]))
        else:
            add(n + e, a, .5); add(n + e, b, .5)
    for i in range(n):
        k = len(vf[i]); bd = [b for b, e in ve[i] if len(ef[e]) == 1]
        if bd:
            add(i, i, .75)
            for b in bd:
                add(i, b, .25 / len(bd))
        else:
            add(i, i, (k - 3) / k + 1 / k)
            for b, _ in ve[i]:
                add(i, b, 1 / (k * k))
            for fi in vf[i]:
                for j in faces[fi]:
                    add(i, j, 1 / (k * k * len(faces[fi])))
    new = []
    for fi, f in enumerate(faces):
        m = len(f)
        for q in range(m):
            a, b, p = f[q], f[(q + 1) % m], f[q - 1]
            new.append([a, n + edges[(min(a, b), max(a, b))], n + ne + fi, n + edges[(min(a, p), max(a, p))]])
    return new, sp.csr_matrix((v, (r, c)), shape=(n + ne + nf, n))


def normals(v, faces):
    f = np.asarray(faces); d1, d2 = v[f[:, 2]] - v[f[:, 0]], v[f[:, 3]] - v[f[:, 1]]
    fn = np.cross(d1, d2); vn = np.zeros_like(v)
    for q in range(4):
        np.add.at(vn, f[:, q], fn)
    return vn / np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-12)


def boundary_loops(faces):
    cnt = {}
    for f in faces:
        for a, b in zip(f, f[1:] + f[:1]):
            k = (min(a, b), max(a, b)); cnt[k] = cnt.get(k, 0) + 1
    nb = {}
    for (a, b), c in cnt.items():
        if c == 1:
            nb.setdefault(a, []).append(b); nb.setdefault(b, []).append(a)
    loops, seen = [], set()
    for s in nb:
        if s in seen:
            continue
        loop = [s]; seen.add(s); cur = s
        while True:
            nx = [x for x in nb[cur] if x not in seen]
            if not nx:
                break
            cur = nx[0]; seen.add(cur); loop.append(cur)
        loops.append(loop)
    return loops


class Garment:
    """tight: the snug surface on the body. loose: the cloth's own cut (its rest shape)."""

    def __init__(self, name, human, keep, shape, levels=2):
        self.name = name
        F = [f for f, _ in human.groups['helper-tights'] if keep(human.v[f].mean(0), human.W[f].mean(0))]
        used, F = compact(F); v = human.v[used]; W = human.W[used].astype(float)
        for _ in range(levels):
            F, S = catmull(F, len(v)); v = S @ v; W = S @ W
        self.faces = F; self.tight = v; self.W = W / W.sum(1, keepdims=True)
        self.n = normals(v, F)
        self.loose = shape(v, self.n, self.W)
        self.loops = boundary_loops(F); self.human = human
        f = np.asarray(F)
        e = np.unique(np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 3]], f[:, [3, 0]]]), 1), axis=0)
        diag = np.concatenate([f[:, [0, 2]], f[:, [1, 3]]])
        self.edges, self.diag = e, diag
        n = len(v); A = sp.coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr()
        self.smooth = .5 * sp.eye(n) + .5 * sp.diags(1 / np.asarray(A.sum(1)).ravel()) @ A
        self.smooth = self.smooth.tocsr()
        # skin weights eased round the shoulders, so that sleeves turn over them in one curve instead of pinching
        O = human.order; sh = np.min([np.linalg.norm(v - (human.head[f'upperarm01.{s}'] + [0, 0, -.02]), axis=1) for s in 'LR'], 0); k = (smoothstep(.19, .07, sh) * smoothstep(-.006, -.034, neck_height(v)))[:, None]; S = self.W
        for _ in range(26):
            S = S * (1 - k) + (self.smooth @ S) * k
        el = np.min([np.linalg.norm(v - human.head[f'lowerarm01.{s}'], axis=1) for s in 'LR'], 0); bend_w = smoothstep(.10, .045, el)[:, None]
        for _ in range(9):
            S = S * (1 - bend_w) + (self.smooth @ S) * bend_w
        self.W = S / S.sum(1, keepdims=True); self.soft = np.maximum(k * .8, bend_w * .7)
        # on top of the shoulders, where a raised arm bunches the cloth against the neck: smoothed out as far as the arm is up
        self.top = {}; self.cap = {}
        for s in 'LR':
            c = human.head[f'upperarm01.{s}']; d = np.linalg.norm((v - (c * [.80, 1, 1] + [0, 0, .035])) * [1, .8, 1], axis=1)
            self.cap[s] = (smoothstep(.125, .060, np.linalg.norm(v - (c + [0, 0, -.01]), axis=1)) * smoothstep(-.004, -.030, neck_height(v)))[:, None]
            self.top[s] = (smoothstep(.115, .055, d) * smoothstep(-.002, -.018, neck_height(v)))[:, None]
        # bending: vertex pairs that straddle an edge loop (two quads apart, in line)
        nb = {}
        for a, b in e:
            nb.setdefault(a, set()).add(b); nb.setdefault(b, set()).add(a)
        fs = {}
        for i, q in enumerate(F):
            for a in q:
                fs.setdefault(a, set()).add(i)
        bend = []
        for m, ns in nb.items():
            ns = list(ns)
            for i in range(len(ns)):
                for j in range(i):
                    a, b = ns[i], ns[j]
                    if not (fs[a] & fs[b] & fs[m]):
                        bend.append((a, b))
        self.bend = np.array(bend)


def sleeve_w(human, W):
    O = human.order
    return W[..., [i for i, b in enumerate(O) if b.startswith(('upperarm', 'lowerarm', 'wrist'))]].sum(-1)


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def neck_height(p):
    """Signed height above the neckline plane (low in front, high at the back)."""
    return p[..., 2] - (1.262 + .55 * (p[..., 1] + .01))


def make_sweater(human, levels=2, hem=.715):
    def keep(c, W):
        return (c[2] > hem or sleeve_w(human, W) > .3) and neck_height(c) < 0

    def shape(v, n, W):
        sl = sleeve_w(human, W); out = v.copy()
        # torso: hang straight from the chest instead of following the waist
        cy = -.02; ang = np.arctan2(v[:, 1] - cy, v[:, 0]); r = np.hypot(v[:, 0], v[:, 1] - cy)
        bins = np.linspace(-np.pi, np.pi, 49); mid = (bins[1:] + bins[:-1]) / 2
        def ring(z):
            m = (sl < .1) & (np.abs(v[:, 2] - z) < .03); q = np.digitize(ang[m], bins) - 1
            R = np.array([r[m][q == i].max() if (q == i).any() else np.nan for i in range(48)])
            ok = ~np.isnan(R); R = np.interp(mid, np.concatenate([mid[ok] - 2 * np.pi, mid[ok], mid[ok] + 2 * np.pi]), np.tile(R[ok], 3))
            for _ in range(4):
                R = (np.roll(R, 1) + 2 * R + np.roll(R, -1)) / 4
            return np.interp(ang, np.concatenate([mid - 2 * np.pi, mid, mid + 2 * np.pi]), np.tile(R, 3))
        bust, hip = ring(1.04), ring(.80) * .97
        t = np.clip((1.04 - v[:, 2]) / (1.04 - .76), 0, 1)
        want = np.maximum(r, bust * (1 - t) + hip * t )
        k = np.where((sl < .5) & (v[:, 2] < 1.08), 1 - smoothstep(.0, .5, sl), 0) * smoothstep(1.08, 1.02, v[:, 2])
        rr = r + (want - r) * k
        out[:, 0] = np.cos(ang) * rr; out[:, 1] = cy + np.sin(ang) * rr
        off = .006 + .005 * smoothstep(1.2, 1.05, v[:, 2])
        fore = np.max([smoothstep(.02, .20, np.linalg.norm(v - human.head[f'wrist.{s}'], axis=1)) * (np.sign(v[:, 0]) == sg) for s, sg in (('L', 1), ('R', -1))], 0)
        off = np.where(sl > .3, .0015 + .0095 * fore, off)
        out = out + n * off[:, None]
        return out
    return Garment('sweater', human, keep, shape, levels)


def make_trousers(human, levels=2, waist=.86, hem=.075):
    def keep(c, W):
        return hem < c[2] < waist and sleeve_w(human, W) < .2

    def shape(v, n, W):
        out = v + n * .006
        for sg, s in ((1, 'L'), (-1, 'R')):
            hip, kn, an = (human.head[f'{b}.{s}'] for b in ('upperleg01', 'lowerleg01', 'foot'))
            m = (np.sign(v[:, 0]) == sg) & (v[:, 2] < .72)
            z = out[m, 2]
            ax = np.where(z[:, None] > kn[2], kn + (hip - kn) * ((z - kn[2]) / (hip[2] - kn[2]))[:, None], an + (kn - an) * ((z - an[2]) / (kn[2] - an[2]))[:, None])
            d = out[m] - ax; d[:, 2] = 0; r = np.linalg.norm(d, axis=1)
            R = np.interp(z, [.07, .25, .44, .60, .72], [.054, .058, .068, .080, .09])
            w = smoothstep(.72, .58, z)
            out[m] = out[m] + d / r[:, None] * (np.maximum(R - r, 0) * w)[:, None]
        return out
    return Garment('trousers', human, keep, shape, levels)


def along_arm(human, v):
    """0 at the shoulder joint, 1 at the elbow."""
    s = np.where(v[..., 0] > 0, 1., -1.); a, b = human.head['upperarm01.L'], human.head['lowerarm01.L']; d = b - a; p = v * np.stack([s, np.ones_like(s), np.ones_like(s)], -1); return (p - a) @ d / (d @ d)


def make_tee(human, levels=1, hem=.77, sleeve=.60):
    """A close-cut training T-shirt: short sleeves, an even fall from the chest to the hip."""
    base = {}
    def keep(c, W):
        return (c[2] > hem or sleeve_w(human, W) > .3) and neck_height(c) < 0 and (sleeve_w(human, W) < .3 or along_arm(human, c) < sleeve)

    def shape(v, n, W):
        sl = sleeve_w(human, W); t = along_arm(human, v); out = v.copy(); m = (sl < .3) & (v[:, 2] < 1.06)
        waist = smoothstep(1.06, .98, v[:, 2]) * (1 - smoothstep(.0, .5, sl)); c = np.array([0, -.02]); out[:, :2] = c + (v[:, :2] - c) * (1 + .10 * waist * np.exp(-((v[:, 2] - .93) / .07) ** 2))[:, None]
        return out + n * np.where(sl > .3, .0020 + .0045 * smoothstep(.15, .58, t), .0045)[:, None]
    return Garment('sweater', human, keep, shape, levels)


def make_leggings(human, levels=1, waist=.88, hem=.078):
    def keep(c, W):
        return hem < c[2] < waist and sleeve_w(human, W) < .2
    return Garment('trousers', human, keep, lambda v, n, W: v + n * .0022, levels)


def smooth_ring(loop, n=72, rounds=40):
    """An opening's edge as an even, smooth closed curve."""
    P = np.asarray(loop); c = P.mean(0); a = np.arctan2(P[:, 1] - c[1], P[:, 0] - c[0]); o = np.argsort(a); t = np.linspace(-np.pi, np.pi, n, endpoint=False)
    Q = np.stack([np.interp(t, np.concatenate([a[o] - 2 * np.pi, a[o], a[o] + 2 * np.pi]), np.tile(P[o, k], 3)) for k in range(3)], 1)
    for _ in range(rounds):
        Q = (np.roll(Q, 1, 0) + 2 * Q + np.roll(Q, -1, 0)) / 4
    return Q


def ring_band(human, Q, up_axis, profile):
    """A knitted band along an opening: a small rounded profile swept round its smooth edge."""
    n = len(Q); c = Q.mean(0); tan = np.roll(Q, -1, 0) - np.roll(Q, 1, 0); tan /= np.linalg.norm(tan, axis=1, keepdims=True)
    out = Q - c; out -= tan * (out * tan).sum(1, keepdims=True); ax = np.asarray(up_axis, float); ax /= np.linalg.norm(ax)
    out -= ax * (out @ ax)[:, None]; out /= np.linalg.norm(out, axis=1, keepdims=True)
    m = len(profile); V = np.stack([Q + ax * u + out * r for u, r in profile], 1).reshape(-1, 3)
    F = [[i * m + j, ((i + 1) % n) * m + j, ((i + 1) % n) * m + (j + 1) % m, i * m + (j + 1) % m] for i in range(n) for j in range(m)]
    return V, F


def nearest_weights(g, V):
    d = np.linalg.norm(V[:, None] - g.tight[None], axis=2); k = np.argsort(d, 1)[:, :4]
    w = 1 / (np.take_along_axis(d, k, 1) + 1e-4); w /= w.sum(1, keepdims=True)
    return np.einsum('vk,vkb->vb', w, g.W[k])


def make_shoe(human, s):
    """A plain slip-on shoe, lofted round the foot. Returns vertices, faces and which faces are sole."""
    foot = human.v[[i for i in human.idx('body') if human.v[i, 2] < .09 and (human.v[i, 0] > 0) == (s == 'L')]]
    y0, y1 = foot[:, 1].max() + .010, foot[:, 1].min() - .016; L = y0 - y1
    ts = np.concatenate([[0, .012, .035], np.linspace(.08, .9, 16), [.94, .97, .99, 1]]); m = 28; V, F, sole = [], [], []
    for t in ts:
        y = y0 - t * L; near = foot[np.abs(foot[:, 1] - np.clip(y, foot[:, 1].min() + .012, foot[:, 1].max() - .012)) < .014]
        cx = (near[:, 0].max() + near[:, 0].min()) / 2; w = (near[:, 0].max() - near[:, 0].min()) / 2 + .007
        end = np.sqrt(np.clip(1 - ((t - .10) / .10) ** 2, 0, 1)) if t < .10 else (np.sqrt(np.clip(1 - ((t - .80) / .20) ** 2, 0, 1)) if t > .80 else 1)
        w = max(w * end, .013)
        top = np.interp(t, [0, .06, .2, .36, .5, .7, .88, .97, 1], [.050, .066, .072, .078, .070, .052, .042, .032, .024])
        for j in range(m):
            a = 2 * np.pi * j / m; c, q = np.cos(a), np.sin(a)
            x = np.sign(c) * abs(c) ** .75 * w; z = .017 + (abs(q) ** .8 * (top - .017) if q > 0 else -min(1, abs(q) * 2.2) * .017)
            V.append([cx + x * (1 + .045 * (z < .0171)), y, max(z, 0)])
    n = len(ts)
    for i in range(n - 1):
        for j in range(m):
            f = [i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j]; F.append(f); sole.append(np.mean([V[k][2] for k in f]) < .0169)
    F.append(list(range(m))[::-1]); sole.append(False); F.append([(n - 1) * m + j for j in range(m)]); sole.append(True)
    V = np.array(V); W = np.zeros((len(V), len(human.order))); O = human.order
    t = (y0 - V[:, 1]) / L; k = smoothstep(.62, .78, t)
    W[:, O.index(f'foot.{s}')] = 1 - k; W[:, O.index(f'toe2-1.{s}')] = k
    return V, F, np.array(sole), W
