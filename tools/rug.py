"""Paints Rug the cat, a stand-in until there is a real picture of him.

    python3 tools/rug.py [folder] [pose ...]      with no poses named, all of them

A smooth 3D body in the pose from images/map.jpg (lying along the wall, head at the left, tail hanging over
the stones at the right), covered in thousands of painted hair strokes. The poses are listed at the bottom.
The pictures are saved at the size the game uses, ready for assets/characters/rug.
Needs the Python packages numpy, scipy, opencv-python-headless and pillow."""

import os, sys
import cv2
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

rng = np.random.default_rng(4)


def ell(p, c, r):
    """Distance from the points p to an egg shape with centre c and radii r."""
    q = (p - np.array(c)) / np.array(r)
    k0 = np.linalg.norm(q, axis=-1)
    k1 = np.linalg.norm(q / np.array(r), axis=-1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)


def cap(p, a, b, ra, rb):
    """Distance to a sausage from a to b, ra thick at one end and rb at the other."""
    a = np.array(a, float)
    b = np.array(b, float)
    ba = b - a
    pa = p - a
    h = np.clip((pa @ ba) / (ba @ ba), 0, 1)
    return np.linalg.norm(pa - h[..., None] * ba, axis=-1) - (ra + (rb - ra) * h)


def smin(a, b, k):
    """The nearer of two shapes, melted together where they meet."""
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def rot(p, c, ax, an):
    """Turns the points p about c: ax 0 nods, 1 turns, 2 tilts; an is the angle."""
    q = p - np.array(c)
    s, co = np.sin(an), np.cos(an)
    i, j = [(1, 2), (2, 0), (0, 1)][ax]
    o = q.copy()
    o[..., i] = co * q[..., i] + s * q[..., j]
    o[..., j] = -s * q[..., i] + co * q[..., j]
    return o + np.array(c)


class Pose:
    def __init__(s, head=(-1.42, 0.42, 0.42), tilt=0.0, yaw=0.0, nod=0.0, ear=0.0, jaw=0.0, scratch=None, breath=0.0):
        s.__dict__.update(locals())


def parts(p, P):
    """His body, his head and his nose, and where each point is as seen from his head."""
    H = np.array(P.head)
    b = P.breath
    body = ell(p, (0.15, 0.42 + b * 0.4, 0), (1.25, 0.46 + b, 0.52))
    body = smin(body, ell(p, (0.95, 0.40, 0.02), (0.62, 0.47, 0.55)), 0.25)
    body = smin(body, ell(p, (-0.72, 0.38, 0.08), (0.58, 0.42, 0.46)), 0.25)
    body = smin(body, cap(p, (-0.8, 0.42, 0.12), H * 0.72 + np.array((-0.9, 0.42, 0.2)) * 0.28, 0.36, 0.33), 0.25)
    legs = cap(p, (-0.75, 0.12, 0.42), (-1.05, 0.08, 0.86), 0.17, 0.14)
    legs = smin(legs, cap(p, (1.0, 0.16, 0.42), (0.52, 0.09, 0.74), 0.22, 0.15), 0.1)
    if P.scratch is None:
        legs = np.minimum(legs, cap(p, (-0.45, 0.12, 0.46), (-0.68, 0.07, 0.92), 0.16, 0.135))
    else:
        legs = np.minimum(legs, cap(p, (-0.55, 0.3, 0.45), P.scratch, 0.15, 0.12))
    body = smin(body, legs, 0.12)
    tail = np.minimum(
        cap(p, (1.35, 0.4, 0.1), (1.72, 0.5, 0.28), 0.2, 0.17), cap(p, (1.72, 0.5, 0.28), (1.95, 0.12, 0.5), 0.17, 0.16)
    )
    tail = smin(tail, cap(p, (1.95, 0.12, 0.5), (1.88, -0.62, 0.56), 0.16, 0.135), 0.1)
    tail = smin(tail, cap(p, (1.88, -0.62, 0.56), (2.02, -0.95, 0.58), 0.135, 0.1), 0.08)
    body = smin(body, tail, 0.14)
    q = rot(rot(rot(p, H, 1, P.yaw), H, 0, P.nod), H, 2, P.tilt)
    d = q - H
    head = ell(d, (0, 0, 0), (0.46, 0.39, 0.38))
    head = smin(head, ell(d, (-0.2, -0.13, 0.16), (0.24, 0.2, 0.24)), 0.1)
    head = smin(head, ell(d, (0.2, -0.13, 0.16), (0.24, 0.2, 0.24)), 0.1)
    muz = np.minimum(
        ell(d, (-0.085, -0.13, 0.36), (0.12, 0.095, 0.1)), ell(d, (0.085, -0.13, 0.36), (0.12, 0.095, 0.1))
    )
    muz = smin(muz, ell(d, (0, -0.22 - 0.07 * P.jaw, 0.3), (0.13, 0.075, 0.1)), 0.03)
    head = smin(head, muz, 0.05)
    for sx in (-1, 1):
        a = np.array((sx * 0.27, 0.24, -0.02))
        t = np.array((sx * (0.43 + 0.07 * P.ear), 0.66 - 0.2 * P.ear, -0.06))
        e = cap(d, a, t, 0.17, 0.025)
        e = np.maximum(e, -cap(d, a + (0, 0.05, 0.13), t + np.array((0, -0.03, 0.1)), 0.12, 0.012))
        head = smin(head, e, 0.06)
    nose = ell(d, (0, -0.055, 0.455), (0.055, 0.038, 0.035))
    return body, head, nose, d


