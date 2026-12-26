"""KO floor and win poses (2026-12-26). Limb directions are given in the body frame as (up, forward, outward), so arms can lie on the floor or
rest on the body, which the flat stick angles of style_poses.json cannot say. koFloor = lying on the back: 'behind' the body is the floor;
the finished picture is turned KO_ROT degrees counter-clockwise, which is the true view of a lying body from a raised camera.
head = (nod, turn to the viewer, roll) in degrees; spine = lean; hand = roll of the hand about the forearm; hair = strands swept back, degrees."""
KO_ROT = 90
D = {
    ('nocturne', 'koFloor'): dict(lean=-4, head=(-14, 34, 6), hair=-30, grip=(), claw=('L', 'R'),
        L_arm=((-.22, -.05, .97), (.66, .10, .74)), R_arm=((-.66, -.12, .74), (-.62, .0, .78)),
        L_leg=((-.62, .77, .10), (-.36, -.93, .02)), R_leg=((-.98, .10, .20), (-.99, -.08, .12)),
        L_foot=20, R_foot=22, expr={'Fcl_EYE_Close': 1.0, 'Fcl_MTH_A': .25, 'Fcl_BRW_Sorrow': .7}),
    ('nocturne', 'win'): dict(lean=-5, head=(2, 14, -4), hair=0, grip=('R',), claw=(),
        L_arm=((-.72, .62, .30), (.30, .93, .10)), R_arm=((-.62, .16, .77), (.62, .30, .40)), L_hand=75,
        L_leg=((-.93, .30, .20), (-.99, -.04, .12)), R_leg=((-.99, -.04, .10), (-.99, -.12, .04)),
        expr={'Fcl_ALL_Fun': .8}),
}
def apply(sf, arm, fid, pose):
    import bpy, mathutils, os
    c = D[(fid, pose)]; V = mathutils.Vector
    for b in arm.pose.bones: b.matrix_basis.identity()
    extra = sf.FIGHTERS.get(fid, {})
    for n, s in extra.get('scale', {}).items(): arm.pose.bones[n].scale = s
    bpy.context.view_layer.update()
    U, F, lat = sf._frame(arm); k = U.cross(F).normalized()
    sf.rot_world(arm, 'J_Bip_C_Spine', k, c['lean'] * .6); sf.rot_world(arm, 'J_Bip_C_Chest', k, c['lean'] * .4)
    nod, turn, roll = c['head']
    # half of every head move in the neck, half in the head
    for b in ('J_Bip_C_Neck', 'J_Bip_C_Head'):
        sf.rot_world(arm, b, U, -turn / 2); sf.rot_world(arm, b, k, nod / 2); sf.rot_world(arm, b, F, roll / 2)
    for S, sd in (('L', lat), ('R', -lat)):
        w = lambda d: (U * d[0] + F * d[1] + sd * d[2]).normalized()
        a, l = c[S + '_arm'], c[S + '_leg']
        sf._aim(arm, f'J_Bip_{S}_UpperLeg', f'J_Bip_{S}_LowerLeg', w(l[0])); sf._aim(arm, f'J_Bip_{S}_LowerLeg', f'J_Bip_{S}_Foot', w(l[1]))
        sf._aim(arm, f'J_Bip_{S}_UpperArm', f'J_Bip_{S}_LowerArm', w(a[0])); sf._aim(arm, f'J_Bip_{S}_LowerArm', f'J_Bip_{S}_Hand', w(a[1]))
        # relaxed foot: toes drop away from the shin
        if c.get(S + '_foot'): sf.rot_world(arm, f'J_Bip_{S}_Foot', k, c[S + '_foot'])
    sf.fix_all_hinges(arm)
    for S in ('L', 'R'): sf.untwist_forearm(arm, S)
    for S in ('L', 'R'):
        if c.get(S + '_hand'):
            P = arm.pose.bones; bpy.context.view_layer.update()
            sf.rot_world(arm, f'J_Bip_{S}_Hand', (P[f'J_Bip_{S}_Hand'].head - P[f'J_Bip_{S}_LowerArm'].head).normalized(), c[S + '_hand'])
    if c.get('hair'):
        for i in range(5, 13):
            n = f'J_Sec_Hair2_{i:02d}'
            if n in arm.pose.bones: sf.rot_world(arm, n, k, -c['hair'])
    for s in c['grip']: sf.grip(arm, s)
    for s in c['claw']:
        g = dict(sf.GRIP); sf.GRIP.update({'1': 15, '2': 30, '3': 25}); sf.grip(arm, s); sf.GRIP.clear(); sf.GRIP.update(g)
    face = bpy.data.objects.get('Face')
    if face and face.data.shape_keys:
        for kk, vv in c['expr'].items():
            kb = face.data.shape_keys.key_blocks.get(kk) or face.data.shape_keys.key_blocks.get('Face_Blendshape.' + kk); assert kb, kk; kb.value = vv
