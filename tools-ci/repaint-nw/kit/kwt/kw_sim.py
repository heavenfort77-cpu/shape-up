"""Cloth runs. win: the team's own run. koFloor: gravity first pulls toward the feet, then to the back; a floor plane rises under the back; no wind."""
import bpy, mathutils, time
def tight(fid):
    # a knee bent past about 60 degrees tears free trousers: hold them to the leg more strongly
    o = bpy.data.objects.get('Trousers')
    if o and 'cloth' in o.modifiers and fid in ('grid', 'constellation'):
        o.modifiers['cloth'].settings.quality = 9; g = o.vertex_groups['PIN']
        for v in o.data.vertices:
            if g.weight(v.index) < .55: g.add([v.index], .55, 'REPLACE')
def hoop():
    # Pointelle's stiff skirt frame, same values as her walk
    import looks; o = bpy.data.objects['Coat']; k = o.modifiers['cloth'].settings; k.bending_stiffness = 14; k.air_damping = 3; g = o.vertex_groups['PIN']
    for v in o.data.vertices: z = v.co.z; g.add([v.index], 1 if z > looks.M['hip_z'] + .065 else .10 + .42 * max(0, (z - .20) / .72) ** 1.3, 'REPLACE')
def sleeves():
    # both arms are up: hold the near sleeve on the arm like the far one, or it rolls up on the shoulder
    import looks; o = bpy.data.objects['Coat']; g = o.vertex_groups['PIN']; M = looks.M
    for v in o.data.vertices:
        a = abs(v.co.x)
        if a > M['sh_x'] + .05: g.add([v.index], min(1, max(0, 1 - (a - M['sh_x'] - .05) / .10) * .6 + (.6 if v.co.z > M['arm_z'] + .012 else .05)), 'REPLACE')
def run(sc, fid, pose, team, ob, arm):
    import garment as G; tight(fid); P = arm.pose.bones; cols = [c for c in bpy.data.collections if c.name in ('colC', 'colT', 'colS', 'col')]; t = time.time()
    if fid == 'dot': hoop()
    if fid == 'mosaic' and pose == 'win': sleeves()
    def plane(y=None, z=None):
        s = 3; me = bpy.data.meshes.new('Floor'); q = [(-s, 0, -s), (s, 0, -s), (s, 0, s), (-s, 0, s)] if y is not None else [(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0)]; me.from_pydata(q, [], [(0, 1, 2, 3)]); f = bpy.data.objects.new('Floor', me); sc.collection.objects.link(f); f.hide_render = True
        f.modifiers.new('col', 'COLLISION'); f.collision.thickness_outer = .006; f.collision.cloth_friction = 15; [c.objects.link(f) for c in cols]; return f
    if pose == 'win':
        if team == 'gp':
            sc.frame_set(G.SIM_POSE); low = min(P[f'J_Bip_{s}_{b}'].tail.z for s in 'LR' for b in ('Foot', 'ToeBase')); sc.frame_set(1); f = plane(z=0); f.location.z = min(low - .03, 0); G.WIND = (.15, 1, .10) if fid == 'mosaic' else (0, 1, .15)
        if team == 'gv': import gv_garment as gg; gg.simulate(sc, fid)
        else: G.simulate(sc)
    else:
        sc.frame_set(G.SIM_POSE); M = P['J_Bip_C_Chest'].matrix @ arm.data.bones['J_Bip_C_Chest'].matrix_local.inverted(); fl = max((M @ v.co).y for v in ob.data.vertices if abs(v.co.x) < .16 and .95 < v.co.z < 1.3) + .022; print('FLOOR y', round(fl, 3)); sc.frame_set(1); sc['floor'] = fl
        for fr, g in ((1, (0, 2, -9.4)), (30, (0, 6, -7.5)), (G.SIM_POSE, (0, 9.4, -3)), (G.SIM_END, (0, 9.8, -1))): sc.gravity = g; sc.keyframe_insert('gravity', frame=fr)
        f = plane(y=0); f.location.y = fl + .75; f.keyframe_insert('location', frame=1); f.location.y = fl; f.keyframe_insert('location', frame=G.SIM_POSE - 4)
        for k in range(1, G.SIM_END + 1):
            sc.frame_set(k)
            if k % 20 == 0: print('SIM f', k, round(time.time() - t), flush=True)
    print('SIM s', round(time.time() - t))
