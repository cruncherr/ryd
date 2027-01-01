"""Bryły mebli VELURO odtworzone ze zdjęć. Każda funkcja buduje jeden model w stanie `S`:
'std' – jak w sklepie, inne nazwy – funkcje mebla (spanie, pojemnik, zagłówki, relaks)."""
import math
import numpy as np
from silnik import *

M = {}      # nazwa → (funkcja, materiały, lista ujęć, opcje)
S = ['std']


def model(name, mats, ujecia, **opt):
    def d(f): M[name] = (f, mats, ujecia, opt); return f
    return d


def B(x0, x1, y0, y1, z0, z1, r=.03, puff=0., mat='F', lam=None, g=.0055, lm=None, **k):
    """Bryła podana granicami; przeszycia x/y/z we współrzędnych świata; lam – ściany z lamówką, np. ('z', 1)."""
    c = ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); s = (x1 - x0, y1 - y0, z1 - z0)
    for a, i in (('x', 0), ('y', 1), ('z', 2)):
        if a in k: k[a] = [v - c[i] for v in k[a]]
    p = soft(s, c, r, puff, mat=mat, **k)
    for ax, sg in lam or (): lamowka(s, c, r, ax, sg, g, lm or mat)
    return p


def guzik(x, y, z, r=.013, mat='F'): obrot([(0, -.004), (r * .8, -.003), (r, .001), (r * .75, .006), (0, .008)], (0, 0, 0), mat, 16, wob=0); PARTS[-1].V = rot(PARTS[-1].V, np.zeros(3), 'x', 90) + (x, y, z)


def oparcie(x, y, z, w, h, t=.18, tilt=12, r=.035, puff=.035, lam=True, guz=(), fal=(), guziki=False, mat='F', obr=0, lx=(), lz=(), rowek=.018, lm=None, pola='p', wl=None, dep=.036, g=.0055, marsz=None, nic=False):
    """Poducha oparcia; (x, y) – środek przodu przy siedzisku, z – dół."""
    with Grupa(x, y, z, rot=obr, nachyl=((0, t / 2, 0), 'x', -tilt)):
        c = (0, t / 2, h / 2); soft((w, t, h), c, r, puff, mat=mat, wr=.002, guziki=[(*q, dep) for q in guz], faldy=fal, pola=pola, x=lx, z=lz, rowek=rowek, w=wl, boki=(.12, 1, .28), marsz=marsz, dno=0, nic=nic)
        if lam: lamowka((w, t, h), c, r, 'y', -1, g, lm or mat); lamowka((w, t, h), c, r, 'y', 1, g, lm or mat)
        if guziki:
            for q in guz: guzik(q[0], -puff * .8 + dep - .010, h / 2 + q[1], mat=mat)


SZ = .0026   # grubość zwykłego szwu na krawędzi (bez lamówki)


def lin(a, b, n): return list(np.linspace(a, b, n + 1)[1:-1])


def stozki(P, h, mat='N', r1=.019, r2=.011, k=.02):
    for x, y in P: noga(x, y, h, r1, r2, math.copysign(k, x) if k else 0, math.copysign(k, y) if k else 0, mat)


def krzyz(n, w, zz=(0,)): return [(x, z) for z in zz for x in lin(-w / 2, w / 2, n)]


WEL, SZT, BOU, PLE, SZE = 'velvet', 'cord', 'boucle', 'weave', 'chenille'
CZ = ('metal', '#17181a'); OLCHA = ('drewno', '#3a2318'); BUK = ('drewno', '#c49a6c'); DAB = ('drewno', '#b98d5a')


def modulo_op(x, y, z, w, up, n=2, h=.36, hz=.27, obr=0, tilt=11, rowek=.038, t=.19):
    """Moduł oparcia z zagłówkiem: złożony – jedna poducha z zaokrąglonym wierzchem, podniesiony – zagłówek stoi nad poziomym zagięciem."""
    L = lin(-w / 2, w / 2, n)
    if up:
        oparcie(x, y, z, w, h, t, tilt, .055, .030, lam=False, lx=L, rowek=rowek, obr=obr)
        a, b = math.radians(tilt), math.radians(obr); d = (h - .035) * math.sin(a) + .012; oparcie(x - d * math.sin(b), y + d * math.cos(b), z + (h - .03) * math.cos(a), w + .004, hz, t - .03, tilt - 3, .062, .030, lam=False, lx=L, rowek=rowek, obr=obr)
    else:
        n0 = len(PARTS); oparcie(x, y, z, w, h + .09, t, tilt, .075, .030, lam=False, lx=L, rowek=rowek, obr=obr)


# ---------------- sofy ----------------
def jaski2(x, y, z, s=.42, mat='F'): jasiek(s, (-x, y, z), (62, 0, 18), mat, 3, .15); jasiek(s * .97, (x, y + .02, z), (62, 0, -20), mat, 6, .15)


@model('retro', {'F': (WEL, '#BE8330'), 'N': ('drewno', '#241610')}, ['przod', 'skos', 'detal'], nasycenie=1.0, kolory={'petrol': {'F': (WEL, '#14455A'), 'N': BUK}})
def retro():
    sp = S[0] == 'spanie'; dy = -.55 if sp else 0; yb = .475
    zb = .30; B(-1.13, 1.13, -.465 + dy, .40 + dy * .6, .10, zb, .018, .004)
    xs = [-.94, -.313, .313, .94]
    xs[0], xs[3] = -1.13, 1.13
    for i in range(3): B(xs[i] + .002, xs[i + 1] - .002, -.47 + dy, (.25 if i == 1 or not sp else -.18) + dy, zb, .45, .024, .010, lam=[('z', 1)], g=.0065)
    if sp:
        for s in (-1, 1): B(min(s * .315, s * .94), max(s * .315, s * .94), -.22 + dy, .25 + dy, zb, .448, .03, .010)
    if sp: B(-.94, .94, -.25, .40, .30, .445, .03, .012)
    B(-.96, .96, .30, yb, .10, .74, .035, .006)
    for s in (-1, 1):
        B(min(s * .95, s * 1.145), max(s * .95, s * 1.145), -.33, yb, .098, .58, .03, .004)
        R = .14
        def f(b, r, z): return r * (1 + (.024 * math.sin(b * 38) + .010 * math.sin(b * 23 + 1)) * math.exp(-((z - .012) / .055) ** 2) * (1 if r > .10 else 0))
        prof = [(0, .012), (.084, .012), (.092, .010), (.104, -.004), (.118, -.006), (.130, .006), (.138, .026), (R, .055)] + [(R, z) for z in np.linspace(.10, .74, 9)] + [(R * .97, .775), (R * .85, .79), (0, .795)]
        obrot(prof, (0, 0, 0), 'F', int(160 / K['res']), f, .0015); PARTS[-1].V = rot(PARTS[-1].V, np.zeros(3), 'x', -90) + (s * 1.108, -.335, .60)
        # czoło wałka: tarcza przechodząca od środka mebla w dół, materiał układany w promieniste zakładki
        cx, ro = s * 1.108, .092; O = [(cx - s * ro, .452), (cx - s * ro, .56)] + [(cx - s * ro * math.cos(t), .60 + ro * math.sin(t)) for t in np.linspace(0, math.pi * 1.42, 34)] + [(cx - s * .018, .50), (cx - s * .012, .452)]
        bryla(O, -.352, -.325, 'F'); rura([(x, -.352, z) for x, z in O[:-1]], .0055, 'F')
    if not sp:
        g = [(0, .10), (-.15, 0), (.15, 0), (0, -.10)]
        fa = [(0, .10, -.15, 0, .034), (0, .10, .15, 0, .034), (0, -.10, -.15, 0, .034), (0, -.10, .15, 0, .034), (0, .10, -.07, .22, .018), (0, .10, .07, .22, .018), (-.15, 0, -.30, .10, .018), (-.15, 0, -.30, -.10, .018), (.15, 0, .30, .10, .018), (.15, 0, .30, -.10, .018), (0, -.10, .07, -.22, .018), (0, -.10, -.07, -.22, .018)]
        for i in (-1, 0, 1): oparcie(i * .632, .10, .435, .612, .48, .19, 11, .030, .062, guz=g, fal=fa, guziki=True, dep=.056, g=.008, marsz=.75)
        jasiek(.37, (-.74, -.10, .67), (62, 40, 4), 'F', 3, .15); jasiek(.36, (.80, -.04, .645), (66, 0, -16), 'F', 6, .15)
    stozki([(s * 1.02, -.40 + dy) for s in (-1, 1)] + [(s * 1.02, .38) for s in (-1, 1)] + [(s * .86, -.40 + dy) for s in (-1, 1)], .10, 'N', .021, .013, .006)


@model('bianca', {'F': (BOU, '#DDD5CB'), 'N': CZ}, ['przod', 'skos', 'spanie', 'tyl'])
def bianca():
    sp = S[0] == 'spanie'; dy = -.62 if sp else 0
    B(-1.13, 1.13, -.46 + dy, .30 + dy * .7, .14, .30, .02, .004)
    for s in (-1, 1):
        B(min(s * .002, s * 1.13), max(s * .002, s * 1.13), -.485 + dy, (-.20 if sp else .25) + dy, .285, .46, .055, .012)
        if sp: B(min(s * .002, s * .955), max(s * .002, s * .955), -.27 + dy, .25 + dy, .285, .46, .05, .012)
    if sp: B(-.955, .955, -.36, .30, .30, .455, .045, .014)
    B(-.97, .97, .31, .475, .14, .74, .045, .006)
    for s in (-1, 1): B(min(s * .97, s * 1.15), max(s * .97, s * 1.15), -.36, .475, .138, .625, .034, .006, lam=[('y', -1)], g=SZ)
    if not sp:
        for s in (-1, 1): oparcie(s * .478, .10, .435, .955, .54, .20, 11, .036, .060, g=SZ)
    stozki([(s * 1.02, -.40 + dy) for s in (-1, 1)] + [(s * 1.04, .39) for s in (-1, 1)], .14)


@model('verde', {'F': (WEL, '#2c3a2a'), 'N': BUK}, ['przod', 'skos', 'spanie', 'pojemnik', 'detal'])
def verde():
    o = S[0]; dy = -.60 if o != 'std' else 0; ws = 1.03
    B(-ws, ws, -.455 + dy, .27 + dy * (1 if o == 'pojemnik' else .7), .10, .27, .02, .004)
    B(-ws, ws, -.465 + dy, .24 + dy, .275, .45, .026, .012, x=lin(-ws, ws, 9), y=[-.465 + dy + q for q in (.13, .30, .47)], pola='g', rowek=.020, w=.016, guziki=[(x, -.465 + dy + q - (-.1125 + dy), .016) for x in lin(-ws, ws, 9) for q in (.13, .30, .47)], lam=[('z', 1)], g=.0065)
    if o == 'spanie': B(-ws, ws, -.355, .30, .28, .44, .03, .010)
    if o == 'pojemnik': skrzynia(-ws + .03, ws - .03, -.34, .28, .11, .40)
    B(-1.03, 1.03, .29, .465, .08, .74, .035, .006)
    for s in (-1, 1): B(min(s * 1.035, s * 1.215), max(s * 1.035, s * 1.215), -.42, .465, .045, .62, .022, .005, lam=[('y', -1)], g=.0065)
    if o == 'std':
        for s in (-1, 1):
            g = [(-.21, .0), (.21, 0)]; fa = [(-.5, 0, .5, 0, .020)] + [(x, 0, x + a, b, .016) for x in (-.21, .21) for a, b in ((-.10, .2), (.10, .2), (0, .22), (-.10, -.2), (.10, -.2), (0, -.22))]
            oparcie(s * .508, .09, .435, 1.0, .49, .19, 11, .026, .066, guz=g, fal=fa, dep=.062, g=.0075, marsz=.7)
    stozki([(s * .93, -.38 + dy) for s in (-1, 1)] + [(s * .95, .36) for s in (-1, 1)], .10, 'N', .022, .017, 0)


def skrzynia(x0, x1, y0, y1, z0, z1, mat='W'):
    klocek((x1 - x0, y1 - y0, .012), ((x0 + x1) / 2, (y0 + y1) / 2, z0 + .006), mat)
    for x in (x0, x1): klocek((.014, y1 - y0, z1 - z0), (x, (y0 + y1) / 2, (z0 + z1) / 2), mat)
    for y in (y0, y1): klocek((x1 - x0, .014, z1 - z0), ((x0 + x1) / 2, y, (z0 + z1) / 2), mat)


