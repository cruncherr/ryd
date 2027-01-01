"""Silnik brył mebli: jedna geometria służy do zdjęć (Blender/Cycles) i do modelu 3D w sklepie (GLB).

Jednostki: metry. Oś x — szerokość, y — głębokość (przód to −y), z — wysokość.
Każda bryła to `Part` z wierzchołkami w numpy; `K['res']` rozrzedza siatkę dla wersji do przeglądarki.
"""
import json
import math
import struct
import numpy as np

K = {'res': 1.0, 'luk': 3}
PARTS = []


class Part:
    def __init__(s, V, quads, tris=(), mat='F', smooth=True, N=None, P0=None):
        s.V = np.asarray(V, float); s.q = np.asarray(quads, int).reshape(-1, 4); s.t = np.asarray(tris, int).reshape(-1, 3)
        s.mat = mat; s.smooth = smooth; s.N = N; s.uv = boxuv(s.V if P0 is None else P0, s.q, s.t); PARTS.append(s)

    def map(s, fn):
        s.V = np.asarray(fn(s.V), float); return s


def boxuv(P, q, t):
    """UV w metrach: każda ściana rzutowana wzdłuż swojej głównej osi."""
    out = []
    for F in (q, t):
        if not len(F): out.append(np.zeros((0, F.shape[1], 2))); continue
        A = P[F]; n = np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0]) if F.shape[1] == 3 else np.cross(A[:, 2] - A[:, 0], A[:, 3] - A[:, 1])
        a = np.abs(n).argmax(1); uv = np.empty((len(F), F.shape[1], 2))
        for ax, (i, j) in enumerate(((1, 2), (0, 2), (0, 1))): m = a == ax; uv[m] = A[m][:, :, [i, j]]
        out.append(uv)
    return out


def rot(P, piv, axis, deg):
    a = math.radians(deg); c, s = math.cos(a), math.sin(a); i, j = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[axis]
    Q = np.array(P, float) - piv; u, v = Q[:, i].copy(), Q[:, j].copy(); Q[:, i] = c * u - s * v; Q[:, j] = s * u + c * v
    return Q + piv


class Grupa:
    """Bryły utworzone wewnątrz `with` są obracane, odbijane i przesuwane razem."""

    def __init__(s, dx=0, dy=0, dz=0, rot=0, lustro=False, nachyl=None): s.a = (dx, dy, dz, rot, lustro, nachyl)

    def __enter__(s): s.n = len(PARTS); return s

    def __exit__(s, *_):
        dx, dy, dz, r, lustro, nachyl = s.a
        for p in PARTS[s.n:]:
            if nachyl: p.V = rot(p.V, np.array(nachyl[0], float), nachyl[1], nachyl[2])
            if lustro:
                p.V[:, 0] *= -1; p.q = p.q[:, ::-1]; p.t = p.t[:, ::-1]; p.uv = [u[:, ::-1] for u in p.uv]
            if r: p.V = rot(p.V, np.zeros(3), 'z', r)
            p.V = p.V + (dx, dy, dz)


_rng = np.random.default_rng(7)
_D = _rng.normal(size=(24, 3)); _D /= np.linalg.norm(_D, axis=1)[:, None]; _PH = _rng.uniform(0, 6.283, 24)


def szum(P, f=1.0, seed=0):
    r = 0
    for i in range(6): k = (i + seed * 5) % 24; r = r + np.sin((P @ _D[k]) * f * 6.283 * (1 + i * .23) + _PH[k])
    return r / 3.2


def _os(s, r, res, linie, w):
    """Współrzędne siatki wzdłuż osi: gęsto na zaokrągleniach i przy przeszyciach, rzadko pomiędzy."""
    n = K['luk']; e = [s - r + r * math.tan(math.pi / 4 * i / n) for i in range(n + 1)] if r > 1e-6 else [s]
    c = [-x for x in e[::-1]] + e; m = 2 * (s - r); k = max(1, int(round(m / (res * K['res']))))
    c += list(np.linspace(-(s - r), s - r, k + 1))
    for l in linie: c += [l + o for o in ((-.0034, .0034, -.0095, .0095) if K['res'] < 1.5 else ())]; c += [l + o * w for o in ((0, -.25, .25, -.7, .7, -1.5, 1.5, -2.6, 2.6) if K['res'] < 1.5 else (0, -.5, .5, -1.6, 1.6))]
    c = np.unique(np.round([x for x in c if -s - 1e-9 <= x <= s + 1e-9], 5)); keep = [c[0]]; gap = .0022 * K['res']
    L = set(np.round(list(linie) + [-s, s], 5))
    for x in c[1:]:
        if x - keep[-1] < gap:
            if x in L: keep[-1] = x if keep[-1] not in L else keep[-1]
            continue
        keep.append(x)
    keep[-1] = s; return np.array(keep)


