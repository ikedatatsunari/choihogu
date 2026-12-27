"""Running shoes, drawn from scratch round the foot: a padded upper, tongue and laces, a thick foam sole and a dark tread."""
import numpy as np


def st(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def grid(n, m, close=True):
    return [[i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j] for i in range(n - 1) for j in range(m if close else m - 1)]


def make(human, s, col):
    """Returns parts: (name, vertices, faces, colours per vertex, weights). col: dict of linear colours (upper, accent, dark, sole)."""
    foot = human.v[[i for i in human.idx('body') if human.v[i, 2] < .09 and (human.v[i, 0] > 0) == (s == 'L')]]
    y0, y1 = foot[:, 1].max() + .013, foot[:, 1].min() - .015; L = y0 - y1; out = 1 if s == 'L' else -1
    tk = np.linspace(.04, .96, 24); cx, hw = [], []
    for t in tk:
        y = np.clip(y0 - t * L, foot[:, 1].min() + .014, foot[:, 1].max() - .012); q = foot[np.abs(foot[:, 1] - y) < .013]; cx.append((q[:, 0].max() + q[:, 0].min()) / 2); hw.append((q[:, 0].max() - q[:, 0].min()) / 2 + .005)
    for a in (cx, hw):
        for _ in range(4):
            a[1:-1] = [(a[i - 1] + 2 * a[i] + a[i + 1]) / 4 for i in range(1, len(a) - 1)]
    C = lambda t: np.interp(t, tk, cx); end = lambda t, r0=.13, r1=.24: np.sqrt(np.clip(1 - np.clip((r0 - t) / r0, 0, 1) ** 2.2, 0, 1)) * np.sqrt(np.clip(1 - np.clip((t - 1 + r1) / r1, 0, 1) ** 2.4, 0, 1)); H = lambda t: np.interp(t, tk, hw) * end(t)
    lift = lambda t: .013 * st(.72, 1.0, t) ** 1.3 + .003 * st(.10, 0, t)            # the toe turns up a little
    mid = lambda t: np.interp(t, [0, .15, .45, .75, 1], [.034, .032, .025, .021, .019]) + lift(t)
    top = lambda t: np.interp(t, [0, .03, .09, .16, .24, .31, .36, .45, .56, .68, .80, .90, .97, 1], [.066, .079, .072, .066, .070, .086, .090, .080, .068, .057, .050, .044, .036, .028]) + lift(t)
    O = human.order
    def weights(V):
        W = np.zeros((len(V), len(O))); k = st(.62, .78, (y0 - V[:, 1]) / L); W[:, O.index(f'foot.{s}')] = 1 - k; W[:, O.index(f'toe2-1.{s}')] = k; return W
    ts = np.concatenate([[.0005, .004, .012, .025], np.linspace(.045, .93, 54), [.95, .965, .98, .99, .9965, .9995]]); parts = []
    # upper: rounder towards the lacing, leaning in at the top
    m = 56; a = np.linspace(-.5 * np.pi, 1.5 * np.pi, m, endpoint=False)
    def skin(t, a, off=0.):
        c, q = np.cos(a), np.sin(a); w = H(t) + .001; lo, hi = mid(t) - .010, top(t); up = np.clip(q, 0, 1); narrow = 1 - .20 * up ** 2 * st(.95, .55, t) * st(.10, .30, t)
        x = np.sign(c) * np.abs(c) ** .80 * (w + off) * narrow; z = lo + np.where(q > 0, np.abs(q) ** .86 * (hi - lo + off), 0); return np.stack([C(t) + x, np.broadcast_to(y0 - t * L, x.shape) + 0, z], -1)
    V = np.concatenate([skin(t, a) for t in ts]); T = np.repeat(ts, m); A = np.tile(a, len(ts)); F = grid(len(ts), m) + [list(range(m))[::-1], [(len(ts) - 1) * m + j for j in range(m)]]; K = np.tile(col['upper'], (len(V), 1)); side = np.abs(V[:, 0] - C(T)); rel = (V[:, 2] - mid(T)) / np.maximum(top(T) - mid(T), 1e-4)
    def paint(k, w):
        w = np.clip(w, 0, 1)[:, None]; K[:] = K * (1 - w) + np.asarray(k) * w
    paint(col['shade'], st(.80, .84, T) * st(.62, .50, rel)); u = T - rel * .16; paint(col['accent'], st(.40, .412, u) * st(.50, .488, u) * st(.90, .84, rel)); paint(col['accent'], st(.075, .062, T) * st(.25, .30, rel))
    paint(col['dark'], st(.090, .10, T) * st(.335, .325, T) * st(.74, .80, rel)); paint(col['dark'], st(.015, .0135, side) * st(.34, .35, T) * st(.665, .650, T) * (np.sin(A) > .5)); parts.append(('upper', V, F, K, weights(V)))
    # foam sole and tread: rings from the ground up
    m2 = 96; e = np.linspace(0, 2 * np.pi, m2, endpoint=False); yy = np.cos(e); tt = np.clip(.5 - .5 * np.sign(yy) * np.abs(yy) ** .82, .0004, .9996); sg = np.sign(np.sin(e)); base = H(tt)
    def ring(f, grow):
        flare = grow + .004 * st(.35, .05, tt) * (1 - f); z = lift(tt) + (mid(tt) - lift(tt)) * f; long = 1 + 2 * grow / L; return np.stack([C(tt) + sg * (base + flare), y0 - L / 2 - (tt - .5) * L * long, z], -1)
    lv = [(0, -.004), (0, .0025), (.10, .0040), (.20, .0040), (.22, .0030), (.24, .0052), (.45, .0062), (.60, .0046), (.66, .0040), (.80, .0052), (.95, .0046), (1.0, .0025), (1.0, -.004)]; V = np.concatenate([ring(*q) for q in lv]); F = grid(len(lv), m2)
    K = np.concatenate([np.tile(col['dark'] if f < .21 else col['accent'] if .59 < f < .67 else col['sole'], (m2, 1)) for f, _ in lv]); F.append(list(range(m2))[::-1]); parts.append(('sole', V, F, K, weights(V)))
    # laces: bars over the tongue, and a small bow
    def tube(P, r, k=8):
        P = np.asarray(P); g = np.gradient(P, axis=0); g /= np.linalg.norm(g, axis=1, keepdims=True); n = np.cross(g, [0, 1, .01]); bad = np.linalg.norm(n, axis=1) < .2; n[bad] = np.cross(g[bad], [1, 0, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True); b = np.cross(g, n); q = np.linspace(0, 2 * np.pi, k, endpoint=False); return np.concatenate([p + (np.cos(q)[:, None] * nn + np.sin(q)[:, None] * bb * .8) * r for p, nn, bb in zip(P, n, b)]), grid(len(P), k)
    V, F, n = [], [], 0
    def add(P, r):
        nonlocal n
        v, f = tube(P, r); V.append(v); F.extend([[i + n for i in q] for q in f]); n += len(v)
    for j, t in enumerate(np.linspace(.385, .635, 6)):
        w = np.linspace(-1, 1, 15); add(np.stack([skin(t + .012 * x * (-1) ** j, np.array([np.pi / 2 - x * .66]), .0016)[0] for x in w]), .0023)
    c0 = skin(.365, np.array([np.pi / 2]), .003)[0]
    for sd in (-1, 1):
        q = np.linspace(0, 1, 16); add(c0 + np.stack([sd * .021 * np.sin(np.pi * q) ** .8, -.004 - .012 * np.sin(2 * np.pi * q), .003 * np.sin(np.pi * q) - .010 * np.sin(np.pi * q) ** 2], 1), .0017)
    V = np.concatenate(V); parts.append(('laces', V, F, np.tile(col['sole'], (len(V), 1)), weights(V))); return parts