@model('perla', {'F': (WEL, '#6A6D74'), 'N': CZ}, ['przod', 'skos', 'spanie', 'pojemnik', 'detal'])
def perla():
    o = S[0]; dy = -.60 if o != 'std' else 0; ws = .97
    B(-ws, ws, -.455 + dy, .27 + dy, .14, .21, .02, .003)
    B(-ws, ws, -.465 + dy, .24 + dy, .212, .46, .040, .012, x=lin(-ws, ws, 5), y=[-.465 + dy + .37], pola='pg', rowek=.008, w=.010, guziki=[(x, .37 - .3525, .022) for x in np.linspace(-ws, ws, 11)[1::2]])
    if o == 'spanie': B(-ws, ws, -.355, .30, .21, .45, .04, .010)
    if o == 'pojemnik': skrzynia(-ws + .03, ws - .03, -.34, .28, .15, .40)
    B(-.98, .98, .29, .465, .14, .74, .04, .006)
    for s in (-1, 1):
        B(min(s * .975, s * 1.20), max(s * .975, s * 1.20), -.45, .465, .14, .635, .040, .006, z=[.225], pola='pb', rowek=.007, w=.008, lam=[('y', -1)], g=SZ)
    if o == 'std':
        for s in (-1, 1):
            g = [(-.17, .01), (.17, .01)]; fa = [(-.46, .01, .46, .01, .016), (-.17, -.22, -.17, .22, .014), (.17, -.22, .17, .22, .014)]
            oparcie(s * .482, .09, .44, .955, .50, .19, 11, .036, .060, g=SZ, guz=g, fal=fa, dep=.045, marsz=.45)
    stozki([(s * .90, -.38 + dy) for s in (-1, 1)] + [(s * 1.13, y) for s in (-1, 1) for y in (-.38, .39)], .14)


@model('solara', {'F': (SZE, '#BE8A32'), 'N': ('metal', '#8f9296')}, ['przod', 'skos', 'spanie', 'pojemnik'])
def solara():
    o = S[0]; dy = -.62 if o == 'spanie' else 0; ws = .97
    B(-ws, ws, -.44 + dy, .27 + dy * .7, .05, .27, .018, .004)
    xs = np.linspace(-ws, ws, 4)
    with Grupa(nachyl=((0, .26, .27), 'x', -38 if o == 'pojemnik' else 0)):
        B(-ws + .002, ws - .002, -.455 + dy, .25 + dy, .275, .46, .030, .010, x=list(xs[1:3]), pola='g', rowek=.040, w=.016)   # jeden blok z dwoma nacięciami od góry
    if o == 'pojemnik': skrzynia(-ws + .02, ws - .02, -.42, .25, .06, .272)
    if o == 'spanie': B(-ws, ws, -.36, .30, .275, .45, .04, .010)
    B(-.98, .98, .29, .465, .05, .74, .035, .006)
    for s in (-1, 1): B(min(s * .975, s * 1.155), max(s * .975, s * 1.155), -.45, .465, .035, .64, .026, .005, lam=[('y', -1)], g=SZ)
    if o == 'std':
        for i in (-1, 0, 1): oparcie(i * .648, .09, .44, .642, .52, .19, 11, .036, .062, g=SZ)
    for s in (-1, 1):
        for y in (-.40, .40): klocek((.10, .06, .035), (s * 1.06, y, .0175))


@model('marina', {'F': (WEL, '#374c69'), 'N': ('metal', '#2a1c18')}, ['przod', 'skos', 'opuszczone', 'detal'])
def marina():
    up = S[0] != 'opuszczone'; ws = .80
    B(-ws, ws, -.44, .27, .11, .29, .02, .004)
    B(-ws, ws, -.47, .24, .292, .475, .055, .018, x=lin(-ws, ws, 6), y=[-.12], pola='pg', rowek=.042)
    B(-.83, .83, .30, .465, .11, .80, .035, .006)
    for s in (-1, 1):
        a, b = min(s * .805, s * 1.06), max(s * .805, s * 1.06); B(a, b, -.45, .465, .11, .60, .026, .006, z=[.33], pola='pb', rowek=.007, w=.008, lam=[('y', -1)], g=SZ)
        for y, sy in ((-.45, -1), (.465, 1)): nogaV(s * 1.05, y * .985, .11, s, sy, a=.14)
    w = 2 * ws / 3
    for i in (-1, 0, 1): modulo_op(i * w, .10, .46, w - .004, up, 2, h=.37, hz=.28)


@model('smeralda', {'F': (WEL, '#0b4d50'), 'N': CZ}, ['przod', 'skos', 'detal'], nasycenie=1.0)
def smeralda():
    ws = .98; B(-ws, ws, -.44, .27, .13, .29, .02, .004)
    for s in (-1, 1): B(min(s * .002, s * ws), max(s * .002, s * ws), -.455, .25, .292, .46, .024, .012, lam=[('z', 1)], g=.0065)
    B(-.99, .99, .29, .465, .13, .74, .035, .006)
    for s in (-1, 1):
        p = B(min(s * .985, s * 1.155), max(s * .985, s * 1.155), -.44, .465, .10, .66, .035, .008, res=.03)
        def zaokr(V, R=.17, y0=-.44, z1=.66):
            V = V.copy(); cy, cz = y0 + R, z1 - R; m = (V[:, 1] < cy) & (V[:, 2] > cz); dy, dz = V[m, 1] - cy, V[m, 2] - cz; a = np.maximum(np.abs(dy), np.abs(dz)); L = np.hypot(dy, dz) + 1e-9; V[m, 1] = cy + dy * a / L; V[m, 2] = cz + dz * a / L; return V
        p.map(zaokr)
        for e in (-1, 1): x = s * 1.07 + e * .078; rura([(x, -.432, z) for z in np.linspace(.12, .49, 8)] + [(x, -.27 - .162 * math.cos(a), .49 + .162 * math.sin(a)) for a in np.linspace(.1, math.pi / 2, 10)] + [(x, y, .652) for y in np.linspace(-.2, .44, 9)], .0070, 'F')
    for s in (-1, 1): oparcie(s * .487, .09, .455, .960, .49, .19, 11, .030, .058, g=.0075)
    jasiek(.42, (-.80, -.13, .655), (68, 0, 42), 'F', 3, .15); jasiek(.42, (.80, -.10, .655), (68, 0, -36), 'F', 6, .15)
    stozki([(s * .90, -.38) for s in (-1, 1)] + [(s * 1.0, .38) for s in (-1, 1)], .13, 'N', .013, .008, .005)


@model('cubo', {'F': (SZT, '#B87d17'), 'N': CZ}, ['przod', 'skos', 'detal'], nasycenie=1.1)
def cubo():
    for s in (-1, 1): B(min(s * .002, s * .90), max(s * .002, s * .90), -.45, .35, .03, .455, .05, .022, lam=[('z', 1), ('y', -1)], g=.009)
    for s in (-1, 1): B(min(s * .905, s * 1.13), max(s * .905, s * 1.13), -.47, .49, .02, .72, .035, .008, lam=[('x', s), ('x', -s)], g=.008)
    B(-.905, .905, .30, .49, .03, .70, .035, .006, lam=[('y', 1)])
    for s in (-1, 1): oparcie(s * .452, .10, .45, .885, .34, .20, 10, .032, .055, g=.009)


@model('azzurra', {'F': (WEL, '#103d78'), 'N': BUK}, ['przod', 'skos', 'spanie', 'detal'])
def azzurra():
    sp = S[0] == 'spanie'; ws = .98
    B(-ws + .02, ws - .02, -.36, .33, .12, .27, .02, .004)
    xs = lin(-ws, ws, 8); dz = .003
    def pik(h): return [(x, z) for z in (-h / 6, h / 6) for x in np.linspace(-ws, ws, 9)[1:-1]]
    def fal(h): return [(x, -h / 6, x, h / 6, .011) for x in np.linspace(-ws, ws, 9)[1:-1]] + [(a, z, b, z, .008) for z in (-h / 6, h / 6) for a, b in zip(np.linspace(-ws, ws, 9)[1:-2], np.linspace(-ws, ws, 9)[2:-1])]
    def plyta(h, t): c = (0, t / 2, h / 2); soft((2 * ws, t, h), c, .035, .012, mat='F', guziki=[(*q, .034) for q in pik(h)], faldy=fal(h), pola='p', marsz=.35); lamowka((2 * ws, t, h), c, .035, 'y', -1, SZ)
    # siedzisko: ta sama płyta położona pikowaniem do góry
    with Grupa(0, -.47, .275): 
        n = len(PARTS); plyta(.70, .175)
        for p in PARTS[n:]: p.V = np.stack([p.V[:, 0], p.V[:, 2], .175 - p.V[:, 1]], 1); p.q = p.q[:, ::-1]; p.t = p.t[:, ::-1]; p.uv = [u[:, ::-1] for u in p.uv]
    if sp:
        with Grupa(0, .24, .275):
            n = len(PARTS); plyta(.62, .175)
            for p in PARTS[n:]: p.V = np.stack([p.V[:, 0], p.V[:, 2], .175 - p.V[:, 1]], 1); p.q = p.q[:, ::-1]; p.t = p.t[:, ::-1]; p.uv = [u[:, ::-1] for u in p.uv]
    else:
        with Grupa(0, .20, .40, nachyl=((0, .09, 0), 'x', -15)): plyta(.56, .17)
    for s in (-1, 1):
        a, b = min(s * .985, s * 1.10), max(s * .985, s * 1.10); g = [(y, z) for y in (-.2, .02, .24) for z in (.0, .17)]
        with Grupa(s * 1.0425, 0, .355, rot=90 * s): soft((.80, .125, .53), (0, 0, 0), .03, .006, mat='F', guziki=[(q[0] - .02, q[1] - .09, .018) for q in g], pola='p')
    stozki([(s * .86, y) for s in (-1, 1) for y in (-.30, .30)], .13, 'N', .021, .014, 0)


@model('rosalia', {'F': (WEL, '#AE6C66')}, ['przod', 'skos', 'detal'])
def rosalia():
    B(-.98, .98, -.40, .38, .03, .27, .018, .004); B(-1.0, .985, -.42, .37, .275, .50, .055, .012)
    n = 15; B(-1.02, 1.045, .385, .455, .03, .92, .02, .004, x=lin(-1.02, 1.045, n), pola='p', rowek=.012, w=.012)
    B(.99, 1.055, -.40, .45, .03, .92, .02, .004, y=lin(-.40, .45, 6), pola='b', rowek=.012, w=.012)
    jasiek(.42, (.52, .19, .70), (70, 0, -4), 'F', 3, .14); jasiek(.42, (.80, .10, .70), (68, 0, -34), 'F', 6, .14)


# ---------------- narożniki ----------------
def dol(x0, x1, y0, y1, z0, z1, **k): return B(x0, x1, y0, y1, z0, z1, .018, .003, **k)


def zaglowek(x, y, z, w, h=.17, t=.17, tilt=8, obr=0, up=0, mat='F', lx=(), r=None):
    """Regulowany zagłówek: opuszczony leży jak wałek na oparciu, podniesiony stoi wyżej."""
    if up:
        oparcie(x, y, z - .012, w, h + .13, .13, 6, .038, .015, g=SZ, obr=obr, lx=lx, mat=mat, rowek=.02, dep=0)
        a = math.radians(obr)
        for q in (-.30, .30):
            P = [(q * w, .10, z - .06), (q * w, .155, z - .02), (q * w, .165, z + .08), (q * w, .14, z + .13)]; rura([(x + u * math.cos(a) - v * math.sin(a), y + u * math.sin(a) + v * math.cos(a), h_) for u, v, h_ in P], .007, 'H')
    else: oparcie(x, y - .01, z, w, h, t, tilt, r or .065, .015, lam=False, obr=obr, lx=lx, mat=mat, rowek=.02)


def siatkaL(w, d, gl, sz, lewy=True):
    """Granice narożnika w kształcie L: korpus (w × gl) i ramię w głąb (sz × d). Zwraca (x0, x1, y tyłu, y przodu korpusu, y przodu ramienia)."""
    return -w / 2, w / 2, d / 2, d / 2 - gl, -d / 2