def soft(size, c, r=.03, puff=0., res=.035, mat='F', x=(), y=(), z=(), rowek=.018, w=None, guziki=(), pola='pg', faldy=(), wr=.0012, dol=True, gk=1.6, boki=(1, 1, 1), marsz=None, dno=.75, nic=False):
    """Miękki, wypchany prostopadłościan. x/y/z – linie przeszyć (współrzędne względem środka),
    guziki – [(a,b)] na ścianie przedniej ('p') lub górnej ('g'), faldy – odcinki [(a1,b1,a2,b2)] tamże.
    marsz – siła zmarszczek materiału przy szwach i guzikach (domyślnie tylko na wypchanych częściach)."""
    S = np.array(size, float) / 2; r = min(r, *(S * .999)); C = np.array(c, float); W = {}
    for k, L in (('x', x), ('y', y), ('z', z)):
        L = sorted(L); sp = np.diff(L).mean() if len(L) > 1 else .5; W[k] = (w or min(.05, sp * .16))
    marsz = (1. if puff >= .012 else .35 if puff >= .006 else 0) if marsz is None else marsz; marsz = marsz if K['res'] < 1.5 else 0
    res2 = min(res, .014) if guziki or faldy else min(res, .024) if marsz >= 1 else res
    X, Y, Z = (_os(S[i], r, res2, L, W[k]) for i, (k, L) in enumerate((('x', x), ('y', y), ('z', z))))
    if guziki or faldy: Y = _os(S[1], r, res2 if 'g' in pola and 'p' not in pola else res, y, W['y'])
    nx, ny, nz = len(X) - 1, len(Y) - 1, len(Z) - 1
    I, J, Q = np.meshgrid(np.arange(nx + 1), np.arange(ny + 1), np.arange(nz + 1), indexing='ij')
    m = (I == 0) | (I == nx) | (J == 0) | (J == ny) | (Q == 0) | (Q == nz)
    idx = -np.ones(m.shape, int); idx[m] = np.arange(m.sum()); P = np.stack([X[I[m]], Y[J[m]], Z[Q[m]]], 1); U = P / S
    def g(a, f):
        b = np.stack([a[:-1, :-1], a[1:, :-1], a[1:, 1:], a[:-1, 1:]], -1).reshape(-1, 4); return b[:, ::-1] if f else b
    F = [g(idx[:, :, nz], 0), g(idx[:, 0, :], 0), g(idx[:, ny, :], 1), g(idx[nx, :, :], 0), g(idx[0, :, :], 1)] + ([g(idx[:, :, 0], 1)] if dol else [])
    q0 = np.clip(P, -(S - r), S - r); d = P - q0; ln = np.linalg.norm(d, axis=1); ln[ln < 1e-9] = 1; N = d / ln[:, None]; V = q0 + N * r
    if dno:   # dolne krawędzie są ostre – mebel leży na korpusie, a nie jak poduszka
        m = d[:, 2] < -1e-9; mx = np.maximum(np.hypot(d[:, 0], d[:, 1]), np.abs(d[:, 2])); mx[mx < 1e-9] = 1; V[m] = V[m] * (1 - dno) + (q0 + d / mx[:, None] * r)[m] * dno
    if puff:
        a = np.abs(U).argmax(1); f = 1 - np.abs(U) ** 3; o = np.array([[1, 2], [0, 2], [0, 1]])[a]; k = np.arange(len(U))
        h = np.maximum(f[k, o[:, 0]] * f[k, o[:, 1]], 0) ** .6; V[k, a] += puff * h * np.sign(U[k, a]) * np.array(boki)[a] * (~((a == 2) & (U[:, 2] < 0)) if dno else 1)
    ma = np.zeros(len(V))
    if 'p' in pola: ma = np.maximum(ma, np.clip(-N[:, 1], 0, 1))
    if 'g' in pola: ma = np.maximum(ma, np.clip(N[:, 2], 0, 1))
    if 'b' in pola: ma = np.maximum(ma, np.abs(N[:, 0]))
    if 't' in pola: ma = np.maximum(ma, np.clip(N[:, 1], 0, 1))
    if dno and len(y): ma = ma * np.clip((P[:, 2] + S[2] - .004) / .05, .12, 1)
    ma = np.clip(ma * 1.5, 0, 1); cr = np.zeros(len(V))
    for ax, (k, L) in enumerate((('x', x), ('y', y), ('z', z))):
        if not len(L): continue
        dn = np.abs(P[:, ax, None] - np.array(sorted(L))[None]).min(1); e = np.exp(-(dn / (W[k] * gk)) ** .85) * np.clip(1 - np.abs(N[:, ax]) * 1.3, 0, 1); cr = cr + e - cr * e
    if K['res'] < 1.5:   # samo zagłębienie nitki: wąskie i ostre
        for ax, L in enumerate((x, y, z)):
            if len(L): dn = np.abs(P[:, ax, None] - np.array(sorted(L))[None]).min(1); cr = cr + .16 * np.exp(-dn / .0045) * np.clip(1 - np.abs(N[:, ax]) * 1.3, 0, 1)
    V -= N * (rowek * cr * ma)[:, None]
    if guziki or faldy:
        A = P[:, [0, 2]] if 'p' in pola and 'g' not in pola else P[:, [0, 1]]; di = np.zeros(len(V))
        for gx, gy, *gg in guziki:
            dep = gg[0] if gg else .035; ux, uy = A[:, 0] - gx, A[:, 1] - gy; e = np.hypot(ux, uy); di += dep * np.exp(-(e / .042) ** 1.15)
            if marsz: th = np.arctan2(uy, ux); fz = gx * 37 + gy * 53; di += marsz * dep * .16 * np.exp(-((e - .035) / .055) ** 2) * (np.sin(9 * th + fz) + .6 * np.sin(14 * th + 2 * fz))
        for x1, y1, x2, y2, *gg in faldy:
            dep = gg[0] if gg else .012; vx, vy = x2 - x1, y2 - y1; t = np.clip(((A[:, 0] - x1) * vx + (A[:, 1] - y1) * vy) / (vx * vx + vy * vy + 1e-9), 0, 1)
            # fałda między guzikami jest głęboka na obu końcach, a wolny koniec wygasa
            kon = [any(np.hypot(gx - a_, gy - b_) < .03 for gx, gy, *_ in guziki) for a_, b_ in ((x1, y1), (x2, y2))]; am = .62 + .38 * np.abs(2 * t - 1) if kon[0] == kon[1] else np.clip(1 - (t if kon[0] else 1 - t), 0, 1) ** 1.2
            e = np.hypot(A[:, 0] - x1 - t * vx, A[:, 1] - y1 - t * vy); di = np.maximum(di, dep * np.exp(-(e / (.013 + .008 * (1 - am))) ** 1.05) * am) + .5 * dep * np.exp(-(e / .009) ** 1.6) * am
        V -= N * (di * ma)[:, None]
    if marsz:
        # materiał marszczy się prostopadle do szwów: przy lamówkach i przy przeszyciach
        a = np.abs(U).argmax(1); o = np.array([[1, 2], [0, 2], [0, 1]])[a]; k = np.arange(len(U)); d1, d2 = S[o[:, 0]] - np.abs(P[k, o[:, 0]]), S[o[:, 1]] - np.abs(P[k, o[:, 1]]); d = np.minimum(d1, d2)
        fala = szum(P + C * 3, 7.5, 1); V += N * (marsz * .0024 * fala * np.exp(-((d - .012) / .032) ** 2))[:, None]; V += N * (marsz * .0016 * szum(P + C * 2, 2.6, 2))[:, None]
        for ax, L in enumerate((x, y, z)):
            if len(L): dn = np.abs(P[:, ax, None] - np.array(sorted(L))[None]).min(1); V += N * (marsz * .0017 * szum(P + C, 8.5, 3) * np.exp(-((dn - .016) / .020) ** 2) * ma)[:, None]
    V = V + C; V += np.stack([szum(V, 1.3, i) for i in range(3)], 1) * wr
    pt = Part(V, np.concatenate(F), mat=mat, N=N, P0=P + C)
    if nic: pt.nic = np.max([np.clip(1 - np.abs(P[:, ax, None] - np.array(sorted(L))[None]).min(1) / .0034, 0, 1) * np.clip(1 - np.abs(N[:, ax]) * 1.3, 0, 1) for ax, L in enumerate((x, y, z)) if len(L)], 0) * (ma > .3)
    return pt


