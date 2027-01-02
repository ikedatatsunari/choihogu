"""Turns a layered render into a finished picture over the app's background colour, in one of the two looks."""
import sys
import numpy as np
import OpenEXR
from PIL import Image
from scipy.ndimage import gaussian_filter, maximum_filter, minimum_filter

BG = '#F2F8F5'


def hexc(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def enc(x):
    x = np.clip(x, 0, None); return np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055)


def load(path):
    ch = {k: c for p in OpenEXR.File(path, separate_channels=True).parts for k, c in p.channels.items()}
    g = lambda n, a: np.stack([ch[f'ViewLayer.{n}.{k}'].pixels.astype(np.float32) for k in a], -1)
    return dict(rgb=g('Combined', 'RGB'), a=g('Combined', 'A'), alb=g('Diffuse Color', 'RGB'), n=g('Normal', 'XYZ'), c=g('Shadow Catcher', 'RGB') if 'ViewLayer.Shadow Catcher.R' in ch else None, z=g('Depth', 'Z')[..., 0], i=g('Object Index', 'X')[..., 0])


def shadow_fade(L, h, w):
    """The floor shadow fades out before the picture's edge, so that no frame shows on the app's background."""
    y, x = np.mgrid[0:h, 0:w]; e = np.minimum(np.minimum(x, w - 1 - x) / (.16 * w), (h - 1 - y - 3) / (.10 * h)); return np.clip(e, 0, 1)


