"""Stance and walk as motion. Quadra: straight lines, square corners, holds. Vektor: loose, off-axis, everything arrives a little late.
Feet are solved: a planted foot stands still on the floor while the body travels."""
import bpy,math,mathutils,numpy as np
from props import R_,U_,D_
V=mathutils.Vector
# ---------------- CONFIG ----------------
# metres the fighter travels per walk picture (12.5 game px, unchanged in the game)
STEP_M=.1695
# pictures per loop, and how long each stays on screen in 60ths of a second
from gv_const import CLIPS
# simulated frames per picture, at SIM_FPS
SUB={'idle':13,'walk':3}; SIM_FPS=48
# share of the walk loop a foot stays on the floor
DUTY=.56
# stance feet: place along the picture, place in depth, heel lift, turn-out in degrees (0 = toward the rival)
FEET={'grid':{'L':(.36,-.10,0,8),'R':(-.35,.09,16,22)},'constellation':{'L':(.33,-.09,7,8),'R':(-.37,.09,30,26)}}
# share of the stance turn-out kept in the walk
YAW_WALK={'grid':.8,'constellation':.5}
# hip height over the floor in stance and walk, hip place along the picture
HIPS={'grid':(.715,.725,.0),'constellation':(.780,.800,.0)}
# whole body turned toward the rival, degrees
TURN=8
# spring that carries hair and floating shapes: stiffness (1/s2), damping
SPRING={'grid':(320,20),'constellation':(110,8)}
# ----------------------------------------
sm=lambda t:t*t*(3-2*t)
def corner(t,P):
    """square path: hold on each corner, quick straight move between"""
    n=len(P); k=t*n; i=int(k)%n; f=k-int(k); f=0 if f<.5 else (f-.5)*2; a,b=P[i],P[(i+1)%n]; return [x+(y-x)*f for x,y in zip(a,b)]
def body(fid,clip,t):
    """hips: along, depth, up; spine: tilt in the picture, forward lean, twist; head tilt, twist; arm swings"""
    s=lambda k=1,p=0:math.sin(2*math.pi*(k*t+p)); c=lambda k=1,p=0:math.cos(2*math.pi*(k*t+p))
    if clip=='idle':
        if fid=='grid':
            r,u,a=corner(t,[(-.040,.016,0),(-.040,-.040,0),(.045,-.040,1),(.045,.016,1)]); return dict(r=r,d=0,u=u,tilt=0,twist=-4*a,head=0,look=4*a,front=(0,9*a),back=(0,-9*a),heel=(0,10*a))
        return dict(r=.055*s(),d=.02*c(),u=.045*c(1,.04)-.020,tilt=6*s(1,-.08),twist=7*s(1,-.12),head=-7*s(1,-.20),look=-5*s(1,-.14),front=(9*s(1,-.22),10*c(1,-.18)),back=(-8*s(1,-.25),9*c(1,-.2)),heel=(9*max(0,c(1,.04)),10*c(1,.04)))
    if fid=='grid':
        q=1 if (t%1)<.5 else -1; e=sm(min(1,(t%.5)/.12)); a=q*(2*e-1); return dict(r=0,d=.012*a,u=.012*(1-abs(1-4*((t%.5)))),tilt=0,twist=13*a,head=0,look=-11*a,front=(-4*a,9*a),back=(5*a,-15*a),heel=(0,0))
    return dict(r=.012*s(2),d=.045*s(1,.0),u=.030*s(2,-.12),tilt=-7*s(1,.02),twist=13*c(1,-.02),head=8*s(1,-.08),look=-9*c(1,-.08),front=(-7*s(1,-.12),14*c(1,-.14)),back=(6*s(1,-.14),-15*c(1,-.12)),heel=(0,0))