def rura(pts, r, mat='F', cyc=False, seg=None):
    """Rurka wzdłuż punktów: lamówka, profil, drut."""
    P = np.array(pts, float); seg = seg or (8 if K['res'] < 1.5 else 5); n = len(P)
    T = np.roll(P, -1, 0) - np.roll(P, 1, 0) if cyc else np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-12
    up = np.array([0, 0, 1.]) if abs(T[0][2]) < .9 else np.array([1., 0, 0]); u = np.cross(T[0], up); u /= np.linalg.norm(u); Us = []
    for t in T: u = u - t * (u @ t); u /= np.linalg.norm(u) + 1e-12; Us.append(u.copy())
    Us = np.array(Us); Ws = np.cross(T, Us); a = np.linspace(0, 2 * math.pi, seg, endpoint=False)
    V = (P[:, None] + r * (np.cos(a)[None, :, None] * Us[:, None] + np.sin(a)[None, :, None] * Ws[:, None])).reshape(-1, 3); q = []
    for i in range(n if cyc else n - 1):
        for j in range(seg): k = (j + 1) % seg; b = (i + 1) % n; q.append((i * seg + j, i * seg + k, b * seg + k, b * seg + j))
    q = np.array(q)[:, ::-1]; return Part(V, q, mat=mat)


