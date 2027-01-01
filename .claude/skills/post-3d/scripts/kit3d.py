"""post-3d kit: photoreal device mockups, page-scroll paper and 3D type (Arabic included) in Blender (bpy, Cycles CPU/GPU).

Units are centimetres. x = right, y = away from the camera, z = up.
Flat objects are built in the XY plane facing +z, then placed with place(obj, at, rot) (degrees).
"""
import math, os
import bpy
from mathutils import Vector

# ---------- basics ----------
def start():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    w = bpy.data.worlds.new("w"); bpy.context.scene.world = w; w.use_nodes = True

def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    return tuple(x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4 for x in c)

def _n(m): return next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')

def mat(colour='#ffffff', rough=.5, metal=0, coat=0, **kw):
    m = bpy.data.materials.new('m'); m.use_nodes = True; p = _n(m)
    p.inputs['Base Color'].default_value = (*lin(colour), 1)
    p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
    p.inputs['Coat Weight'].default_value = coat; p.inputs['Coat Roughness'].default_value = .04
    for k, v in kw.items(): p.inputs[k.replace('_', ' ')].default_value = v
    return m

def image_mat(path, glow=.9, rough=.5, coat=0):
    """Picture material. glow = how much it lights itself (screens ~.9, paper ~.25)."""
    m = mat('#000000', rough, coat=coat, Specular_IOR_Level=.12 if glow >= .8 else .4); t = m.node_tree; p = _n(m)
    x = t.nodes.new('ShaderNodeTexImage'); x.image = bpy.data.images.load(os.path.abspath(path)); x.interpolation = 'Cubic'
    if glow < .8: t.links.new(x.outputs[0], p.inputs['Base Color'])
    t.links.new(x.outputs[0], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = glow
    return m

def _obj(name, v, f, m, uv=None, smooth=False):
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.update()
    if uv:
        l = me.uv_layers.new()
        for p in me.polygons:
            for li, vi in zip(p.loop_indices, p.vertices): l.data[li].uv = uv[vi]
    for p in me.polygons: p.use_smooth = smooth
    me.materials.append(m); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o

def _ring(w, h, r, n=14):
    pts = []
    for cx, cy, a0 in ((w/2-r, h/2-r, 0), (-w/2+r, h/2-r, 90), (-w/2+r, -h/2+r, 180), (w/2-r, -h/2+r, 270)):
        for i in range(n+1):
            a = math.radians(a0+90*i/n); pts.append((cx+r*math.cos(a), cy+r*math.sin(a)))
    return pts

def slab(w, h, t, r, m, at=(0, 0, 0), bevel=.06, name='slab'):
    """Rounded rectangle plate lying flat, from z=at.z to at.z+t."""
    R = _ring(w, h, r); n = len(R); x, y, z = at
    v = [(a+x, b+y, z) for a, b in R]+[(a+x, b+y, z+t) for a, b in R]
    f = [tuple(range(n-1, -1, -1)), tuple(range(n, 2*n))]+[(i, (i+1) % n, n+(i+1) % n, n+i) for i in range(n)]
    o = _obj(name, v, f, m)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 4; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(50)
    for p in o.data.polygons: p.use_smooth = len(p.vertices) == 4
    return o

def picture(w, h, r, m, at=(0, 0, 0)):
    R = _ring(w, h, r); x, y, z = at
    return _obj('pic', [(a+x, b+y, z) for a, b in R], [tuple(range(len(R)))], m, [(a/w+.5, b/h+.5) for a, b in R])

def group(objs, name='group'):
    e = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(e)
    for o in objs: o.parent = e
    return e

def place(o, at=(0, 0, 0), rot=(0, 0, 0), scale=1):
    o.location = at; o.rotation_euler = [math.radians(a) for a in rot]; o.scale = (scale,)*3; return o

# ---------- devices ----------
PHONE = dict(w=7.6, h=16.2, t=.82)
def phone(screen, frame='#3a3a3d', glow=.9):
    """Lies flat, screen up. Screen picture ratio 390:844. Stand it up with rot=(90,0,0)."""
    w, h, t = PHONE['w'], PHONE['h'], PHONE['t']
    fr = mat(frame, .28, 1); bl = mat('#050505', .12, coat=1)
    o = [slab(w, h, t, 1.25, fr, bevel=.16), slab(w-.16, h-.16, .05, 1.18, bl, (0, 0, t-.02), .02)]
    sw, sh = w-.5, h-.5
    if screen: o.append(picture(sw, sh, 1.0, image_mat(screen, glow, .3), (0, 0, t+.035)))
    o.append(slab(2.1, .56, .012, .279, mat('#000000', .2), (0, sh/2-.62, t+.036), 0))
    for x, y, l in ((w/2, 2.6, 2.0), (-w/2, 3.4, 1.1), (-w/2, 1.9, 1.1)): o.append(slab(.12, l, .3, .05, fr, (x, y, t/2-.15), .03))
    return group(o, 'phone')

def laptop(screen, open_deg=108, body='#b9bbc0', glow=.9):
    """Base lies flat, front edge towards -y, hinge at y=+10.6. Screen picture ratio 16:10."""
    al = mat(body, .34, 1); dk = mat('#0a0a0b', .5); key = mat('#111113', .42)
    o = [slab(30.4, 21.2, .95, 1.1, al, bevel=.12), slab(27.4, 10.9, .02, .5, dk, (0, 3.6, .945), 0),
         slab(12.6, 7.4, .015, .5, mat(body, .25, 1), (0, -6.1, .95), 0), slab(4.6, .5, .1, .24, mat('#77797e', .4, 1), (0, -10.5, .87), .03)]
    rows = [(14, .8)]+[(14, 1.62)]*3+[(12, 1.62), (0, 1.62)]; y = 3.6+5.15
    for n, kh in rows:
        y -= kh+.12; cy = y+kh/2
        ws = [1.75]*n if n == 14 else [2.9]+[1.72]*10+[2.9] if n == 12 else [1.7]*4+[9.2]+[1.7]*5
        k = (26.8-.14*(len(ws)-1))/sum(ws); x = -13.4
        for kw in ws:
            kw *= k; o.append(slab(kw, kh, .1, .2, key, (x+kw/2, cy, .96), .03)); x += kw+.14
    lid = [slab(30.4, 20.2, .42, 1.1, al, bevel=.1), slab(30.1, 19.9, .03, 1.0, mat('#040404', .15, coat=1), (0, 0, .41), .01),
           picture(29.3, 18.31, .5, image_mat(screen, glow, .35), (0, .25, .447)), slab(3.4, .62, .01, .2, mat('#000000', .3), (0, 9.2, .449), 0)]
    L = group(lid, 'lid')
    for c in lid: c.location.y += 10.1     # hinge at the lid's own origin
    L.rotation_euler = (math.radians(180-open_deg), 0, 0)
    L.location = (0, 10.4, .75)
    o.append(slab(25, .7, .5, .3, mat('#1a1a1c', .4, .5), (0, 10.3, .55), .1)); o.append(L)
    return group(o, 'laptop')

# ---------- paper that flows ----------
def strip(image, width, path, m=None, thick=.03, glow=.3, back='#f4f4f2'):
    """Sheet of width `width` (along x) following path [(y, z), ...]; the picture's top starts at path[0].
    Returns the length; the picture's height should be width*... = that length to avoid stretching."""
    L = [0]
    for a, b in zip(path, path[1:]): L.append(L[-1]+math.dist(a, b))
    v, uv, f = [], [], []
    for (y, z), l in zip(path, L):
        for s in (0, 1): v.append(((s-.5)*width, y, z)); uv.append((s, 1-l/L[-1]))
    for i in range(len(path)-1): f.append((2*i+2, 2*i+3, 2*i+1, 2*i))
    o = _obj('strip', v, f, m or image_mat(image, glow, .45), uv, True); o.data.materials.append(mat(back, .6))
    s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = thick; s.offset = -1; s.material_offset = 1; s.material_offset_rim = 1
    return o, L[-1]

def scroll_path(top, bottom, bend_r, floor_len, roll_r=1.5, turns=1.6, y=0, floor=.06, n=60):
    """Down the screen (z top -> bottom), curve towards the camera (-y), run along the floor, end in a roll."""
    p = [(y, top+(bottom-top)*i/n) for i in range(n)]
    r = bottom-floor                                # S-curve from vertical to floor
    for i in range(1, n+1):
        t = i/n; a = t*math.pi/2; p.append((y-bend_r*(1-math.cos(a)), bottom-r*math.sin(a)))
    y0 = p[-1][0]; top_z = floor+2*roll_r                # lie flat, then climb over a roll with the picture outside
    for i in range(1, n+1):
        t = i/n; e = max(0, (t-.35)/.65); p.append((y0-floor_len*t, floor+(top_z-floor)*e*e*(3-2*e)))
    y1 = p[-1][0]; N = int(70*turns)
    for i in range(1, N+1):
        a = 2*math.pi*turns*i/N; r = roll_r*(1-.4*i/N); p.append((y1-r*math.sin(a), floor+roll_r+r*math.cos(a)))
    return p

def length(path): return sum(math.dist(a, b) for a, b in zip(path, path[1:]))

# ---------- 3D type, shaped with HarfBuzz so Arabic joins correctly ----------
def type3d(text, font, width, m, depth=1.0, bevel=.08, align='center'):
    """Upright text facing -y, baseline on z=0, scaled to `width` cm. Letters are welded into one outline, so joins have no seams."""
    import uharfbuzz as hb
    from fontTools.ttLib import TTFont
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    from fontTools.pens.recordingPen import DecomposingRecordingPen
    tt = TTFont(font); gs = tt.getGlyphSet(); order = tt.getGlyphOrder()
    hf = hb.Font(hb.Face(hb.Blob.from_file_path(font))); b = hb.Buffer(); b.add_str(text); b.guess_segment_properties(); hb.shape(hf, b)
    x = 0; shapes = []
    for g, pos in zip(b.glyph_infos, b.glyph_positions):
        pen = DecomposingRecordingPen(gs); gs[order[g.codepoint]].draw(pen); polys, cur = [], []
        for op, a in pen.value:
            if op == 'moveTo': cur = [a[0]]
            elif op == 'lineTo': cur.append(a[0])
            elif op == 'qCurveTo':
                pts = list(a)
                if pts[-1] is None: pts = pts[:-1]; pts.append(pts[0])
                off = pts[:-1]
                for i, c in enumerate(off):
                    e = pts[-1] if i == len(off)-1 else ((c[0]+off[i+1][0])/2, (c[1]+off[i+1][1])/2); s = cur[-1]
                    cur += [tuple((1-t)**2*s[j]+2*t*(1-t)*c[j]+t*t*e[j] for j in (0, 1)) for t in (q/9 for q in range(1, 10))]
            elif op == 'curveTo':
                s = cur[-1]; c, d, e = a
                cur += [tuple((1-t)**3*s[j]+3*t*(1-t)**2*c[j]+3*t*t*(1-t)*d[j]+t**3*e[j] for j in (0, 1)) for t in (q/12 for q in range(1, 13))]
            elif op in ('closePath', 'endPath') and len(cur) > 2:
                if math.dist(cur[0], cur[-1]) < 1: cur.pop()
                polys.append(cur); cur = []
        g2 = None
        for q in polys:                                  # even-odd inside a glyph keeps the counters open
            p = Polygon([(a+x+pos.x_offset, c+pos.y_offset) for a, c in q]).buffer(0)
            ccw = sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(q, q[1:]+q[:1])) > 0
            first = ccw if g2 is None else first
            g2 = p if g2 is None else g2.union(p) if ccw == first else g2.difference(p)
        if g2 is not None: shapes.append(g2.buffer(3))
        x += pos.x_advance
    U = unary_union(shapes); x0, _, x1, _ = U.bounds; k = width/(x1-x0); dx = {'center': -(x0+x1)/2, 'left': -x0, 'right': -x1}[align]
    cu = bpy.data.curves.new('t', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = depth/2; cu.bevel_depth = bevel; cu.bevel_resolution = 5; cu.offset = -bevel*.5
    for poly in getattr(U, 'geoms', [U]):
        for ring in (poly.exterior, *poly.interiors):
            q = list(ring.simplify(.6).coords)[:-1]; sp = cu.splines.new('POLY'); sp.points.add(len(q)-1); sp.use_cyclic_u = True
            for pt, (a, c) in zip(sp.points, q): pt.co = ((a+dx)*k, c*k, 0, 1)
    cu.materials.append(m); o = bpy.data.objects.new('type', cu); bpy.context.scene.collection.objects.link(o); o.rotation_euler = (math.pi/2, 0, 0)
    return group([o], 'type')

# ---------- stage, light, camera ----------
def studio(colour, depth=60, rough=.35, height=90, r=18, width=400):
    """Seamless floor + wall (cyclorama)."""
    path = [(-120, 0), (depth-r, 0)]+[(depth-r+r*math.sin(a), r-r*math.cos(a)) for a in (math.pi/2*i/30 for i in range(1, 31))]+[(depth, height)]
    v = [(s*width/2, y, z) for y, z in path for s in (-1, 1)]
    return _obj('studio', v, [(2*i, 2*i+1, 2*i+3, 2*i+2) for i in range(len(path)-1)], mat(colour, rough), None, True)

def silk(colour, y, w=120, h=90, folds=9, amp=3.2, z0=-10, rough=.32, tilt=.35, seed=0):
    """Hanging drape with soft diagonal folds."""
    nx, nz = 420, 90; v = []
    for j in range(nz+1):
        for i in range(nx+1):
            u, t = i/nx, j/nz; a = (u+tilt*t+.05*math.sin(5*t+seed))*folds*2*math.pi
            d = math.sin(a+1.1*math.sin(a*.37+seed))+.45*math.sin(a*1.9+2*t+seed)+.25*math.sin(a*.5+4*t)
            v.append(((u-.5)*w, y+amp*d, z0+h*t))
    f = [(j*(nx+1)+i, j*(nx+1)+i+1, (j+1)*(nx+1)+i+1, (j+1)*(nx+1)+i) for j in range(nz) for i in range(nx)]
    return _obj('silk', v, f, mat(colour, rough, Sheen_Weight=.4), None, True)

def light(at, target, size, watts, colour='#ffffff', size_y=None):
    d = bpy.data.lights.new('a', 'AREA'); d.energy = watts*100; d.color = lin(colour); d.size = size
    if size_y: d.shape = 'RECTANGLE'; d.size_y = size_y
    o = bpy.data.objects.new('a', d); bpy.context.scene.collection.objects.link(o); o.location = at
    o.rotation_euler = (Vector(target)-Vector(at)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False; return o

def ambient(colour='#ffffff', strength=.3):
    b = bpy.context.scene.world.node_tree.nodes['Background']; b.inputs[0].default_value = (*lin(colour), 1); b.inputs[1].default_value = strength

def camera(at, target, lens=70, fstop=None, focus=None, shift=(0, 0), roll=0):
    c = bpy.data.cameras.new('c'); c.lens = lens; c.shift_x, c.shift_y = shift; c.clip_end = 5000
    o = bpy.data.objects.new('c', c); bpy.context.scene.collection.objects.link(o); o.location = at
    q = (Vector(target)-Vector(at)).to_track_quat('-Z', 'Y'); o.rotation_euler = q.to_euler(); o.rotation_euler.rotate_axis('Z', math.radians(roll))
    if fstop: c.dof.use_dof = True; c.dof.aperture_fstop = fstop; c.dof.focus_distance = focus or (Vector(target)-Vector(at)).length
    bpy.context.scene.camera = o; return o

def shadow_floor(z=0, size=400):
    """Invisible floor that only catches shadows; use with shoot(transparent=True) and lay the PNG over any background."""
    o = _obj('catch', [(-size, -size, z), (size, -size, z), (size, size, z), (-size, size, z)], [(0, 1, 2, 3)], mat()); o.is_shadow_catcher = True; return o

def shoot(out, w=1080, h=1350, samples=128, transparent=False, exposure=0, draft=False, look='None'):
    """Standard colour view: screens and brand colours stay true. draft=True is a quick look at 40% size."""
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.samples = 24 if draft else samples; c.use_denoising = True
    c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.max_bounces = 8; c.sample_clamp_indirect = 8
    s.render.film_transparent = transparent; s.view_settings.view_transform = 'Standard'; s.view_settings.look = look; s.view_settings.exposure = exposure
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 40 if draft else 100
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    s.render.filepath = os.path.abspath(out); bpy.ops.render.render(write_still=True)