def scene(p, P):
    b, h, n, _ = parts(p, P)
    return np.minimum(smin(b, h, 0.06), n)


def save(picture, file, scale=0.62):
    """picture: blue, green, red, alpha from 0 to 1. Shrinks it to the size the game uses."""
    p = picture.copy()
    p[..., :3] *= p[..., 3:]
    p = cv2.resize(p, (round(p.shape[1] * scale), round(p.shape[0] * scale)), interpolation=cv2.INTER_AREA)
    p[..., :3] /= np.maximum(p[..., 3:], 1e-3)
    Image.fromarray(cv2.cvtColor((p.clip(0, 1) * 255).astype(np.uint8), cv2.COLOR_BGRA2RGBA)).save(
        file, "WEBP", quality=88, alpha_quality=95, method=6
    )


def render(P, out, W=960, H=580, eyes=0.0, look=(0, 0), mouth=0.0):
    el = 0.30
    az = -0.10
    tgt = np.array((0.13, 0.12, 0.1))
    vw = 4.6
    f = np.array((np.sin(az) * np.cos(el), np.sin(el), np.cos(az) * np.cos(el)))
    r = np.cross((0, 1, 0), f)
    r /= np.linalg.norm(r)
    u = np.cross(f, r)
    X, Y = np.meshgrid((np.arange(W) + 0.5) / W - 0.5, (0.5 - (np.arange(H) + 0.5) / H) * H / W)
    o = tgt + f * 6 + X[..., None] * vw * r + Y[..., None] * vw * u
    d = -f
    t = np.full(X.shape, 3.2)
    act = np.ones(X.shape, bool)
    hit = np.zeros(X.shape, bool)
    for i in range(70):
        ii = np.where(act)
        s = scene(o[ii] + t[ii][:, None] * d, P)
        t[ii] += s * 0.85
        hh = s < 0.004
        hit[ii[0][hh], ii[1][hh]] = True
        far = t[ii] > 9.5
        act[ii] = ~(hh | far)
        if not act.any():
            break
    p = o + t[..., None] * d
    N = np.zeros(p.shape)
    ii = np.where(hit)
    q = p[ii]
    e = 0.012
    n = np.stack([scene(q + np.eye(3)[k] * e, P) - scene(q - np.eye(3)[k] * e, P) for k in range(3)], -1)
    n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-6)
    N[ii] = n
    b, h, ns, dh = parts(q, P)
    part = np.zeros(X.shape, int)
    part[ii] = np.where(ns < np.minimum(b, h) + 0.004, 3, np.where(h < b, 2, 1))
    D = np.zeros(p.shape)
    D[ii] = dh
    # ---- markings: smoky grey-brown tabby with a paler muzzle and chest
    col = np.zeros(p.shape)
    base = np.array((0.50, 0.44, 0.38))
    dark = np.array((0.20, 0.165, 0.15))
    pale = np.array((0.86, 0.80, 0.70))
    wob = np.sin(p[..., 1] * 7 + p[..., 2] * 5) * 0.10 + np.sin(p[..., 0] * 3 + 2) * 0.05
    stripe = np.clip(np.sin((p[..., 0] + wob) * 10.5) * 1.7 - 0.35, 0, 1) * np.clip((p[..., 1] + 0.55) * 1.5, 0, 1)
    tailz = p[..., 0] > 1.55
    stripe = np.where(tailz, np.clip(np.sin((p[..., 1] - p[..., 0] * 0.6) * 13) * 1.8 - 0.2, 0, 1), stripe)
    hs = (
        np.clip(np.sin(D[..., 0] * 21) * 1.6 - 0.3, 0, 1)
        * np.clip((D[..., 1] - 0.1) * 5, 0, 1)
        * (np.abs(D[..., 0]) < 0.24)
    )
    ck = np.clip(np.sin((D[..., 1] + np.abs(D[..., 0]) * 0.55) * 24) * 1.6 - 0.4, 0, 1) * np.clip(
        (np.abs(D[..., 0]) - 0.2) * 8, 0, 1
    )
    s = np.where(part == 1, stripe, np.maximum(hs, ck) * 0.9)
    col[:] = base
    col = col * (1 - s[..., None]) + dark * s[..., None]
    pm = np.where(
        part == 2,
        np.clip(1.25 - np.linalg.norm((D - np.array((0, -0.19, 0.36))) / np.array((0.27, 0.19, 0.3)), axis=-1), 0, 1),
        0,
    )
    chest = np.where(
        part == 1,
        np.clip(1.1 - np.linalg.norm((p - np.array((-1.0, 0.12, 0.7))) / np.array((0.42, 0.34, 0.5)), axis=-1), 0, 1),
        0,
    )
    pm = np.clip(np.maximum(pm, chest) * 1.6, 0, 1)[..., None]
    col = col * (1 - pm) + pale * pm
    inn = (part == 2) & (D[..., 1] > 0.27) & (N[..., 2] > 0.25) & (np.abs(D[..., 0]) > 0.2)
    col[inn] = (0.72, 0.47, 0.42)
    col[part == 3] = (0.55, 0.25, 0.24)
    L = np.array((-0.45, 0.75, 0.55))
    L /= np.linalg.norm(L)
    dif = np.clip(N @ L, 0, 1)
    amb = 0.5 + 0.5 * N[..., 1]
    ao = np.ones(X.shape)
    for k in (0.08, 0.2, 0.4):
        ao[ii] *= np.clip(0.5 + 0.5 * scene(q + n * k, P) / k, 0.35, 1)
    lit = (0.34 * amb + 0.30) * ao + 0.85 * dif * np.clip(ao * 1.2, 0, 1)
    C = np.clip(col * lit[..., None] * 1.08, 0, 1)
    # ---- hair strokes: combed along the body, shaggier on the back, short on the face
    SS = 2
    big = lambda a, i=cv2.INTER_LINEAR: cv2.resize(a.astype(np.float32), (W * SS, H * SS), interpolation=i)
    solid = ndi.distance_transform_edt(~hit, return_distances=False, return_indices=True)
    Cf = C[solid[0], solid[1]]
    can = big(Cf)
    al = (big(hit.astype(np.float32)) > 0.5).astype(np.float32)
    al = al.copy()
    can = can.copy()
    depth = np.where(hit, t, 99.0)
    ys, xs = np.where(hit)
    nst = 26000
    order = rng.permutation(len(ys))[:nst]
    order = order[np.argsort(-(t[ys[order], xs[order]]))]
    for i in order:
        y, x = ys[i], xs[i]
        pt = part[y, x]
        if pt == 3:
            continue
        nn = N[y, x]
        w = p[y, x]
        if pt == 1:
            fl = np.array((1.0, -0.12, 0.1)) if w[0] < 1.55 else np.array((0.25, -1.0, 0.05))
            L0 = rng.uniform(0.10, 0.2) if nn[1] > 0.1 else rng.uniform(0.07, 0.13)
            if w[1] < 0.22 and w[2] > 0.55:
                L0 *= 0.45
        else:
            dd = D[y, x]
            fl = np.array((dd[0] * 2.2, dd[1] * 1.2 + 0.1, -0.35))
            fl /= max(np.linalg.norm(fl), 1e-6)
            L0 = 0.05 + 0.12 * np.clip((np.abs(dd[0]) - 0.2) * 4, 0, 1) * (dd[1] < 0.18)
            if dd[2] > 0.3 and abs(dd[0]) < 0.2:
                L0 = 0.03
        fl = fl + rng.normal(0, 0.22, 3) + nn * (0.42 if pt == 1 else 0.25)
        a = w
        b_ = w + fl * L0
        ax, ay = ((a - tgt) @ r / vw + 0.5) * W * SS, (0.5 - ((a - tgt) @ u) / vw * W / H) * H * SS
        bx, by = ((b_ - tgt) @ r / vw + 0.5) * W * SS, (0.5 - ((b_ - tgt) @ u) / vw * W / H) * H * SS
        c = np.clip(C[y, x] * rng.uniform(0.72, 1.32) + rng.normal(0, 0.012, 3), 0, 1)
        th = 1 if pt == 2 or rng.random() < 0.5 else 2
        A = (int(ax * 8), int(ay * 8))
        B = (int(bx * 8), int(by * 8))
        cv2.line(can, A, B, tuple(float(v) for v in c), th, cv2.LINE_AA, 3)
        cv2.line(al, A, B, 1.0, th, cv2.LINE_AA, 3)
    # ---- face: eyes, nose, mouth, whiskers drawn at projected 3-D points
    Hh = np.array(P.head)

    def pr(v):
        v = np.array(v, float)
        for ax, an in ((2, -P.tilt), (0, -P.nod), (1, -P.yaw)):
            v = rot(v + Hh, Hh, ax, an) - Hh
        w = v + Hh
        return np.array((((w - tgt) @ r / vw + 0.5) * W * SS, (0.5 - ((w - tgt) @ u) / vw * W / H) * H * SS))

    I = lambda q: tuple(int(round(v * 8)) for v in q)
    sc = W * SS / vw

    def poly(pts, c, a=True):
        q = np.int32([[int(v[0] * 8), int(v[1] * 8)] for v in pts])
        cv2.fillPoly(can, [q], c, cv2.LINE_AA, 3)
        cv2.fillPoly(al, [q], 1.0, cv2.LINE_AA, 3)

    def line(pts, c, w):
        q = np.int32([[int(v[0] * 8), int(v[1] * 8)] for v in pts])
        cv2.polylines(can, [q], False, c, w, cv2.LINE_AA, 3)
        cv2.polylines(al, [q], False, 1.0, w, cv2.LINE_AA, 3)

    for sx in (-1, 1):
        cx, cy, cz = sx * 0.165, 0.045, 0.345
        ex = np.array((1.0, 0, -sx * 0.35)) * 0.085
        ey = np.array((0, 1.0, 0.0)) * 0.07
        T = np.linspace(0, 2 * np.pi, 40)
        full = [pr(np.array((cx, cy, cz)) + np.cos(a) * ex + np.sin(a) * ey) for a in T]
        if eyes > 0.02:
            op = eyes
            up = [
                pr(np.array((cx, cy, cz)) + np.cos(a) * ex + np.sin(a) * ey * (op * 1.0 if np.sin(a) > 0 else 0.85))
                for a in T
            ]
            poly(
                [
                    pr(
                        np.array((cx, cy, cz))
                        + (np.cos(a) * ex + np.sin(a) * ey * (op if np.sin(a) > 0 else 0.85)) * 1.22
                    )
                    for a in T
                ],
                (0.07, 0.05, 0.05),
            )
            poly(up, (0.78, 0.80, 0.22))
            pc = (
                np.array((cx, cy, cz)) + look[0] * ex * 0.55 + look[1] * ey * 0.5 + np.array((0, (op - 1) * 0.02, 0.01))
            )
            pw, ph = 0.030, 0.060 * min(1, op * 1.15)
            poly([pr(pc + np.array((np.cos(a) * pw, np.sin(a) * ph, 0))) for a in T], (0.03, 0.02, 0.03))
            g = pr(pc + np.array((-0.016, 0.02 * op, 0.01)))
            cv2.circle(can, I(g), int(0.012 * sc * 8), (1.0, 1.0, 0.95), -1, cv2.LINE_AA, 3)
            if op < 0.95:
                line(
                    [
                        pr(np.array((cx, cy, cz + 0.012)) + np.cos(a) * ex * 1.12 + np.sin(a) * ey * op)
                        for a in np.linspace(0.05, np.pi - 0.05, 20)
                    ],
                    (0.09, 0.065, 0.06),
                    int(0.018 * sc),
                )
        else:
            line(
                [
                    pr(np.array((cx, cy - 0.028, cz + 0.012)) + np.cos(a) * ex * 1.05 + np.sin(a) * ey * -0.35)
                    for a in np.linspace(0, np.pi, 20)
                ],
                (0.09, 0.065, 0.06),
                int(0.022 * sc),
            )
    nz = [pr((x, y, 0.49)) for x, y in ((-0.058, -0.03), (0.058, -0.03), (0.03, -0.075), (0, -0.092), (-0.03, -0.075))]
    poly(nz, (0.62, 0.30, 0.30))
    line([pr((0, -0.09, 0.485)), pr((0, -0.135, 0.475))], (0.16, 0.1, 0.09), int(0.014 * sc))
    if mouth > 0.02:
        poly(
            [
                pr((np.cos(a) * (0.085), -0.175 + np.sin(a) * (0.035 + 0.075 * mouth) - 0.045 * mouth, 0.47))
                for a in np.linspace(0, 2 * np.pi, 30)
            ],
            (0.25, 0.07, 0.08),
        )
        poly(
            [
                pr((np.cos(a) * (0.05), -0.215 - 0.075 * mouth + np.sin(a) * (0.022 + 0.028 * mouth), 0.475))
                for a in np.linspace(0, 2 * np.pi, 24)
            ],
            (0.80, 0.42, 0.42),
        )
    for sx in (-1, 1):
        line(
            [pr((0, -0.135, 0.475)), pr((sx * 0.05, -0.168, 0.468)), pr((sx * 0.115, -0.155, 0.44))],
            (0.16, 0.1, 0.09),
            int(0.014 * sc),
        )
        for k in range(4):
            line(
                [
                    pr((sx * 0.12, -0.10 - 0.03 * k, 0.42)),
                    pr((sx * 0.34, -0.07 - 0.055 * k, 0.38)),
                    pr((sx * (0.56 + 0.02 * k), -0.10 - 0.085 * k, 0.3)),
                ],
                (0.95, 0.93, 0.88),
                2,
            )
    rgba = np.dstack([np.clip(can[..., ::-1], 0, 1), np.clip(al, 0, 1)])
    P4 = rgba.copy()
    P4[..., :3] *= P4[..., 3:]
    P4 = cv2.resize(P4, (W, H), interpolation=cv2.INTER_AREA)
    P4[..., :3] /= np.maximum(P4[..., 3:], 1e-3)
    save(P4, out)


