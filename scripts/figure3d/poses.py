"""Key poses for the moves, in metres. L/R are the figure's own left (+x) and right (-x). 'chest' places are measured from between the shoulders."""
import numpy as np

from rig import blend, slerp

HIP = .475          # height of the hip joints when seated
LAP = HIP + .078


def both(f):
    return {f'arm{s}': f(g) for s, g in (('L', 1), ('R', -1))}


def lap(g):
    return dict(at=(g * .125, -.245, LAP + .012), pole=(g * 1, .7, -.4), fingers=(-g * .30, -1, -.13), palm=(0, -.12, -1), curl=(10, 12, 14, 16), spread=2, thumb=6)


def sit(rig, **kw):
    h = rig.h; z = h.head['foot.L'][2]
    p = dict(move=(0, 0, HIP - h.head['upperleg01.L'][2]), pelvis=(-5, 0, 0), spine=(5, 0, 0), neck=(2, 0, -5),
             **{f'leg{s}': dict(at=(g * .125, -.365, z), pole=(g * .08, -1, .3), foot=(g * 6, 0, 0)) for s, g in (('L', 1), ('R', -1))}, **both(lap))
    p.update(kw); return p


def moves(rig, only=None):
    """id -> list of (pose, control pose on the way there or None). Same order as the frames in src/lib/moves.ts."""
    base = sit(rig); q = rig.pose; M = {}
    side = lambda y, z: both(lambda g: {'at': (g * .55, y, z), 'in': 'chest', 'pole': (0, .8, -.6), 'fingers': (g, 0, .1), 'palm': (0, -.7, .7), 'curl': 8})
    M['reach-up'] = [(q(base), None), (q(sit(rig, spine=(-3, 0, 0), neck=(-2, 0, -4), **both(lambda g: {'at': (g * .083, -.03 + g * .005, .56), 'in': 'chest', 'pole': (g, -.15, 0), 'fingers': (-g, 0, .10), 'palm': (0, -.05, 1), 'curl': 6, 'thumb': -4, 'spread': 3}))),
                                        q(sit(rig, **side(-.12, .10))))]
    M['p-arm-cross'] = [(q(base), None), (q(sit(rig, spine=(2, 0, 3), neck=(2, 0, -6),
        armR={'at': (.27, -.225, .045), 'in': 'chest', 'pole': (-.2, -.3, -1), 'fingers': (1, .12, .02), 'palm': (0, 1, -.15), 'curl': 8},
        armL={'at': (.055, -.305, .035), 'in': 'chest', 'pole': (.6, -.25, -1), 'fingers': (-.75, .10, .65), 'palm': (.1, 1, -.05), 'curl': 22})),
        q(sit(rig, armR={'at': (-.02, -.45, .08), 'in': 'chest', 'pole': (-.6, .1, -1), 'fingers': (.6, -1, .1), 'palm': (.3, .6, -.8), 'curl': 10},
              armL={'at': (.36, -.42, -.22), 'in': 'chest', 'pole': (.8, .1, -1), 'fingers': (0, -1, .5), 'palm': (-.8, 0, -.4), 'curl': 14})))]
    M['p-hands-back'] = [(q(base), None), (q(sit(rig, spine=(-7, 0, 0), neck=(0, 0, -5), **both(lambda g: {'at': (g * .055, .20, -.29), 'in': 'chest', 'pole': (g, .5, .1), 'fingers': (-g * .6, .1, -.8), 'palm': (-g * .8, .1, .6), 'curl': 40}))),
        q(sit(rig, **both(lambda g: {'at': (g * .36, .10, -.24), 'in': 'chest', 'pole': (g, .8, 0), 'fingers': (g * .2, .1, -1), 'palm': (-g, .2, 0), 'curl': 16}))))]
    M['figure4'] = [(q(base), None), (q(sit(rig, pelvis=(4, 0, 0), spine=(14, 0, 0), neck=(-4, 0, -4),
        legR=dict(at=(.075, -.335, HIP + .072), pole=(-1, -.5, .10), foot=(0, 12, 0), foot_in='shin'),
        armR={'at': (-.235, -.30, HIP + .135), 'pole': (-1, .5, .1), 'fingers': (.25, -1, -.25), 'palm': (0, -.2, -1), 'curl': 14},
        armL={'at': (.150, -.255, HIP + .19), 'pole': (1, .5, .1), 'fingers': (-.55, -.7, -.45), 'palm': (-.2, -.5, -.85), 'curl': 22})),
        q(sit(rig, legR=dict(at=(-.14, -.44, .33), pole=(-.8, -1, .3), foot=(0, 0, 0), foot_in='shin'))))]
    more(rig, M, base)
    return M