@model('marco', {'F': (PLE, '#8C8A87'), 'G': (PLE, '#3b3a3b')}, ['przod', 'skos', 'detal'], gabaryt=(2.6, 2.6, .95), kadry={'przod': (0, 14, 85, .84), 'skos': (34, 20, 65, .84), 'detal': (30, 22, 65, 2.1, (.12, .5, .62))})
def marco():
    X, Y = 1.30, 1.30; g = .95; b = .26   # dwa ramiona 260 cm, bok z półkami po lewej, pufa po prawej
    # ramię prawe (wzdłuż tyłu) i lewe (w głąb): układ „V” – róg w tyle po lewej
    dol(-X + .02, X - .30, Y - g + .02, Y - .02, .03, .30, mat='G'); dol(-X + .02, -X + g - .02, -Y + b + .02, Y - .1, .03, .30, mat='G')
    x0, x1 = -X + g, X - .30
    for a, c in ((x0, (x0 + x1) / 2), ((x0 + x1) / 2, x1)): B(a + .003, c - .003, Y - g, Y - .22, .30, .45, .05, .016)
    B(-X + .22, -X + g - .003, Y - g + .003, Y - .22, .30, .45, .05, .012)
    ys = np.linspace(-Y + b, Y - g, 3)
    for a, c in zip(ys, ys[1:]): B(-X + .22, -X + g, a + .003, c - .003, .30, .45, .05, .016)
    B(-X, X - .30, Y - .20, Y, .03, .66, .03, .004, mat='G'); B(-X, -X + .20, -Y + b, Y - .02, .03, .66, .03, .004, mat='G')
    def opar(x, y, w, obr, hi):
        h = .62 if hi else .43; z3 = [.17, .32] if hi else [.15, .29]; oparcie(x, y, .44, w, h, .20, 9, .05, .02, lam=False, obr=obr, lz=[q - h / 2 for q in z3], rowek=.03, wl=.03)
    w1 = (X - .30 - (-X + .44)) / 3; xs = [-X + .44 + w1 * (i + .5) for i in range(3)]
    for i, x in enumerate(xs): opar(x, Y - .34, w1 - .006, 0, i > 0)
    w2 = (2 * Y - b - .44) / 3; ysr = [-Y + b + w2 * (i + .5) for i in range(3)]
    for i, y in enumerate(ysr): opar(-X + .34, y, w2 - .006, 90, i < 2)
    # bok lewy (z przodu ramienia) z frontem półek
    B(-X, -X + g, -Y, -Y + b, .03, .50, .025, .004); B(-X - .01, -X + g + .01, -Y - .015, -Y + b + .01, .50, .60, .045, .012); B(-X + g - .004, -X + g + .012, -Y + .03, -Y + b - .03, .06, .47, .008, 0, z=[.27], rowek=.012, w=.01, pola='b')
    # bok prawy z pufą
    B(X - .30, X - .04, Y - g - .02, Y, .03, .50, .025, .004); B(X - .32, X - .02, Y - g - .03, Y - .01, .50, .60, .045, .012)
    for q in (Y - g + .04, Y - g + .24): B(X - .03, X + .24, q, q + .195, .03, .30, .02, .004, mat='G'); B(X - .035, X + .245, q - .004, q + .199, .30, .40, .035, .012)


def pikL(x0, x1, y0, y1, z0, z1, nx, ny, r=.055, rowek=.040, puff=.016, mat='F', pola='pg', nic=False):
    return B(x0, x1, y0, y1, z0, z1, r, puff, mat, x=lin(x0, x1, nx), y=lin(y0, y1, ny), rowek=rowek, pola=pola, nic=nic)


def wciety(p, os, prog, bok, zmiana, kier=1):
    """Zwęża bryłę za linią `prog` na osi `os`, licząc od krawędzi `bok`: front zostaje szeroki i zachodzi przed podłokietnik albo ściankę."""
    i, j = (1, 0) if os == 'y' else (0, 1); a, b = p.V[:, j].min(), p.V[:, j].max(); st = b if bok == a or abs(bok - a) < .02 else a; k = 1 - zmiana / (b - a)
    def f(V): V = V.copy(); t = np.clip((V[:, i] - prog) * kier / .03, 0, 1); t = t * t * (3 - 2 * t); V[:, j] = st + (V[:, j] - st) * (1 + (k - 1) * t); return V
    return p.map(f)


@model('luxor', {'F': (WEL, '#262a45'), 'N': ('metal', '#77757a')}, ['przod', 'skosl', 'spanie', 'opuszczone', 'detal'], kadry={'przod': (0, 13, 85, .84), 'skosl': (28, 18, 65, .84), 'detal': (22, 24, 65, 2.0, (-.18, .55, .72))}, funkcja='przod')
def luxor():
    o = S[0]; X, Y = 1.38, .98; g = 1.0; sz = 1.02; x1 = X - .20; xs = -X + sz
    dol(-X, xs - .003, -Y, Y - .02, .13, .30); dol(xs + .003, x1, Y - g + .03, Y - .02, .13, .30)
    B(-X - .01, xs - .003, -Y - .01, Y - g + .12, .30, .47, .045, .012); B(-X + .25, xs - .003, Y - g + .12, Y - .25, .30, .47, .045, .012)
    m = (xs + x1) / 2
    for a, c in ((xs, m), (m, x1)): B(a + .003, c - .003, Y - g + .01, Y - .25, .30, .47, .045, .014)
    if o == 'spanie': B(xs + .01, x1 - .01, Y - g - .76, Y - g + .02, .33, .465, .04, .010, x=[m], rowek=.014, w=.012); dol(xs + .01, x1 - .01, Y - g - .74, Y - g + .02, .13, .30); rura([(m + .08 * math.sin(a), Y - g - .755, .30 - .10 * (1 - math.cos(a)) / 1.0) for a in np.linspace(-1.9, 1.9, 13)], .008, 'F')
    B(-X, x1 + .02, Y - .22, Y, .13, .72, .03, .004); B(-X, -X + .22, Y - g - .02, Y - .02, .13, .72, .03, .004)
    pas = lambda x, y, w, obr, n: oparcie(x, y, .455, w, .30, .19, 10, .045, .018, lam=False, obr=obr, lx=lin(-w / 2, w / 2, n), rowek=.014, wl=.012)
    w1 = x1 - (-X + .44); pas(-X + .44 + w1 / 2 - w1 / 3, Y - .36, w1 / 3 - .006, 0, 6); pas(-X + .44 + w1 * 2 / 3, Y - .36, w1 * 2 / 3 - .006, 0, 12); L = g - .42; pas(-X + .36, Y - .42 - L / 2, L, 90, 6)
    # zagłówki
    up = o != 'opuszczone'
    zaglowek(-X + .44 + w1 / 6, Y - .30, .74, w1 / 3 - .01)
    for k in (0, 1): zaglowek(-X + .44 + w1 / 3 * (1.5 + k), Y - .30, .74, w1 / 3 - .008, up=up)
    zaglowek(-X + .30, Y - .42 - L * .74, .74, L * .50, obr=90, up=up); zaglowek(-X + .30, Y - .42 - L * .24, .74, L * .46, obr=90)
    p = B(x1, X, Y - g - .03, Y, .13, .60, .04, .008, lam=[('y', -1)])
    for x, y, sx, sy in ((-X, -Y, -1, -1), (xs - .01, -Y, 1, -1), (X, Y - g - .02, 1, -1), (-X, Y - .01, -1, 1), (X, Y - .01, 1, 1)): nogaV(x * .995, y * .995, .13, sx, sy)


def naroznikP(X, Y, g, ot, bok, wys, nog, kol='F', up=(), mod=None, modb=None, pn=4, on=2, sl=2, zagl=3, ob=False, spanie=False, ny=2, bokw=.22, otw=.36, hz=.17, rowek=.040, op_h=.30, r=.055, bw=.60, pelne=False):
    """Narożnik pikowany: bok po lewej, otwarte zakończenie (otomana) po prawej – Plasa, Oceano, Altezza 2, Monza."""
    x0 = -X + bokw; xo = X - g; z0, zs, zt = nog, .285, .46
    if pelne: zs = z0
    if not pelne: dol(x0, xo - .003, Y - g + .02, Y - .02, z0, zs - .004); dol(xo + .003, X, -Y + .01, Y - .02, z0, zs - .004)
    pikL(x0 + .002, xo - .002, Y - g, Y - .24, zs, zt, pn, ny, r, rowek)
    pikL(xo + .002, X - .002 if ob else X, -Y, Y - .24, zs, zt, on + 1 if ob else on + 1, sl + ny, r, rowek)
    B(x0 - .02, X, Y - .21, Y, z0, .70, .03, .004)
    yk = -Y + otw; B(X - .20, X, yk, Y - .02, z0, .70, .03, .004)
    w = X - (.47 if mod else .39) - x0; L = Y - (.42 if mod else .40) - yk
    if mod:   # moduły z własnym zagłówkiem: (udział szerokości, podniesiony?, liczba pól)
        q = x0
        for u, up1, n in mod: modulo_op(q + w * u / 2, Y - .37, .45, w * u - .005, up1, n, op_h, rowek=rowek); q += w * u
        q = yk
        for u, up1, n in modb: modulo_op(X - .37, q + (L + .02) * u / 2, .45, (L + .02) * u - .005, up1, n, op_h, obr=-90, rowek=rowek); q += (L + .02) * u
        return x0, xo, yk, w, L
    oparcie(x0 + w / 2, Y - .37, .45, w - .006, op_h, .19, 10, .045, .018, lam=False, lx=lin(-w / 2, w / 2, pn + 2), rowek=.034)
    L = Y - .42 - yk; oparcie(X - .37, yk + L / 2 + .02, .45, L - .006, op_h, .19, 10, .045, .018, lam=False, obr=-90, lx=lin(-L / 2, L / 2, sl + 1), rowek=.034)
    return x0, xo, yk, w, L


@model('plasa', {'F': (WEL, '#20475f'), 'N': CZ}, ['przod', 'skosl', 'spanie', 'detal'], kolory={'kobalt': {'F': (WEL, '#2F3A8C')}, 'szary': {'F': (WEL, '#6e6457')}}, kadry={'przod': (0, 13, 85, .84), 'skosl': (-26, 18, 65, .84), 'detal': (-26, 22, 65, 2.1, (-.12, .55, .62))}, funkcja='skosl')
def plasa():
    X, Y, g = 1.36, .98, .95; x0, xo, yk, w, L = naroznikP(X, Y, g, 1, 1, .74, .15)
    B(-X, x0 - .003, Y - g - .02, Y, .15, .62, .03, .006, lam=[('y', -1)], g=SZ)
    n = w / 3
    for i in range(3): zaglowek(x0 + n * (i + .5), Y - .31, .74, n - .008)
    for i in (0, 1): zaglowek(X - .31, yk + L * (i + .5) / 2 + .02, .74, L / 2 - .008, obr=-90)
    if S[0] == 'spanie': wysuw(x0, xo, Y - g, .72, .15)
    stozki([(-X + .06, Y - g + .05), (-X + .06, Y - .07), (x0 + .05, Y - g + .08), (xo + .06, -Y + .07), (X - .06, -Y + .07), (X - .06, Y - .07)], .15, 'N', .016, .008, .008)


def wysuw(x0, x1, y, dl, nog, zt=.45):
    """Wysunięta część do spania z uchwytem z taśmy."""
    m = (x0 + x1) / 2; dol(x0 + .015, x1 - .015, y - dl, y + .02, nog, .285); B(x0 + .012, x1 - .012, y - dl - .01, y + .03, .287, zt, .035, .008); rura([(m + .09 * math.sin(a), y - dl - .015, .27 - .11 * (1 - math.cos(a)) / 1.3) for a in np.linspace(-2.0, 2.0, 15)], .008, 'F')


@model('oceano', {'F': (WEL, '#17406b'), 'N': CZ}, ['przod', 'skosl', 'detal'], kadry={'przod': (0, 13, 85, .84), 'skosl': (-26, 18, 65, .84), 'detal': (-26, 22, 65, 2.1, (-.12, .55, .66))})
def oceano():
    X, Y, g = 1.36, .92, .95; x0, xo, yk, w, L = naroznikP(X, Y, g, 1, 1, .74, .12, pn=5, ny=2, bokw=.26, rowek=.040, op_h=.36, r=.05, mod=[(.36, 1, 2), (.36, 1, 2), (.28, 0, 2)], modb=[(.55, 1, 2), (.45, 0, 2)])
    B(-X, x0 - .003, Y - g - .02, Y, .12, .60, .050, .010, y=[Y - g / 2 - .1], pola='gb', rowek=.012, w=.012, lam=[('y', -1)], g=SZ)
    stozki([(-X + .07, Y - g + .05), (-X + .07, Y - .07), (x0 + .05, Y - g + .08), (xo + .06, -Y + .07), (X - .06, -Y + .07), (X - .06, Y - .07)], .12, 'N', .015, .008, .006)


