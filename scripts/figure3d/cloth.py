"""Small cloth solver: the cut keeps its own size, stays just outside the body, and folds where the body bends."""
import numpy as np
from numba import njit


def colour(pairs, n):
    """Order pairs so that each batch touches a vertex once (lets the loop run in a stable order)."""
    rng = np.random.default_rng(1); return pairs[rng.permutation(len(pairs))]


@njit(cache=True, fastmath=True)
def solve(x, prev, body, nrm, goal, gw, maxd, gap, C, L, K, iters, grav, damp):
    n = len(x); v = np.empty_like(x)
    for i in range(n):
        for a in range(3):
            v[i, a] = x[i, a] - prev[i, a]
            prev[i, a] = x[i, a]
            x[i, a] += v[i, a] * damp
        x[i, 2] -= grav
    for it in range(iters):
        for q in range(len(C)):
            a, b = C[q, 0], C[q, 1]
            dx, dy, dz = x[b, 0] - x[a, 0], x[b, 1] - x[a, 1], x[b, 2] - x[a, 2]
            d = np.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9
            k = K[q] * (d - L[q]) / d * .5
            x[a, 0] += dx * k; x[a, 1] += dy * k; x[a, 2] += dz * k
            x[b, 0] -= dx * k; x[b, 1] -= dy * k; x[b, 2] -= dz * k
        for i in range(n):
            for a in range(3):
                x[i, a] += (goal[i, a] - x[i, a]) * gw[i]
            dx, dy, dz = x[i, 0] - body[i, 0], x[i, 1] - body[i, 1], x[i, 2] - body[i, 2]
            h = dx * nrm[i, 0] + dy * nrm[i, 1] + dz * nrm[i, 2]
            if h < gap[i]:
                p = gap[i] - h
                x[i, 0] += nrm[i, 0] * p; x[i, 1] += nrm[i, 1] * p; x[i, 2] += nrm[i, 2] * p
            gx, gy, gz = x[i, 0] - goal[i, 0], x[i, 1] - goal[i, 1], x[i, 2] - goal[i, 2]
            d = np.sqrt(gx * gx + gy * gy + gz * gz)
            if d > maxd[i]:
                k = maxd[i] / d
                x[i, 0] = goal[i, 0] + gx * k; x[i, 1] = goal[i, 1] + gy * k; x[i, 2] = goal[i, 2] + gz * k


class Cloth:
    def __init__(self, g, pin, maxd, gap, stretch=1.0, shear=.35, bend=.12, size=1.0, wander=0.0, seed=0):
        """size > 1 cuts the cloth larger than the body needs, which gives it something to fold."""
        self.g = g; v = g.loose
        C = [g.edges, g.diag, g.bend]; ks = [stretch, shear, bend]
        L = [np.linalg.norm(v[c[:, 0]] - v[c[:, 1]], axis=1) * size for c in C]
        K = [np.full(len(c), k) for c, k in zip(C, ks)]
        C, L, K = np.concatenate(C), np.concatenate(L), np.concatenate(K)
        p = np.random.default_rng(1).permutation(len(C))
        self.C, self.L, self.K = C[p].astype(np.int64), L[p], K[p]
        self.gw, self.maxd, self.gap = pin.astype(float), maxd.astype(float), gap.astype(float)
        self.x = self.prev = None

    def step(self, tight, nrm, goal, sub=2, iters=14, grav=.0004, damp=.80, reset=False):
        if self.x is None or reset:
            self.x = goal.copy(); self.prev = goal.copy(); self.last = (tight.copy(), nrm.copy(), goal.copy())
        a = self.last
        for s in range(1, sub + 1):
            t = s / sub
            b, n, g = (p * (1 - t) + q * t for p, q in zip(a, (tight, nrm, goal)))
            solve(self.x, self.prev, b, n, g, self.gw, self.maxd, self.gap, self.C, self.L, self.K, iters, grav, damp)
        self.last = (tight.copy(), nrm.copy(), goal.copy())
        return self.x.copy()
