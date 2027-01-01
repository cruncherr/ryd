"""Modele 3D do sklepu: python eksport.py [model…] → public/modele/*.glb i src/lib/models3d/list.json"""
import json
import os
import sys
import time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from silnik import *
import modele

REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); OUT = os.path.join(REPO, 'public', 'modele'); LISTA = os.path.join(REPO, 'src', 'lib', 'models3d', 'list.json')
K.update(res=2.3, luk=2)
RODZAJ = {'metal': (.35, .42), 'gladki': (0, .75), 'drewno': (0, .5)}
DOM = {'H': ('metal', '#a9abad'), 'W': ('gladki', '#8d8a84'), 'N': ('metal', '#17181a'), 'M': ('metal', '#26272a')}
STANY = {'spanie': 'Do spania', 'pojemnik': 'Pojemnik', 'zaglowki': 'Zagłówki wyżej', 'opuszczone': 'Zagłówki niżej', 'relaks': 'Z podnóżkiem', 'otwarte': 'Pojemnik'}
KOLEJNOSC = ['zaglowki', 'opuszczone', 'relaks', 'spanie', 'pojemnik', 'otwarte']
SLUG = {'azzurra': 'wersalka-azzurra', 'rosalia': 'tapczan-rosalia', 'marco': 'naroznik-marco-xl', 'fiorella': 'naroznik-fiorella-u', 'modulo': 'naroznik-modulo-soft', 'luna': 'lozko-luna-160x200', 'varsovia': 'fotel-varsovia', 'contessa': 'fotel-contessa', 'comodo': 'fotel-comodo'}
GRUPA = {**{m: 'sofa' for m in 'retro bianca verde perla solara marina smeralda cubo azzurra rosalia'.split()}, **{m: 'lozko' for m in 'savona ravenna quadro cremona luna'.split()}, **{m: 'krzeslo' for m in 'trapani conca regina mezza'.split()}, **{m: 'fotel' for m in 'varsovia contessa comodo'.split()}}
lin = lambda h: tuple(((c / 255 + .055) / 1.055) ** 2.4 if c / 255 > .04045 else c / 255 / 12.92 for c in (int(h[i:i + 2], 16) for i in (1, 3, 5)))


def strefy(g, lo, hi):
    """Przedziały, które się rozciągają, gdy zmienia się wymiar; reszta (boki, oparcie, nogi) zachowuje kształt."""
    if g == 'sofa': return [[lo[0] + .34, hi[0] - .34], [lo[1] + .12, hi[1] - .45], [.16, hi[2]]]
    if g == 'naroznik': return [[lo[0] + .5, hi[0] - .5], [lo[1] + .3, hi[1] - .5], [.16, hi[2]]]
    if g == 'lozko': return [[lo[0] + .10, hi[0] - .10], [-.55, .15], [.96, hi[2] - .02]]
    return [[lo[0], hi[0]], [lo[1], hi[1]], [lo[2], hi[2]]]


lista = json.load(open(LISTA)) if os.path.exists(LISTA) and len(sys.argv) > 1 else {}
os.makedirs(OUT, exist_ok=True); os.makedirs(os.path.dirname(LISTA), exist_ok=True); razem = 0
for m in sys.argv[1:] or modele.M:
    fn, mats, ujecia, opt = modele.M[m]; mats = {**DOM, **mats}; g = GRUPA.get(m, 'naroznik'); slug = SLUG.get(m) or f"{ {'sofa': 'sofa', 'naroznik': 'naroznik', 'lozko': 'lozko', 'krzeslo': 'krzeslo'}[g]}-{m}"; stany = []; t0 = time.time()
    for st in ['std'] + sorted((u for u in ujecia if u in STANY), key=KOLEJNOSC.index):
        modele.S[0] = st; PARTS.clear(); fn(); uzyte = {p.mat for p in PARTS}
        if st == 'std': A = np.concatenate([p.V for p in PARTS]); lo, hi = A.min(0), A.max(0); wszystkie = set()
        wszystkie |= uzyte; plik = m if st == 'std' else f'{m}-{st}'
        tr, n = zapisz_glb(os.path.join(OUT, f'{plik}.glb'), PARTS, {k: (lin(mats[k][1]), *RODZAJ.get(mats[k][0], (0, .9))) for k in uzyte}, {'model': m, 'stan': st})
        razem += n; stany.append({'file': plik, 'label': STANY.get(st, 'Zagłówki wyżej' if 'opuszczone' in ujecia else 'Zagłówki niżej' if 'zaglowki' in ujecia else 'Na co dzień')})
        print(f'{plik:22s} {tr:7d} trójkątów {n // 1024:5d} kB', flush=True)
    wym = opt.get('gabaryt') or [float(x) for x in hi - lo]
    lista[slug] = {'group': g, 'azimuth': next((k[0] for u, k in opt.get('kadry', {}).items() if u in ('skos', 'skosl')), 30), 'states': stany, 'size': [round(x * 100) for x in wym], 'box': [[round(float(x), 3) for x in lo], [round(float(x), 3) for x in hi]], 'stretch': [[round(float(x), 3) for x in p] for p in strefy(g, lo, hi)],
                   'materials': {k: {'kind': mats[k][0], 'color': mats[k][1]} for k in sorted(wszystkie)}}
json.dump(dict(sorted(lista.items())), open(LISTA, 'w'), ensure_ascii=False, indent=1); print('RAZEM', razem // 1024, 'kB')