@model('altezza-2', {'F': (WEL, '#124c62'), 'J': (WEL, '#a8622c'), 'N': CZ}, ['przod', 'skosl', 'zaglowki', 'detal'], kadry={'przod': (0, 13, 85, .86), 'skosl': (-24, 18, 65, .86), 'detal': (30, 26, 65, 2.2, (.24, .35, .55))}, funkcja='skosl')
def altezza2():
    X, Y, g = 1.72, 1.08, 1.0; x0, xo, yk, w, L = naroznikP(X, Y, g, 1, 1, .74, .13, pn=5, on=2, sl=3, ny=2, bokw=.24, otw=.40, rowek=.046, r=.06, pelne=True)
    B(-X, x0 - .003, Y - g - .02, Y, .13, .64, .035, .008, y=[Y - g / 2], pola='b', rowek=.007, w=.010, lam=[('y', -1)], g=SZ)
    up = S[0] == 'zaglowki'; n = w / 3
    for i in range(3): zaglowek(x0 + n * (i + .5), Y - .31, .74, n - .008, up=up)
    for i in (0, 1): zaglowek(X - .31, yk + L * (i + .5) / 2 + .02, .74, L / 2 - .008, obr=-90, up=up)
    for x, r_, sd in ((x0 + .30, 24, 3), (xo + .16, -14, 6), (xo + .42, -34, 8)): jasiek(.40, (x, Y - .42, .645), (62, 0, r_), 'J', sd, .15)
    stozki([(-X + .06, Y - g + .05), (-X + .06, Y - .07), (x0 + .05, Y - g + .08), (0, Y - g + .08), (xo + .06, -Y + .07), (X - .06, -Y + .07), (X - .06, Y - .07)], .13, 'N', .016, .008, .008)


@model('fiorella', {'F': (WEL, '#ad6d70'), 'N': ('metal', '#b08d45')}, ['przod', 'skosl', 'spanie', 'opuszczone', 'detal'], kadry={'przod': (0, 14, 85, .86), 'skosl': (-24, 19, 65, .86), 'detal': (32, 26, 65, 2.2, (.24, .3, .5))}, funkcja='przod')
def fiorella():
    o = S[0]; X, Y, g = 1.75, .98, .95; x0, xo, yk, w, L = naroznikP(X, Y, g, 1, 1, .74, .14, pn=6, on=2, sl=2, ny=2, bokw=.22, otw=.38, rowek=.042)
    B(-X, x0 - .003, Y - g + .10, Y, .14, .60, .03, .006, lam=[('y', -1)], g=SZ)
    # szezlong po lewej
    a, b = -X + .02, x0 + .78; dol(a, b, -Y + .14, Y - g + .08, .14, .281); pikL(a - .01, b, -Y + .13, Y - g + .10, .285, .455, 3, 2, .055, .032)
    n = w / 4; up = o != 'opuszczone'
    for i in range(4): zaglowek(x0 + n * (i + .5), Y - .31, .74, n - .008, up=up and i < 3)
    zaglowek(X - .31, yk + L * .3, .74, L * .55, obr=-90, up=up); zaglowek(X - .31, yk + L * .8 + .02, .74, L * .42, obr=-90)
    if o == 'spanie': wysuw(b + .005, xo, Y - g, .70, .14)
    stozki([(a + .06, -Y + .21), (b - .06, -Y + .21), (-X + .06, Y - .07), (b + .1, Y - g + .08), (xo + .06, -Y + .07), (X - .06, -Y + .07), (X - .06, Y - .07)], .14, 'N', .017, .008, .006)


@model('monza-xl', {'F': (WEL, '#183f6e'), 'N': CZ}, ['przod', 'skos', 'opuszczone', 'detal'], kadry={'przod': (0, 13, 85, .84), 'skos': (-26, 18, 65, .84), 'detal': (28, 26, 65, 2.1, (.22, .35, .5))}, funkcja='przod')
def monza():
    zl = S[0] == 'opuszczone'; X, Y, g = 1.42, .98, .95; x0, xo, yk, w, L = naroznikP(X, Y, g, 1, 1, .74, .11, pn=5, on=2, sl=2, ny=2, bokw=.20, rowek=.042, op_h=.36, mod=[(.36, 0 if zl else 1, 2), (.36, 0, 2), (.28, 0, 2)], modb=[(.52, 0 if zl else 1, 2), (.48, 0, 2)])
    B(-X, x0 - .003, Y - g - .02, Y, .11, .58, .060, .010, y=[Y - g / 2], pola='gb', rowek=.012, w=.014)
    stozki([(-X + .06, Y - g + .06), (-X + .06, Y - .07), (x0 + .06, Y - g + .08), (xo + .06, -Y + .07), (X - .06, -Y + .07), (X - .06, Y - .07)], .11, 'N', .017, .013, 0)


@model('crema', {'F': (BOU, '#EDE9E1'), 'D': ('drewno', '#b58a5c'), 'N': CZ}, ['przod', 'skosl', 'tyl', 'detal'], kadry={'przod': (0, 12, 85, .84), 'skosl': (-28, 16, 65, .84), 'tyl': (148, 16, 65, .82), 'detal': (-32, 16, 65, 2.2, (-.24, .2, .3))})
def crema():
    X, Y, g, sz = 1.40, .82, .92, .98; xs = -X + sz; yf = Y - g; zb = .20
    for a, b, c, d in ((-X + .03, X - .03, yf + .02, Y - .02), (-X + .03, xs - .02, -Y + .03, yf + .1)): B(a, b, c, d, zb, zb + .035, .006, 0, 'D', wr=0)
    B(-X, xs - .004, -Y, Y - .22, zb + .035, .455, .075, .022, x=lin(-X, xs, 3), y=lin(-Y, Y - .22, 4), pola='g', rowek=.012, w=.03); xm = (xs + X - .16) / 2
    for a, b in ((xs, xm), (xm, X - .16)): B(a + .003, b - .003, yf, Y - .22, zb + .035, .455, .07, .020, x=[(a + b) / 2], y=[Y - .45], pola='g', rowek=.012, w=.03)
    B(-X + .02, X - .02, Y - .19, Y, zb + .035, .74, .045, .006)
    w = (2 * X - .30) / 3
    for i in range(3): oparcie(-X + .15 + w * (i + .5), Y - .38, .44, w - .004, .47, .20, 12, .06, .05, lam=False)
    def bok(x0, x1, y0, y1, h, s):
        p = B(x0, x1, y0, y1, zb + .035, h, .075, .012)
        def f(V):
            V = V.copy(); k = np.clip((V[:, 2] - .30) / (h - .30), 0, 1); V[:, 0] += s * .05 * k ** 1.4; t = np.clip((y0 + .22 - V[:, 1]) / .22, 0, 1); V[:, 2] -= .10 * k * t ** 2; return V
        p.map(f)
    bok(X - .165, X - .01, yf - .005, Y - .04, .66, 1); bok(-X - .01, -X + .145, Y - .75, Y - .04, .66, -1)
    for x, y in ((-X + .10, -Y + .10), (xs - .12, -Y + .10), (X - .10, yf + .10), (X - .10, Y - .10), (-X + .10, Y - .10), (xs + .1, yf + .10)):
        s = math.copysign(1, x); klocek((.14, .034, .010), (x - s * .04, y, zb - .005)); noga4(x + s * .012, y, zb, s * .030, -.02 if y < 0 else .02, .036, .022, 'N')


@model('corallo', {'F': (SZT, '#b5625c'), 'J': (BOU, '#e6ded6'), 'N': CZ}, ['przod', 'skos', 'detal'], kadry={'przod': (0, 11, 85, .84), 'skos': (-28, 15, 65, .84), 'detal': (24, 20, 65, 2.2, (.1, .3, .5))})
def corallo():
    X, Y, g, sz = 1.36, .82, 1.0, 1.10; xs = X - sz; yf = Y - g; b = .22
    B(-X, -X + b, yf - .02, Y, .03, .62, .03, .006, lam=[('y', -1), ('x', -1)], g=.007); B(X - b, X, yf + .24, Y, .03, .62, .03, .006, lam=[('y', -1), ('x', 1)], g=.007)
    B(-X + b + .003, xs - .004, yf - .01, Y - .20, .03, .455, .05, .024, lam=[('z', 1), ('y', -1)], g=.007); B(xs + .004, X, -Y, yf + .23, .03, .46, .05, .024, lam=[('z', 1), ('y', -1)], g=.007); B(xs + .004, X - b - .003, yf + .1, Y - .2, .03, .455, .05, .02)
    B(-X + b, X - b, Y - .20, Y, .03, .62, .03, .004); w = (2 * X - 2 * b) / 3
    for i in range(3): oparcie(-X + b + w * (i + .5), Y - .38, .44, w - .010, .46, .19, 12, .028, .055, g=.009)
    kula(.135, (-X + b + .16, yf + .32, .60))


@model('basalto', {'F': (WEL, '#46464a'), 'N': CZ}, ['przod', 'skos', 'detal'], kadry={'przod': (0, 11, 85, .84), 'skos': (-28, 15, 65, .84), 'detal': (24, 20, 65, 2.2, (.1, .3, .5))})
def basalto():
    X, Y, g, sz = 1.52, .85, .98, 1.05; xs = X - sz; yf = Y - g; b = .20
    for s in (-1, 1): B(min(s * (X - b), s * X), max(s * (X - b), s * X), yf + (.24 if s > 0 else -.01), Y, .02, .62, .045, .008, lam=[('y', -1)])
    m = (-X + b + xs) / 2
    for a, c in ((-X + b, m), (m, xs)): B(a + .003, c - .003, yf, Y - .20, .02, .45, .035, .012, lam=[('y', -1)])
    B(xs + .003, X, -Y, yf + .23, .02, .455, .035, .012, lam=[('z', 1)]); B(xs + .003, X - b - .003, yf + .1, Y - .2, .02, .45, .035, .012)
    B(-X + b, X - b, Y - .20, Y, .02, .62, .03, .004); w = (2 * X - 2 * b) / 3
    for i in range(3): oparcie(-X + b + w * (i + .5), Y - .37, .435, w - .010, .45, .18, 12, .030, .052, g=.0075)


@model('notte', {'F': (WEL, '#2b2c34'), 'N': CZ}, ['przod', 'skosl', 'zaglowki', 'detal'], kadry={'przod': (0, 13, 85, .84), 'skosl': (30, 17, 65, .84), 'detal': (30, 24, 65, 2.0, (.16, .25, .5))}, funkcja='przod', ekspozycja=-.25)
def notte():
    X, Y, g, sz = 1.40, .90, 1.0, 1.0; b = .22; xs = X - b - sz + .22; yf = Y - g
    pikL(-X + b, xs - .003, yf, Y - .24, .04, .46, 4, 2, .085, .045, .016); pikL(xs + .003, X - .02, -Y, yf + .22, .04, .47, 3, 2, .10, .050, .018); pikL(xs + .003, X - b, yf + .2, Y - .24, .04, .46, 3, 1, .07, .045, .014)
    for s in (-1, 1): B(min(s * (X - b), s * X), max(s * (X - b), s * X), yf + (.20 if s > 0 else -.02), Y, .03, .62, .035, .006)
    B(-X + b, X - b, Y - .21, Y, .03, .70, .03, .004); w = 2 * (X - b); oparcie(0, Y - .37, .45, w - .006, .32, .19, 10, .05, .02, lam=False, lx=lin(-w / 2, w / 2, 6), rowek=.032)
    for i in range(3): zaglowek(-X + b + w / 3 * (i + .5), Y - .31, .75, w / 3 - .008, up=S[0] == 'zaglowki')


