"""Stances. Quadra: a square: upright spine, right angles in knee and elbows, staff upright at arm's length. Vektor: a triangle: long back leg, spine on the same diagonal, one hand high."""
import mathutils,math
from props import R_,U_,D_
V=mathutils.Vector
# Quadra's staff leans this many degrees toward the rival
TILT=16
STAFF=U_*math.cos(math.radians(TILT))+R_*math.sin(math.radians(TILT))
def stance(sf,arm,fid):
    R=lambda b,ax,d: sf.rot_world(arm,'J_Bip_'+b,ax,d); A=lambda b,n,d: sf._aim(arm,'J_Bip_'+b,'J_Bip_'+n,V(d).normalized())
    for b in arm.pose.bones: b.matrix_basis.identity()
    if fid=='grid':
        for b,ax,d in [('L_UpperLeg','X',-66),('L_LowerLeg','X',62),('L_UpperLeg','Y',10),('L_Foot','X',4),('R_UpperLeg','X',29),('R_LowerLeg','X',8),('R_UpperLeg','Y',-9),('R_Foot','X',-24),
            ('C_Hips','X',5),('C_Spine','X',6),('C_Chest','X',4),('C_Chest','Z',-8),('C_Spine','Z',-6),('C_Neck','Z',6),('C_Head','Z',10),('C_Neck','X',-7),('C_Head','X',-7)]: R(b,ax,d)
        A('L_UpperArm','L_LowerArm',(.34,-.50,-.80)); A('L_LowerArm','L_Hand',(.0,-1,.16)); A('L_Hand','L_Middle1',(.0,-1,.10))
        A('R_UpperArm','R_LowerArm',(-.42,.18,-1)); A('R_LowerArm','R_Hand',(-.02,-1,.02)); A('R_Hand','R_Middle1',(-.0,-1,.02))
        want,prop={'L':tuple(STAFF),'R':(0,-.05,1)},'L'
    else:
        for b,ax,d in [('L_UpperLeg','X',-56),('L_LowerLeg','X',50),('L_UpperLeg','Y',12),('L_Foot','X',4),('R_UpperLeg','X',26),('R_LowerLeg','X',7),('R_UpperLeg','Y',-12),('R_Foot','X',14),
            ('C_Hips','X',8),('C_Spine','X',7),('C_Chest','X',6),('C_Spine','Z',-8),('C_Chest','Z',-9),('C_UpperChest','Z',-6),('C_Neck','Z',8),('C_Head','Z',10),('C_Neck','X',-12),('C_Head','X',-10)]: R(b,ax,d)
        A('L_UpperArm','L_LowerArm',(.40,-.85,-.35)); A('L_LowerArm','L_Hand',(.10,-.90,.36)); A('L_Hand','L_Middle1',(.05,-.85,.50))
        A('R_UpperArm','R_LowerArm',(-.50,.62,-.80)); A('R_LowerArm','R_Hand',(-.50,.52,-.80)); A('R_Hand','R_Middle1',(-.50,.52,-.80))
        want,prop={'R':(-.45,.45,-.80)},'R'
    sf.fix_all_hinges(arm)
    for S in 'LR': sf.untwist_forearm(arm,S)
    if fid=='constellation': sf.untwist_upper(arm,'R'); sf.untwist_forearm(arm,'R')
    import math,bpy
    P=arm.pose.bones
    if fid=='grid':
        for S in want:
            for b,share in((S+'_LowerArm',.55),(S+'_Hand',1)):
                bpy.context.view_layer.update(); f=(P[f'J_Bip_{S}_Hand'].head-P[f'J_Bip_{S}_LowerArm'].head).normalized(); k=P[f'J_Bip_{S}_Index1'].head-P[f'J_Bip_{S}_Little1'].head
                k=(k-f*k.dot(f)).normalized(); w=V(want[S]); w=(w-f*w.dot(f)).normalized(); a=math.degrees(math.atan2(f.dot(k.cross(w)),k.dot(w))); print('GATE roll',S,round(a)); R(b,f,a*share)
        sf.grip(arm,'L'); sf.grip(arm,'R')
    else: sf.grip(arm,'R')
def soles(sf,arm,fid):
    """the camera is level, so both soles stand on one line: bend the back knee (then the foot) until they do"""
    import bpy,numpy as np
    B=bpy.data.objects['Boots']; side=np.array([v.co.x for v in B.data.vertices]) if B.data.shape_keys is None else None
    r=np.empty(len(B.data.vertices)*3,'f'); B.data.attributes['rest'].data.foreach_get('vector',r); side=r.reshape(-1,3)[:,0]
    def low():
        bpy.context.view_layer.update(); e=B.evaluated_get(bpy.context.evaluated_depsgraph_get()); q=np.empty(len(e.data.vertices)*3,'f'); e.data.vertices.foreach_get('co',q); z=q.reshape(-1,3)[:,2]; return z[side>0].min(),z[side<0].min()
    tot=0
    for k in range(60):
        l,r_=low()
        if r_>=l-.004: break
        sf.rot_world(arm,'J_Bip_R_LowerLeg','X',1.5); tot+=1.5
        if fid=='grid' and k%4==0: sf.rot_world(arm,'J_Bip_R_Foot','X',-1.5)
    print('GATE soles cm',[round(float(v)*100,1) for v in low()],'back knee +',tot)
