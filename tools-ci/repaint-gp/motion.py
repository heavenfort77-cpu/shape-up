"""Stance loop and walk loop for Gilda and Pointelle. pose(fid,mot,ph,arm) puts the rig in the pose at phase ph (0..1). Feet by two-bone reach, so a standing foot stays where it stands."""
import bpy,math,mathutils
import looks,swirl_fighter as sf
from props import R_,U_,D_
V=mathutils.Vector
# ---------------- CONFIG ----------------
# simulated frames per loop, pictures per loop, loops before the pictures are taken, cloth time scale
N={'idle':32,'walk':48}
PICS=8
WARM=2
TSCALE={'idle':1.0,'walk':.42}
# cloth steps per frame, collision steps, gap to the shoes (m)
QUALITY,COLL,SHOE_GAP={'idle':6,'walk':9},{'idle':4,'walk':8},.022
# way travelled in one walk loop (m): 100 game px at each fighter's own size
STRIDE={'mosaic':1.60,'dot':1.44}
# share of the loop a foot stands on the floor
STAND=.54
# feet apart sideways (m), knee lift of the swinging foot (m), heel height while standing (m)
WIDE={'mosaic':.055,'dot':.045}
LIFT={'mosaic':.06,'dot':.075}
HEEL={'mosaic':.085,'dot':.150}
# ----------------------------------------
s=lambda x:math.sin(2*math.pi*x); c=lambda x:math.cos(2*math.pi*x)
up=lambda:bpy.context.view_layer.update()
FEET={}
def shift(arm,v):
    up(); h=arm.pose.bones['J_Bip_C_Hips']; m=h.matrix.copy(); m.translation=m.translation+V(v); h.matrix=m; up()
def reach(arm,S,ank,toe):
    """hip, knee, ankle onto the ankle point; knee forward; foot points along toe"""
    P=arm.pose.bones; B=arm.data.bones; n=lambda b:f'J_Bip_{S}_{b}'; up(); H=P[n('UpperLeg')].head.copy(); l1=(B[n('LowerLeg')].head_local-B[n('UpperLeg')].head_local).length; l2=(B[n('Foot')].head_local-B[n('LowerLeg')].head_local).length
    A=V(ank); d=A-H; L=min(d.length,(l1+l2)*.997); u=d.normalized(); f=V((.10 if S=='L' else -.10,-1,0)); f=(f-u*f.dot(u)).normalized(); x=(l1*l1-l2*l2+L*L)/(2*L); h=math.sqrt(max(1e-6,l1*l1-x*x)); K=H+u*x+f*h
    sf._aim(arm,n('UpperLeg'),n('LowerLeg'),(K-H).normalized()); up(); k=P[n('LowerLeg')].head.copy(); sf._aim(arm,n('LowerLeg'),n('Foot'),(H+u*L-k).normalized()); sf._aim(arm,n('Foot'),n('ToeBase'),V(toe).normalized()); return d.length-L
def foot(fid,ph,S):
    """walk: ankle point and toe direction of one foot"""
    u=(ph+(0 if S=='L' else .5))%1; W=STRIDE[fid]; half=W*STAND/2; x=WIDE[fid]*(1 if S=='L' else -1); hh=HEEL[fid]
    if u<STAND:
        t=u/STAND; y=-half+W*u; end=max(0,(t-.62)/.38); z=hh+.095*end**1.6*(1 if fid=='mosaic' else .55); y-=.050*end**1.6; pit=(.42*max(0,1-t/.16) if fid=='mosaic' else 0)-(1.05*end if fid=='mosaic' else .34*end)
        flat=-.42 if fid=='mosaic' else -1.15
        return (x,y,z),(0.06*(1 if S=='L' else -1),-1,flat+pit)
    t=(u-STAND)/(1-STAND); e=t*t*(3-2*t); y0=half-.050; y=y0+(-half-y0)*e; z0=hh+(.095 if fid=='mosaic' else .052); z=z0*(1-t)+hh*t+LIFT[fid]*math.sin(math.pi*t)**1.2
    a=-1.47+(1.47)*t; return (x,y,z),(0,-1,(a if fid=='mosaic' else -1.65+.5*t))
