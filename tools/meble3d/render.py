"""Zdjęcia produktowe z modeli: python render.py <model>[:kolor] <ujęcie,…> <szerokość px> <próbki> <katalog>
Potrzebuje modułu bpy oraz próbek tkanin (PROBKI – katalog z plikami <tkanina>-probka.png)."""
import os
import sys
import time
import bpy
from mathutils import Vector
sys.path.insert(0, os.path.dirname(__file__))
from silnik import *
import modele
K['res'] = float(os.environ.get('SIATKA', .55))

PROBKI = os.environ.get('PROBKI', '')
name, shots, RX, SPP, OUT = sys.argv[1], sys.argv[2].split(','), int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
model, _, kolor = name.partition(':')
fn, mats, ujecia, opt = modele.M[model]
if kolor: mats = {**mats, **opt['kolory'][kolor]}
if shots == ['wszystkie']: shots = ujecia
WZOR = {'velvet': ('magic-velvet-2225', .12), 'boucle': ('balooboucle-2074', .075), 'weave': ('hygge-2535', .09), 'chenille': ('rugia-218-17', .11), 'cord': ('magic-velvet-2225', .12), 'print': ('magic-velvet-2225', .12), 'len': ('hygge-2535', .06)}
lin = lambda h: tuple(((c / 255 + .055) / 1.055) ** 2.4 if c / 255 > .04045 else c / 255 / 12.92 for c in (int(h[i:i + 2], 16) for i in (1, 3, 5)))