def over(rgb, a, sh, bg):
    h = a.shape[0]; low = a[-max(2, h // 100):].max()
    if low > .5:      # a close-up is cut by the picture's edge: let it fade out there
        t = np.clip((h - 1 - np.arange(h)) / (.13 * h), 0, 1); a = a * (t * t * (3 - 2 * t))[:, None, None]
    bgc = hexc(bg); base = bgc * (1 - sh[..., None] * (1 - np.array([.62, .68, .68]))); return rgb * a + base * (1 - a)


def split(L):
    """Figure coverage and floor shadow, told apart with the renderer's own shadow layer."""
    h, w = L['z'].shape; a = L['a'][..., 0]; sh = np.clip(1 - L['c'].mean(-1), 0, 1); cov = np.clip((a - sh) / np.maximum(1 - sh, .02), 0, 1)
    solid = minimum_filter((L['i'] > 0).astype(np.float32), 3) > 0; cov = np.where(solid, a, cov); clear = maximum_filter((L['i'] > 0).astype(np.float32), L.get('reach', 5)) < 1; cov = np.where(clear, 0, cov)
    return cov[..., None], gaussian_filter(sh * shadow_fade(L, h, w), 2.0) * .85


def real(L, bg=BG):
    cov, sh = split(L); x = np.clip(L['rgb'] / np.maximum(L['a'], 1e-3), 0, None) * .98
    lum = x @ [.2126, .7152, .0722]; k = x / (1 + np.maximum(lum - .5, 0)[..., None] * .55)      # gentle shoulder, colours stay clean
    y = np.clip(enc(k), 0, 1); y = y + .16 * (y - .52) * (1 - np.abs(2 * y - 1)); g = y @ [.3, .59, .11]; y = g[..., None] + (y - g[..., None]) * .92
    return np.clip(over(np.clip(y, 0, 1), cov, sh, bg), 0, 1)


def illust(L, bg=BG):
    """Hand-drawn look: clean local colour, two soft steps of shadow, thin coloured lines."""
    cov, sh = split(L); a = np.maximum(L['a'], 1e-3); idx = L['i']; hairy = (idx == 9) & (L['alb'].max(-1) < .02); alb = np.clip(L['alb'] / a, .004, 1); rgb = np.clip(L['rgb'] / a, 0, None)
    hw = np.clip(gaussian_filter((idx == 9).astype(np.float32), .8), 0, 1)[..., None]
    light = (rgb @ [.3, .59, .11]) / np.maximum(alb @ [.3, .59, .11], .02); m = (cov[..., 0] > .5) & (idx != 9); f = m.astype(np.float32)
    light = gaussian_filter(np.where(m, light, 0), 1.8) / np.maximum(gaussian_filter(f, 1.8), 1e-3)
    st = lambda e, w: np.clip((light - e) / w + .5, 0, 1); s1, s2 = st(.64, .12), st(.34, .12); hi = st(1.05, .2)
    c = enc(alb); g = c @ [.3, .59, .11]; c = g[..., None] + (c - g[..., None]) * 1.06; c = c + (1 - c) * .04
    shade = np.array([.83, .80, .88]); deep = np.array([.84, .80, .88])
    y = c * (shade + (1 - shade) * s1[..., None]) * (deep + (1 - deep) * s2[..., None]); y = y + (1 - y) * .12 * hi[..., None]
    # hair: local brown, with the strands' own shine kept as painted streaks
    hl = gaussian_filter(rgb @ [.3, .59, .11], .8); t = np.clip((hl - .02) / .16, 0, 1)[..., None]; hc = hexc('#4A342C') * (1 - t) + hexc('#8A6654') * t; y = y * (1 - hw) + hc * hw
    z = np.where(L['z'] > 50, 9, L['z']); dz = maximum_filter(z, 3) - minimum_filter(z, 3); n = L['n']; dn = sum((maximum_filter(n[..., k], 3) - minimum_filter(n[..., k], 3)) ** 2 for k in range(3)) ** .5
    di = maximum_filter(idx, 3) != minimum_filter(idx, 3); skin = gaussian_filter((idx == 1).astype(np.float32), 1.5); fine = (idx == 2) | (idx == 8) | (idx == 10)
    ln = np.maximum(np.clip((dz - .025) / .03, 0, 1), np.clip((dn - .9) / .6, 0, 1) * .4 * (idx != 9) * (1 - .6 * skin)); ln = np.maximum(ln, di * .55); inner = minimum_filter((idx == 1).astype(np.float32), 5); ln = ln * (1 - .55 * hw[..., 0]) * ~fine * (1 - .5 * inner)
    ln = np.clip(gaussian_filter(ln, .75), 0, 1) * (cov[..., 0] > .15)
    y = y * (1 - ln[..., None] * (1 - np.array([.52, .44, .46])))
    return np.clip(over(np.clip(y, 0, 1), cov, sh, bg), 0, 1)


def film(x):
    """A camera-like curve: soft shoulder, a little contrast."""
    a, b, c, d, e = 2.51, .03, 2.43, .59, .14; x = x * .62; return np.clip((x * (a * x + b)) / (x * (c * x + d) + e), 0, 1)


def photo(L, bg=BG, back=None, gain=1.):
    """Photograph-like finish: film curve, a soft glow round bright light, colours kept natural."""
    L = {**L, 'reach': 25}; cov, sh = split(L); x = np.clip(L['rgb'] / np.maximum(L['a'], 1e-3), 0, 20) * gain; s = L['z'].shape[0] / 900; glow = np.stack([gaussian_filter(np.minimum(np.clip(x[..., k] - .9, 0, 3) * cov[..., 0], 2), 9 * s) for k in range(3)], -1); x = x + .22 * glow
    l = (x @ [.2126, .7152, .0722])[..., None]; t = film(l) / np.maximum(l, 1e-4); y = .55 * (x * t) + .45 * film(x); y = enc(np.clip(y, 0, 1)); return np.clip(over(np.clip(y, 0, 1), cov, sh, bg) if back is None else y * cov + back * (1 - cov), 0, 1)


LOOKS = {'real': real, 'illust': illust}


def shrink(x, size):
    return np.asarray(Image.fromarray((x * 255 + .5).astype(np.uint8)).resize(size, Image.LANCZOS), float) / 255


def save(x, path):
    Image.fromarray((x * 255 + .5).astype(np.uint8)).save(path)


if __name__ == '__main__':
    for p in sys.argv[1:]:
        L = load(p); [save(f(L), p.replace('.exr', f'_{k}.png')) for k, f in LOOKS.items()]