def torso(fid,arm,d={}):
    R=lambda b,ax,g: sf.rot_world(arm,'J_Bip_'+b,ax,g+d.get((b,ax),0))
    T=[('C_Hips','Z',-8),('C_Hips','X',-4),('C_Hips','Y',0),('C_Spine','X',-8),('C_Spine','Y',0),('C_Chest','X',-6),('C_UpperChest','X',-2),('C_Chest','Y',4),('C_Chest','Z',-6),('C_Neck','Z',10),('C_Neck','X',7),('C_Head','X',-3),('C_Head','Z',6),('C_Head','Y',-5)] if fid=='mosaic' else \
      [('C_Hips','Z',-6),('C_Hips','X',6),('C_Hips','Y',0),('C_Spine','X',9),('C_Spine','Y',0),('C_Chest','X',6),('C_UpperChest','X',-2),('C_Chest','Y',0),('C_Chest','Z',-10),('C_UpperChest','Z',-6),('C_Neck','Z',10),('C_Head','Z',8),('C_Neck','X',-11),('C_Head','X',-8),('C_Head','Y',0)]
    for t in T: R(*t)
def arms(fid,arm,L,Rr):
    A=lambda b,n,d: sf._aim(arm,'J_Bip_'+b,'J_Bip_'+n,V(d).normalized())
    for S,q in(('L',L),('R',Rr)): A(S+'_UpperArm',S+'_LowerArm',q[0]); A(S+'_LowerArm',S+'_Hand',q[1]); A(S+'_Hand',S+'_Middle1',q[2])