def prosto(A, r, naroza=True):
    """Łamana z zaokrąglonymi narożnikami (zamknięta)."""
    A = [np.array(p, float) for p in A]; out = []; n = len(A); k = 6 if K['res'] < 1.5 else 3
    for i in range(n):
        p, a, b = A[i], A[i - 1], A[(i + 1) % n]; u = (a - p) / np.linalg.norm(a - p); v = (b - p) / np.linalg.norm(b - p)
        for t in np.linspace(0, 1, k): s, e = p + u * r, p + v * r; out.append((1 - t) ** 2 * s + 2 * t * (1 - t) * p + t * t * e)
    return out


def dziel(P, krok=.05):
    out = []; n = len(P); krok *= K['res']
    for i in range(n):
        a, b = np.array(P[i]), np.array(P[(i + 1) % n]); m = max(1, int(np.linalg.norm(b - a) / krok)); out += [a + (b - a) * t / m for t in range(m)]
    return out


def lamowka(size, c, r, ax, sg=1, g=.0055, mat='F', bez=()):
    """Lamówka na krawędzi ściany prostopadłej do osi ax (x/y/z), po stronie sg."""
    S = np.array(size, float) / 2; i = 'xyz'.index(ax); o = [j for j in range(3) if j != i]; k = r * .29 - g * .55; P = []
    for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        p = np.zeros(3); p[i] = sg * (S[i] - k); p[o[0]] = a * (S[o[0]] - k); p[o[1]] = b * (S[o[1]] - k); P.append(p + np.array(c, float))
    return rura(dziel(prosto(P, max(r, .012))), g, mat, True)


