"""Hair and props for koFloor and win. On the floor picture right = -z (feet), left = +z (past the head), up = away from the viewer (+x)."""
import bpy, math, random, mathutils, numpy as np, props, fix
V = mathutils.Vector; R0, U0, D0 = props.R_.copy(), props.U_.copy(), props.D_.copy(); FR, FU, FN = V((0, 0, -1)), V((1, 0, 0)), V((0, -1, 0))
# ---------------- CONFIG (metres; x = away from the viewer, z = body height) ----------------
STAFF_FLOOR = dict(at=(-.44, .74), dir=(.05, 1))
DISC_FLOOR = (-.46, 1.02)
HAT_FLOOR = (.46, 1.36)
PARASOL_FLOOR = dict(rim=(.38, .56), dir=(.10, -1))
# floor hair: number of strands, length, half fan in degrees, strand width, sideways wave, waves along the strand, angle of the middle strand
FAN = {'constellation': (110, .40, 104, .026, .035, 4.5, 0), 'dot': (150, .46, 78, .018, .050, 6.0, 4), 'howl': (120, .54, 28, .016, .075, 7.5, -14)}
# --------------------------------------------------------------------------------------------
O = bpy.data.objects; fl = lambda: bpy.context.scene['floor']
def press(*names, gap=.010):
    # nothing goes through the floor: what is behind it is flattened onto it
    y = fl() - gap
    for o in O:
        if o.type == 'MESH' and o.name.split('.')[0].rstrip('0123456789') in names:
            for v in o.data.vertices:
                if v.co.y > y: v.co.y = y + .12 * (v.co.y - y)
def rigid(names, c0, A0, c1, A1):
    """move objects from frame A0 (3 columns) at c0 to frame A1 at c1"""
    m = mathutils.Matrix(A1).transposed() @ mathutils.Matrix(A0).transposed().inverted()
    for o in O:
        if o.type == 'MESH' and o.name.split('.')[0].rstrip('0123456789') in names:
            for v in o.data.vertices: v.co = c1 + m @ (v.co - c0)
def frame(a, h): a = a.normalized(); b = (h - a * h.dot(a)).normalized(); return (a, b, a.cross(b))
def fan(name, M, c, ax, fid, cls):
    """loose hair spread over the floor round the head"""
    n, L0, half, w0, am, wv, mid = FAN[fid]; rnd = random.Random(7); paths = []; hc = M @ c; y = fl() - .012
    for i in range(n):
        u = (i + .5) / n * 2 - 1; a = math.radians(mid + u * half + rnd.uniform(-2, 2)); lay = i % 3; L = L0 * rnd.uniform(.8, 1.12) * (1 - .25 * u * u); d = V((math.sin(a), 0, math.cos(a))); s = V((d.z, 0, -d.x)); p0 = hc + V((math.sin(math.radians(u * max(half, 80))), 0, math.cos(math.radians(u * max(half, 80))))) * (ax.x * .74) + V((0, .02 - .015 * lay, 0)); P = []; ph = 1.2 * u + .3 * lay; m = 26
        for k in range(m):
            t = k / (m - 1); fall = min(1, t * 2.6); fall = fall * fall * (3 - 2 * fall); q = p0 + d * (L * t) + s * (am * math.sin(wv * t + ph) * min(1, t * 2.5)) + V((0, 0, .03 * t)); q.y = p0.y + (y - .007 * lay - p0.y) * fall; P.append(q)
        ups = []
        for k in range(m): tg = (P[min(m - 1, k + 1)] - P[max(0, k - 1)]).normalized(); q = FN + d * .15; ups.append((q - tg * q.dot(tg)).normalized() if abs(q.normalized().dot(tg)) < .985 else ups[-1] if ups else d)
        paths.append((P, [w0 * min(1, .5 + k * .12) * (1 - .85 * max(0, (k / (m - 1) - .55) / .45) ** 1.4) for k in range(m)], .4, ups))
    return props.tube(name, paths, cls, 6)