def foot(fid,clip,S,t,b):
    """ball of the foot (along, depth, up), heel pitch, yaw"""
    r,d,p,y=FEET[fid][S]
    if clip=='idle': return r,d,0,p+b['heel'][0 if S=='L' else 1],y
    L=STEP_M*8; t=(t+(0 if S=='L' else .5))%1; d*=.75 if fid=='grid' else .35; y*=YAW_WALK[fid]; front=.335
    if t<DUTY:
        e=t/DUTY; roll=sm(max(0,(e-.52)/.48)); return front-L*t,d,0,(-12 if fid=='constellation' else -4)*max(0,1-e/.12)+(34 if fid=='grid' else 46)*roll,y
    e=(t-DUTY)/(1-DUTY); a=front-L*DUTY
    if fid=='grid':
        # up, across, down: the swinging foot draws a square
        x=sm(min(1,max(0,(e-.04)/.72))); h=.16*min(1,e/.22,(1-e)/.20); return a+(front-a)*x,d,h,34*(1-sm(min(1,e/.85))),y
    x=sm(e)*.6+e*.4; h=.115*math.sin(math.pi*e**.8); return a+(front-a)*x,d+(.075 if S=='R' else -.075)*math.sin(math.pi*e),h,46*(1-e)**1.5-12*e**3,y
def solve(sf,arm,fid,clip,t,base,ex):
    # ex: extra heel lift per foot and hip drop, raised by poses() until every joint is inside its limit
    P=arm.pose.bones; B=arm.data.bones; up=lambda:bpy.context.view_layer.update()
    for n,m in base.items(): P[n].matrix_basis=m
    up(); b=body(fid,clip,t); W=lambda n:'J_Bip_'+n
    H=P[W('C_Hips')]; q=(P[W('L_UpperLeg')].head+P[W('R_UpperLeg')].head)/2; h=HIPS[fid]; want=R_*(h[2]+b['r'])+D_*b['d']+U_*(h[0 if clip=='idle' else 1]+b['u']-ex['drop']); H.matrix=mathutils.Matrix.Translation(want-q)@H.matrix.copy(); up()
    R=lambda n,ax,d: sf.rot_world(arm,W(n),ax,d) if abs(d)>1e-4 else None
    for n,k in(('C_Hips',-.35),('C_Spine',.5),('C_Chest',.5),('C_UpperChest',.35)): R(n,D_,-b['tilt']*k); R(n,'Z',b['twist']*(k if n!='C_Hips' else -.5))
    R('C_Hips','Z',TURN); R('C_Head','Z',-TURN*.6)
    R('C_Neck',D_,-b['head']*.4); R('C_Head',D_,-b['head']*.6); R('C_Head','Z',b['look'])
    for S,k in(('L','front'),('R','back')): R(S+'_UpperArm',D_,-b[k][1]*.6); R(S+'_UpperArm','Z',b[k][0]*.6); R(S+'_LowerArm',D_,-b[k][1]*.6)
    fy=math.atan2(R_.x,-R_.y)            # turn that points a foot at the rival
    F={}
    for S in'LR':
        r,d,z,pit,yaw=foot(fid,clip,S,t,b); pit+=ex[S]; f0,t0=B[W(S+'_Foot')].head_local,B[W(S+'_ToeBase')].head_local
        rot=mathutils.Matrix.Rotation(fy-math.radians(yaw),3,'Z')@mathutils.Matrix.Rotation(math.radians(pit),3,'X'); ball=R_*r+D_*d+U_*(t0.z+z); F[S]=(rot,mathutils.Matrix.Rotation(fy-math.radians(yaw),3,'Z')@mathutils.Matrix.Rotation(math.radians(min(pit,0)),3,'X'),ball+rot@(f0-t0))
    over=0
    for S in'LR':
        hip=P[W(S+'_UpperLeg')].head.copy(); a=F[S][2]; l1=(B[W(S+'_LowerLeg')].head_local-B[W(S+'_UpperLeg')].head_local).length; l2=(B[W(S+'_Foot')].head_local-B[W(S+'_LowerLeg')].head_local).length
        v=a-hip; L=v.length; mx=(l1+l2)*.996; over=max(over,L-mx); L=min(L,mx); n=v.normalized(); yaw=foot(fid,clip,S,t,b)[4]; k=mathutils.Matrix.Rotation(fy-math.radians(yaw),3,'Z')@V((0,-1,0)); k=(k-n*k.dot(n)).normalized()
        x=(l1*l1-l2*l2+L*L)/(2*L); y=math.sqrt(max(0,l1*l1-x*x)); knee=hip+n*x+k*y
        sf._aim(arm,W(S+'_UpperLeg'),W(S+'_LowerLeg'),(knee-hip).normalized()); sf._aim(arm,W(S+'_LowerLeg'),W(S+'_Foot'),(a-knee).normalized())
    import io,contextlib
    with contextlib.redirect_stdout(io.StringIO()): sf.fix_all_hinges(arm)
    for S in'LR':
        for n,m in((S+'_Foot',F[S][0]),(S+'_ToeBase',F[S][1])): p=P[W(n)]; p.matrix=mathutils.Matrix.Translation(p.head.copy())@(m@B[W(n)].matrix_local.to_3x3()).to_4x4(); up()
    return over