POSES = dict(
    sleep=(Pose(head=(-1.40, 0.20, 0.50), nod=0.34, tilt=0.16, yaw=0.12), dict(eyes=0)),
    sleep2=(Pose(head=(-1.40, 0.215, 0.50), nod=0.33, tilt=0.16, yaw=0.12, breath=0.035), dict(eyes=0)),
    look=(Pose(head=(-1.42, 0.56, 0.42), nod=0.08, yaw=0.05), dict(eyes=0.55)),
    awake=(Pose(head=(-1.42, 0.60, 0.42), nod=0.06, yaw=0.05), dict(eyes=0.9, look=(0.1, -0.1))),
    left=(Pose(head=(-1.42, 0.57, 0.42), nod=0.06, yaw=-0.52), dict(eyes=0.62, look=(-0.45, -0.1))),
    up=(Pose(head=(-1.42, 0.60, 0.40), nod=-0.34, yaw=0.05), dict(eyes=0.85, look=(0.05, 0.55))),
    down=(Pose(head=(-1.42, 0.50, 0.46), nod=0.34, yaw=0.05), dict(eyes=0.5, look=(0.05, -0.5))),
    blink=(Pose(head=(-1.42, 0.555, 0.42), nod=0.09, yaw=0.05), dict(eyes=0)),
    talk=(Pose(head=(-1.42, 0.62, 0.42), nod=-0.02, yaw=0.05, jaw=1), dict(eyes=0.62, mouth=0.9)),
    right=(Pose(head=(-1.42, 0.58, 0.42), nod=0.04, yaw=0.54), dict(eyes=0.62, look=(0.45, -0.05))),
    right1=(Pose(head=(-1.42, 0.585, 0.42), nod=0.05, yaw=0.30), dict(eyes=0.7, look=(0.28, -0.08))),
    left1=(Pose(head=(-1.42, 0.585, 0.42), nod=0.06, yaw=-0.24), dict(eyes=0.7, look=(-0.25, -0.1))),
    cross=(Pose(head=(-1.42, 0.56, 0.42), nod=0.12, yaw=0.05, ear=1), dict(eyes=0.38, mouth=0.35)),
    scratch=(
        Pose(head=(-1.42, 0.50, 0.42), nod=0.1, tilt=-0.42, yaw=0.0, ear=0.3, scratch=(-1.02, 0.78, 0.62)),
        dict(eyes=0),
    ),
)
if __name__ == "__main__":
    folder = sys.argv[1] if len(sys.argv) > 1 else "rug"
    os.makedirs(folder, exist_ok=True)
    for n in sys.argv[2:] or POSES:
        P, k = POSES[n]
        render(P, os.path.join(folder, n + ".webp"), **k)
        print(n, flush=True)
