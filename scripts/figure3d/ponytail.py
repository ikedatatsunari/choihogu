"""Hair pulled back into a high ponytail. The scalp hair is fixed to the head; the tail hangs from the tie and is swung by simulate()."""
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def skull(h):
    eye = (h.head['eye.L'] + h.head['eye.R']) / 2; return eye, np.array([0, eye[1] + .092, eye[2] + .027])


def edge(h, p):
    """>0 inside the hair area: a rounded forehead, the temple, round the ear, and up into the nape."""
    eye, cen = skull(h); p = np.asarray(p); f = -(p[..., 1] - cen[1]) / .107; x = np.abs(p[..., 0])
    z = np.interp(f, [-1.05, -.30, -.10, 0, .06, .12, .20, .32, .36, .40, .46, .52, .62, .74, .86, .98, 1.1], [-.060, -.058, -.055, -.047, -.030, .006, .015, .012, -.008, -.010, -.004, .008, .024, .041, .054, .061, .063])
    return p[..., 2] - eye[2] - z


def on_ear(h, p):
    eye, _ = skull(h); return (np.abs(p[..., 0]) > .0715) & (np.abs(p[..., 2] - eye[2] + .020) < .034) & (p[..., 1] > eye[1] + .048) & (p[..., 1] < eye[1] + .094)


def tie(h):
    """Where the hair is gathered, and the direction the tail leaves the head."""
    eye, cen = skull(h); top = h.v[h.idx('body'), 2].max(); back = h.v[h.idx('body')]; z = eye[2] + .060; y = back[(np.abs(back[:, 2] - z) < .012)][:, 1].max(); return np.array([0, y + .004, z]), np.array([0, .86, .50])


def grow(h, faces, strands=42000, pts=16, seed=3):
    rng = np.random.default_rng(seed); v = h.v; eye, cen = skull(h); T, D = tie(h)
    tris = np.array([t for f in faces for t in ((f[0], f[1], f[2]), (f[0], f[2], f[3]))]); tris = tris[v[tris].mean(1)[:, 2] > eye[2] - .09]; tris = tris[~on_ear(h, v[tris]).any(1)]; tree = BVHTree.FromPolygons(v.tolist(), tris.tolist())
    a, b, c = (v[tris[:, i]] for i in range(3)); ar = np.linalg.norm(np.cross(b - a, c - a), axis=1); mid = (a + b + c) / 3; near = edge(h, mid); ar = ar * np.where((near > -.01) & (near < .020), 3.4, 1)
    k = rng.choice(len(tris), strands * 4, p=ar / ar.sum()); r1, r2 = np.sqrt(rng.random(len(k))), rng.random(len(k)); p = a[k] * (1 - r1)[:, None] + b[k] * (r1 * (1 - r2))[:, None] + c[k] * (r1 * r2)[:, None]
    soft = edge(h, p) + .0022 * np.sin(p[:, 0] * 210 + 1) + .0016 * np.sin(p[:, 1] * 330) + rng.normal(0, .0022, len(p)); p = p[(soft > 0) & ~on_ear(h, p)][:strands]
    # strands follow the skull towards the tie, combed into fine locks
    S = np.zeros((len(p), pts, 3)); e = np.clip(edge(h, p) / .03, 0, 1); lift = (.0010 + .0062 * e) * rng.uniform(.70, 1.0, len(p)); lock = np.sin(np.arctan2(p[:, 0], p[:, 2] - T[2]) * 46) * .0004
    tt = np.linspace(0, 1, pts) ** .92
    for i in range(len(p)):
        end = T + np.array([rng.normal() * .0055, rng.normal() * .002 - .002, rng.normal() * .0055]); q = p[i]; S[i, 0] = q; ce = cen + [0, 0, .004]; u, w = q - ce, end - ce; lu, lw = np.linalg.norm(u), np.linalg.norm(w); an = np.arccos(np.clip(u @ w / lu / lw, -1, 1))
        for j in range(1, pts):
            t = tt[j]; d = (np.sin((1 - t) * an) * u / lu + np.sin(t * an) * w / lw) / max(np.sin(an), 1e-3); loc, n, _, _ = tree.ray_cast(Vector(ce + d * .3), Vector(-d), .3)
            if loc is None:
                S[i, j] = np.nan; continue
            g = lift[i] * np.sin(np.pi * min(1, t * .8 + .12)) ** .6 + lock[i] * min(1, t * 3) + .006 * t ** 5
            S[i, j] = np.array(loc) + np.array(n) * g
        S[i, -1] = end; bad = np.isnan(S[i, :, 0])
        if bad.any():       # over the ear: bridge between the points on either side
            r = np.linalg.norm(S[i] - ce, axis=1); r[bad] = np.interp(tt[bad], tt[~bad], r[~bad])
            for j in np.where(bad)[0]:
                t = tt[j]; d = (np.sin((1 - t) * an) * u / lu + np.sin(t * an) * w / lw) / max(np.sin(an), 1e-3); S[i, j] = ce + d * r[j]
    # a few short, fine hairs soften the edge at the temples and the nape
    return S


