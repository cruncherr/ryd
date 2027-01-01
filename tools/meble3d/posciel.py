"""Pościel do łóżek 160 × 200: symulacja tkaniny w Blenderze zapisana do posciel.npz (zero wysokości = górna krawędź boku łóżka).
Uruchomienie: python posciel.py – wystarczy raz, wszystkie łóżka korzystają z tego samego pliku."""
import math
import os
import bpy  # musi być przed bmesh i mathutils
import bmesh
import numpy as np
from mathutils import Vector, noise

W, L, T = 1.60, 2.0, .07; rail = .36; zr = rail; mz = zr - .10; mh = .22; top = mz + mh; hy = L / 2 - .03
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; OUT = {}


def link(name, bm): me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o


def dodaj(name, size, loc, r=.03):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc); o = bpy.context.object; o.name = name; o.scale = size; bpy.ops.object.transform_apply(scale=True); m = o.modifiers.new('b', 'BEVEL'); m.width = r; m.segments = 4; bpy.ops.object.modifier_apply(modifier='b'); return o


def zapisz(klucz, o):
    if len(o.data.vertices) > 1000 and klucz[0] != '~':  # lżejsza wersja do podglądu w przeglądarce
        m = o.modifiers.new('L', 'DECIMATE'); m.ratio = .34; zapisz('~' + klucz, o); o.modifiers.remove(m)
    bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); M = np.array(o.matrix_world); V = np.array([v.co[:] for v in me.vertices]); V = V @ M[:3, :3].T + M[:3, 3] - (0, 0, zr)
    OUT[klucz + '.V'] = V.astype('f4').round(4); OUT[klucz + '.q'] = np.array([p.vertices[:] for p in me.polygons if len(p.vertices) == 4], 'i4').reshape(-1, 4); OUT[klucz + '.t'] = np.array([p.vertices[:] for p in me.polygons if len(p.vertices) == 3], 'i4').reshape(-1, 3); print(klucz, len(V), flush=True)


def poduszka(klucz, w, h, t, seed, r, loc, n=44):
    bm = bmesh.new(); S = []
    for side in (1, -1):
        g = []
        for i in range(n + 1):
            row = []
            for k in range(n + 1):
                u, v = i / n * 2 - 1, k / n * 2 - 1; edge = i in (0, n) or k in (0, n)
                if side < 0 and edge: row.append(S[0][i][k]); continue
                x = u * w / 2 * (1 - .022 * (1 - u * u * .2) * (1 - v * v) * abs(u) ** 2); y = v * h / 2 * (1 - .026 * (1 - v * v * .2) * (1 - u * u) * abs(v) ** 2); q = (1 - abs(u) ** 2.6) * (1 - abs(v) ** 2.6); z = side * t / 2 * q ** .62
                ang = math.atan2(abs(v) - 1.05, abs(u) - 1.05); near = math.exp(-((1 - abs(u)) ** 2 + (1 - abs(v)) ** 2) / .22)
                z += side * (.006 * near * math.sin(ang * 16 + seed) + .010 * noise.noise(Vector((u * 2.2 + seed * 3, v * 2.2, side * 2))) + .004 * noise.noise(Vector((u * 6 + seed, v * 6, side)))) * min(1, q * 4); row.append(bm.verts.new((x, y, z)))
            g.append(row)
        S.append(g)
    for si, g in enumerate(S):
        for i in range(n):
            for k in range(n): q = (g[i][k], g[i + 1][k], g[i + 1][k + 1], g[i][k + 1]); bm.faces.new(q if si == 0 else q[::-1])
    bm.normal_update(); o = link(klucz, bm); o.rotation_euler = [math.radians(a) for a in r]; o.location = loc; zapisz(klucz, o)


def tkanina(o, frames, mass, stiff, bend):
    m = o.modifiers.new('Cloth', 'CLOTH'); s = m.settings; s.quality = 8; s.mass = mass; s.tension_stiffness = s.compression_stiffness = stiff; s.shear_stiffness = stiff / 2; s.bending_stiffness = bend; s.air_damping = 2; s.tension_damping = s.compression_damping = 10
    c = m.collision_settings; c.distance_min = .006; c.use_self_collision = True; c.self_distance_min = .004; m.point_cache.frame_start = 1; m.point_cache.frame_end = frames; sc.frame_end = frames
    for f in range(1, frames + 1): sc.frame_set(f); bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me; sc.frame_set(1)


def zderzenie(o, th=.008): o.modifiers.new('C', 'COLLISION'); o.collision.thickness_outer = th; o.collision.cloth_friction = 25


def arkusz(name, w, y0, dl, z, krok, fala):
    nx, ny = int(w / krok), int(dl / krok); bm = bmesh.new(); g = [[bm.verts.new(((i / nx - .5) * w + fala * math.sin(j * .3), y0 + j / ny * dl + fala * .6 * math.sin(i * .17), z + .011 * noise.noise(Vector((i * .11, j * .12, 2 + fala * 300))))) for j in range(ny + 1)] for i in range(nx + 1)]
    for i in range(nx):
        for j in range(ny): bm.faces.new((g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]))
    bm.normal_update(); return link(name, bm)


mat = dodaj('materac', (W - .02, L - .03, mh), (0, -.005, mz + mh / 2), .045); zapisz('S_materac', mat); zderzenie(mat)
for s in (-1, 1): zderzenie(dodaj(f'bok{s}', (T, L + .1, rail), (s * (W / 2 + T / 2), 0, rail / 2)))
zderzenie(dodaj('przod', (W + 2 * T, T, rail), (0, -L / 2 - T / 2, rail / 2)))
for s in (-1, 1): poduszka(f'P_poduszka{s}', .72, .52, .20, s * 3, (30, 0, -2 * s), (s * (W / 4 - .005), hy - .27, top + .165))
poduszka('J_jasiek', .62, .32, .17, 4, (52, 0, 0), (0, hy - .60, top + .175))
y0 = -L / 2 - .035; d = arkusz('koldra', W + .34, y0, hy - .60 - y0 + .02, top + .03, .028, 0); tkanina(d, 52, .45, 20, 2.5)
m = d.modifiers.new('So', 'SOLIDIFY'); m.thickness = .045; m.offset = 1; t = bpy.data.textures.new('fald', 'CLOUDS'); t.noise_scale = .24; t.noise_depth = 2; m = d.modifiers.new('D', 'DISPLACE'); m.texture = t; m.strength = .045; m.mid_level = .5; m.texture_coords = 'GLOBAL'; zapisz('P_koldra', d)
k = bpy.data.objects.new('kol', bpy.data.meshes.new_from_object(d.evaluated_get(bpy.context.evaluated_depsgraph_get()))); sc.collection.objects.link(k); zderzenie(k, .006)
n = arkusz('narzuta', W + .36, -L / 2 + .20, .52, top + .13, .024, .02); tkanina(n, 46, .35, 15, .6); m = n.modifiers.new('So', 'SOLIDIFY'); m.thickness = .008; m.offset = 1; zapisz('O_narzuta', n)
np.savez_compressed(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'posciel.npz'), **OUT)
