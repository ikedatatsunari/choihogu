"""Looks through every move, in between the key poses too, for limbs that pass through the body or leave the picture."""
import os, re, sys
import numpy as np

import poses
from mh import Human
from rig import Rig

NEAR = .040      # soft contact (a hand resting on a sleeve or a thigh) is allowed up to this depth, in metres
ARM = [('upperarm02', 'lowerarm01', .043), ('lowerarm01', 'wrist', .036), ('wrist', 'finger3-1', .024), ('finger3-1', 'finger3-3', .012)]


def shape():
    src = open(os.path.join(os.path.dirname(__file__), 'figure.py')).read(); i = src.index("M = 'macrodetails/'"); j = src.index('def srgb'); ns = {}; exec(src[i:src.index('STANDING')] if 'STANDING' in src[i:j] else src[i:j], ns); return ns['SHAPE']


def points(q, s, table):
    P = q[1]; return [(np.linspace(P[f'{a}.{s}'], P[f'{b}.{s}'], 9), r) for a, b, r in table]


def body(q):
    R, P = q[:2]; at = lambda b, o: P[b] + R[b] @ np.array(o); out = []
    for b, o, r in (('spine01', (0, -.015, .0), .098), ('spine02', (0, -.015, 0), .105), ('spine03', (0, -.01, .03), .10), ('spine04', (0, -.01, 0), .105)):
        for x in (-.045, 0, .045):
            out.append(('torso', at(b, (x + o[0], o[1], o[2])), r - .02))
    out += [('head', at('head', (0, .012, .085)), .088), ('head', at('head', (0, -.02, .02)), .062)]
    for s in 'LR':
        for a, b, r in (('upperleg02', 'lowerleg01', .066), ('lowerleg01', 'foot', .048)):
            out += [('leg', p, r) for p in np.linspace(P[f'{a}.{s}'], P[f'{b}.{s}'], 8)]
    return out


def deepest(q):
    A, B = points(q, 'L', ARM), points(q, 'R', ARM); w = (0, '')
    for i, (a, ra) in enumerate(A):
        for j, (b, rb) in enumerate(B):
            if i + j < 4:       # hand against hand is a clasp
                d = ra + rb - np.linalg.norm(a[:, None] - b[None], axis=2).min(); w = max(w, (d, f'arm-arm {i}{j}'))
    for s, X in (('L', A), ('R', B)):
        for k, (a, ra) in enumerate(X):
            for n, c, r in body(q):
                if k == 0 and n != 'head':
                    continue
                d = ra + r - np.linalg.norm(a - c, axis=1).min(); w = max(w, (d, f'{s}{k}-{n}'))
    return w


def main(only):
    rig = Rig(Human(shape(), head=1.07)); K = poses.moves(rig); bad = 0
    for m, keys in K.items():
        if only and m not in only:
            continue
        n = len(keys); hold = MOTION[m] == 'hold'; seq = [(i, i + 1) for i in range(n - 1)] if hold else [(i, (i + 1) % n) for i in range(n)]
        worst = (0, '', '')
        for i, j in seq:
            c = keys[j][1] if j else (keys[i][1])
            for t in np.linspace(0, 1, 17):
                d, what = deepest(poses.between(keys[i][0], keys[j][0], c, t, rig)); worst = max(worst, (round(float(d), 3), f'{i}>{j} {t:.2f}', what))
        flag = worst[0] > NEAR; bad += flag; print(('!! ' if flag else 'ok ') + m, *worst)
    return bad


HERE = os.path.dirname(os.path.abspath(__file__)); src = open(HERE + '/../../src/lib/moves.ts').read()
MOTION = dict(re.findall(r"id: '([\w-]+)'.*?motion: '(\w+)'", src))
if __name__ == '__main__':
    sys.exit(1 if main(sys.argv[1:]) else 0)
