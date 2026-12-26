"""One runner for all six. Run inside the team's tool folder: python kw.py FID POSE quick|sim|look|guides [out]"""
import bpy, sys, os, math, time, mathutils
sys.argv0 = list(sys.argv)
sys.path[:0] = [os.getcwd(), os.path.dirname(os.path.abspath(__file__))]
fid, pose, mode = sys.argv[1:4]; V = mathutils.Vector; X = 'expression/units/caucasian/'; HERE = os.path.dirname(os.path.abspath(__file__)); TAG = f'{HERE}/{fid}_{pose}'
TEAM = {'grid': 'gv', 'constellation': 'gv', 'mosaic': 'gp', 'dot': 'gp', 'wave': 'nw', 'howl': 'nw'}[fid]
SHUT = {'eye-left-closure': 1, 'eye-right-closure': 1, 'mouth-open': .2, 'eyebrows-left-inner-up': .5, 'eyebrows-right-inner-up': .5}; SMILE = {'mouth-corner-puller': .6, 'eye-left-slit': .15, 'eye-right-slit': .15}
def expr(face):
    """koFloor: eyes shut (every wide-eye target off); win: a small smile, but Wail keeps the open cry"""
    if pose == 'koFloor': face = {k: v for k, v in face.items() if not ('-eye-height' in k or 'eye-scale' in k and fid == 'howl' or 'mouth-open' in k)}; face.update({X + k: v for k, v in SHUT.items()})
    elif fid != 'howl': face = dict(face); face.update({X + k: v for k, v in SMILE.items()})
    return face
def make():
    import body
    if TEAM == 'gv':
        import gv_body, gv_garment as gg; gv_body.CFG[fid]['face'] = expr(gv_body.CFG[fid]['face']); ob, sh, arm = gv_body.build(fid); objs = gg.dress(ob, sh, arm, fid)
    elif TEAM == 'gp':
        import looks; body.MACRO = looks.BODY[fid]; body.FACES[fid] = expr(looks.FACE[fid]); ob, sh, arm = body.build(fid); objs = looks.dress(fid, ob, sh, arm)
    else:
        sys.argv = ['x', fid, 'none', 'x']; import cast2; body.FACES[fid] = expr(body.FACES[fid])
        if fid == 'howl': body.HEAD_SCALE = 1.06
        ob, sh, arm = body.build(fid); objs = cast2.dress(fid, ob, sh, arm)
    return ob, sh, arm, objs
COL = {'grid': (.8, .75, .65), 'constellation': (.7, .6, .8), 'mosaic': (.8, .5, .08), 'dot': (.2, .2, .7), 'wave': (.06, .14, .30), 'howl': (.05, .06, .08)}[fid]
def shade():
    for o in bpy.data.objects:
        if o.type != 'MESH' or o.name in ('Floor',) or o.hide_render: continue
        n = o.name.split('.')[0]; c = {'Body': (.8, .5, .4), 'Trousers': tuple(x * .55 for x in COL), 'Boots': (.05, .04, .04), 'Shirt': (.15, .3, .7), 'Hair': (.10, .05, .04), 'HairCore': (.10, .05, .04), 'HairFall': (.4, .1, .03), 'Locks': (.12, .04, .2), 'Sash': (.7, .15, .03), 'Scarf': (.7, .2, .03), 'Wrap': (.8, .75, .6)}.get(n, COL if n == 'Coat' else (.55, .25, .12))
        m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF'].inputs; b[0].default_value = c + (1,); b['Roughness'].default_value = .9; o.data.materials.clear(); o.data.materials.append(m)
CAM = {'koFloor': (2.4, .05, 1.0), 'win': (2.4, 0, 1.1)}
def shot(out, size=620, cam_=None):
    from props import R_, U_, D_; s, cx, cz = cam_ or CAM[pose]; sc = bpy.context.scene; cam = sc.camera; cam.rotation_euler = (math.radians(90), 0, -math.radians(50)); cam.data.ortho_scale = s; cam.location = R_ * cx + U_ * cz + D_ * 6
    sc.cycles.samples = 10; sc.cycles.use_denoising = True; sc.render.resolution_x = sc.render.resolution_y = size; sc.render.filepath = os.path.abspath(out); bpy.ops.render.render(write_still=True)
    if pose == 'koFloor':
        from PIL import Image; Image.open(out).transpose(Image.ROTATE_90).save(out)