def patched(mod, fn, *subs, **glob):
    import inspect
    src = inspect.getsource(getattr(mod, fn))
    for a, b in subs: assert src.count(a) >= 1, (fn, a); src = src.replace(a, b)
    ns = dict(mod.__dict__); ns.update(glob); exec(src, ns); return ns[fn]
def gv(fid, pose, ob, arm):
    import gv_props as g, gv_poses; H = lambda n: arm.pose.bones['J_Bip_' + n].head.copy()
    if fid == 'grid':
        def hang(f, ob, arm):
            if pose == 'win': gv_poses.STAFF = V((0, 0, 1)); g.bob(ob, arm); g.staff(arm); return
            g.LAG['head'] = V((0, .16, .03)); g.bob(ob, arm); press('Hair'); gv_poses.STAFF = V((0, 0, 1)); g.staff(arm); c = sum((v.co for v in O['Staff'].data.vertices), V()) / len(O['Staff'].data.vertices); a = STAFF_FLOOR; rigid(('Staff',), c, frame(U0, D0), V((a['at'][0], fl() - .034, a['at'][1])), frame(V((a['dir'][0], 0, a['dir'][1])), (FN + V((-.6, 0, 0))).normalized()))
    elif pose == 'win':
        ax = (H('R_Index1') - H('R_Little1')).normalized(); orb = patched(g, 'orbit', ('(-R_*.60-U_*.80)', 'WAND'), WAND=(ax * .5 + U0 * .75 + R0 * .1).normalized())
        def hang(f, ob, arm): g.spikes(ob, arm); orb(arm)
    else:
        def hang(f, ob, arm):
            sp = patched(g, 'spikes', ('return locks(ob,arm,M,c,ax,top)', 'return M,c,ax')); M, c, ax = sp(ob, arm); press('Hair'); fan('Locks', M, c, ax, fid, 9); g.R_, g.U_, g.D_ = FR, FU, FN; at = lambda x, z, h=0: V((x, fl() - .014 - h, z)); parts = []; T = lambda c, *q, cl: g.tri(*[c + FR * a + FU * b for a, b in q], cl)
            # the hovering shapes have dropped and lie flat: big wedge past the head, discs round it, wand rolled from the hand
            def wedge(c, q, cl): k = sum((V(p + (0,)) for p in q), V()) / 3; parts.append(g.tri(*[c + FR * a + FU * b for a, b in q], cl)); parts.append(g.tri(*[c + FR * (k.x + (a - k.x) * 1.22) + FU * (k.y + (b - k.y) * 1.22) - FN * .006 for a, b in q], 34))
            wedge(at(.50, 1.02), ((-.16, -.05), (.16, -.02), (.03, .20)), 30); wedge(at(-.52, .60), ((-.10, .06), (.13, .09), (.05, -.10)), 31); wedge(at(.46, .30), ((-.09, -.07), (.08, -.06), (.01, .10)), 30)
            for (x, z), r, cs in (((.50, .76), .078, ((1, 34), (.88, 31), (.5, 30), (.2, 34))), ((-.50, .36), .056, ((1, 34), (.86, 30), (.42, 31))), ((-.60, .82), .036, ((1, 34), (.8, 33))), ((.54, .50), .046, ((1, 34), (.84, 33), (.4, 31)))): parts += g.ringed(at(x, z, .004), r, cs)
            h = H('R_Middle2'); a = at(h.x - .10, h.z + .02, .004); b = at(h.x - .16, h.z - .42, .004); parts.append(g.bar(a, b, .0085, 34)); parts += g.ringed(b + FN * .004, .062, ((1, 34), (.86, 30), (.45, 31))) + g.ringed(b + V((-.05, -.004, .11)), .036, ((1, 34), (.82, 33))) + g.ringed(b + V((.06, -.004, -.09)), .040, ((1, 34), (.82, 31), (.4, 34)))
            parts.append(g.bar(at(.42, 1.22), at(.58, .84), .006, 34)); g.solid('Orbit', parts); g.R_, g.U_, g.D_ = R0, U0, D0
    g.hang = hang
    fist = fix.fist
    # Quadra's raised hand stays flat and straight like the ruler; on the floor every hand is open
    fix.fist = (lambda *a, **k: None) if pose == 'koFloor' else (lambda a, S='R': fist(a, S) if (fid, S) != ('grid', 'R') else None)
    g.finish(fid)