@model('modulo', {'F': (SZE, '#474b4f'), 'J': (WEL, '#ad6a68'), 'N': CZ}, ['przod', 'skosl', 'detal'], melanz=True, kadry={'przod': (0, 17, 85, .86), 'skosl': (24, 21, 65, .86), 'detal': (24, 24, 65, 2.1, (.05, .3, .3))})
def modulo():
    X, Y, g = 1.55, 1.10, 1.0; yf = Y - g; L = [('z', 1), ('y', -1)]
    B(-X, -X + g, -Y + .22, yf - .003, .02, .43, .04, .018, lam=L, g=.007); B(-X, -X + g, yf + .003, Y - .20, .02, .43, .04, .012, lam=L, g=.007)
    xm = (-X + g + X - .30) / 2
    for a, c in ((-X + g, xm), (xm, X - .30)): B(a + .003, c - .003, yf, Y - .20, .02, .43, .04, .018, lam=L, g=.007)
    B(-X, X - .3, Y - .20, Y, .02, .66, .03, .004); B(-X, -X + .20, yf - .4, Y - .02, .02, .66, .03, .004); B(X - .30, X, yf - .02, Y, .02, .58, .035, .010, lam=[('z', 1), ('y', -1), ('x', 1)], g=.007)
    P = [(-X + .30, yf + .02, .46, 72, 'F', 3), (-X + .34, yf + .40, .46, 48, 'F', 5), (-X + .52, Y - .34, .52, 20, 'J', 7), (-X + .86, Y - .33, .52, -6, 'J', 2), (.05, Y - .33, .52, 12, 'F', 4), (.62, Y - .34, .58, -8, 'F', 6), (X - .48, yf + .36, .46, -52, 'F', 8)]
    for x, y, s, r, m, sd in P: jasiek(s, (x, y, .43 + s * .44), (66, 0, r), m, sd, .17)
    B(-.30, .60, -Y - .18, -Y + .64, .02, .43, .04, .018, lam=[('z', 1), ('y', -1), ('x', 1), ('x', -1)], g=.007)


def bokM(x, y0, y1, w, h, s, nog, skos=.06, pol=True):
    """Bok z miękką nakładką, która z przodu zawija się falą w dół, i ukośną ścianą zewnętrzną (Auris, Velaro, Torino)."""
    a, b = min(x, x + s * w), max(x, x + s * w); p = B(a, b, y0 + .02, y1 - .02, nog, h - .075, .030, .004, res=.035)
    zw = lambda k: (1 - k) ** 1.35
    def f(V):
        V = V.copy(); k = np.clip((V[:, 2] - nog) / (h - nog), 0, 1); u = np.clip((V[:, 0] - x) * s / w, 0, 1); V[:, 0] -= s * skos * u * zw(k); V[:, 1] += .085 * (1 - k) ** 1.6 * np.clip((y0 + .35 - V[:, 1]) / .35, 0, 1) - .075 * (1 - k) ** 1.2 * np.clip((V[:, 1] - y1 + .35) / .35, 0, 1); return V
    p.map(f); R, D, g = .110, .105, .105; T = D + R * math.pi / 2 + (y1 - y0 - R - g / 2); wy = .030; ww = w + wy
    q = soft((ww, T, g), (0, 0, 0), .034, .008, .030, wr=.001, dno=0, marsz=.5)
    def z(V):
        # z przodu nakładka jest dłuższa od strony siedziska, a od zewnątrz kończy się tuż pod krawędzią
        u = np.clip(V[:, 0] * s / ww + .5, 0, 1); v = np.clip((u - .22) / .50, 0, 1); d0 = (D + R * 1.05) * v * v * (3 - 2 * v); t = np.clip((V[:, 1] + T / 2) / T, 0, 1); e = V[:, 1] - (t - .5) * T; r = d0 + t * (T - d0) + e; o = V[:, 2]
        yc, zc = y0 + g / 2 + R, h - g / 2 - R; al = np.clip((r - D) / R, 0, math.pi / 2); Y = yc - (R + o) * np.cos(al); Z = zc + (R + o) * np.sin(al); Z = Z - np.clip(D - r, 0, None); Y = Y + np.clip(r - D - R * math.pi / 2, 0, None)
        kk = np.clip((Z - nog) / (h - nog), 0, 1); return np.stack([x + s * (w + wy) / 2 + V[:, 0] - s * skos * u * zw(kk), Y, Z], 1)
    q.map(z)


def naroznikM(X, Y, g, sz, bokw, nog, lewy, zag, oh=.36, guz=False, hs=.44, tyl=.75, hz=.17, otw=0, pufa=False):
    """Narożnik z gładkimi siedziskami: bok po prawej, otwarty koniec z półką po lewej. zag(i, strona) → podniesiony?
    otw – kąt podniesienia szezlonga nad pojemnikiem; pufa – koniec szezlonga jest osobnym modułem."""
    xs = -X + sz; x1 = X - bokw; yf = Y - g; zs = hs - .165
    yo = Y - .46 if otw else Y - .24; unos = lambda: Grupa(0, 0, 0, nachyl=((0, yo, zs), 'x', -otw))
    if otw:
        # pudło pojemnika: obite ścianki, ciemna wyściółka i jasne dno
        dol(-X, xs - .003, yo + .02, Y - .02, nog, zs); g_ = .034
        for a, b, c, d in ((-X, xs - .003, -Y, -Y + g_), (-X, -X + g_, -Y, yo + .04), (xs - .003 - g_, xs - .003, -Y, yo + .04)): B(a, b, c, d, nog, zs, .010, .001)
        skrzynia(-X + g_ + .008, xs - g_ - .011, -Y + g_ + .008, yo + .03, nog + .02, zs - .012, 'C'); klocek((xs + X - .12, yo + Y - .08, .006), ((xs - X) / 2, (yo - Y) / 2, nog + .036), 'W')
        with unos(): klocek((xs + X - .05, yo + Y - .04, .014), ((xs - X) / 2, (yo - Y) / 2, zs + .002), 'C')
        a = math.radians(otw)
        for x in (-X + .07, xs - .07): yk = .42; rura([(x, yo - .16, zs - .06), (x, yo - yk * math.cos(a), zs + yk * math.sin(a))], .010, 'M'); rura([(x, yo - .16, zs - .06), (x, yo - .16 - (yk * math.cos(a) - .16) * .5, zs - .06 + (yk * math.sin(a) + .06) * .5)], .015, 'M')
    elif pufa: dol(-X, xs - .003, -Y, -Y + .476, nog, zs); dol(-X, xs - .003, -Y + .484, Y - .02, nog, zs)
    else: dol(-X, xs - .003, -Y, Y - .02, nog, zs)
    dol(xs + .003, x1, yf + .02, Y - .02, nog, zs)
    zsz = [zs + .003 + (hs + .007 - zs) * .42]   # poziomy szew na froncie siedziska
    def sd(x0, x1_, y0, y1, ile=1, fal=(), **k):
        gz = [(x0 + (x1_ - x0) * (i + q) / ile, (y0 + y1) / 2) for i in range(ile) for q in (.28, .72)] if guz else []; cx, cy = (x0 + x1_) / 2, (y0 + y1) / 2
        return B(x0 + .003, x1_ - .003, y0 + .003, y1, zs + .003, hs + .01, .036, .010, z=zsz, pola='pgb', rowek=.0016, w=.0022, guziki=[(u - cx, v - cy, .036) for u, v in gz], faldy=[(a_ - cx, b_ - cy, c_ - cx, d_ - cy, .016) for a_, b_, c_, d_ in fal] + [(u - cx - .07, v - cy, u - cx + .07, v - cy, .016) for u, v in gz], marsz=.3, res=.02, **k)
    n0 = -Y + .48; xw = -X + .24
    with unos():
        if pufa: sd(-X - .005, xs, -Y - .005, n0); sd(xw, xs, n0, yo)
        else:
            # jeden materac: szeroki na końcu, węższy tam, gdzie zaczyna się ścianka oparcia; krótki szew od wycięcia
            q = sd(-X - .005, xs, -Y - .005, yo, fal=[(-X - .01, n0 - .01, -X + .50, n0 - .01)]); sk = (xs - xw) / (xs + X + .005)
            def wciecie(V): V = V.copy(); t = np.clip((V[:, 1] - n0) / .03, 0, 1); V[:, 0] = xs - (xs - V[:, 0]) * (1 + (sk - 1) * t * t * (3 - 2 * t)); return V
            q.map(wciecie)
    if otw: sd(xw, xs, yo + .01, Y - .24)
    m = (xs + x1) / 2; sd(xs, x1, yf, Y - .24, 2, [(m, Y - .24, m, yf + .22)])
    B(-X, x1 + .05, Y - .22, Y, nog, tyl, .022, .003)
    if otw:
        with unos(): B(-X, -X + .20, n0, yo, zs, tyl, .022, .003)
        B(-X, -X + .20, yo + .01, Y - .02, nog, tyl, .022, .003)
    else: B(-X, -X + .20, n0, Y - .02, nog, tyl, .022, .003)
    w = x1 - (-X + .43); L = 2 * Y - .48 - .43; op = oh - .03
    gz = dict(guz=[(0, .02)], fal=[(-.10, .02, .10, .02, .012)], dep=.040) if guz else {}
    def zl(px, py, wd, obr, up):
        # poducha oparcia i osobny zagłówek, który lekko wystaje przed nią i przewija się do tyłu
        oparcie(px, py, hs, wd, op, .19, 11, .030, .016, g=SZ, obr=obr, marsz=.4, **gz); a = math.radians(obr); c_, s_ = math.cos(a), math.sin(a)
        do = lambda v: (px - v * s_, py + v * c_)
        if up: oparcie(*do(.050), hs + op + .004, wd + .004, hz + .055, .125, 5, .026, .010, g=SZ, obr=obr, marsz=.3)
        else:
            # wałek: okrągły z boku, płasko zszyty na końcach
            with Grupa(*do(.046), hs + op - .004, rot=obr, nachyl=((0, .1, 0), 'x', -4)):
                T_, H_ = .235, .158; r_ = soft((wd + .002, T_, H_), (0, T_ / 2, H_ / 2), .016, .004, wr=.001, dno=0, res=.02, marsz=.2)
                def okr(V): V = V.copy(); y, z = (V[:, 1] - T_ / 2) / (T_ / 2), (V[:, 2] - H_ / 2) / (H_ / 2); qy, qz = np.clip(np.abs(y), 0, 1), np.clip(np.abs(z), 0, 1); V[:, 1] = T_ / 2 + T_ / 2 * y * np.sqrt(1 - .40 * qz * qz); V[:, 2] = H_ / 2 + H_ / 2 * z * np.sqrt(1 - .36 * qy * qy); return V
                r_.map(okr)
        if up:
            for q in (-.28, .28): rura([(px + q * wd * c_ - v * s_, py + q * wd * s_ + v * c_, hh) for v, hh in ((.13, hs + op - .05), (.18, hs + op), (.19, hs + op + .07), (.16, hs + op + .12))], .007, 'H')
    # dwie szerokie poduchy i węższa przy rogu
    wsp = (.72, 1., 1.); u = -X + .43
    for i, q in enumerate(wsp): d = w * q / sum(wsp); zl(u + d / 2, Y - .37, d - .008, 0, zag(i, 't')); u += d
    with unos():
        for i, (f, l) in enumerate(((.29, .58), (.79, .42))): zl(-X + .36, n0 + L * f + .009 * (1 - i), L * l - .008 - .018 * (1 - i), 90, zag(i, 'b'))
    return xs, x1, yf


@model('auris-max', {'F': (PLE, '#C4801a'), 'N': ('drewno', '#ab8069'), 'C': ('gladki', '#2b2c2f')}, ['przod', 'skos', 'spanie', 'pojemnik', 'zaglowki', 'detal'], kadry={'przod': (0, 12, 85, .84), 'skos': (-28, 17, 65, .84), 'detal': (28, 24, 65, 2.1, (.22, .35, .55))}, funkcja='przod')
def auris():
    o = S[0]
    with Grupa(lustro=True):
        xs, x1, yf = naroznikM(1.40, 1.0, 1.0, 1.05, .30, .12, 1, lambda i, s: o == 'zaglowki' and (s == 't' and i > 0 or s == 'b' and i == 0), otw=38 if o == 'pojemnik' else 0); bokM(x1, yf - .02, 1.0, .27, .63, 1, .12, .15)
        if o == 'spanie': wysuw(xs, x1, yf, .70, .12, .40)
        for x, y in ((-1.33, -.92), (xs - .09, -.92), (1.165, .135), (1.165, .85), (-1.33, .92)): klocek((.085, .085, .12), (x, y, .06))