def stand(rig, **kw):
    z = rig.h.head['foot.L'][2]
    p = dict(move=(0, 0, 0), spine=(0, 0, 0), neck=(2, 0, -5), **{f'leg{s}': dict(at=(g * .105, .0, z), pole=(g * .1, -1, 0), foot=(g * 6, 0, 0)) for s, g in (('L', 1), ('R', -1))},
             **both(lambda g: {'at': (g * .25, -.05, -.31), 'in': 'chest', 'pole': (g * .4, 1, 0), 'fingers': (0, -.12, -1), 'palm': (-g, 0, 0), 'curl': 18}))
    p.update(kw); return p


def chest(x, y, z, pole, fingers, palm, curl=12, **k):
    return {'at': (x, y, z), 'in': 'chest', 'pole': pole, 'fingers': fingers, 'palm': palm, 'curl': curl, **k}


def more(rig, M, base):
    """Everything else. The figure's right side goes first, as in src/lib/moves.ts; the app mirrors the picture for the left."""
    q = rig.pose; z = rig.h.head['foot.L'][2]; S = lambda **k: q(sit(rig, **k)); T = lambda **k: q(stand(rig, **k)); one = lambda *p: [(x, None) for x in p]; b = q(base)
    leg = lambda g, at, **k: dict(at=at, pole=k.pop('pole', (g * .08, -1, .3)), foot=k.pop('foot', (g * 6, 0, 0)), **k)
    foot = lambda g: (g * .125, -.365, z)
    M['breath'] = one(b, S(spine=(-3, 0, 0), neck=(-1, 0, -5), shrugL=4, shrugR=4))
    M['neck-tilt'] = one(b, S(neck=(3, -34, -3)))
    M['neck-turn'] = one(b, S(neck=(2, 0, -48)), b, S(neck=(2, 0, 32)))
    M['neck-nod'] = one(b, S(neck=(40, 0, -5)))
    M['shrug'] = one(b, S(shrugL=20, shrugR=20, neck=(-2, 0, -5)))
    roll = lambda x, y, zz, up=0: S(**both(lambda g: {'at': (g * (.165 - .2 * up), -.075 - .3 * up, .088 + up), 'in': 'chest', 'pole': (g * x, y, zz), 'fingers': (-g * .35, .5, .35), 'palm': (0, .6, -1), 'curl': 24 - 300 * up}))
    M['shoulder-roll'] = one(roll(.35, -1, -.35), roll(.75, -.75, .05, .036), roll(1, .30, .0, .036), roll(.75, .15, -1, .008))
    clasp = lambda x, y, n: S(neck=(n, 0, -5), spine=(5 + n, 0, 0), **both(lambda g: {'at': (g * .075, .085, .055), 'in': 'head', 'pole': (g * x, y, .25), 'fingers': (-g, .25, .25), 'palm': (0, -1, 0), 'hand_in': 'head', 'curl': 12}))
    M['chest-open'] = one(clasp(.6, -1, 2), clasp(1, .15, -6))
    out = lambda y, zz: both(lambda g: {'at': (g * .55, y, zz), 'in': 'chest', 'pole': (0, .8, -.6), 'fingers': (g, 0, .1), 'palm': (0, -.7, .7), 'curl': 8})
    M['side-bend'] = [(b, None), (S(spine=(0, 26, 0), neck=(0, 10, -5), armR=chest(-.07, -.02, .57, (-1, -.1, .4), (.75, 0, .8), (.6, 0, -.7), 8), armL=dict(at=(.24, -.06, HIP - .06), pole=(1, .6, 0), fingers=(.1, -1, -.2), palm=(0, -.1, -1), curl=22)),
                                   S(spine=(2, 8, 0), armR=chest(-.62, -.10, .12, (0, .8, -.6), (-1, 0, .1), (0, -.7, .7), 8)))]
    M['twist'] = one(b, S(spine=(2, 0, -38), neck=(2, 0, -14), armR=dict(at=(-.235, .245, HIP + .20), pole=(-1, .3, .1), fingers=(.25, .2, -1), palm=(.2, -1, 0), curl=40), armL=dict(at=(-.115, -.27, LAP + .022), pole=(.6, -1, .3), fingers=(-1, -.45, -.12), palm=(0, -.1, -1), curl=14)))
    M['cat'] = one(b, S(pelvis=(-13, 0, 0), spine=(44, 0, 0), neck=(26, 0, -4), protractL=10, protractR=10, **both(lambda g: {'at': (g * .055, -.47, HIP + .36), 'pole': (g, 0, -.35), 'fingers': (-g * .8, -.55, .05), 'palm': (-g * .5, .75, 0), 'curl': 46})))
    M['wrist'] = one(b, S(armR=chest(-.085, -.365, .0, (-.7, .1, -1), (0, -.10, 1), (0, -1, -.10), 2), armL=chest(-.006, -.436, .108, (.8, .1, -1), (-1, .02, .16), (0, 1, 0), 34)))
    M['eye-rest'] = [(b, None), (S(neck=(8, 0, -4), closed=1, **both(lambda g: {'at': (g * .062, -.135, -.075), 'in': 'head', 'pole': (g * .55, -.2, -1), 'fingers': (-g * .28, .10, 1), 'palm': (0, 1, -.05), 'hand_in': 'head', 'curl': 6})), S(**both(lambda g: chest(g * .2, -.3, 0, (g * .7, 0, -1), (-g * .1, -.3, 1), (-g * .5, 1, 0), 10))))]
    seat = both(lambda g: dict(at=(g * .250, -.03, HIP + .018), pole=(g * .5, 1, 0), fingers=(-g * .10, -.42, -1), palm=(-g, 0, -.15), curl=22))
    up = lambda s: S(**seat, **{f'leg{s}': leg(1 if s == 'L' else -1, ((1 if s == 'L' else -1) * .115, -.33, z + .17))})
    M['knee-lift'] = one(S(**seat), up('R'), S(**seat), up('L'))
    M['ankle'] = one(*[S(**seat, legR=leg(-1, (-.125, -.45, z + .085), foot=(f[0], f[1], 0))) for f in ((-6, 26), (-26, 4), (-6, -20), (14, 4))])
    heel = {f'leg{s}': leg(g, (g * .125, -.335, z + .062), foot=(g * 6, 34, 0), toes=34) for s, g in (('L', 1), ('R', -1))}
    M['heel-raise'] = one(S(**seat), S(**seat, **heel))
    M['forward-fold'] = one(b, S(pelvis=(48, 0, 0), spine=(48, 0, 0), neck=(22, 0, 0), **{f'leg{s}': leg(g, (g * .19, -.365, z)) for s, g in (('L', 1), ('R', -1))}, **both(lambda g: {'at': (g * .155, -.44, .14), 'pole': (g, .2, 0), 'fingers': (-g * .1, -.1, -1), 'palm': (-g * .5, 1, 0), 'curl': 16})))
    tip = {f'leg{s}': leg(g, (g * .105, .015, z + .055), pole=(g * .1, -1, 0), foot=(g * 6, 30, 0), toes=30) for s, g in (('L', 1), ('R', -1))}
    M['stand-reach'] = [(T(), None), (T(move=(0, 0, .055), spine=(-4, 0, 0), neck=(-3, 0, -4), **tip, **both(lambda g: chest(g * .083, -.03 + g * .005, .56, (g, -.15, 0), (-g, 0, .10), (0, -.05, 1), 6, thumb=-4))), T(**out(-.10, .10)))]
    akimbo = lambda dx, dy: T(move=(dx, dy, 0), spine=(dy * -110, -dx * 170, 0), neck=(2, -dx * 60, -5), **both(lambda g: {'at': (g * .165 + dx, -.035 + dy, .845), 'pole': (g, .45, 0), 'fingers': (-g * .35, -1, -.35), 'palm': (-g, .3, 0), 'curl': 20}))
    M['hip-circle'] = one(akimbo(0, -.05), akimbo(-.075, 0), akimbo(0, .05), akimbo(.075, 0))
    desk = both(lambda g: {'at': (g * .15, -.275, .812), 'pole': (g, .5, -.6), 'fingers': (-g * .15, -1, 0), 'palm': (0, 0, -1), 'curl': 8})
    M['calf-stretch'] = one(T(spine=(7, 0, 0), **desk), T(move=(0, -.085, -.090), spine=(7, 0, 0), legR=leg(-1, (-.105, .265, z), pole=(-.05, -1, 0), foot=(0, 0, 0)), legL=leg(1, (.105, -.12, z), pole=(.1, -1, 0)), **desk))
    M['p-neck-diag'] = one(b, S(neck=(26, -20, -24)))
    M['p-neck-roll'] = one(S(neck=(4, -22, -4)), S(neck=(24, 0, -4)), S(neck=(4, 22, -4)), S(neck=(-16, 0, -4)))
    front = both(lambda g: chest(g * .075, -.150 - .012 * (g > 0), .035 + .018 * (g > 0), (g, .1, -.5), (-g, .05, .22), (0, 1, 0), 8))
    M['p-neck-front'] = one(S(**front), S(neck=(-34, 0, -4), **front))
    tri = dict(spine=(0, 0, 0), neck=(8, 4, -4), armR=chest(-.085, .12, .18, (-.35, .05, 1), (.25, .25, -1), (0, -1, -.2), 10)); el = S(**tri)[1]['lowerarm01.R']      # the other hand holds this elbow
    M['p-triceps'] = [(b, None), (S(**tri, armL=dict(at=(el[0] + .075, el[1] + .05, el[2] + .045), pole=(.4, .6, .2), fingers=(-1, .1, -.12), palm=(-.15, .1, -1), curl=(34, 36, 38, 40))),
                                   S(armR=chest(-.42, -.18, .28, (-1, .3, -.3), (-.2, -.1, 1), (0, -1, 0), 10), armL=chest(.40, -.25, .30, (1, .3, -.3), (-.2, -.1, 1), (-.5, -1, 0), 10)))]
    M['p-arm-raise'] = one(S(**both(lambda g: chest(g * .335, -.03, .225, (g, .1, -.8), (0, 0, 1), (0, -1, 0), 10))), S(**both(lambda g: chest(g * .235, -.03, .47, (g, .1, -.4), (-g * .1, 0, 1), (0, -1, 0), 10))))
    M['p-blade'] = one(S(**both(lambda g: chest(g * .16, -.27, -.10, (g * .3, .4, -1), (0, -1, .25), (-g, 0, 0), 34))), S(spine=(-2, 0, 0), protractL=-12, protractR=-12, **both(lambda g: chest(g * .235, -.10, -.09, (g * .6, 1, -.5), (g * .15, -1, .25), (-g, 0, 0), 34))))
    M['p-desk-back'] = one(b, S(pelvis=(46, 0, 0), spine=(12, 0, 0), neck=(4, 0, 0), **both(lambda g: {'at': (g * .15, -.72, .60), 'pole': (g, 0, -.5), 'fingers': (0, -1, .02), 'palm': (0, 0, -1), 'curl': 6})))
    waist = both(lambda g: {'at': (g * .165, -.02, HIP + .115), 'pole': (g, .6, 0), 'fingers': (-g * .3, -1, -.35), 'palm': (-g, .3, 0), 'curl': 20})
    M['p-back-arch'] = one(S(**waist), S(spine=(-20, 0, 0), neck=(-14, 0, -4), **waist))
    knees = both(lambda g: dict(at=(g * .13, -.285, LAP + .012), pole=(g, .7, -.3), fingers=(-g * .2, -1, -.2), palm=(0, -.12, -1), curl=18))
    M['p-pelvis'] = one(S(pelvis=(8, 0, 0), spine=(-10, 0, 0), **knees), S(pelvis=(-20, 0, 0), spine=(30, 0, 0), neck=(6, 0, -5), **knees))
    sway = lambda g: S(pelvis=(-5, g * 7, 0), move=(g * .022, 0, HIP - rig.h.head['upperleg01.L'][2] + .006), spine=(5, -g * 15, 0), neck=(2, g * 5, -5))
    M['p-hip-sway'] = one(sway(-1), sway(1))
    M['p-knee-hug'] = [(b, None), (S(spine=(8, 0, 0), legR=leg(-1, (-.095, -.255, HIP - .075), pole=(-.05, -.8, 1), foot=(0, 0, 0), foot_in='shin'),
                               armR=dict(at=(-.135, -.325, HIP + .165), pole=(-1, .3, -.4), fingers=(.8, -.45, -.1), palm=(.2, .9, 0), curl=36), armL=dict(at=(-.015, -.335, HIP + .135), pole=(1, .2, -.6), fingers=(-.85, -.35, .05), palm=(-.1, .9, 0), curl=36)),
                               S(legR=leg(-1, (-.11, -.55, z + .1), foot=(0, 0, 0), foot_in='shin'), **both(lambda g: dict(at=(g * .34 - .05, -.40, HIP + .28), pole=(g, .3, -.4), fingers=(0, -1, -.1), palm=(-g, .2, 0), curl=20))))]
    M['p-leg-extend'] = one(S(**seat), S(**seat, legR=leg(-1, (-.115, -.72, HIP - .09), foot=(-4, 28, 0), foot_in='shin')))
    M['p-toe-raise'] = one(S(**seat), S(**seat, **{f'leg{s}': leg(g, (g * .125, -.365, z), foot=(g * 6, -24, 0)) for s, g in (('L', 1), ('R', -1))}))
    M['p-quad'] = one(T(spine=(5, 0, 0), armL=desk['armL']), T(spine=(4, 0, -6), neck=(2, 0, 4), protractR=-24, legR=leg(-1, (-.105, .215, .715), pole=(-.05, -.6, -1), foot=(0, 24, 0), foot_in='shin'), armL=desk['armL'],
                                                      armR=dict(at=(-.125, .235, .855), pole=(-.5, 1, .1), fingers=(.12, .25, -1), palm=(.35, .9, .2), curl=30)))
    M['p-eye-move'] = one(*[S(neck=(2, 0, -5), gaze=(x, z), closed=c) for c, x, z in ((-.40, 0, .75), (.16, 0, -.58), (-.08, -.9, 0), (-.08, .9, 0))])
    thumb = lambda y, zz, g: S(armR=chest(-.075, y, zz, (-.8, .1, -1), (.25, -1, .12), (1, .25, 0), 68, thumb=-30), neck=(5, 0, 6), gaze=(g, -.55))
    M['p-near-far'] = one(thumb(-.25, .085, .25), thumb(-.41, .105, .0))
    M['p-palm-press'] = one(*[S(**both(lambda g: chest(g * .022, -.185, h, (g, -.1, -.4), (g * .12, -.12, 1), (-g, 0, 0), 2))) for h in (.02, -.07)])
    M['p-finger'] = one(*[S(**both(lambda g: chest(g * .16, -.36, .0, (g * .5, .1, -1), (0, -.35, 1), (0, -1, -.35), c, spread=sp, thumb=t))) for c, sp, t in ((2, 9, -12), (72, 0, 40))])