def gp(fid, pose, ob, arm):
    import gprops as g; H = lambda n: arm.pose.bones['J_Bip_' + n].head.copy()
    if fid == 'dot' and pose == 'win': fix.fist(arm)
    o = O['Coat']; m = o.modifiers.new('sm', 'SMOOTH'); m.factor = .5; m.iterations = 5; m = o.modifiers.new('sub', 'SUBSURF'); m.levels = m.render_levels = 1
    if fid == 'mosaic':
        g.gilda(ob, arm); vs = O['Disc'].data.vertices; c = sum((v.co for v in vs), V()) / len(vs); N = R0 * .45 + D0 * .89
        if pose == 'win': rigid(('Disc',), c, frame(N, U0), (H('L_Middle1') + H('R_Middle1')) / 2 + U0 * .235, frame(D0 * .96 + R0 * .28, U0))
        else: press('Hair', 'HairCore', 'Bun', 'Orn'); rigid(('Disc',), c, frame(N, U0), V((DISC_FLOOR[0], fl() - .016, DISC_FLOOR[1])), frame(FN, V((0, 0, 1))))
        return
    if pose == 'win': patched(g, 'pointelle', ('(-R_*.60+U_*.70-D_*.34)', '(-R_*.22+U_*.95-D_*.20)'), ('D_*(.075*', 'D_*(.120*'))(ob, arm); return
    g.LOOSE_HAIR = True; keep = {}
    def hair(*a): keep['f'] = g_hair(*a); return keep['f']
    g_hair = g.hair; patched(g, 'pointelle', hair=hair)(ob, arm); M, c, ax = keep['f']; R3 = M.to_3x3(); bpy.data.objects.remove(O['HairFall']); bpy.data.objects.remove(O['Ribbon']); press('Hair', 'HairCore', 'Bun'); fan('HairFall', M, c, ax, fid, g.C['hair'])
    # the hat has rolled off and lies on its brim, the parasol rests on rim and handle
    X, Y, Z = [(R3 @ V(v)).normalized() for v in ((1, 0, 0), (0, 1, 0), (0, 0, 1))]; zz = mathutils.Quaternion(X, math.radians(-9)) @ Z; c1 = V((HAT_FLOOR[0], fl() - .030, HAT_FLOOR[1])); rigid(('Hat', 'HatUnder', 'Pom'), M @ V((c.x, c.y + .004, c.z + .050)), frame(zz, X), c1, frame(FN + V((-.10, 0, .08)), V((.5, 0, -1)))); T = []
    for L, a, w in ((.44, 75, .020), (.34, 40, .017)):
        d = V((math.cos(math.radians(a)) * .5, 0, math.sin(math.radians(a)))); s = V((d.z, 0, -d.x)); P = [c1 + d * (.10 + L * t) + s * (.035 * math.sin(8 * t)) + V((0, -.030 * (1 - min(1, 3 * t)) + .02 * min(1, 3 * t), 0)) for t in np.linspace(0, 1, 34)]; T.append((P, [w * (.6 + .4 * min(1, i / 6)) for i in range(34)], .14, [(FN + s * .5 * math.sin(i / 4)).normalized() for i in range(34)]))
    props.tube('Ribbon', T, g.C['ribbon'], 10)
    a0 = (-R0 * .60 + U0 * .70 - D0 * .34).normalized(); P = arm.pose.bones; I = lambda n: P['J_Bip_R_' + n].head.copy(); q = (I('Index1') + I('Little1')) / 2; q = (q + (I('Middle1') + I('Middle2') + I('Middle3') + P['J_Bip_R_Middle3'].tail) / 4) / 2
    # rim centre sits PARASOL_ARM - PARASOL_DEEP from the grip; the handle end .16 the other way
    rim = q + a0 * (g.PARASOL_ARM - g.PARASOL_DEEP); r = g.PARASOL_R; L = g.PARASOL_ARM - g.PARASOL_DEEP + .16; t = math.atan2(r, L); B = PARASOL_FLOOR; d = V((B['dir'][0], 0, B['dir'][1])).normalized(); a1 = d * math.cos(t) + FN * math.sin(t); rigid(('Stick', 'Crook', 'Canopy', 'CanopyIn', 'Ribs'), rim, frame(a0, R0), V((B['rim'][0], fl() - .012, B['rim'][1])) + FN * (r * math.cos(t)), frame(a1, FN))
