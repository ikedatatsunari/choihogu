"""Poses the skeleton (forward kinematics plus analytic two-bone reach) and skins vertices."""
import numpy as np

X, Y, Z = np.eye(3)


def unit(v):
    v = np.asarray(v, float)
    return v / max(np.linalg.norm(v), 1e-9)


def axis_rot(axis, deg):
    a = unit(axis); t = np.radians(deg)
    K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K


def frame(a, h):
    a = unit(a); h = unit(h - a * (h @ a))
    return np.stack([a, h, np.cross(a, h)], 1)


def swing(a, b):
    """Smallest rotation that takes direction a to direction b."""
    a, b = unit(a), unit(b); c = np.cross(a, b); s = np.linalg.norm(c)
    if s < 1e-7:
        return np.eye(3)
    return axis_rot(c, np.degrees(np.arctan2(s, a @ b)))


def to_quat(R):
    """Rotation matrices (n,3,3) to quaternions (w,x,y,z)."""
    R = np.asarray(R); K = np.empty(R.shape[:-2] + (4, 4))
    m = lambda i, j: R[..., i, j]
    K[..., 0, 0] = m(0, 0) + m(1, 1) + m(2, 2)
    K[..., 0, 1] = K[..., 1, 0] = m(2, 1) - m(1, 2)
    K[..., 0, 2] = K[..., 2, 0] = m(0, 2) - m(2, 0)
    K[..., 0, 3] = K[..., 3, 0] = m(1, 0) - m(0, 1)
    K[..., 1, 1] = m(0, 0) - m(1, 1) - m(2, 2)
    K[..., 1, 2] = K[..., 2, 1] = m(0, 1) + m(1, 0)
    K[..., 1, 3] = K[..., 3, 1] = m(0, 2) + m(2, 0)
    K[..., 2, 2] = m(1, 1) - m(0, 0) - m(2, 2)
    K[..., 2, 3] = K[..., 3, 2] = m(1, 2) + m(2, 1)
    K[..., 3, 3] = m(2, 2) - m(0, 0) - m(1, 1)
    q = np.linalg.eigh(K)[1][..., -1]
    return q


def from_quat(q):
    w, x, y, z = np.moveaxis(q / np.linalg.norm(q, axis=-1, keepdims=True), -1, 0)
    return np.stack([np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)], -1),
                     np.stack([2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)], -1),
                     np.stack([2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)], -1)], -2)


def slerp(A, B, t):
    qa, qb = to_quat(A), to_quat(B); d = qa @ qb
    if d < 0:
        qb, d = -qb, -d
    if d > 0.9999:
        return from_quat(qa + (qb - qa) * t)
    th = np.arccos(d)
    return from_quat((np.sin((1 - t) * th) * qa + np.sin(t * th) * qb) / np.sin(th))


SPINE = ['spine05', 'spine04', 'spine03', 'spine02', 'spine01']
NECK = ['neck01', 'neck02', 'neck03', 'head']