def poducha(w, h, t=.17, mat='J', seed=1, lam=.004, n=None):
    """Poduszka dekoracyjna leżąca w płaszczyźnie xy; środek w zerze."""
    n = n or int(44 / K['res'] ** .8); a = np.sin(np.linspace(-math.pi / 2, math.pi / 2, n + 1)); u, v = np.meshgrid(a, a, indexing='ij')
    x = u * w / 2 * (1 - .085 * (1 - v * v) * np.abs(u) ** 1.5); y = v * h / 2 * (1 - .085 * (1 - u * u) * np.abs(v) ** 1.5); q = (1 - np.abs(u) ** 2.2) * (1 - np.abs(v) ** 2.2)
    G = []; V = []
    for sd in (1, -1):
        z = sd * t / 2 * np.maximum(q, 0) ** .55; ang = np.arctan2(np.abs(v) - 1.02, np.abs(u) - 1.02); near = np.exp(-((1 - np.abs(u)) ** 2 + (1 - np.abs(v)) ** 2) / .30)
        E = np.stack([u * 1.1 + seed * 3, v * 1.1, 0 * u + sd], -1).reshape(-1, 3)
        z = z + sd * (.0085 * near * np.sin(ang * 14 + seed) + .008 * szum(E, .5, seed % 4).reshape(u.shape) + .003 * szum(E, 1.6, 1).reshape(u.shape)) * np.minimum(1, q * 4)
        V.append(np.stack([x, y, z], -1).reshape(-1, 3)); G.append(np.arange((n + 1) ** 2).reshape(n + 1, n + 1) + len(G) * (n + 1) ** 2)
    def g(a, f):
        b = np.stack([a[:-1, :-1], a[1:, :-1], a[1:, 1:], a[:-1, 1:]], -1).reshape(-1, 4); return b[:, ::-1] if f else b
    p = Part(np.concatenate(V), np.concatenate([g(G[0], 0), g(G[1], 1)]), mat=mat)
    if lam:
        e = V[0].reshape(n + 1, n + 1, 3); rim = np.concatenate([e[:-1, 0], e[-1, :-1], e[:0:-1, -1], e[0, :0:-1]]); return p, rura(rim[::1 if K['res'] < 1.5 else 2], lam, mat, True)
    return p, None


def jasiek(w, loc, obr=(60, 0, 0), mat='J', seed=1, t=.17, h=None):
    n = len(PARTS); poducha(w, h or w, t, mat, seed); O = np.zeros(3)
    for p in PARTS[n:]:
        for ax, d in zip('xyz', obr): p.V = rot(p.V, O, ax, d)
        p.V = p.V + np.array(loc, float)


def kula(r, loc, mat='J'):
    a = np.linspace(0, math.pi, 25); obrot([(r * math.sin(t), -r * math.cos(t)) for t in a], loc, mat)