add=lambda a,b:tuple(p+q for p,q in zip(a,b))
def pose(fid,mot,ph,arm):
    if not FEET:
        looks.stance(fid,arm); P=arm.pose.bones
        for S in 'LR': FEET[S]=(P[f'J_Bip_{S}_Foot'].head.copy(),(P[f'J_Bip_{S}_ToeBase'].head-P[f'J_Bip_{S}_Foot'].head).normalized())
        FEET['hip']=P['J_Bip_C_Hips'].head.copy()
    for b in arm.pose.bones: b.matrix_basis.identity()
    if fid=='mosaic': L0=[(.42,-.88,.02),(.12,-.90,.42),(.05,-.25,.97)]; R0=[(-0.72, 0.127, -0.68),(0.021, -0.974, 0.22),(0.259, -0.931, -0.05)]
    else: L0=[(.35,-.93,-.10),(.05,-.93,.30),(0,-.97,0)]; R0=[(-.62,.10,-.78),(-.10,-.55,.83),(-.05,-.35,.93)]
    if mot=='idle':
        if fid=='mosaic':
            # one slow breath of gold: weight rolls from the back foot to the front foot, the disc floats up as the weight comes forward, everything above arrives later
            torso(fid,arm,{('C_Hips','Y'):3.5*s(ph),('C_Hips','X'):2*c(ph),('C_Spine','Y'):-3.5*s(ph-.06),('C_Chest','X'):-3.5*s(ph-.10),('C_Chest','Y'):-2.5*s(ph-.10),('C_Neck','X'):3*s(ph-.16),('C_Head','Y'):4*s(ph-.20)})
            shift(arm,V((.006,-.032,0))*s(ph)+V((0,.012,0))+V((0,0,-.006))*(.5-.5*c(2*ph))+V((0,0,FEET['hip'].z-arm.pose.bones['J_Bip_C_Hips'].head.z)))
            arms(fid,arm,[add(L0[0],(0,0,.13*s(ph-.12))),add(L0[1],(.05*s(ph-.2),0,.20*s(ph-.18))),add(L0[2],(0,-.25*s(ph-.26),0))],[add(R0[0],(0,-.10*s(ph-.12),.12*s(ph-.12))),add(R0[1],(-.10*s(ph-.2),0,.16*s(ph-.2))),add(R0[2],(0,0,.30*s(ph-.28)))])
        else:
            # light on the toes: two small bounces a loop with a held beat, front fingers play, parasol rocks against the body
            b=max(0,s(2*ph))**1.5; torso(fid,arm,{('C_Hips','Y'):3*s(ph),('C_Hips','Z'):4*s(ph),('C_Spine','Y'):-3*s(ph-.05),('C_Chest','X'):-3*b,('C_Chest','Z'):-4*s(ph-.08),('C_Neck','X'):2.5*b,('C_Head','Y'):5*s(ph-.15),('C_Head','Z'):-3*s(ph-.1)})
            shift(arm,V((0,-.018,0))*s(ph)+V((0,.004,-.012))+V((0,0,.026*b-.018))+V((0,0,FEET['hip'].z-arm.pose.bones['J_Bip_C_Hips'].head.z)))
            arms(fid,arm,[add(L0[0],(0,0,.12*s(ph-.10))),add(L0[1],(.08*s(ph-.16),0,.16*s(2*ph-.2))),add(L0[2],(0,0,.45*s(2*ph-.32)))],[add(R0[0],(0,.06*s(ph-.1),0)),add(R0[1],(-.07*s(ph-.14),.08*s(ph-.14),0)),R0[2]])
        for S in 'LR': reach(arm,S,FEET[S][0],FEET[S][1])
    else:
        # ph 0 = front (left) foot lands. The pelvis turns with the leading leg, the chest turns against it, the hips sink on landing and rise over the standing leg
        g=fid=='mosaic'; tw=c(ph); k=1 if g else 1.15
        torso(fid,arm,{('C_Hips','Z'):(9*tw)*k+4,('C_Hips','Y'):(3.5 if g else 5)*s(ph),('C_Spine','Y'):(-3 if g else -4.5)*s(ph-.03),('C_Chest','Z'):-10*c(ph-.04)*k,('C_Hips','X'):(2 if g else 3),('C_Chest','X'):(-2.5 if g else 3)*c(2*ph-.1),('C_Neck','Z'):4*c(ph-.08),('C_Head','X'):2*c(2*ph-.2),('C_Head','Y'):3*s(ph-.12)})
        shift(arm,V((.018*s(ph),0,0))+V((0,-.02,0)))
        up(); z=.795+.050*(.5-.5*c(2*ph-.04)) if g else .835+.070*(.5-.5*c(2*ph-.04)); shift(arm,(0,0,z-arm.pose.bones['J_Bip_C_Hips'].head.z))
        if g: arms(fid,arm,[add(L0[0],(0,0,.07*c(2*ph-.2))),add(L0[1],(.10*s(ph-.15),0,.13*c(2*ph-.3))),add(L0[2],(.06*s(ph-.15),-.08*c(2*ph-.4)-.16,0))],[add(R0[0],(0,.28*c(ph-.06),-.05)),add(R0[1],(-.10,.26*c(ph-.12),-.10+.10*s(ph))),add(R0[2],(0,.2*c(ph-.2),.25*s(ph-.2)))])
        else: arms(fid,arm,[add(L0[0],(0,0,.12*c(2*ph-.15))),add(L0[1],(.10*s(ph-.15),0,.16*c(2*ph-.25))),add(L0[2],(0,0,.40*c(2*ph-.4)))],[add(R0[0],(0,.16*c(ph-.05),0)),add(R0[1],(-.05*s(ph),.10*c(ph-.1),0)),R0[2]])
        F={S:foot(fid,ph,S) for S in 'LR'}; P=arm.pose.bones
        # hips come down until the standing foot can be reached
        for i in range(6):
            up(); over=max((V(F[S][0])-P[f'J_Bip_{S}_UpperLeg'].head).length-(sum((arm.data.bones[f'J_Bip_{S}_{a}'].head_local-arm.data.bones[f'J_Bip_{S}_{b}'].head_local).length for a,b in(('LowerLeg','UpperLeg'),('Foot','LowerLeg'))))*(.985) for S in 'LR')
            if over<=0: break
            shift(arm,(0,0,-over*1.05-.002))
        for S in 'LR': reach(arm,S,*F[S])
    sf.fix_all_hinges(arm)
    for S in 'LR': sf.untwist_forearm(arm,S)
    up()
def key(arm,f):
    for b in arm.pose.bones:
        q=b.rotation_quaternion.copy()
        if b.name in LAST and LAST[b.name].dot(q)<0: q.negate(); b.rotation_quaternion=q
        LAST[b.name]=q; b.keyframe_insert('location',frame=f); b.keyframe_insert('rotation_quaternion',frame=f)
LAST={}