class Rig:
    def __init__(self, human):
        h = self.h = human
        self.L = {}
        for s in 'LR':
            sh, el, wr = (h.head[f'{b}.{s}'] for b in ('upperarm01', 'lowerarm01', 'wrist'))
            hip, kn, an = (h.head[f'{b}.{s}'] for b in ('upperleg01', 'lowerleg01', 'foot'))
            idx, lit, mid = (h.head[f'finger{i}-1.{s}'] for i in (2, 5, 3))
            f0 = unit(mid - wr); across = unit(idx - lit)
            palm = unit(np.cross(across, f0)) * (1 if s == 'R' else -1)
            self.L[s] = dict(u0=unit(el - sh), l0=unit(wr - el), h0=unit(np.cross(el - sh, wr - el)), a=np.linalg.norm(el - sh), b=np.linalg.norm(wr - el),
                             f0=f0, palm=palm, across=across, tu0=unit(kn - hip), tl0=unit(an - kn), ta=np.linalg.norm(kn - hip), tb=np.linalg.norm(an - kn))

    def two_bone(self, S, T, a, b, pole):
        t = T - S; d = np.linalg.norm(t); dm = min(max(d, abs(a - b) + 1e-3), (a + b) * 0.9985)
        t = unit(t); p = unit(pole - t * (pole @ t))
        x = (a * a - b * b + dm * dm) / (2 * dm); y = np.sqrt(max(a * a - x * x, 0))
        E = S + t * x + p * y
        return E, S + t * dm, unit(np.cross(p, t))

    def pose(self, p):
        """p: pose dictionary (see poses.py). Returns bone rotations, head positions and (eyes closed, gaze x, gaze up, spare)."""
        h = self.h; R, P = {}, {}
        g = p.get
        local = {}
        for names, key, share in ((SPINE, 'spine', [.2] * 5), (NECK, 'neck', [.2, .2, .2, .4])):
            f, side, tw = g(key, (0, 0, 0))
            for n, k in zip(names, share):
                local[n] = (f * k, side * k, tw * k)
        ribs = g('breath', 0.0)

        def step(b):
            par = h.parent[b]
            if par is None:
                pr = g('pelvis', (0, 0, 0))
                R[b] = axis_rot(Z, pr[2]) @ axis_rot(Y, pr[1]) @ axis_rot(X, pr[0])
                P[b] = h.head[b] + np.array(g('move', (0, 0, 0)))
                return
            Rp = R[par]; P[b] = P[par] + Rp @ (h.head[b] - h.head[par])
            if b in local:
                f, side, tw = local[b]
                # forward bend about +x, side bend about y, twist about the body's own up axis
                R[b] = Rp @ (axis_rot(Z, tw) @ axis_rot(Y, side) @ axis_rot(X, f))
            else:
                R[b] = Rp
        for b in h.order:
            step(b)

        for s, sg in (('L', 1), ('R', -1)):
            arm = g('arm' + s)
            k = self.L[s]
            if arm:
                chest = R['spine01']; c0 = P['spine01']
                def space(v, sp):
                    v = np.array(v, float)
                    if sp == 'chest':
                        return c0 + chest @ v
                    if sp == 'head':
                        return P['head'] + R['head'] @ v
                    return v
                T = space(arm['at'], arm.get('in', 'world'))
                # shoulder girdle follows a raised arm
                S = P[f'upperarm01.{s}']; up = unit(chest.T @ (T - S))
                lift = np.degrees(np.arcsin(np.clip(up[2], -1, 1)))
                raise_ = max(0, lift + 20) * 0.24 + g('shrug' + s, 0)
                fwd = np.clip(-up[1], -1, 1) * 8 + g('protract' + s, 0)
                Q = chest @ axis_rot(Y, -sg * raise_) @ axis_rot(Z, -sg * fwd) @ chest.T
                for b in (f'clavicle.{s}', f'shoulder01.{s}'):
                    half = slerp(np.eye(3), Q, .75 if b.startswith('clav') else 1)
                    R[b] = half @ R['spine01']
                P[f'shoulder01.{s}'] = P[f'clavicle.{s}'] + R[f'clavicle.{s}'] @ (h.head[f'shoulder01.{s}'] - h.head[f'clavicle.{s}'])
                S = P[f'shoulder01.{s}'] + R[f'shoulder01.{s}'] @ (h.head[f'upperarm01.{s}'] - h.head[f'shoulder01.{s}'])
                pole = np.array(arm.get('pole', (sg, .3, -.6)), float)
                if arm.get('pole_in', 'chest') == 'chest':
                    pole = chest @ pole
                E, W, hinge = self.two_bone(S, T, k['a'], k['b'], pole)
                Ru = frame(E - S, hinge) @ frame(k['u0'], k['h0']).T
                Rl = frame(W - E, hinge) @ frame(k['l0'], k['h0']).T
                Rs = R[f'shoulder01.{s}']
                base = swing(Rs @ k['u0'], unit(E - S)) @ Rs
                R[f'upperarm01.{s}'] = slerp(base, Ru, .5); P[f'upperarm01.{s}'] = S
                R[f'upperarm02.{s}'] = Ru
                P[f'upperarm02.{s}'] = S + R[f'upperarm01.{s}'] @ (h.head[f'upperarm02.{s}'] - h.head[f'upperarm01.{s}'])
                if 'fingers' in arm:
                    fd, pn = (np.array(arm[q], float) for q in ('fingers', 'palm'))
                    if arm.get('hand_in') == 'chest':
                        fd, pn = chest @ fd, chest @ pn
                    if arm.get('hand_in') == 'head':
                        fd, pn = R['head'] @ fd, R['head'] @ pn
                    Rh = frame(fd, pn) @ frame(k['f0'], k['palm']).T
                else:
                    Rh = Rl
                l1 = unit(W - E)
                untw = swing(Rh @ k['l0'], l1) @ Rh   # hand twist only, about the forearm
                R[f'lowerarm01.{s}'] = slerp(Rl, untw, .25); P[f'lowerarm01.{s}'] = E
                R[f'lowerarm02.{s}'] = slerp(Rl, untw, .75)
                P[f'lowerarm02.{s}'] = E + R[f'lowerarm01.{s}'] @ (h.head[f'lowerarm02.{s}'] - h.head[f'lowerarm01.{s}'])
                R[f'wrist.{s}'] = Rh; P[f'wrist.{s}'] = W
                self._fingers(s, R, P, arm.get('curl', 18), arm.get('spread', 0), arm.get('thumb', 10), Rh)
            leg = g('leg' + s)
            if leg:
                S = P[f'upperleg01.{s}']; T = np.array(leg['at'], float)
                E, W, hinge = self.two_bone(S, T, k['ta'], k['tb'], np.array(leg.get('pole', (sg * .15, -1, 0.2)), float))
                Ru = frame(E - S, hinge) @ frame(k['tu0'], X).T
                Rl = frame(W - E, hinge) @ frame(k['tl0'], X).T
                Rp = R[f'pelvis.{s}']; base = swing(Rp @ k['tu0'], unit(E - S)) @ Rp
                R[f'upperleg01.{s}'] = slerp(base, Ru, .5)
                R[f'upperleg02.{s}'] = Ru
                P[f'upperleg02.{s}'] = S + R[f'upperleg01.{s}'] @ (h.head[f'upperleg02.{s}'] - h.head[f'upperleg01.{s}'])
                R[f'lowerleg01.{s}'] = R[f'lowerleg02.{s}'] = Rl
                P[f'lowerleg01.{s}'] = E; P[f'lowerleg02.{s}'] = E + Rl @ (h.head[f'lowerleg02.{s}'] - h.head[f'lowerleg01.{s}'])
                yaw, pitch, roll = leg.get('foot', (0, 0, 0))
                Rf = axis_rot(Z, yaw) @ axis_rot(X, pitch) @ axis_rot(Y, roll)
                if leg.get('foot_in') == 'shin':
                    Rf = Rl @ Rf
                R[f'foot.{s}'] = Rf; P[f'foot.{s}'] = W
                for b in h.order:
                    if b.startswith('toe') and b.endswith(s):
                        par = h.parent[b]; R[b] = R[par]
                        if b.split('.')[0].endswith('-1'):
                            R[b] = R[par] @ axis_rot(X, -leg.get('toes', 0))
                        P[b] = P[par] + R[par] @ (h.head[b] - h.head[par])
        return R, P, np.array([g('closed', 0), *g('gaze', (0, 0)), g('lift', 0)], float)

    def _fingers(self, s, R, P, curl, spread, thumb, Rh):
        h = self.h; k = self.L[s]
        curls = curl if isinstance(curl, (list, tuple)) else [curl] * 4
        for b in h.order:
            if not b.endswith('.' + s) or not (b.startswith('finger') or b.startswith('metacarpal')):
                continue
            par = h.parent[b]; P[b] = P[par] + R[par] @ (h.head[b] - h.head[par]); R[b] = R[par]
            if b.startswith('metacarpal'):
                continue
            i, j = int(b[6]), int(b[8])
            d0 = unit(h.tail[b] - h.head[b])
            if i == 1:
                ax = unit(np.cross(d0, k['palm'] * .5 - k['across'])); ang = thumb * (.6 if j == 1 else 1)
                R[b] = R[par] @ axis_rot(ax, ang)
            else:
                ax = unit(np.cross(d0, k['palm'])); ang = curls[i - 2] * (1, 1.15, .7)[j - 1]
                Q = axis_rot(ax, ang)
                if j == 1:   # the base mesh's hand is splayed: bring the fingers together first, then open them as asked
                    n = k['palm']; e = unit(np.cross(n, k['f0'])); splay = np.degrees(np.arctan2(d0 @ e, d0 @ k['f0'])); fan = (1.2, .2, -.8, -1.8)[i - 2] * (1 if e @ k['across'] > 0 else -1)
                    Q = axis_rot(n, -.85 * splay + spread * fan) @ Q
                R[b] = R[par] @ Q

    def skin(self, v, W, R, P, dq=.7):
        """Skins rest vertices v with weights W: a blend of linear and dual-quaternion skinning."""
        h = self.h; O = h.order
        Rs = np.stack([R[b] for b in O]); T = np.stack([P[b] - R[b] @ h.head[b] for b in O])
        lbs = np.einsum('vb,bij,vj->vi', W, Rs, v, optimize=True) + W @ T
        q = to_quat(Rs); ref = q[O.index('spine03')]
        # neighbouring hemispheres: follow the parent
        for j, b in enumerate(O):
            pr = h.parent[b]; r = ref if pr is None else q[O.index(pr)]
            if q[j] @ r < 0:
                q[j] = -q[j]
        w, x, y, z = q.T; tx, ty, tz = T.T
        d = .5 * np.stack([-tx * x - ty * y - tz * z, tx * w + ty * z - tz * y, -tx * z + ty * w + tz * x, tx * y - ty * x + tz * w], 1)
        qb, db = W @ q, W @ d; n = np.linalg.norm(qb, axis=1, keepdims=True); n[n == 0] = 1; qb = qb / n; db = db / n
        rot = np.einsum('vij,vj->vi', from_quat(np.where(np.abs(qb).sum(1, keepdims=True) > 0, qb, [1, 0, 0, 0])), v)
        w0, v0, we, ve = qb[:, :1], qb[:, 1:], db[:, :1], db[:, 1:]
        dqs = rot + 2 * (w0 * ve - we * v0 + np.cross(v0, ve))
        return lbs * (1 - dq) + dqs * dq


def blend(a, b, t, rig):
    """Pose between a=(R,P) and b=(R,P): every joint turns the short way about its parent."""
    h = rig.h; R, P = {}, {}
    for k in h.order:
        par = h.parent[k]
        if par is None:
            R[k] = slerp(a[0][k], b[0][k], t); P[k] = a[1][k] * (1 - t) + b[1][k] * t
        else:
            R[k] = R[par] @ slerp(a[0][par].T @ a[0][k], b[0][par].T @ b[0][k], t)
            P[k] = P[par] + R[par] @ (h.head[k] - h.head[par])
    return R, P, a[2] * (1 - t) + b[2] * t