NV = [(-1, -1), (1, -1)]


@model('velaro-grand', {'F': (PLE, '#CBD0D2'), 'N': CZ}, ['przod', 'skosl', 'spanie', 'opuszczone', 'detal'], kadry={'przod': (0, 12, 85, .84), 'skosl': (28, 17, 65, .84), 'detal': (30, 20, 65, 2.2, (.30, .25, .5))}, funkcja='przod')
def velaro():
    o = S[0]; xs, x1, yf = naroznikM(1.40, 1.0, 1.0, 1.0, .35, .10, 1, lambda i, s: o != 'opuszczone' and (s == 't' and i > 0 or s == 'b' and i == 0), oh=.36, hs=.43, pufa=True); bokM(x1, yf - .02, 1.0, .32, .61, 1, .10, .12)
    if o == 'spanie': wysuw(xs, x1, yf, .70, .10, .40)
    for x, y, a, b in ((-1.39, -.99, -1, -1), (xs - .02, -.99, 1, -1), (xs - .02, -.53, 1, 1), (xs - .02, -.51, 1, -1), (1.24, yf + .09, 1, -1), (1.24, .89, 1, 1), (-1.39, .98, -1, 1)): nogaV(x, y, .10, a, b, a=.11)


@model('torino-max', {'F': (SZE, '#6d6f75'), 'N': CZ}, ['przod', 'skosl', 'spanie', 'opuszczone', 'detal'], melanz=.55, kadry={'przod': (0, 12, 85, .84), 'skosl': (28, 17, 65, .84), 'detal': (30, 20, 65, 2.2, (.30, .25, .5))}, funkcja='skosl')
def torino():
    o = S[0]; xs, x1, yf = naroznikM(1.35, 1.0, 1.0, 1.0, .35, .10, 1, lambda i, s: o != 'opuszczone' and (s == 't' and i > 0 or s == 'b' and i == 0), oh=.36, hs=.43, pufa=True, guz=True); bokM(x1, yf - .02, 1.0, .32, .61, 1, .10, .12)
    if o == 'spanie': wysuw(xs, x1, yf, .70, .10, .40)
    for x, y, a, b in ((-1.34, -.99, -1, -1), (xs - .02, -.99, 1, -1), (xs - .02, -.53, 1, 1), (xs - .02, -.51, 1, -1), (1.19, yf + .09, 1, -1), (1.19, .89, 1, 1), (-1.34, .98, -1, 1)): nogaV(x, y, .10, a, b, a=.11)


@model('modena-lux', {'F': (WEL, '#B3AEA4'), 'N': ('gladki', '#1b1a19')}, ['przod', 'skosl', 'opuszczone', 'detal'], kadry={'przod': (0, 13, 85, .86), 'skosl': (30, 17, 65, .86), 'detal': (32, 20, 65, 2.4, (.32, .32, .5))}, funkcja='przod')
def modena():
    X, Y, g, nog = 1.60, 1.60, 1.0, .13; x1 = X - .24; yf = Y - g; o = S[0]
    dol(-X, -X + g - .003, -Y + .02, Y - .02, nog, .28); dol(-X + g + .003, x1, yf + .02, Y - .02, nog, .28)
    sd = lambda a, b, c, d: B(a + .003, b - .003, c + .003, d - .003, .283, .45, .05, .016)
    sd(-X - .005, -X + g, -Y, -Y + .48); sd(-X + .24, -X + g, -Y + .48, yf); sd(-X + .24, -X + g, yf, Y - .24); sd(-X + g, x1, yf, Y - .24)
    B(-X, X - .02, Y - .22, Y, nog, .68, .03, .004); B(-X, -X + .20, -Y + .48, Y - .02, nog, .68, .03, .004); B(x1, X, yf - .02, Y, nog, .62, .045, .006)
    w = x1 + X - .43; n = w / 4; L = 2 * Y - .91; k = L / 4
    for i in range(4):
        up = o != 'opuszczone' and i < 2
        for px, py, wd, ob in ((-X + .43 + n * (3.5 - i), Y - .37, n - .006, 0), (-X + .36, -Y + .48 + k * (i + .5), k - .006, 90)):
            a = math.radians(ob)
            if up: oparcie(px, py, .44, wd, .36, .19, 11, .042, .025, g=SZ, obr=ob, marsz=.4); zaglowek(px - .07 * math.sin(a), py + .07 * math.cos(a), .76, wd - .002, obr=ob, up=1)
            else: oparcie(px, py, .44, wd, .47, .20, 11, .075, .025, lam=False, obr=ob, lz=[.345 - .235], rowek=.016, wl=.018, marsz=.4)
    for x, y in ((-X + .08, -Y + .10), (-X + g - .08, -Y + .10), (-X + g + .02, yf + .08), (x1 - .08, yf + .10), (X - .06, yf + .06), (X - .06, Y - .08), (-X + .08, Y - .08)): klocek((.10, .09, nog), (x, y, nog / 2))


@model('bergamo-xl', {'F': (PLE, '#45444B'), 'G': (PLE, '#e4ded2'), 'N': ('gladki', '#1b1a19')}, ['przod', 'skosl', 'spanie', 'opuszczone', 'detal'], kadry={'przod': (0, 12, 85, .84), 'skosl': (24, 17, 65, .84), 'detal': (24, 24, 65, 2.1, (.05, .5, .72))}, funkcja='przod', nic='#a8a29a')
def bergamo():
    X, Y, g, sz = 1.32, .98, 1.0, 1.0; o = S[0]; xs = -X + sz; x1 = X - .26; yf = Y - g; upp = o != 'opuszczone'
    for a, b, c in ((-X, xs - .003, -Y), (xs + .003, x1, yf + .02)): dol(a, b, c, Y - .02, .03, .165); B(a + .004, b - .004, c + .006, Y - .02, .165, .29, .012, .004, mat='G')
    wciety(pikL(-X, xs - .003, -Y - .01, Y - .24, .292, .455, 4, 7, .035, .010, .010, pola='g', nic=True), 'y', -Y + .47, -X, .06); pikL(xs + .003, x1 - .003, yf, Y - .24, .292, .455, 6, 3, .045, .010, .010, pola='g', nic=True)
    B(-X, x1 + .05, Y - .22, Y, .03, .68, .03, .004); B(-X, -X + .20, -Y + .46, Y - .02, .03, .68, .03, .004)
    for x, y in ((-X + .09, -Y + .05), (xs - .09, -Y + .05), (X - .12, yf + .05), (x1 - .2, Y - .1), (-X + .1, Y - .1)): klocek((.15, .09, .03), (x, y, .015))
    w = x1 + X - .43; n = w * .27; L = 2 * Y - .46 - .43; d = w - n
    op = lambda x, y, wd, obr, il: oparcie(x, y, .44, wd - .006, .33, .19, 11, .030, .016, lam=False, obr=obr, lx=lin(-wd / 2, wd / 2, il), lz=[.015], rowek=.014, wl=.014, nic=True)
    op(-X + .43 + n / 2, Y - .37, n, 0, 2); op(-X + .43 + n + d / 2, Y - .37, d, 0, 6); op(-X + .36, -Y + .46 + L / 2, L, 90, 5)
    def zg(x, y, wz, obr, up):
        n0 = len(PARTS); oparcie(0, 0, .72 if not up else .75, wz, .19 if not up else .26, .17 if not up else .13, 14 if not up else 7, .075 if not up else .05, .012, lam=False, lx=[-wz * .15, wz * .15], rowek=.006, wl=.008)
        p = PARTS[n0]; b = np.abs(p.V[p.q].mean(1)[:, 0]) < wz * .15; g = Part(p.V, p.q[b], mat='G'); g.uv[0] = p.uv[0][b]; p.uv[0] = p.uv[0][~b]; p.q = p.q[~b]
        for c in (p, g): c.V = rot(c.V, np.zeros(3), 'z', obr) + (x, y, 0)
    zg(-X + .43 + n / 2, Y - .31, n - .02, 0, False)
    for i in range(2): zg(-X + .43 + n + d / 2 * (i + .5), Y - .31, d / 2 - .01, 0, upp)
    zg(-X + .30, -Y + .46 + L * .28, L * .54, 90, upp); zg(-X + .30, -Y + .46 + L * .79, L * .42, 90, False)
    B(x1, X, yf - .02, Y, .03, .50, .025, .004); B(x1 - .03, X + .04, yf - .04, Y - .05, .50, .622, .059, .010)
    for y in (yf + .06, yf + .42): B(X + .01, X + .25, y, y + .33, .03, .165, .012, 0); B(X + .014, X + .246, y + .004, y + .326, .165, .27, .01, .003, mat='G'); B(X + .008, X + .252, y - .002, y + .332, .27, .37, .035, .010)
    if o == 'spanie': wysuw(xs, x1, yf, .68, .03, .42)


@model('lunaro', {'F': (PLE, '#A9B4B4'), 'J': (WEL, '#1d4a4c'), 'D': ('drewno', '#c9a57c'), 'N': CZ}, ['przod', 'skosl', 'detal'], kadry={'przod': (0, 13, 85, .86), 'skosl': (30, 17, 65, .86), 'detal': (32, 18, 65, 2.4, (.30, .3, .5))})
def lunaro():
    X, Y, g = 1.45, 1.45, .95; yf = Y - g; b = .28; zb = .13; x1 = X - b
    for a, c, d, e in ((-X + .01, X - .01, yf + .01, Y - .02), (-X + .01, -X + g - .01, -Y + .01, yf + .02)): B(a, c, d, e, zb, zb + .035, .005, 0, 'D', wr=0); dol(a + .005, c - .005, d + .005, e, zb + .036, .29)
    sd = lambda a, c, d, e: B(a + .003, c - .003, d + .003, e - .003, .293, .46, .026, .010); wb = b + .004
    m = (-X + g + x1) / 2; sd(-X + g, m, yf, Y - .24); wciety(sd(m, X, yf, Y - .24), 'y', yf + .10, X, wb); sd(-X + .24, -X + g, yf, Y - .24); ys = (-Y + b + yf) / 2; wciety(sd(-X + .24, -X + g, -Y, ys), 'x', -X + g - .10, -Y, wb, -1); sd(-X + .24, -X + g, ys, yf)
    B(-X, X, Y - .22, Y, zb + .036, .70, .03, .004); B(-X, -X + .20, -Y + .10, Y - .02, zb + .036, .70, .03, .004)
    for q in ((x1, X, yf + .105, Y - .1), (-X, -X + g - .105, -Y, -Y + b)): B(*q, zb + .036, .605, .028, .004, z=[.292], rowek=.006, w=.006)
    w = X - .06 + X - .44; n = w / 3; L = 2 * Y - .10 - .44; k = L / 3
    for i in range(3): oparcie(-X + .44 + n * (i + .5), Y - .38, .44, n - .006, .52, .20, 11, .034, .026, lam=False, lz=[-.045], rowek=.030, wl=.028); oparcie(-X + .37, -Y + .10 + k * (i + .5), .44, k - .006, .52, .20, 11, .034, .026, lam=False, obr=90, lz=[-.045], rowek=.030, wl=.028)
    for x, y, s_, r_, sd_ in ((-X + .55, -Y + .50, .44, 74, 3), (-X + .58, -Y + .74, .40, 66, 8), (-X + .64, -Y + .97, .36, 52, 5), (-X + .62, Y - .50, .46, 40, 7), (-X + .95, Y - .46, .42, 12, 2), (x1 - .22, Y - .50, .46, -24, 4), (x1 - .52, Y - .52, .40, -10, 6)): jasiek(s_, (x, y, .655), (64, 0, r_), 'J', sd_, .16)
    for x, y, a, c in ((-X + .02, -Y + .02, -1, -1), (-X + g - .02, -Y + .02, 1, -1), (-X + g + .02, yf + .03, -1, -1), (X - .02, yf + .02, 1, -1), (X - .02, Y - .03, 1, 1), (-X + .02, Y - .03, -1, 1)): nogaV(x, y, zb, a, c, a=.12)