if mode in ('quick', 'sim'):
    bpy.ops.wm.read_factory_settings(use_empty=True); import garment, swirl_fighter as sf, pose_check as pc, kw_poses as kp
    ob, sh, arm, objs = make(); kp.apply(sf, arm, fid, pose); print('GATE', fid, pose, pc.judge(pc.measure(arm)) or 'PASS'); garment.key_pose(arm); sc, cam = sf.scene_setup(); sc.render.use_freestyle = False
    if mode == 'quick':
        for o in objs:
            if 'cloth' in o.modifiers: o.modifiers.remove(o.modifiers['cloth'])
        sc.frame_set(garment.SIM_POSE); sys.argv = ['x', fid, 'none', 'x']; import kw_props
        P = arm.pose.bones; M = P['J_Bip_C_Chest'].matrix @ arm.data.bones['J_Bip_C_Chest'].matrix_local.inverted(); sc['floor'] = max((M @ v.co).y for v in ob.data.vertices if abs(v.co.x) < .16 and .95 < v.co.z < 1.3) + .022; kw_props.add(fid, pose, TEAM); shade(); shot(f'{TAG}_q.png')
    else:
        import kw_sim; kw_sim.run(sc, fid, pose, TEAM, ob, arm); bpy.ops.wm.save_as_mainfile(filepath=TAG + '.blend', compress=True); print('DONE')
if mode in ('look', 'guides'):
    bpy.ops.wm.open_mainfile(filepath=TAG + '.blend'); sc = bpy.context.scene; sc.frame_set(sc.frame_current); sys.argv = ['x', fid, 'none', 'x']; import kw_props; kw_props.add(fid, pose, TEAM)
    if mode == 'guides':
        # same scale as every other picture (1600 px = 1.72 m) on a canvas that fits; koFloor is turned at the end, so its two suns are turned the other way here
        import numpy as np, json; from props import R_, U_, D_; dg = bpy.context.evaluated_depsgraph_get(); lo = np.array((9., 9.)); hi = -lo; out = sys.argv0[4] if len(sys.argv0) > 4 else TAG + '_ps'
        for o in bpy.data.objects:
            if o.type != 'MESH' or o.hide_render: continue
            e = o.evaluated_get(dg); q = np.empty(len(e.data.vertices) * 3, 'f'); e.data.vertices.foreach_get('co', q)
            if len(q): q = q.reshape(-1, 3) @ np.array(e.matrix_world)[:3, :3].T + np.array(e.matrix_world)[:3, 3]; p = np.stack((q @ np.array(R_), q @ np.array(U_)), 1); lo = np.minimum(lo, p.min(0)); hi = np.maximum(hi, p.max(0))
        cx, cz = ((lo + hi) / 2).tolist(); W, H = [int(math.ceil((v * 1600 / 1.72 + 40) / 10) * 10) for v in (hi - lo)]; print('CANVAS', W, H, 'centre', round(cx, 3), round(cz, 3), 'PIX', W * H)
        src = open('passes.py').read(); src = src[:src.index('if __name__')] if 'if __name__' in src else src
        if pose == 'koFloor':
            for o, n in (('R_*.75+U_*.80+D_*.55', '-U_*.75+R_*.80+D_*.55'), ('-R_*.85+U_*.45-D_*.60', 'U_*.85+R_*.45-D_*.60')): assert src.count(o) == 1; src = src.replace(o, n)
        os.makedirs(out, exist_ok=True); A = bpy.data.objects['Arm']; b = 'J_Bip_C_Head'; mw = A.matrix_world
        json.dump(dict(W=W, H=H, cx=cx, cz=cz, K=1600 / 1.72, R=list(R_), U=list(U_), D=list(D_), floor=sc.get('floor'), bones={x.name: list(mw @ x.head) for x in A.pose.bones}, head=[list(r) for r in mw @ A.pose.bones[b].matrix @ A.data.bones[b].matrix_local.inverted()]), open(out + '/cam.json', 'w'))
        ns = {'__name__': 'p'}; exec(src, ns); ns['run'](out, W, H, 1.72 * max(W, H) / 1600, cx, cz); bpy.context.view_layer.update()
        k = 1600 / 1.72; px = lambda p: (W / 2 + (p.dot(R_) - cx) * k, H / 2 - (p.dot(U_) - cz) * k)
        if TEAM == 'gp':
            # where every body point lands in the picture, for warp() in gpaint.py
            e = bpy.data.objects['Body'].evaluated_get(bpy.context.evaluated_depsgraph_get()); me = e.to_mesh(); n = len(me.vertices); q = np.empty(n * 3); me.vertices.foreach_get('co', q); q = q.reshape(-1, 3); at_ = me.attributes['oid']; oid = np.empty(n, 'f' if at_.data_type == 'FLOAT' else 'i'); at_.data.foreach_get('value', oid)
            np.savez(out + '/body.npz', oid=oid.astype(int), x=W / 2 + (q @ np.array(R_) - cx) * k, y=H / 2 - (q @ np.array(U_) - cz) * k, d=6 - q @ np.array(D_))
        if TEAM == 'nw':
            j = {'bones': {b.name: px(b.head) for b in A.pose.bones}}
            if fid == 'wave': o = bpy.data.objects['Crest']; pa = o['path']; j['crest'] = [px(V(pa[i:i + 3])) for i in range(0, len(pa), 3)]; j['w'] = [w * k for w in o['w']]
            json.dump(j, open(out + '/geo.json', 'w'))
        bpy.ops.wm.save_as_mainfile(filepath=TAG + '_ready.blend', compress=True); print('DONE')
    if mode == 'look': shade(); shot(f'{TAG}_l.png', int(os.environ.get('SIZE', 900)), eval(os.environ.get('CAMV', 'None')))