def poses(sf,arm,fid,clip):
    """list of basis matrices, one per picture"""
    import io,contextlib,gv_poses,pose_check as pc
    hid=[o for o in bpy.data.objects if o.type=='MESH' and not o.hide_viewport]
    for o in hid: o.hide_viewport=True
    with contextlib.redirect_stdout(io.StringIO()): gv_poses.stance(sf,arm,fid)
    bpy.context.view_layer.update(); base={b.name:b.matrix_basis.copy() for b in arm.pose.bones}; out=[]; tr=[]; n=len(CLIPS[fid,clip]); T=times(fid,clip)
    for i in range(n):
        ex={'L':0,'R':0,'drop':0}
        for k in range(8):
            ov=solve(sf,arm,fid,clip,T[i],base,ex); bpy.context.view_layer.update(); P=arm.pose.bones; j=pc.judge(pc.measure(arm)); bad=False
            for q in j:
                if 'ankle_flex' in q: ex[q[0]]+=float(q.split('ankle_flex')[1].split()[0])-27; bad=True
            if ov>.001: ex['drop']+=ov*.8+.002; bad=True
            if not bad: break
        g=lambda q:P['J_Bip_'+q].head.copy()
        print('GATE',fid,clip,i,'joints',j or 'PASS','| leg short cm',round(max(0,ov)*100,1)) if j or ov>.003 else None; print('BALL',i,[(round(g(S+'_ToeBase').dot(R_),3),round(g(S+'_ToeBase').z,3)) for S in'LR'])
        out.append({b.name:b.matrix_basis.copy() for b in P}); tr.append({k:g(q) for k,q in(('head','C_Head'),('hand','L_Hand'),('knee','L_LowerLeg'),('back','C_UpperChest'),('wand','R_Hand'))})
    for o in hid: o.hide_viewport=False
    return out,tr
def times(fid,clip):
    # the walk goes by distance, so its pictures are even; a stance picture sits at the start of its hold
    n=len(CLIPS[fid,clip]); return [i/n+(1e-6) for i in range(n)]
def lag(fid,clip,tr,i):
    """how far each loose thing trails behind its anchor at picture i: a damped spring run over four loops"""
    d=CLIPS[fid,clip]; k,c=SPRING[fid]; o={}
    for n in tr[0]:
        p=tr[0][n].copy(); v=V(); m=sum((q[n] for q in tr),V())/len(tr)
        for loop in range(4):
            for j in range(len(tr)):
                a,b=tr[j-1][n],tr[j][n]; T=d[j-1]/60; N=max(1,round(T*240))
                for s in range(N): x=a.lerp(b,(s+1)/N); v+=((x-p)*k-v*c)/240; p+=v/240
                if loop==3 and j==i: o[n]=p-tr[j][n]
    return o
def key(arm,P,clip,start,settle):
    """rest at 1, first pose at start, then two loops from start+settle; returns the frame of each picture in the second loop"""
    sub=SUB[clip]; n=len(P); last={}
    def put(m,f):
        for b in arm.pose.bones:
            l,r,_=m[b.name].decompose(); b.rotation_mode='QUATERNION'
            if b.name in last and last[b.name].dot(r)<0: r=-r
            last[b.name]=r; b.location=l; b.rotation_quaternion=r; b.keyframe_insert('location',frame=f); b.keyframe_insert('rotation_quaternion',frame=f)
    put({b.name:mathutils.Matrix() for b in arm.pose.bones},1); put(P[0],start); s=start+settle
    for i in range(2*n+1): put(P[i%n],s+i*sub)
    return [s+(n+i)*sub for i in range(n)]