def scarf_floor(arm, r=.082):
    nk = arm.pose.bones['J_Bip_C_Neck']; h = nk.head.copy(); t = arm.pose.bones['J_Bip_C_Head'].head.copy(); axis = (t - h).normalized(); c = h.lerp(t, .15); s = axis.cross(V((0, 1, 0))).normalized(); f = s.cross(axis).normalized(); wr = []
    for k in range(2): wr.append(([c + axis * (.012 * math.sin(a + k * 2) + .020 * k - .010) + s * math.cos(a) * (r + .008 * k) + f * math.sin(a) * (r + .004 + .008 * k) for a in np.linspace(0, 2 * math.pi, 30)], [.024] * 30, .55, [axis] * 30))
    R, U = props.R_, props.U_; b = c - U * .10; b.y = fl() - .035
    return props.tube('Scarf', wr + [props.ribbon('t', [b.copy()] + props.spiral_path(b, -U + R * .1, .80, 70, .6, (-.10, -1), .062, .52, 1, bias=.3), .046, 10), props.ribbon('t', [b.copy()] + props.spiral_path(b, -U + R * .5, .58, 60, .5, (.45, -1), .044, .55, -1, bias=1.6), .036, 10)], 10, 10)
def nw(fid, pose, ob, arm):
    import cast2 as g
    if pose == 'win': g.finish(fid); return
    for n, i in (('Coat', 5), ('Trousers', 5)): o = O[n]; m = o.modifiers.new('sm', 'SMOOTH'); m.factor = .5; m.iterations = i; m = o.modifiers.new('sub', 'SUBSURF'); m.levels = m.render_levels = 1
    if fid == 'wave':
        patched(g, 'bob', ('V((0,0,-dn*t))', 'V((0,.9*dn*t,-.45*dn*t))'))(ob, arm); press('Hair'); props.R_, props.U_, props.D_ = FR, FU, FN
        try: g.crest(ob, arm)
        finally: props.R_, props.U_, props.D_ = R0, U0, D0
        press('Crest', gap=.04)
    else:
        props.R_, props.U_ = -U0, R0; props.SEED = 11; props.HAIRLINE = [36, 33, 20, 2, -14, -34, -44]; props.HAIR_N = 130; props.CURLS = [(.30, .55, .10, .05, 1.1, 1, .0), (.32, .55, -.3, .05, 1.1, 1, .5)]; M, c, ax = g.head_frame(ob, arm); fan('HairFall', M, c, ax, fid, 9)
        try: props.hair(ob, arm); props.R_, props.U_, props.D_ = FR, FU, FN; scarf_floor(arm)
        finally: props.R_, props.U_, props.D_ = R0, U0, D0
        press('Hair', 'Scarf', gap=.016)
def add(fid, pose, team): {'gv': gv, 'gp': gp, 'nw': nw}[team](fid, pose, O['Body'], O['Arm'])