if mode == 'solve':
    # nudge the failing limbs until every joint is inside its limits, staying as near as possible to the drawn pose
    import random, re, copy, io, contextlib; bpy.ops.wm.read_factory_settings(use_empty=True); import swirl_fighter as sf, pose_check as pc, kw_poses as kp
    with contextlib.redirect_stdout(io.StringIO()): import body; ob, sh, arm = (lambda: (exec("if TEAM=='gv':\n import gv_body; r=gv_body.build(fid)\nelif TEAM=='gp':\n import looks; body.MACRO=looks.BODY[fid]; body.FACES[fid]={}; r=body.build(fid)\nelse:\n body.FACES[fid]={}; r=body.build(fid)", dict(TEAM=TEAM, fid=fid, body=body), d := {}), d['r'])[1])()
    base = copy.deepcopy(kp.D[(fid, pose)]); best = copy.deepcopy(base); rnd = random.Random(4)
    def cost(c):
        kp.D[(fid, pose)] = c
        with contextlib.redirect_stdout(io.StringIO()): kp.apply(sf, arm, fid, pose)
        j = pc.judge(pc.measure(arm)); e = 0
        for t in j:
            v = float(re.search(r' (-?\d+) \(limit', t)[1]); L = [float(x) for x in re.findall(r'-?\d+', t.split('(limit')[1])]; e += 3 + min(abs(abs(v) - abs(L[0])), abs(v - L[-1]))
        dist = sum(sum((a - b) ** 2 for a, b in zip(x, y)) for q in ('L_arm', 'R_arm', 'L_leg', 'R_leg') for x, y in zip(c[q], base[q])); return e + 14 * dist, j
    b, j = cost(best); print('START', round(b, 1), j)
    hot = set()
    for i in range(400):
        c = copy.deepcopy(best); q = {t[0] + ('_leg' if re.search('hip|knee|ankle', t) else '_arm') for t in j}; hot |= q; q = rnd.choice(sorted(q or hot)); s = .10 if j else .05; m = rnd.choice((0, .15, .4)); c[q] = tuple(tuple(round(x + (y - x) * m + rnd.gauss(0, s), 3) for x, y in zip(d, e)) for d, e in zip(c[q], base[q])); n, k = cost(c)
        if n < b: b, best, j = n, c, k
    print('SOLVED', fid, pose, i, j or 'PASS', {q: best[q] for q in ('L_arm', 'R_arm', 'L_leg', 'R_leg') if best[q] != base[q]})