def obrot(prof, loc=(0, 0, 0), mat='F', seg=None, fn=None, wob=.0006, smooth=True):
    """Bryła obrotowa z profilu [(r,z)]."""
    seg = seg or int(64 / K['res']); a = np.linspace(0, 2 * math.pi, seg, endpoint=False); V = []; q = []; t = []; pi = []
    for r, z in prof:
        if r < 1e-5: pi.append([len(V)]); V.append((0, 0, z)); continue
        pi.append(list(range(len(V), len(V) + seg)))
        for b in a: R = fn(b, r, z) if fn else r; V.append((R * math.cos(b), R * math.sin(b), z))
    for A, B in zip(pi, pi[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            if len(A) == 1 and len(B) == 1: continue
            if len(A) == 1: t.append((A[0], B[j], B[i]))
            elif len(B) == 1: t.append((A[i], A[j], B[0]))
            else: q.append((A[i], A[j], B[j], B[i]))
    V = np.array(V) + np.array(loc, float); V += np.stack([szum(V, 1.3, i) for i in range(3)], 1) * wob; return Part(V, q or np.zeros((0, 4)), t, mat=mat, smooth=smooth)


def noga(x, y, h, r1=.018, r2=.011, tx=0, ty=0, mat='N', z=None, seg=None):
    """Toczona nóżka zwężana ku dołowi; (tx, ty) – odchylenie stopy."""
    seg = seg or int(28 / K['res'] ** .7); z = h if z is None else z; a = np.linspace(0, 2 * math.pi, seg, endpoint=False); c = np.stack([np.cos(a), np.sin(a), 0 * a], 1)
    V = np.concatenate([c * r1 + (x, y, z), c * r2 + (x + tx, y + ty, z - h), [(x + tx, y + ty, z - h)]]); i = np.arange(seg); j = (i + 1) % seg
    return Part(V, np.stack([i, i + seg, j + seg, j], 1)[:, ::-1][:, ::1], np.stack([j + seg, i + seg, 0 * i + 2 * seg], 1), mat=mat)


def trojkaty(poly):
    """Podział wielokąta (także wklęsłego) na trójkąty przez odcinanie uszu, kolejność jak w obrysie."""
    n = len(poly); idx = list(range(n)); zn = 1 if sum(poly[k][0] * poly[(k + 1) % n][1] - poly[(k + 1) % n][0] * poly[k][1] for k in range(n)) > 0 else -1; out = []
    pole = lambda a, b, c: zn * ((poly[b][0] - poly[a][0]) * (poly[c][1] - poly[a][1]) - (poly[b][1] - poly[a][1]) * (poly[c][0] - poly[a][0]))
    while len(idx) > 3:
        for i in range(len(idx)):
            a, b, c = idx[i - 1], idx[i], idx[(i + 1) % len(idx)]
            if pole(a, b, c) > 0 and not any(pole(a, b, q) >= 0 and pole(b, c, q) >= 0 and pole(c, a, q) >= 0 for q in idx if q not in (a, b, c)): out.append((a, b, c)); idx.pop(i); break
        else: return out + [(idx[0], idx[k], idx[k + 1]) for k in range(1, len(idx) - 1)]
    return out + [tuple(idx)]


def bryla(poly, y0, y1, mat='N', os='y'):
    """Graniastosłup z wielokąta (a,z) wyciągnięty wzdłuż osi (y albo x)."""
    n = len(poly); A = np.array([(a, y0, z) for a, z in poly]); B = np.array([(a, y1, z) for a, z in poly]); V = np.concatenate([A, B]); i = np.arange(n); j = (i + 1) % n; c = trojkaty(poly)
    p = Part(V, np.stack([i, j, j + n, i + n], 1), [t for t in c] + [(a + n, d + n, b + n) for a, b, d in c], mat=mat, smooth=False)
    if (sum(poly[k][0] * poly[(k + 1) % n][1] - poly[(k + 1) % n][0] * poly[k][1] for k in range(n)) < 0) != (y1 < y0): p.q = p.q[:, ::-1]; p.t = p.t[:, ::-1]; p.uv = [u[:, ::-1] for u in p.uv]
    if os == 'x': p.V = p.V[:, [1, 0, 2]]; p.q = p.q[:, ::-1]; p.t = p.t[:, ::-1]; p.uv = [u[:, ::-1] for u in p.uv]
    return p


def klocek(size, c, mat='N', r=.003): return soft(size, c, r, 0, 1, mat, wr=0)


def nogaV(x, y, h, sx, sy, mat='N', a=.13, g=.006):
    """Metalowa nóżka narożna: dwie ścięte blachy."""
    for os, s in (('y', sx), ('x', sy)):
        P = [(0, h), (-s * a, h), (-s * a, h - .012), (-s * .055, h - .032), (-s * .022, 0), (s * .004, 0)]
        P = [(p + (x if os == 'y' else y), z) for p, z in P]; k = (y if os == 'y' else x); d = -(sy if os == 'y' else sx) * g; bryla(P, k, k + d, mat, os)


# ---------- zapis do GLB ----------
def normalne(V, q, t):
    N = np.zeros_like(V)
    for F in (q, t):
        if not len(F): continue
        A = V[F]; n = np.cross(A[:, 2] - A[:, 0], A[:, 3] - A[:, 1]) if F.shape[1] == 4 else np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0])
        for k in range(F.shape[1]): np.add.at(N, F[:, k], n)
    return N / (np.linalg.norm(N, axis=1)[:, None] + 1e-12)


def siatki(parts):
    """Łączy bryły według materiału; UV rozdzielają wierzchołki na szwach."""
    out = {}
    for p in parts:
        n = normalne(p.V, p.q, p.t); q = p.q; t = p.t
        loops = np.concatenate([q[:, [0, 1, 2, 0, 2, 3]].reshape(-1), t.reshape(-1)]).astype(int)
        uv = np.concatenate([p.uv[0][:, [0, 1, 2, 0, 2, 3]].reshape(-1, 2), p.uv[1].reshape(-1, 2)])
        if not p.smooth: tri = p.V[loops].reshape(-1, 3, 3); fn = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); fn /= np.linalg.norm(fn, axis=1)[:, None] + 1e-12; nn = np.repeat(fn, 3, 0)
        else: nn = n[loops]
        row = np.concatenate([p.V[loops], nn, uv], 1); out.setdefault(p.mat, []).append(row)
    r = {}
    for m, rows in out.items():
        R = np.concatenate(rows); key = np.round(R * (*[1e4] * 3, *[80] * 3, *[1e4] * 2)).astype(int); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); r[m] = (R[first], inv.reshape(-1))
    return r