# ---------------- łóżka 160 × 200 ----------------
def lozko(rail, nog, H, glowa, przod=None, klocki=True):
    W, L, T = 1.60, 2.0, .07; ow = W + 2 * T; o = S[0]; zr = nog + rail
    for s in (-1, 1): B(min(s * W / 2, s * ow / 2), max(s * W / 2, s * ow / 2), -L / 2, L / 2 + .02, nog, zr, .022, .005)
    c = dict(przod or {}); ram = c.pop('rama', 0); n = c.pop('n', 0)
    if ram: B(-ow / 2, ow / 2, -L / 2 - T + .02, -L / 2, nog, zr, .022, .004); B(-ow / 2 + .014, ow / 2 - .014, -L / 2 - T - .004, -L / 2 - .02, nog + .012, zr - .022, .012, .010, x=lin(-ow / 2 + .014, ow / 2 - .014, n), rowek=.026, w=.014, pola='p')
    else: B(-ow / 2, ow / 2, -L / 2 - T, -L / 2, nog, zr, .022, .008, x=lin(-ow / 2, ow / 2, n) if n else [], rowek=c.get('rowek', .022), pola='p', w=.012)
    glowa(ow, L / 2, H)
    for sx in (-1, 1):
        for y in (-L / 2 - T + .038 if klocki else -L / 2 + .02, L / 2 - .06): klocek((.20 if klocki else .13, .06, nog), (sx * (ow / 2 - .112), y, nog / 2))
    if o == 'pojemnik': stelaz(W, L, zr, nog)
    else: posciel(zr)


POSCIEL = {}


def posciel(zr):
    """Materac, poduszki, kołdra i narzuta – raz policzona symulacja tkaniny (posciel.npz), wspólna dla łóżek 160 × 200."""
    import os
    if not POSCIEL: POSCIEL.update(np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'posciel.npz')))
    lekka = K['res'] > 1; nazwy = {k.rsplit('.', 1)[0] for k in POSCIEL}
    for k in sorted(n for n in nazwy if n[0] != '~'):
        n = '~' + k if lekka and '~' + k in nazwy else k; Part(POSCIEL[n + '.V'] + (0, 0, zr), POSCIEL[n + '.q'], POSCIEL[n + '.t'], mat=k.split('_')[0]).wygladz = not lekka


def stelaz(W, L, zr, nog):
    piv = ((0, L / 2 - .05, zr - .06), 'x', -30); skrzynia(-W / 2, W / 2, -L / 2, L / 2 - .02, nog + .02, zr - .05); klocek((.016, L - .02, zr - nog - .08), (0, 0, (nog + zr) / 2), 'W')
    with Grupa(nachyl=piv):
        z = zr - .035
        for x in (-W / 2 + .03, 0, W / 2 - .03): klocek((.035, L - .06, .035), (x, 0, z), 'M')
        for y in (-L / 2 + .05, L / 2 - .05): klocek((W - .04, .035, .035), (0, y, z), 'M')
        for i in range(15):
            y = -L / 2 + .13 + i * (L - .28) / 14
            for s in (-1, 1): p = klocek((W / 2 - .07, .055, .010), (s * W / 4, y, z + .03), 'D'); p.map(lambda V, s=s: V + np.stack([0 * V[:, 0], 0 * V[:, 0], .022 * np.cos((V[:, 0] - s * W / 4) / (W / 2 - .07) * math.pi)], 1))
    for s in (-1, 1): a = np.array((s * (W / 2 - .06), L / 2 - .62, zr - .16)); b = np.array((s * (W / 2 - .06), L / 2 - .80, zr + .36)); rura([a, a + (b - a) * .55], .013, 'M'); rura([a, b], .007, 'M')


def glowa(n, wiersze=1, rama=0., t=.10, rowek=.052):
    def f(ow, y, H):
        if rama:
            B(-ow / 2, ow / 2, y, y + t, .02, H, .025, .005); g = [(-ow / 2 + rama, ow / 2 - rama, .30, H - rama)]; a, b, c, d = g[0]
            B(a, b, y - .012, y + .03, c, d, .009, .010, x=lin(a, b, n), rowek=.030, w=.016, pola='p', dno=0); lamowka((b - a, .042, d - c), ((a + b) / 2, y + .009, (c + d) / 2), .01, 'y', -1, .004)
        else: B(-ow / 2, ow / 2, y, y + t, .02, H, .030, .012, x=lin(-ow / 2, ow / 2, n), z=[H - (H - .30) / wiersze * i for i in range(1, wiersze)] if wiersze > 1 else [], rowek=rowek, w=.020, pola='p', boki=(1, 1, .1))
    return f


POS = {'P': ('len', '#e6e1d8'), 'S': ('len', '#ecebe8')}


def loz(name, kol, uj, jas, narz, noga='#3a332e', **k): return model(name, {'F': kol, 'J': kol if jas is None else jas, 'O': narz, 'N': ('drewno', noga), 'D': ('drewno', '#cfae7e'), 'W': ('gladki', '#b8ab95'), **POS}, uj, kadry={'przod': (0, 11, 85, .80), 'skos': (36, 17, 65, .82), 'pojemnik': (36, 17, 65, .84), 'detal': (30, 16, 65, 2.0, (.12, .75, .70))}, **k)


@loz('savona', (WEL, '#ada291'), ['przod', 'skos', 'pojemnik', 'detal'], None, (PLE, '#cfc6b6'))
def savona(): lozko(.36, .05, 1.08, glowa(7, 1, .09))


@loz('ravenna', (PLE, '#54504f'), ['przod', 'skos', 'detal'], None, (PLE, '#b9b0a4'))
def ravenna(): lozko(.36, .05, 1.08, glowa(8, 1, .09), {'n': 8})


@loz('quadro', (WEL, '#191d30'), ['przod', 'skos', 'detal'], None, (PLE, '#b8b4ae'), ekspozycja=-.25)
def quadro(): lozko(.36, .05, 1.10, glowa(4, 2), {'n': 4, 'rowek': .006})


@loz('cremona', (WEL, '#a08a7d'), ['przod', 'skos', 'detal'], None, (PLE, '#d3c9bf'), '#b98d62')
def cremona(): lozko(.36, .05, 1.12, glowa(7))


@loz('luna', (WEL, '#1a3a5e'), ['przod', 'skos', 'detal'], None, (PLE, '#c2bcb2'))
def luna(): lozko(.36, .03, 1.10, glowa(6), {'n': 6, 'rama': 1}, False)


# ---------------- fotele ----------------
def deska(P, x0, x1, mat='D'): return bryla(P, x0, x1, mat, 'x')


@model('varsovia', {'F': (WEL, '#3c7c8c'), 'D': ('drewno', '#8c5a35'), 'M': ('metal', '#b9bcc0')}, ['przod', 'skos', 'tyl', 'detal'], kadry={'przod': (0, 10, 85, .78), 'skos': (36, 14, 65, .78), 'tyl': (142, 14, 65, .78), 'detal': (40, 22, 65, 1.7, (.1, .35, .6))})
def varsovia():
    with Grupa(0, 0, 0, nachyl=((0, .10, .36), 'x', -7)): B(-.275, .275, -.34, .24, .30, .42, .025, .010, lam=[('z', 1)], g=.0032)
    with Grupa(0, .16, .30, nachyl=((0, 0, 0), 'x', -20)): B(-.27, .27, 0, .115, -.02, .66, .028, .010, lam=[('y', -1), ('y', 1)], g=.0032)
    for s in (-1, 1):
        a, b = (s * .285, s * .318) if s > 0 else (s * .318, s * .285)
        deska([(-.37, 0), (-.325, 0), (-.205, .60), (-.275, .60)], a, b); deska([(.30, 0), (.345, 0), (.06, .60), (-.01, .60)], a, b)
        p = soft((.062, .60, .028), (s * .315, -.10, .612), .008, 0, .08, 'D', wr=0)
        def f(V):
            V = V.copy(); k = (V[:, 1] + .40) / .60; V[:, 0] = s * .315 + (V[:, 0] - s * .315) * (1.15 - .45 * k); V[:, 2] -= .022 * np.clip(.35 - k, 0, 1) * 0; return V
        p.map(f)
        for y, z in ((-.285, .33), (.165, .355)): rura([(s * .315, y, z), (s * .326, y, z)], .011, 'M')


@model('contessa', {'F': (WEL, '#bd8f83'), 'N': ('metal', '#b59243'), 'K': ('metal', '#dfe3e8')}, ['przod', 'skos', 'detal'], kadry={'przod': (0, 9, 85, .82), 'skos': (34, 12, 65, .82), 'detal': (20, 16, 65, 1.9, (.02, .4, .66))})
def contessa():
    # korpus zwężany ku dołowi i poduszka w kształcie litery T z zaokrąglonym przodem
    k = B(-.35, .35, -.40, .34, .19, .345, .06, .006, dno=.4); k.map(lambda V: np.stack([V[:, 0] * (1 - .12 * (1 - np.clip((V[:, 2] - .19) / .155, 0, 1))), V[:, 1] + .05 * (np.abs(V[:, 0]) / .35) ** 3 * np.clip(-V[:, 1] / .4, 0, 1) + .05 * (1 - np.clip((V[:, 2] - .19) / .155, 0, 1)) * np.clip(-V[:, 1] / .4, 0, 1), V[:, 2]], 1))
    n0 = len(PARTS); B(-.35, .35, -.43, .20, .345, .49, .055, .020, lam=[('z', 1), ('z', -1)], g=.005)
    for q in PARTS[n0:]: q.map(lambda V: np.stack([V[:, 0] * (1 - .23 * np.clip((V[:, 1] + .29) / .06, 0, 1)), V[:, 1] + .07 * (np.abs(V[:, 0]) / .35) ** 3 * np.clip(-V[:, 1] / .43, 0, 1), V[:, 2]], 1))
    pts = [(x, z) for r_, z in enumerate((.02, .15, .28)) for x in ((-.17, 0, .17) if r_ % 2 == 0 else (-.085, .085))]
    fa = [(a, b, c, d, .018) for a, b in pts for c, d in pts if 0 < d - b < .2 and abs(abs(a - c) - .085) < .01] + [(x, .28, x, .40, .008) for x in (-.17, 0, .17)] + [(x, .02, x, -.2, .008) for x in (-.17, 0, .17)]
    with Grupa(0, .17, .42, nachyl=((0, .1, 0), 'x', -10)):
        soft((.60, .15, .72), (0, .085, .36), .05, .018, mat='F', guziki=[(x, z, .036) for x, z in pts], faldy=fa, pola='p', marsz=.35, dno=0)
        for x, z in pts: guzik(x, .022, .36 + z, .010, 'K')
        for s in (-1, 1):
            p = soft((.085, .34, .76), (s * .315, -.01, .37), .040, .010, .022, 'F', dno=0, marsz=.4)
            def ucho(V, s=s):
                V = V.copy(); k = np.clip((V[:, 2] + .01) / .76, 0, 1); fr = np.clip((.16 - V[:, 1]) / .34, 0, 1)
                gl = np.interp(k, [0, .12, .30, .55, .78, .90, .97, 1], [.40, .42, .62, .90, 1, .92, .70, .45]); fr2 = fr * gl; V[:, 1] = .16 - fr2 * .34
                V[:, 0] += s * (.075 * fr2 ** 2.2 * np.clip(k * 1.6, 0, 1) + .012 * k); V[:, 2] += .030 * fr2 * np.clip((k - .6) / .4, 0, 1); return V
            p.map(ucho)
    # poduszka lędźwiowa
    with Grupa(0, .02, .478, nachyl=((0, .1, 0), 'x', -12)):
        soft((.51, .12, .22), (0, .05, .11), .035, .024, mat='F', guziki=[(-.09, .0, .034), (.09, 0, .034)], faldy=[(-.09, 0, .09, 0, .008)], pola='p', marsz=.5, dno=0); lamowka((.51, .12, .22), (0, .05, .11), .035, 'y', -1, .0042)
        for x in (-.09, .09): guzik(x, -.006, .11, .010, 'K')
    # podłokietniki: smukły bok z wąskim panelem z przodu i wałkiem wywiniętym na zewnątrz
    for s in (-1, 1):
        B(min(s * .272, s * .345), max(s * .272, s * .345), -.268, .30, .20, .62, .014, .006); O = [(s * .283, .36), (s * .283, .60)] + [(s * (.318 - .035 * math.cos(t) + .012 * t), .60 + .045 * math.sin(t)) for t in np.linspace(.2, 2.6, 12)] + [(s * .338, .56), (s * .334, .36)]
        bryla(O, -.284, -.215, 'F'); rura([(x, -.284, z) for x, z in O], .0042, 'F')
        prof = [(0, .0), (.036, -.001), (.048, .004), (.058, .016), (.062, .04)] + [(.062, z) for z in np.linspace(.1, .50, 6)] + [(.05, .54), (0, .55)]
        obrot(prof, (0, 0, 0), 'F', None, lambda b, r, z: r * (1 + .03 * math.sin(b * 16) * math.exp(-(z / .05) ** 2))); PARTS[-1].V = rot(PARTS[-1].V, np.zeros(3), 'x', -90) + (s * .362, -.272, .605)
    stozki([(s * .27, y) for s in (-1, 1) for y in (-.30, .27)], .19, 'N', .019, .010, .012)