def between(a, b, ctl, t, rig):
    """From key pose a to key pose b, bending the path towards ctl so that arms swing round the body."""
    if ctl is None:
        return blend(a, b, t, rig)
    return blend(blend(a, ctl, t, rig), blend(ctl, b, t, rig), t, rig)


def ease(t):
    return .5 - np.cos(np.pi * t) / 2


def at_time(keys, motion, sec, segs, rig, glide=False):
    """The same clock as src/lib/pose.ts (framePos), so that the timing people already like does not change."""
    n = len(keys)
    if n == 1:
        return keys[0][0]
    if motion == 'hold':
        into = min(sec / 2, 1); e = ease(into) * (n - 1); a = min(int(e), n - 2); k = e - a
        q = between(keys[a][0], keys[a + 1][0], keys[a + 1][1], k, rig)
        if into >= 1:
            br = (1 - np.cos((sec - 2) / 5 * 2 * np.pi)) / 2; q = blend(q, keys[a][0], .035 * br, rig)
        return q
    dur = [segs[j % len(segs)] for j in range(n)]; t = sec % sum(dur); i = 0
    while i < n - 1 and t >= dur[i]:
        t -= dur[i]; i += 1
    d = dur[i]; mv = d if glide else min(d, 2.5); k = ease(min(1, t / mv)); j = (i + 1) % n
    return between(keys[i][0], keys[j][0], keys[j][1] if keys[j][1] is not None else (keys[i][1] if j == 0 else None), k, rig)
