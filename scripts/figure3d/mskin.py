"""Natural skin for the photo-look face: colour, shine and fine relief, painted from the face's own points."""
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates
from face import BOX, N, _raster, along, curve_dist, lash_roots, srgb, st
import mhair


def paint(h, look, marks):
    u0, u1, v0, v1 = BOX; uvs, tris = [], []; e = (h.head['eye.L'] + h.head['eye.R']) / 2
    for f, ts in h.groups['body']:
        uv = h.vt[ts]
        if uv[:, 0].min() < u0 or uv[:, 0].max() > u1 or uv[:, 1].min() < v0 or uv[:, 1].max() > v1 or h.v[f][:, 2].min() < e[2] - .17:
            continue
        q = np.stack([(uv[:, 0] - u0) / (u1 - u0), (uv[:, 1] - v0) / (v1 - v0)], 1) * (N - 1)
        for a in ((0, 1, 2), (0, 2, 3)):
            uvs.append(q[list(a)]); tris.append([f[k] for k in a])
    P = np.zeros((N, N, 3)); hit = np.zeros((N, N), np.uint8); _raster(np.array(uvs), np.array(tris), h.v, N, P, hit); hit = hit > 0; idx = distance_transform_edt(~hit, return_distances=False, return_indices=True); P = P[idx[0], idx[1]]; P = np.stack([gaussian_filter(P[..., k], 3) for k in range(3)], -1)
    rng = np.random.default_rng(2); noise = lambda s: (lambda g: g / g.std())(gaussian_filter(rng.standard_normal((N, N)), s)); skin = look['skin']; col = np.tile(srgb(skin['base']), (N, N, 1)); X, Y, Z = np.abs(P[..., 0]), P[..., 1] - e[1], P[..., 2] - e[2]; ex = h.head['eye.L'][0]
    def mix(c, w):
        nonlocal col
        w = np.clip(w, 0, 1)[..., None]; col = col * (1 - w) + srgb(c) * w
    blob = lambda x, z, rx, rz, a=0: (lambda dx, dz: np.exp(-((dx * np.cos(a) + dz * np.sin(a)) / rx) ** 2 - ((-dx * np.sin(a) + dz * np.cos(a)) / rz) ** 2))(X - x, Z - z)
    M = {k: h.v[i] - e for k, i in marks.items()}; tip, sub, ala, cor, chin, lb = (M[k] for k in ('tip', 'sub', 'ala', 'corner', 'chin', 'lbot')); front = st(.080, .045, Y)
    mix(skin['blush'], front * (look['blush'] * blob(ex + .010, -.034, .024, .016, .4) + .20 * blob(0, tip[2], .011, .008) + .10 * blob(0, chin[2] + .012, .014, .009) + .16 * blob(ala[0], ala[2], .005, .007)))
    mix(skin['light'], front * (.30 * blob(0, tip[2] * .5, .0045, .018) + .22 * blob(ex + .008, -.020, .016, .007, .3) + .16 * blob(0, .045, .026, .020)))
    mix(skin['shade'], front * (.16 * blob(ex, -.0165, .014, .0035) + .22 * blob(ala[0] + .0025, ala[2] + .002, .0022, .0060) + .30 * blob(.005, sub[2] + .0035, .0050, .0022) + .20 * blob(0, lb[2] - .004, .013, .0035) + .30 * blob(cor[0] + .0015, cor[2], .0028, .0030) + .14 * blob(ex + .034, -.045, .012, .030)))
    mix(skin['blush'], np.clip(.030 + .022 * noise(30) + .016 * noise(9), 0, .11) * front); mix('#B9785F', np.clip(.05 * (noise(2.6) - 1.5), 0, .12) * front); col *= 1 + .008 * noise(18)[..., None] + .012 * noise(1.4)[..., None]
    rough = np.full((N, N), .46) - front * (.10 * blob(0, tip[2] * .6, .009, .030) + .06 * blob(ex + .010, -.022, .018, .010, .3) + .05 * blob(0, .045, .030, .022)) + .03 * noise(1.5) + .03 * noise(7); relief = np.zeros((N, N))
    gy, gx = np.mgrid[0:N, 0:N] / (N - 1)
    for s in 'lr':
        up, lo = lash_roots(h, s); sg = 1 if s == 'l' else -1; c = h.head['eye.' + s.upper()]; near = np.linalg.norm(P - c, axis=-1) < .048; Q = P[near]; du, tu = curve_dist(Q, up); dl, tl = curve_dist(Q, lo); x = (Q[:, 0] - c[0]) * sg; above = Q[:, 2] > np.interp(x, (up[:, 0] - c[0]) * sg, up[:, 2]) - .0004
        def put(c_, w):
            full = np.zeros((N, N)); full[near] = w; mix(c_, full); return full
        put('#B98470', .34 * st(.013, .001, du) * above * (.5 + .5 * tu)); put('#8A5A4A', .30 * st(.0055, .0004, du) * above * st(.15, .9, tu))
        fold = along(up, 40) + np.stack([np.zeros(40), np.zeros(40), .0026 + .0012 * np.sin(np.linspace(0, np.pi, 40))], 1); from scipy.spatial import cKDTree; W = Q[::7]; fold[:, 1] = W[cKDTree(W[:, [0, 2]] + np.clip(W[:, 1:2] - c[1] + .012, 0, 1) * 9).query(fold[:, [0, 2]])[1], 1]; fold[:, 1] = gaussian_filter(fold[:, 1], 2); df, tf = curve_dist(Q, fold); g = np.exp(-(df / .00055) ** 2) * st(0, .12, tf) * st(1.0, .88, tf); put('#7B4C3E', .55 * g); full = np.zeros((N, N)); full[near] = g; relief -= full * 1.0
        th = .00055 + .00080 * st(.1, .95, tu); put('#1C1210', .94 * st(th + .00035, th - .00020, du) * st(.0, .12, tu) * st(1.0, .95, tu)); put('#6E453B', .42 * st(.0016, .0003, dl) * st(.25, .95, tl)); put('#D99587', .55 * st(.0010, .0002, dl) * st(.9, .2, tl))
        bag = along(lo, 40) + [0, 0, -.0042]; db, tb = curve_dist(Q, bag); put(skin['shade'], .16 * np.exp(-(db / .0014) ** 2) * st(0, .2, tb) * st(1, .8, tb))
    from face import brow_line
    for s in 'lr':
        sg = 1 if s == 'l' else -1; c = h.head['eye.' + s.upper()]; L, hw = brow_line(h, s, look); bx = (P[..., 0] - c[0]) * sg; xs = (L[:, 0] - c[0]) * sg; dz = np.abs(P[..., 2] - np.interp(bx, xs, L[:, 2])); w = np.interp(bx, xs, hw, left=0, right=0); mix(look['brow']['powder'], look['brow']['fill'] * st(w * 1.15 + 1e-5, w * .40, dz) * st(xs[0] - .002, xs[0] + .020, bx) * (Y < .045))
    m = look['lips']; line = np.interp(P[..., 0], h.seam[:, 0], h.seam[:, 1]); half = cor[0] - .0022; k = np.clip(X / half, 0, 1); z0 = h.seam[len(h.seam) // 2, 1] - e[2]; rise = line - e[2] - z0
    hu = (M['utop'][2] - z0) * (1 - k ** 1.45) ** .95 * (1 + .10 * np.exp(-((X - .0048) / .0026) ** 2) - .10 * np.exp(-(X / .0022) ** 2)) + .0003; hl = (z0 - lb[2]) * (1 - k ** 2.0) ** .95 + .0003; dz = P[..., 2] - line
    lw = np.where(dz > 0, st(hu + .0005, hu - .0007, dz), st(hl + .0006, hl - .0009, -dz)) * (X < half + .001) * st(half + .0008, half - .002, X) * front; lw = gaussian_filter(lw, 2.5)
    mix(m['color'], lw * m['amount'] * (1 - .25 * st(half * .5, half, X))); mix(m['deep'], lw * (.65 * np.exp(-((dz) / .0012) ** 2) + .18 * st(half * .55, half, X))); mix(m['light'], lw * .25 * np.exp(-((dz + .0055) / .0026) ** 2 - (X / (half * .5)) ** 2))
    crease = np.sin(P[..., 0] * 5200 + 1.6 * noise(14)) * .5 + .7 * noise(2.5); col *= 1 - (lw * .035 * crease)[..., None]; rough = rough * (1 - lw) + (.30 + .03 * noise(3)) * lw; relief += lw * .35 * crease
    ed = mhair.edge(h, P) + .0010 * noise(5); ear = mhair.on_ear(h, P); mix(look['scalp'], (.80 * st(.002, .020, ed) + .16 * st(-.005, .006, ed)) * ~ear)
    rough = np.maximum(rough, .85 * st(-.002, .006, ed)); relief += .10 * noise(1.2) + .08 * noise(2.4); from scipy.ndimage import binary_fill_holes; cover = st(0, 14, distance_transform_edt(binary_fill_holes(hit))); cover *= st(0, .03, np.minimum(np.minimum(gx, 1 - gx), np.minimum(gy, 1 - gy)))
    return np.clip(col, 0, 1), np.clip(rough, .2, .9), cover, np.clip(.5 + .12 * relief, 0, 1)


def eye(look, iris, n=1024):
    """Eyeball colour seen along its axis: white with a little warmth, a dark brown iris with fine rays, the pupil."""
    y, x = np.mgrid[0:n, 0:n] / (n - 1) * 2 - 1; r = np.hypot(x, y); ang = 2 * np.arcsin(np.clip(r * np.sin(np.pi * .31), 0, 1)); a = np.arctan2(y, x); t = ang / iris; rng = np.random.default_rng(4); i = look['iris']
    k = np.arange(1, 110); ph = rng.uniform(0, 6.28, 109); am = rng.standard_normal(109) / k ** .35; g = np.linspace(-np.pi, np.pi, 1440); ray = (am[:, None] * np.sin(k[:, None] * g[None] + ph[:, None])).sum(0); ray = np.interp(a, g, ray / ray.std()); cloud = gaussian_filter(rng.standard_normal((n, n)), 22); cloud /= cloud.std()
    w = srgb('#CFC4BF') * np.ones((n, n, 1)); red = st(1.1, 2.6, t)[..., None]; w = w * (1 - red * np.array([.04, .16, .17])) * (1 + .012 * cloud[..., None]); c = srgb(i['dark']) * (1 - st(.95, .36, t))[..., None] + srgb(i['light']) * st(.95, .36, t)[..., None]; c = c * (1 + .16 * ray * st(.34, .55, t) * st(1, .8, t))[..., None]
    c = c * (1 + .7 * st(.1, .9, -y / np.maximum(r.max(), 1) / .45) * st(.36, .6, t) * st(1, .7, t))[..., None]; c = c * (1 - .55 * st(.80, 1.0, t))[..., None]; c = c * (1 - .97 * st(.42, .36, t))[..., None]; m = st(1.07, .94, t)[..., None]; return np.clip(w * (1 - m) + c * m, 0, 1)