@model('comodo', {'F': (WEL, '#707783'), 'N': OLCHA, 'M': ('metal', '#1b1c1e')}, ['przod', 'skos', 'relaks', 'detal'], kadry={'przod': (0, 10, 85, .82), 'skos': (34, 14, 65, .82), 'relaks': (-34, 14, 65, .84), 'detal': (30, 22, 65, 1.9, (.1, .3, .5))})
def comodo():
    o = S[0]
    for s in (-1, 1): B(min(s * .305, s * .52), max(s * .305, s * .52), -.45, .44, .07, .66, .090, .012, y=[0], pola='gb', rowek=.016, w=.012)
    dol(-.30, .30, -.40, .40, .10, .29); pikL(-.303, .303, -.43, .22, .292, .49, 2, 2, .075, .046, .026)
    B(-.30, .30, .26, .44, .10, .78, .04, .006); oparcie(0, .06, .46, .60, .54 if o == 'std' else .40, .23, 12, .10 if o == 'std' else .07, .035, lam=False, lx=[0], rowek=.024, marsz=.5)
    if o == 'relaks':
        oparcie(0, .17, .83, .58, .30, .14, 18, .055, .02, lam=False, lx=[0], rowek=.014)
        with Grupa(0, -.80, .36, nachyl=((0, 0, 0), 'x', 24)): B(-.29, .29, -.19, .17, -.05, .055, .03, .010)
        for s in (-1, 1): rura([(s * .2, -.36, .24), (s * .2, -.56, .32), (s * .2, -.74, .28)], .011, 'M'); rura([(s * .2, -.40, .32), (s * .2, -.56, .22), (s * .2, -.80, .32)], .011, 'M')
    stozki([(s * .42, y) for s in (-1, 1) for y in (-.33, .34)], .08, 'N', .024, .018, 0)


# ---------------- krzesła ----------------
def kubelek(profil, szer, t, nx, nz, wklesl, mat='F', rowek=.016, guz=(), fal=(), r=.024, zawin=None):
    """Tapicerowana skorupa: płyta wygięta wzdłuż krzywej (y, z), o szerokości zależnej od miejsca na krzywej."""
    P = np.array(profil, float); d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); L = d[-1]; u = np.linspace(0, 1, 201)
    from numpy import interp
    for _ in range(1): cy, cz = (np.convolve(np.pad(interp(u * L, d, P[:, i]), 14, mode='reflect', reflect_type='odd'), np.ones(29) / 29, 'valid') for i in (0, 1))
    ty, tz = np.gradient(cy), np.gradient(cz); n_ = np.hypot(ty, tz); ty, tz = ty / n_, tz / n_; W0 = max(w for _, w in szer)
    p = soft((W0, t, L), (0, 0, 0), r, .010, .02, mat, x=[q * W0 for q in nx] if isinstance(nx, (list, tuple)) else lin(-W0 / 2, W0 / 2, nx) if nx else [], z=lin(-L / 2, L / 2, nz) if nz else [], rowek=rowek, pola='p', guziki=guz, faldy=fal, wr=.0006, marsz=0, dno=0)
    def f(V):
        k = np.clip(V[:, 2] / L + .5, 0, 1); w = interp(k, [a for a, _ in szer], [b for _, b in szer]) / W0; x = V[:, 0] * w; q = (np.abs(V[:, 0]) / (W0 / 2)); c = interp(k, [a for a, _ in wklesl], [b for _, b in wklesl]) * q ** 2.2
        o = V[:, 1] - c; Y, Z = interp(k, u, cy), interp(k, u, cz); a, b = interp(k, u, ty), interp(k, u, tz); e = V[:, 2] - np.clip(V[:, 2], -L / 2, L / 2)
        r_ = np.stack([x, Y + b * o + a * e, Z - a * o + b * e], 1); return zawin(r_, k, q) if zawin else r_
    p.map(f); return p


def noga4(x, y, h, dx, dy, a=.040, b=.024, mat='N', z=None):
    """Kwadratowa noga zwężana ku dołowi."""
    z = z or h; V = [(x + i * a / 2, y + j * a / 2, z) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))] + [(x + dx + i * b / 2, y + dy + j * b / 2, z - h) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    return Part(V, [(0, 1, 2, 3), (7, 6, 5, 4)] + [((i + 1) % 4, i, i + 4, (i + 1) % 4 + 4) for i in range(4)], mat=mat, smooth=False)


KR = {'przod': (0, 9, 85, .80), 'skos': (34, 14, 65, .80), 'tyl': (146, 14, 65, .80)}


@model('trapani', {'F': (WEL, '#1d6557'), 'N': ('drewno', '#241a15')}, ['przod', 'skos', 'tyl', 'detal'], kolory={'rozowy': {'F': (WEL, '#c9756f')}}, kadry={**KR, 'detal': (28, 26, 65, 1.6, (.02, .5, .72))})
def trapani():
    kubelek([(-.245, .425), (-.235, .455), (-.18, .468), (-.02, .452), (.10, .446), (.165, .475), (.20, .56), (.225, .68), (.262, .86)], [(0, .30), (.03, .385), (.07, .44), (.13, .475), (.28, .49), (.42, .44), (.52, .405), (.62, .40), (.85, .43), (.96, .44), (1, .42)], .055, (-.29, -.10, .10, .29), 9, [(0, 0), (.15, .025), (.40, .06), (.55, .06), (.9, .035), (1, .03)], rowek=.020,
            zawin=lambda V, k, q: V + np.stack([0 * k, 0 * k, .035 * np.clip((k - .93) / .07, 0, 1) * (q ** 2 - .3)], 1))
    klocek((.26, .26, .03), (0, -.01, .405))
    for sx in (-1, 1):
        for y, dy in ((-.11, -.13), (.10, .14)): noga4(sx * .12, y, .405, sx * .115, dy, .046, .026)


@model('conca', {'F': (WEL, '#78787B'), 'N': ('drewno', '#cda97d')}, ['przod', 'skos', 'tyl', 'detal'], kadry={**KR, 'detal': (30, 22, 65, 1.7, (0, .5, .72))})
def conca():
    p = B(-.25, .25, -.27, .22, .385, .485, .035, .016)
    def zw(V): V = V.copy(); V[:, 0] *= 1 - .12 * np.clip((V[:, 1] + .0) / .22, 0, 1); r = np.clip((np.abs(V[:, 0]) - .15) / .10, 0, 1); V[:, 1] += .035 * r ** 2 * np.clip(-V[:, 1] / .27, 0, 1); return V
    p.map(zw)
    # obejmujące oparcie: boki wychodzą do przodu zaokrąglonym skrzydłem i cofają się przy siedzisku
    L = 1.02; h = .46; q = soft((L, .055, h), (0, 0, h / 2), .026, .006, .018, 'F', pola='', wr=.0005, dno=0, marsz=0); R = .255; lamowka((L, .055, h), (0, 0, h / 2), .026, 'y', -1, SZ)
    def f(V):
        s = V[:, 0] / (L / 2); k = np.clip(V[:, 2] / h, 0, 1); am = .98 + .92 * np.sqrt(np.clip(1 - ((k - .46) / .56) ** 2, 0, 1)); a = s * am; opad = .13 * np.clip(np.abs(a) / 1.9, 0, 1) ** 1.6; z = k * h * (1 - opad); r = R + V[:, 1] + .095 * k + .012 * np.sin(np.pi * k)
        return np.stack([r * np.sin(a) * 1.0, .02 + r * np.cos(a) * .95, .385 + z], 1)
    PARTS[-1].map(f)
    q.map(f)
    for sx in (-1, 1):
        for y, dy in ((-.19, -.03), (.16, .06)): noga(sx * .17, y, .39, .020, .011, sx * .035, dy, 'N')


@model('regina', {'F': (WEL, '#13295e'), 'N': ('gladki', '#e9e9ea')}, ['przod', 'skos', 'tyl', 'detal'], kadry={**KR, 'detal': (28, 20, 65, 1.6, (.02, .5, .76))}, ekspozycja=-.3)
def regina():
    p = B(-.235, .235, -.27, .20, .38, .50, .05, .018)
    def zw(V): V = V.copy(); V[:, 0] *= 1 - .10 * np.clip(V[:, 1] / .2, 0, 1); r = np.clip((np.abs(V[:, 0]) - .12) / .115, 0, 1); V[:, 1] += .07 * r ** 2.2 * np.clip(-V[:, 1] / .27, 0, 1); return V
    p.map(zw); px, pz = .15, .17; f_ = []
    for a in range(-3, 4):
        for b in range(-3, 4):
            x, z = a * px / 2, b * pz / 2
            if (a + b) % 2 == 0 and abs(x) < .16 and -.16 < z < .22:
                for s in (-1, 1):
                    if abs(x + s * px / 2) < .19: f_.append((x, z, x + s * px / 2, z + pz / 2, .020))
    guz = [(a * px / 2, b * pz / 2, .024) for a in range(-3, 4) for b in range(-2, 4) if (a + b) % 2 == 0 and abs(a * px / 2) < .16]
    kubelek([(.12, .40), (.155, .50), (.18, .62), (.205, .76), (.235, .90)], [(0, .50), (.2, .475), (.5, .445), (.78, .43), (.88, .415), (.94, .385), (.98, .33), (1, .27)], .065, 0, 0, [(0, .17), (.25, .13), (.55, .08), (1, .03)], guz=guz, fal=f_, r=.030)
    for sx in (-1, 1):
        for y, dy in ((-.19, -.02), (.13, .07)): noga(sx * .16, y, .39, .021, .012, sx * .03, dy, 'N')


@model('mezza', {'F': ('print', '#16234a'), 'N': ('drewno', '#c6a47a'), 'D': ('drewno', '#c6a47a')}, ['przod', 'skos', 'tyl', 'detal'], kadry={**KR, 'detal': (24, 16, 65, 1.7, (.02, .6, .80))})
def mezza():
    p = B(-.225, .225, -.22, .20, .435, .475, .018, .012)
    def zw(V): V = V.copy(); V[:, 0] *= 1.02 - .14 * np.clip((V[:, 1] + .22) / .42, 0, 1); q = np.clip((np.abs(V[:, 0]) - .10) / .13, 0, 1); V[:, 1] += .05 * q ** 2 * np.clip(-V[:, 1] / .22, 0, 1) - .03 * q ** 2 * np.clip(V[:, 1] / .2, 0, 1); V[:, 2] += .012 * q ** 2; return V
    p.map(zw)
    q = soft((.44, .032, .17), (0, 0, 0), .014, .010, .018, 'F', pola='', wr=.0005)
    def f(V): s = V[:, 0] / .22; k = V[:, 2] / .17 + .5; g = .055 * s ** 2; d = -.085 * (1 - np.abs(s) ** 2.2); z = d + k * (g + .03 - d); return np.stack([V[:, 0], .222 + V[:, 1] - .055 * s ** 2 + .10 * (z + .05), .765 + z], 1)
    q.map(f)
    for s in (-1, 1): noga4(s * .165, -.165, .43, s * .012, -.012, .042, .030, 'N')
    for s in (-1, 1):
        P = [(.235, 0), (.27, 0), (.205, .43), (.235, .80), (.208, .80), (.165, .44)]; p = bryla(P, s * .150 - .016, s * .150 + .016, 'N', 'x'); p.map(lambda V, s=s: V + np.stack([s * .035 * np.clip((V[:, 2] - .44) / .36, 0, 1), 0 * V[:, 0], 0 * V[:, 0]], 1))
    B(-.17, .17, -.18, -.155, .375, .435, .004, 0, 'D', wr=0); B(-.15, .15, .175, .20, .375, .435, .004, 0, 'D', wr=0)
    for s in (-1, 1): B(s * .155 - .012, s * .155 + .012, -.16, .18, .375, .435, .004, 0, 'D', wr=0)