def locks(h, faces, spec, pts=18, seed=21):
    """Loose strands at the front that frame the face. spec: (side, root x, [(x, z) from the eye line, metres], lift, spread, count)."""
    rng = np.random.default_rng(seed); eye, cen = skull(h); v = h.v; tris = np.array([t for f in faces for t in ((f[0], f[1], f[2]), (f[0], f[2], f[3]))]); tris = tris[v[tris].mean(1)[:, 2] > eye[2] - .12]; tree = BVHTree.FromPolygons(v.tolist(), tris.tolist()); ce = cen + [0, 0, -.02]; out = []
    from scipy.interpolate import PchipInterpolator
    for sg, way, lift, spread, count, thin, *fan in spec:
        way0 = np.array(way); fan = np.array(fan[0]) if fan else None; way = way0; k = np.linspace(0, 1, len(way)); cx, cz, cl = PchipInterpolator(k, way[:, 0]), PchipInterpolator(k, way[:, 1]), PchipInterpolator(k, np.array(lift)); t = np.linspace(0, 1, pts)
        tufts = rng.normal(0, 1, (max(3, count // 13), 2)) * .55; ends = rng.uniform(*((.62, 1.0) if thin < .3 else (.74, 1.0)), len(tufts))
        for _ in range(count):
            if fan is not None:         # each root somewhere along the hairline, all running together further down
                way = way0.copy(); b = rng.random() ** 1.2; way[:len(fan)] = way0[:len(fan)] * (1 - b) + fan * b; cx, cz = PchipInterpolator(k, way[:, 0]), PchipInterpolator(k, way[:, 1])
            j = rng.integers(len(tufts)); a = tufts[j] + rng.normal(0, 1, 2) * (.05 + .30 * rng.random() ** 2); e = ends[j] * rng.uniform(.88, 1.0); u = t * e; w = spread * (.35 + .65 * np.sin(np.pi * np.clip(u * .85 + .08, 0, 1))) * (1 - thin * u); x = cx(u) + a[0] * w; z = cz(u) + a[1] * w * .35; l = cl(u) + abs(a[1]) * .002; P = []
            for xx, zz, ll in zip(x, z, l):
                d = np.array([xx, 0, 0]) ; o = np.array([0, ce[1], eye[2] + zz]); ang = np.arcsin(np.clip(xx / .098, -.995, .995)); dr = np.array([np.sin(ang), -np.cos(ang), 0]); hit, n, _, _ = tree.ray_cast(Vector(o + dr * .3), Vector(-dr), .3)
                P.append(np.array(hit if hit is not None else o + dr * .07) + dr * ll)
            P = np.array(P); P[:, 0] *= sg
            for _ in range(2):
                P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4
            out.append(P)
    own = np.repeat(np.arange(len(spec)), [s[4] for s in spec]); return np.array(out), own


def follow(S, own, G, X, R, T):
    """Carries each loose strand along with the middle line of its lock (G at rest, X now), turning with it."""
    out = np.empty_like(S)
    for k, (g, x) in enumerate(zip(G, X)):
        g = g @ R.T; a = np.gradient(g, axis=0); b = np.gradient(x, axis=0); a /= np.linalg.norm(a, axis=1, keepdims=True); b /= np.linalg.norm(b, axis=1, keepdims=True); c = np.cross(a, b); w = (a * b).sum(1); m = own == k; d = S[m] @ R.T - g
        cd = np.cross(c[None], d); new = x + d + cd + np.cross(c[None], cd) / np.maximum(1 + w, .15)[None, :, None]; f = np.linspace(0, 1, len(g)); f = np.clip((f - .12) / .30, 0, 1); f = (f * f * (3 - 2 * f))[None, :, None]; out[m] = (S[m] @ R.T + T) * (1 - f) + new * f      # the roots stay on the head
    return out


def tail_rest(h, n=15, length=.27):
    """The tail's middle line at rest: out from the tie, over, and down."""
    T, D = tie(h); P = [T.copy()]; d = D.copy(); s = length / (n - 1)
    for i in range(1, n):
        P.append(P[-1] + d * s); d = d + np.array([0, -.05, -.42]) * (1.15 if i < 7 else .7); d /= np.linalg.norm(d)
    return np.array(P)


def frame(L, side=(1., 0, 0)):
    t = np.gradient(L, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); x = np.asarray(side); X = x - t * (t @ x)[:, None]; X /= np.linalg.norm(X, axis=1, keepdims=True); return X, np.cross(t, X)


def tail_offsets(strands=11000, pts=26, seed=8):
    """Each hair's place in the tail: cross-section place, waviness and length, shared by every frame."""
    rng = np.random.default_rng(seed); a = rng.uniform(0, 6.283, strands); r = rng.random(strands) ** .55; locks = rng.uniform(0, 6.283, (46, 1)), rng.random((46, 1)) ** .5; k = rng.integers(0, 46, strands)
    la, lr = locks[0][k, 0], locks[1][k, 0]; base = np.stack([np.cos(a) * r, np.sin(a) * r], 1); goal = np.stack([np.cos(la) * lr, np.sin(la) * lr], 1) + rng.normal(0, .10, (strands, 2)); cut = np.clip(rng.normal(.85, .075, strands), .45, 1.0); ph = rng.uniform(0, 6.283, (strands, 2)); lp = np.stack([la * 3, lr * 9], 1)
    return dict(base=base, goal=goal, cut=cut, ph=ph, lp=lp, pts=pts)


def tail(L, O, side=(1., 0, 0)):
    """Strands round the middle line L."""
    n = len(L); t = np.linspace(0, 1, O['pts']); w = O['cut'][:, None] * t; s = np.linspace(0, 1, n); X, Y = frame(L, side); c = np.stack([np.interp(w, s, L[:, k]) for k in range(3)], -1); fx = np.stack([np.interp(w, s, X[:, k]) for k in range(3)], -1); fy = np.stack([np.interp(w, s, Y[:, k]) for k in range(3)], -1)
    R = np.interp(w, [0, .05, .16, .35, .62, .85, 1.04], [.0085, .0100, .0195, .0265, .0250, .0170, .0070]); g = np.clip(w * 1.35, 0, 1)[..., None] * .72; q = O['base'][:, None] * (1 - g) + O['goal'][:, None] * g
    q = q + .10 * np.sin(w[..., None] * 7.5 + O['lp'][:, None]) * w[..., None] + .035 * np.sin(w[..., None] * 13 + O['ph'][:, None]) * w[..., None]
    return c + (fx * q[..., :1] * 1.05 + fy * q[..., 1:] * .82) * R[..., None]


def band(h, n=40, m=10):
    """The hair tie: a small soft ring."""
    T, D = tie(h); D = D / np.linalg.norm(D); x = np.array([1., 0, 0]); y = np.cross(D, x); V, F = [], []
    for i in range(n):
        a = 2 * np.pi * i / n; o = x * np.cos(a) + y * np.sin(a)
        for j in range(m):
            b = 2 * np.pi * j / m; V.append(T + D * (.004 + .0062 * np.sin(b)) + o * (.0108 + .0036 * np.cos(b)))
    F = [[i * m + j, ((i + 1) % n) * m + j, ((i + 1) % n) * m + (j + 1) % m, i * m + (j + 1) % m] for i in range(n) for j in range(m)]; return np.array(V), F


class Swing:
    """The tail as a chain that hangs from the tie, keeps some of its own curve, swings, and rests on the back or the shoulder."""
    def __init__(self, rest, dt=1 / 48, keep=None, r=None, near=.09):
        self.near = near; self.rest, self.dt = rest, dt; self.s = np.linalg.norm(np.diff(rest, axis=0), axis=1); self.x = None
        n = len(rest); t = np.linspace(0, 1, n); self.keep = .030 * (1 - t) ** 9; self.r = np.interp(t, [0, .2, .4, .7, 1], [.012, .020, .026, .024, .014])
        self.keep = self.keep if keep is None else keep(t); self.r = self.r if r is None else np.full(n, r)

    def step(self, R, T, tree, nrm, reset=False, sub=3, stiff=1.):
        """R, T: the head's turn and shift. tree, nrm: body points to stay outside of."""
        goal = self.rest @ R.T + T
        if self.x is None or reset:
            self.x = goal.copy(); self.p = goal.copy(); self.g0 = goal.copy()
        h = self.dt / sub; x, p = self.x, self.p
        for k in range(1, sub + 1):
            g = self.g0 * (1 - k / sub) + goal * (k / sub); v = (x - p) * .95; p = x.copy(); x = x + v; x[2:, 2] -= 9.8 * h * h
            for _ in range(10):
                x[:2] = g[:2]
                for i in range(2, len(x)):      # keeps the length, and leans towards the tail's own curve near the tie
                    want = x[i - 1] + (g[i] - g[i - 1]); x[i] += (want - x[i]) * self.keep[i] * .30 * stiff; d = x[i] - x[i - 1]; l = np.linalg.norm(d); c = d * (1 - self.s[i - 1] / l)
                    if i == 2:
                        x[i] -= c
                    else:
                        x[i] -= c * .6; x[i - 1] += c * .4
                for i in range(len(x) - 2):     # a lock of hair curves, it does not fold
                    d = x[i + 2] - x[i]; l = np.linalg.norm(d); m = .93 * (self.s[i] + self.s[i + 1])
                    if l < m:
                        c = d / max(l, 1e-6) * (m - l); x[i + 2] += c * (.5 if i > 1 else 1); x[i] -= c * (.5 if i > 1 else 0)
            _, q = tree.query(x[3:], k=4); b = tree.data[q].mean(1); n = nrm[q].mean(1); n /= np.linalg.norm(n, axis=1, keepdims=True); hgt = ((x[3:] - b) * n).sum(1); push = np.clip(self.r[3:] - hgt, 0, .05); near = np.linalg.norm(x[3:] - b, axis=1) < self.near; x[3:] += n * (push * near)[:, None]; p[3:] += n * (push * near * .8)[:, None]
        self.x, self.p, self.g0 = x, p, goal; return x

    def settle_to(self, k):
        """Draws the chain back to its own shape on the head, by the share k: for short hair that barely moves."""
        d = (self.g0 - self.x) * k; self.x = self.x + d; self.p = self.p + d