def material(nazwa, rodzaj, hexc):
    m = bpy.data.materials.new(nazwa); m.use_nodes = True; nt = m.node_tree; n, l = nt.nodes, nt.links; p = n['Principled BSDF']; c = lin(hexc)
    if rodzaj in ('velvet', 'cord', 'print'): lum = .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; nas = opt.get('nasycenie', .84); c = tuple(max(0, lum + (x - lum) * nas) for x in c)
    N = lambda t, **k: (lambda x: [x.inputs[a].__setattr__('default_value', v) for a, v in k.items()] and x or x)(n.new('ShaderNode' + t))
    geo = N('NewGeometry')
    if rodzaj == 'metal': p.inputs['Base Color'].default_value = (*c, 1); p.inputs['Metallic'].default_value = .35; p.inputs['Roughness'].default_value = .42; return m
    if rodzaj == 'gladki': p.inputs['Base Color'].default_value = (*c, 1); p.inputs['Roughness'].default_value = .75; return m
    if rodzaj == 'drewno':
        mp = N('Mapping', Scale=(14, 14, 1.4) if nazwa != 'D' else (1.4, 14, 14)); l.new(geo.outputs['Position'], mp.inputs[0]); ns = N('TexNoise', Scale=2.2, Detail=8, Roughness=.62, Distortion=.6); l.new(mp.outputs[0], ns.inputs['Vector'])
        r = N('ValToRGB'); r.color_ramp.elements[0].position = .3; r.color_ramp.elements[1].position = .7; r.color_ramp.elements[0].color = (*[x * .72 for x in c], 1); r.color_ramp.elements[1].color = (*[x * 1.12 for x in c], 1)
        l.new(ns.outputs[0], r.inputs[0]); l.new(r.outputs[0], p.inputs['Base Color']); p.inputs['Roughness'].default_value = .46; p.inputs['Specular IOR Level'].default_value = .35; return m
    tex, tile = WZOR[rodzaj]; uv = N('UVMap'); mp = N('Mapping', Scale=(1 / tile,) * 3); im = n.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(f'{PROBKI}/{tex}-probka.png', check_existing=True); im.extension = 'MIRROR'
    l.new(uv.outputs[0], mp.inputs[0]); l.new(mp.outputs[0], im.inputs[0]); bw = N('RGBToBW'); l.new(im.outputs[0], bw.inputs[0])
    px = np.array(im.image.pixels[:]).reshape(-1, 4)[:, :3]; px = np.where(px > .04045, ((px + .055) / 1.055) ** 2.4, px / 12.92); sr = float((px @ (.2126, .7152, .0722)).mean())
    # jasność nitki: próbka daje fakturę, kolor pochodzi z mebla
    dz = N('Math'); dz.operation = 'DIVIDE'; l.new(bw.outputs[0], dz.inputs[0]); dz.inputs[1].default_value = sr
    st = {'velvet': .35, 'boucle': .45, 'weave': .8, 'chenille': .8, 'cord': .2, 'print': .3, 'len': .06}[rodzaj]; mx = N('MapRange', **{'From Min': 0, 'From Max': 2, 'To Min': 1 - st, 'To Max': 1 + st}); l.new(dz.outputs[0], mx.inputs[0])
    ns = N('TexNoise', Scale=3.6, Detail=5, Roughness=.6, Distortion=1.3); l.new(geo.outputs['Position'], ns.inputs['Vector']); a = {'velvet': .13, 'chenille': .16, 'cord': .14}.get(rodzaj, .06); mr = N('MapRange', **{'From Min': .3, 'From Max': .7, 'To Min': 1 - a, 'To Max': 1 + a * .5}); l.new(ns.outputs[0], mr.inputs[0])
    mu = N('Math'); mu.operation = 'MULTIPLY'; l.new(mx.outputs[0], mu.inputs[0]); l.new(mr.outputs[0], mu.inputs[1]); wart = mu.outputs[0]
    bp = N('Bump'); h = bw.outputs[0]; bp.inputs['Strength'].default_value = {'velvet': .12, 'boucle': .85, 'weave': .6, 'chenille': .5, 'cord': .9, 'print': .1, 'len': .15}[rodzaj]; bp.inputs['Distance'].default_value = {'velvet': .001, 'boucle': .006, 'weave': .0015, 'chenille': .0018, 'cord': .006, 'print': .001, 'len': .0006}[rodzaj]
    def mnoz(x):
        k = N('Math'); k.operation = 'MULTIPLY'; l.new(wart, k.inputs[0]); l.new(x, k.inputs[1]); return k.outputs[0]
    if rodzaj == 'boucle':
        vo = N('TexVoronoi', Scale=118); vo.feature = 'SMOOTH_F1'; vo.inputs['Smoothness'].default_value = .9; wn = N('TexNoise', Scale=48, Detail=2); l.new(geo.outputs['Position'], wn.inputs['Vector']); ad = n.new('ShaderNodeMixRGB'); ad.blend_type = 'ADD'; ad.inputs[0].default_value = .007; l.new(geo.outputs['Position'], ad.inputs[1]); l.new(wn.outputs[1], ad.inputs[2]); l.new(ad.outputs[0], vo.inputs['Vector'])
        iv = N('Math'); iv.operation = 'SUBTRACT'; iv.inputs[0].default_value = 1; l.new(vo.outputs['Distance'], iv.inputs[1]); h = iv.outputs[0]; dk = N('MapRange', **{'From Min': .35, 'From Max': .85, 'To Min': .80, 'To Max': 1.05}); l.new(h, dk.inputs[0]); wart = mnoz(dk.outputs[0])
    if rodzaj == 'cord':
        sx = N('SeparateXYZ'); l.new(uv.outputs[0], sx.inputs[0]); si = N('Math'); si.operation = 'MULTIPLY'; l.new(sx.outputs[0], si.inputs[0]); si.inputs[1].default_value = 6.2832 / .0135; sn = N('Math'); sn.operation = 'SINE'; l.new(si.outputs[0], sn.inputs[0])
        rb = N('MapRange', **{'From Min': -1, 'From Max': .5, 'To Min': 0, 'To Max': 1}); rb.interpolation_type = 'SMOOTHSTEP'; l.new(sn.outputs[0], rb.inputs[0]); h = rb.outputs[0]; dk = N('MapRange', **{'To Min': .34, 'To Max': 1.14}); l.new(h, dk.inputs[0]); wart = mnoz(dk.outputs[0])
    kol = N('VectorMath'); kol.operation = 'SCALE'; kol.inputs[0].default_value = [x * opt.get('jasnosc', .70) for x in c]; l.new(wart, kol.inputs['Scale']); out = kol.outputs[0]
    if rodzaj == 'chenille' and opt.get('melanz'):
        nn = N('TexNoise', Scale=60, Detail=9, Roughness=.82); mp2 = N('Mapping', Scale=(1, 1, .5)); l.new(geo.outputs['Position'], mp2.inputs[0]); l.new(mp2.outputs[0], nn.inputs['Vector']); r = N('MapRange', **{'From Min': .44, 'From Max': .60, 'To Min': 1 - .5 * float(opt['melanz']), 'To Max': 1 + 1.9 * float(opt['melanz'])}); l.new(nn.outputs[0], r.inputs[0]); k2 = N('VectorMath'); k2.operation = 'SCALE'; l.new(out, k2.inputs[0]); l.new(r.outputs[0], k2.inputs['Scale']); out = k2.outputs[0]
    if rodzaj == 'print':
        nn = N('TexNoise', Scale=34, Detail=9, Roughness=.74, Distortion=.25); mp2 = N('Mapping', Scale=(1.5, .26, 1)); l.new(uv.outputs[0], mp2.inputs[0]); l.new(mp2.outputs[0], nn.inputs['Vector']); r = N('MapRange', **{'From Min': .565, 'From Max': .605}); l.new(nn.outputs[0], r.inputs[0])
        mxr = n.new('ShaderNodeMixRGB'); l.new(r.outputs[0], mxr.inputs[0]); l.new(out, mxr.inputs[1]); mxr.inputs[2].default_value = (.52, .46, .38, 1); out = mxr.outputs[0]
    if opt.get('nic'):   # przeszycia kontrastową nicią
        at = n.new('ShaderNodeAttribute'); at.attribute_name = 'nic'; mxn = n.new('ShaderNodeMixRGB'); gt = N('MapRange', **{'From Min': .62, 'From Max': .9}); l.new(at.outputs['Fac'], gt.inputs[0]); l.new(gt.outputs[0], mxn.inputs[0]); l.new(out, mxn.inputs[1]); mxn.inputs[2].default_value = (*lin(opt['nic']), 1); out = mxn.outputs[0]
    # cień w szwach, przy lamówkach i guzikach
    ao = n.new('ShaderNodeAmbientOcclusion'); ao.samples = 4; ao.inputs['Distance'].default_value = .022; pw = N('MapRange', **{'From Min': .30, 'From Max': .92, 'To Min': .42, 'To Max': 1}); l.new(ao.outputs['AO'], pw.inputs[0]); k3 = N('VectorMath'); k3.operation = 'SCALE'; l.new(out, k3.inputs[0]); l.new(pw.outputs[0], k3.inputs['Scale']); out = k3.outputs[0]
    l.new(out, p.inputs['Base Color']); l.new(h, bp.inputs['Height'])
    # miękkie załamania materiału
    b2 = N('Bump', Strength=.35, Distance=.010); nw = N('TexNoise', Scale=5.5, Detail=2, Roughness=.55); l.new(geo.outputs['Position'], nw.inputs['Vector']); l.new(nw.outputs[0], b2.inputs['Height']); l.new(b2.outputs[0], bp.inputs['Normal']); l.new(bp.outputs[0], p.inputs['Normal'])
    p.inputs['Roughness'].default_value = .88; p.inputs['Specular IOR Level'].default_value = .16; p.inputs['Sheen Weight'].default_value = .12; p.inputs['Sheen Roughness'].default_value = .4
    if rodzaj in ('velvet', 'cord', 'print'):
        p.inputs['Sheen Weight'].default_value = .34; p.inputs['Sheen Roughness'].default_value = .28; p.inputs['Roughness'].default_value = .78; p.inputs['Specular IOR Level'].default_value = .10; jas = [min(1, x * 1.3 + .16) for x in c]; p.inputs['Sheen Tint'].default_value = (*jas, 1)
    return m


bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
DOM = {'H': ('metal', '#a9abad'), 'W': ('gladki', '#8d8a84'), 'N': ('metal', '#17181a'), 'M': ('metal', '#26272a')}
MAT = {}


def scena(stan):
    for o in list(sc.objects): bpy.data.objects.remove(o)
    PARTS.clear(); modele.S[0] = stan; fn(); pts = []
    for i, p in enumerate(PARTS):
        me = bpy.data.meshes.new(f'b{i}'); me.from_pydata(p.V.tolist(), [], p.q.tolist() + p.t.tolist()); u = me.uv_layers.new(name='UVMap'); u.data.foreach_set('uv', np.concatenate([p.uv[0].reshape(-1), p.uv[1].reshape(-1)]))
        if getattr(p, 'nic', None) is not None: me.attributes.new('nic', 'FLOAT', 'POINT').data.foreach_set('value', p.nic.astype(np.float32))
        me.polygons.foreach_set('use_smooth', [p.smooth] * len(me.polygons)); k = p.mat
        if k not in MAT: MAT[k] = material(k, *{**DOM, **mats}[k])
        me.materials.append(MAT[k]); ob = bpy.data.objects.new(f'b{i}', me); sc.collection.objects.link(ob)
        if getattr(p, 'wygladz', 0): m_ = ob.modifiers.new('S', 'SUBSURF'); m_.levels = m_.render_levels = 1
        lo, hi = p.V.min(0), p.V.max(0); pts += [Vector((a, b, c)) for a in (lo[0], hi[0]) for b in (lo[1], hi[1]) for c in (lo[2], hi[2])]
    A = np.array(pts); lo, hi = A.min(0), A.max(0); size, ctr = Vector(hi - lo), Vector((lo + hi) / 2); k = max(size.x, size.y, size.z * .9); q = max(.55, k / 2.1)
    print('WYMIAR', model, stan, [round(x * 100) for x in size], 'dół', round(lo[2] * 1000), 'mm', len(PARTS), 'brył', sum(len(p.V) for p in PARTS), 'wierzchołków', flush=True)
    bpy.ops.mesh.primitive_plane_add(size=60); fl = bpy.context.object; fl.is_shadow_catcher = True
    def area(loc, s, pw, c):
        L = bpy.data.lights.new('a', 'AREA'); L.energy = pw * q * q; L.size = s * q; L.color = c; o = bpy.data.objects.new('a', L); sc.collection.objects.link(o); a = Vector(loc) * q; a.x += ctr.x; a.y += ctr.y; o.location = a; o.rotation_euler = (ctr - a).to_track_quat('-Z', 'Y').to_euler()
    area((-3.2, -1.6, 2.7), 1.7, 270, (1, .965, .91)); area((3.6, -3.2, 2.6), 3.2, 62, (.93, .96, 1)); area((0, -1, 4.2), 2.6, 70, (1, 1, 1))
    return pts, size, ctr, k


