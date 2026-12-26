"""Nocturne's new stance: a coiled low lunge. Hips turned, chest wound the other way, spine leaning over the front knee, front palm reaching, brush drawn back."""
import mathutils
def stance(sf,arm):
    V=mathutils.Vector; R=lambda b,ax,d: sf.rot_world(arm,'J_Bip_'+b,ax,d)
    A=lambda b,n,d: sf._aim(arm,'J_Bip_'+b,'J_Bip_'+n,V(d).normalized())
    for b in arm.pose.bones: b.matrix_basis.identity()
    for b,ax,d in [('C_Hips','X',16),('L_UpperLeg','X',-84),('L_LowerLeg','X',72),('L_UpperLeg','Y',10),('L_UpperLeg','Z',-4),('L_Foot','X',-4),
        ('R_UpperLeg','X',27),('R_LowerLeg','X',9),('R_UpperLeg','Y',-10),('R_Foot','X',-26),
        ('C_Spine','X',8),('C_Chest','X',9),('C_UpperChest','X',5),('C_Spine','Z',-9),('C_Chest','Z',-10),('C_UpperChest','Z',-8),
        ('C_Neck','Z',10),('C_Head','Z',8),('C_Neck','X',-18),('C_Head','X',-14)]: R(b,ax,d)
    # front arm: reaching guard, palm to the rival; back arm: elbow drawn back and high, forearm up with the brush
    A('L_UpperArm','L_LowerArm',(.35,-.80,-.50)); A('L_LowerArm','L_Hand',(.10,-.80,.55)); A('L_Hand','L_Middle1',(.05,-.35,.94))
    B=(-.70,.68,-.20)
    A('R_UpperArm','R_LowerArm',B); A('R_LowerArm','R_Hand',B); A('R_Hand','R_Middle1',B)
    sf.fix_all_hinges(arm)
    for S in 'LR': sf.untwist_forearm(arm,S)
    sf.untwist_upper(arm,'R'); A('R_LowerArm','R_Hand',(-.70,.68,-.04)); sf.untwist_forearm(arm,'R'); A('R_Hand','R_Middle1',(-.70,.68,.02))
    # roll forearm and hand until the brush stands up in the picture
    import math,bpy
    P=arm.pose.bones; want=V((-.25,.25,1)).normalized()
    for b,share in(('R_LowerArm',.6),('R_Hand',1)):
        bpy.context.view_layer.update(); f=(P['J_Bip_R_Hand'].head-P['J_Bip_R_LowerArm'].head).normalized(); k=(P['J_Bip_R_Index1'].head-P['J_Bip_R_Little1'].head)
        k=(k-f*k.dot(f)).normalized(); w=(want-f*want.dot(f)).normalized(); a=math.degrees(math.atan2(f.dot(k.cross(w)),k.dot(w))); print('GATE roll',round(a))
        R(b,f,a*share)
    sf.grip(arm,'R')
def make(sf,arm,name):
    import moves
    if name=='stance': stance(sf,arm)
    else: moves.make(sf,arm,name)