def zapisz_glb(path, parts, mats, extras):
    """mats: nazwa → (kolor liniowy, metaliczność, chropowatość). Układ glTF: y w górę, przód to +z.
    Zapis skwantowany (KHR_mesh_quantization): położenia i UV po 16 bitów, normalne po 8 – plik jest trzy razy mniejszy."""
    M = siatki(parts); A_ = np.concatenate([R[:, [0, 2, 1]] * (1, 1, -1) for R, _ in M.values()]); lo, hi = A_.min(0), A_.max(0); sr = (lo + hi) / 2; sk = float((hi - lo).max() / 2)
    J = {'asset': {'version': '2.0', 'generator': 'VELURO meble3d'}, 'extensionsUsed': ['KHR_mesh_quantization', 'KHR_texture_transform'], 'extensionsRequired': ['KHR_mesh_quantization'], 'scene': 0, 'scenes': [{'nodes': [0], 'extras': extras}],
         'nodes': [{'mesh': 0, 'name': extras['model'], 'translation': [round(float(x), 6) for x in sr], 'scale': [sk] * 3}], 'meshes': [{'primitives': []}], 'materials': [], 'accessors': [], 'bufferViews': [], 'buffers': []}
    B = bytearray()

    def add(a, tgt, typ, ct, mm=False, stride=None, norm=False):
        b = a.tobytes(); J['bufferViews'].append({'buffer': 0, 'byteOffset': len(B), 'byteLength': len(b), 'target': tgt, **({'byteStride': stride} if stride else {})}); B.extend(b + b'\0' * (-len(b) % 4))
        A = {'bufferView': len(J['bufferViews']) - 1, 'componentType': ct, 'count': len(a) if typ != 'SCALAR' else a.size, 'type': typ, **({'normalized': True} if norm else {})}
        if mm: A['min'] = a[:, :3].min(0).tolist(); A['max'] = a[:, :3].max(0).tolist()
        J['accessors'].append(A); return len(J['accessors']) - 1
    tr = 0; zero = lambda a: np.concatenate([a, np.zeros((len(a), 1), a.dtype)], 1)
    for m, (R, I) in M.items():
        P = np.round((R[:, [0, 2, 1]] * (1, 1, -1) - sr) / sk * 32767).clip(-32767, 32767).astype('<i2'); N = np.round(R[:, [3, 5, 4]] * (1, 1, -1) * 127).clip(-127, 127).astype('i1'); U = np.round(R[:, 6:8] / UV_SKALA * 32767).clip(-32767, 32767).astype('<i2'); c, met, ro = mats[m]; tr += len(I) // 3
        J['materials'].append({'name': m, 'pbrMetallicRoughness': {'baseColorFactor': [*(round(float(x), 5) for x in c), 1.0], 'metallicFactor': met, 'roughnessFactor': ro}})
        J['meshes'][0]['primitives'].append({'attributes': {'POSITION': add(zero(P), 34962, 'VEC3', 5122, True, 8, True), 'NORMAL': add(zero(N), 34962, 'VEC3', 5120, False, 4, True), 'TEXCOORD_0': add(U, 34962, 'VEC2', 5122, False, None, True)},
                                             'indices': add(I.astype('<u2' if len(R) < 65535 else '<u4'), 34963, 'SCALAR', 5123 if len(R) < 65535 else 5125), 'material': len(J['materials']) - 1})
    J['buffers'].append({'byteLength': len(B)}); j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(B)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(B), 0x004E4942) + bytes(B))
    return tr, len(B)


# UV w pliku = metry / UV_SKALA (żeby zmieścić się w zakresie −1…1)
UV_SKALA = 8.0