w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, .99, .975, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .50
VIEWS = {'przod': (0, 9, 85, .84), 'skos': (34, 15, 65, .82), 'skosl': (-34, 15, 65, .82), 'tyl': (146, 15, 65, .82), 'gora': (30, 34, 65, .82), 'detal': (24, 20, 65, 1.9)}
VIEWS.update(opt.get('kadry', {})); RY = RX * 3 // 4


def ustaw(co, cam, v, pts, size, ctr, k):
    az, el, f, fill = v[:4]; cam.lens = f; a, e = math.radians(az), math.radians(el); d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))); R = d.to_track_quat('Z', 'Y').to_matrix(); rt, up = R.col[0], R.col[1]; tx = .5 * 36 / f; ty = tx * RY / RX; T = ctr.copy(); D = 4 * k; cel = v[4] if len(v) > 4 else (.16, .35, .66) if fill > 1 else None
    if cel: lo = ctr - size / 2; T = Vector((ctr.x + size.x * cel[0], lo.y + size.y * cel[1], lo.z + size.z * cel[2]))
    for _ in range(40):
        xs, ys = [], []
        for p in pts: u = p - (T + d * D); z = -u.dot(d); xs.append(u.dot(rt) / z / tx); ys.append(u.dot(up) / z / ty)
        m = max((max(xs) - min(xs)) / 2, (max(ys) - min(ys)) / 2)
        if not cel: T += rt * ((max(xs) + min(xs)) / 2 * tx * D) + up * ((max(ys) + min(ys)) / 2 * ty * D)
        D *= 1 + (m / fill - 1) * .8
    co.location = T + d * D; co.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()


sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.device = 'CPU'; cy.samples = SPP; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .03; cy.max_bounces = 4; cy.diffuse_bounces = 3; cy.glossy_bounces = 2; cy.caustics_reflective = cy.caustics_refractive = False
sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'; sc.view_settings.exposure = opt.get('ekspozycja', -.42); sc.render.resolution_x, sc.render.resolution_y = RX, RY; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.use_persistent_data = True
if os.environ.get('WATKI'): sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ['WATKI'])
stan = None
for s in shots:
    t0 = time.time(); st = s if s not in ('przod', 'skos', 'skosl', 'tyl', 'gora', 'detal') else 'std'
    if st != stan: dane = scena(st); stan = st; cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
    ustaw(co, cam, VIEWS.get(s) or VIEWS[opt.get('funkcja', 'skos')], *dane); sc.render.filepath = f'{OUT}/{name.replace(":", "_")}-{s}.png'; bpy.ops.render.render(write_still=True); print('GOTOWE', name, s, round(time.time() - t0), 's', flush=True)
