"""Moving Namiko and Wail: one continuous cloth run through the cycle, so cloth, hair and scarf follow the body.
move2.py wave|howl idle|walk check|sim OUTDIR   check = joints and feet for every picture, no cloth"""
import sys,os,math,json,time; WHO,CLIP,MODE,OUT=sys.argv[1:5]
import bpy,mathutils,cast2,body,garment as g,swirl_fighter as sf,pose_check as pc,props,passes
from cast2 import V,tools,T_
# ---------------- CONFIG ----------------
# pictures per cycle, simulated frames between two pictures
N={'idle':int(os.environ.get('IDLE_N','4')),'walk':8}[CLIP]; SUB={'idle':32//N,'walk':2}[CLIP]
# simulated frames a second: walk cycle .476 s (12.5 game px a picture at 210 px a second), idle 1.0 s
FPS=34
# travel per picture in metres on the walking path
STEP=.215
# hip joint over the floor, rise and fall per step, sideways sway of the hips (m), lift of the swinging foot, foot distance from the middle
BODY={'wave':dict(h=.600,bob=.050,sway=.012,lift=.15,wide=.115),'howl':dict(h=.665,bob=.018,sway=.040,lift=.10,wide=.070)}[WHO]
CX,CZ={'wave':(.10,.62),'howl':(-.16,.80)}[WHO]
TAU=2*math.pi; F=V((0,-1,0))
# ----------------------------------------
def foot(p,half):
    """along the path, ankle lift, heel angle: the standing foot moves back at exactly the walking speed"""
    p%=1
    if p<.5: u=p*2; return half*(1-2*u),0,34*T_(.62,1.0,u)-16*(1-T_(0,.16,u))
    q=(p-.5)*2; e=q*q*(3-2*q); return -half+2*half*e,BODY['lift']*math.sin(math.pi*q)**.9,34*(1-T_(0,.35,q))-16*T_(.75,1,q)
def upper(p):
    """body lines: extra turns per bone, arm drift"""
    s=lambda a,k=1:math.sin(TAU*(k*p)-a)
    if WHO=='wave':
        # the swell: rises, curls over, crashes; arms are the water on both sides, one up while the other sinks
        if CLIP=='walk': X=[('C_Hips','X',5*s(.3,2)),('C_Spine','X',5*s(.9,2)),('C_Chest','X',5*s(1.5,2)),('C_UpperChest','X',3*s(2.1,2)),('C_Neck','X',-7*s(1.2,2)),('C_Head','X',-5*s(1.6,2)),('C_Spine','Z',5*s(.4)),('C_Chest','Z',5*s(.8)),('C_Neck','Z',-7*s(.7))]; k=1
        else: X=[('C_Hips','X',2*s(.3)),('C_Spine','X',3*s(.9)),('C_Chest','X',3*s(1.5)),('C_UpperChest','X',2*s(2.1)),('C_Neck','X',-5*s(1.2)),('C_Head','X',-3*s(1.6))]; k=.7
        return X,(0,.05*k*s(.8),.21*k*s(1.0)),(0,-.05*k*s(.8),k*(-.28-.11*s(1.4)))
    # Wail: the band runs up the body, hips first, head last
    k=1 if CLIP=='walk' else .75
    return [('C_Hips','Y',4*k*s(0)),('C_Spine','Y',-6*k*s(.8)),('C_Chest','Y',-6*k*s(1.5)),('C_UpperChest','Y',-4*k*s(2.2)),('C_Neck','Y',5*k*s(2.6)),('C_Head','Y',5*k*s(3.2)),('C_Spine','X',2.5*k*s(.5,2)),('C_Chest','X',2.5*k*s(1.2,2))],(.10*k*s(2.4),.05*k*s(1.0),.24*k*s(2.0)),(0,0,0)
def make(arm,p):
    R,A,H=tools(arm); X,aL,aR=upper(p); P=arm.pose.bones; hb=P['J_Bip_C_Hips']
    if WHO=='wave' and CLIP=='walk': X=X+[('C_Hips','X',-4)]
    getattr(cast2,'pose_'+WHO)(arm,X,aL,aR); bpy.context.view_layer.update()
    st=stance(arm) if CLIP=='idle' else None
    if CLIP=='walk':
        hz=BODY['h']+BODY['bob']*math.cos(TAU*2*(p-.25)); sx=BODY['sway']*math.sin(TAU*p+.4); half=STEP*2; T={'L':foot(p,half),'R':foot(p+.5,half)}
    mid=(H('L_UpperLeg')+H('R_UpperLeg'))/2
    if CLIP=='walk': want=V((sx,BASE['y'],hz))
    else: q=math.sin(TAU*p); want=BASE['mid']+V((0,-.012*math.sin(TAU*p-.5),-.020*q)) if WHO=='wave' else BASE['mid']+V((.022*q,-.010*math.cos(TAU*p),-.006*math.cos(2*TAU*p)))
    M=hb.matrix.copy(); M.translation+=want-mid; hb.matrix=M; bpy.context.view_layer.update()
    for S,sd in(('L',1),('R',-1)):
        x,up,he=T[S] if CLIP=='walk' else (0,0,0)
        for it in range(14):
            # a foot bends up 27 degrees at most: past that the heel comes off the floor
            if CLIP=='walk': t=V((sd*BODY['wide'],BASE['y']-x,ANK+up+.13*math.sin(math.radians(max(0,he))))); fd=he+24; fv=V((sd*.12,-math.cos(math.radians(fd)),-math.sin(math.radians(fd))))
            else: t=BASE[S+'a']; fv=BASE[S+'t']
            hp=H(f'{S}_UpperLeg'); a=(H(f'{S}_LowerLeg')-hp).length; c=(H(f'{S}_Foot')-H(f'{S}_LowerLeg')).length; d=t-hp; far[S]=d.length/(a+c); l=min(d.length,(a+c)*.996); u=d.normalized(); hint=F+V((sd*(.30 if WHO=='wave' else .10),0,0)); hint=(hint-u*hint.dot(u)).normalized()
            co=(a*a+l*l-c*c)/(2*a*l); k=hp+u*a*co+hint*a*math.sqrt(max(0,1-co*co)); sh=(hp+u*l-k).normalized(); fx=math.degrees(sh.angle(fv))-66
            if CLIP!='walk' or fx<=27: break
            he+=min(6,fx-26.5)
        A(f'{S}_UpperLeg',f'{S}_LowerLeg',k-hp); A(f'{S}_LowerLeg',f'{S}_Foot',sh); A(f'{S}_Foot',f'{S}_ToeBase',fv)
    sf.fix_all_hinges(arm); bpy.context.view_layer.update()
def stance(arm): return None
def quats(arm): return {b.name:(b.location.copy(),b.rotation_quaternion.copy()) for b in arm.pose.bones}
bpy.ops.wm.read_factory_settings(use_empty=True)
if WHO=='howl': body.HEAD_SCALE=1.06
import io,contextlib
if WHO=='wave': cast2.SKIRT,cast2.SLEEVE=(.97,.14)
if WHO=='wave' and CLIP=='walk': cast2.HANG,cast2.FRONT=.85,.36
# her long steps push the leg deeper through the front of the coat than an attack does
if WHO=='howl' and CLIP=='walk': cast2.BEHIND=.17
with contextlib.redirect_stdout(io.StringIO()): ob,sh,arm=body.build(WHO); objs=cast2.dress(WHO,ob,sh,arm)
for b in arm.pose.bones: b.rotation_mode='QUATERNION'
far={}; R,A,H=tools(arm); ANK=ANK0=H('L_Foot').z
with contextlib.redirect_stdout(io.StringIO()): getattr(cast2,'pose_'+WHO)(arm)
bpy.context.view_layer.update(); mid=(H('L_UpperLeg')+H('R_UpperLeg'))/2; BASE={'mid':mid,'y':mid.y-.06*(WHO=='howl')}
for S in 'LR': BASE[S+'a']=H(f'{S}_Foot'); BASE[S+'t']=(H(f'{S}_ToeBase')-H(f'{S}_Foot')).normalized()
# stance keeps both feet where they are; the floor of the walk is the floor of the stance
sole=lambda S:min(H(f'{S}_ToeBase').z-.025,H(f'{S}_Foot').z-ANK0)
FL=min(sole('L'),sole('R')); 
if CLIP=='walk': ANK+=FL; BODY['h']+=FL
TOT=N*SUB; Q=[]; bad=0
for f in range(TOT):
    with contextlib.redirect_stdout(io.StringIO()): make(arm,f/TOT)
    Q.append(quats(arm))
    if f%SUB==0:
        j=pc.judge(pc.measure(arm)); print('POSE',WHO,CLIP,f//SUB,j or 'PASS','reach',{k:round(v,2) for k,v in far.items()},'sole cm',{S:round(100*(sole(S)-FL),1) for S in'LR'}); bad+=bool(j)
print('GATE',WHO,CLIP,'bad',bad)
# ---- key: rest, settle into the cycle, then three rounds; the last one is used
S0=g.SIM_POSE; CY=3; END=S0+CY*TOT; last={}
def put(q,f):
    for b in arm.pose.bones:
        l,r=q[b.name]
        if b.name in last and last[b.name].dot(r)<0 or b.name not in last and r.w<0: r=-r
        last[b.name]=r; b.location=l; b.rotation_quaternion=r; b.keyframe_insert('location',frame=f); b.keyframe_insert('rotation_quaternion',frame=f)
idn={b.name:(V((0,0,0)),mathutils.Quaternion((1,0,0,0))) for b in arm.pose.bones}; put(idn,1)
for f in range(0,CY*TOT+1): put(Q[f%TOT],S0+f)
sc,cam=sf.scene_setup(); sc.render.use_freestyle=False; sc.cycles.samples=8; sc.cycles.use_denoising=True; sc.render.fps=FPS; sc.frame_end=END+2; os.makedirs(OUT,exist_ok=True); O=bpy.data.objects
for o in objs:
    if 'cloth' in o.modifiers:
        o.modifiers['cloth'].point_cache.frame_end=END+2
        # Namiko's wide sleeves turn inside out at true speed: the cloth gets more time per picture, so it hangs and trails
        if WHO=='wave': o.modifiers['cloth'].settings.time_scale=1.7; o.modifiers['cloth'].settings.quality=8
    if MODE in('check','redo') and 'cloth' in o.modifiers: o.modifiers.remove(o.modifiers['cloth']) if o.name=='Trousers' or 1 else 0
if MODE=='sim': g.SIM_END=END; t=time.time(); cut=END-TOT
DO=[int(x) for x in sys.argv[5].split(',')] if len(sys.argv)>5 else range(N)
for o in objs+[ob]:
    m=bpy.data.materials.new(o.name); m.use_nodes=True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value=(cast2.COL[o.name] if WHO=='wave' or o.name=='Body' else (.05,.06,.08))+(1,); o.data.materials.clear(); o.data.materials.append(m)
def props_on(p,first):
    ph=TAU*p*1.0; am=1.0 if CLIP=='walk' else .55
    if first:
        for n,i in(('Coat',5),('Trousers',5)): m=O[n].modifiers.new('sm','SMOOTH'); m.factor=.5; m.iterations=i; m=O[n].modifiers.new('sub','SUBSURF'); m.levels=m.render_levels=1
    with contextlib.redirect_stdout(io.StringIO()):
        L=[cast2.bob(ob,arm,ph,am),cast2.crest(ob,arm,ph,am),O['Tie']] if WHO=='wave' else [cast2.howl_hair(ob,arm,ph,am),cast2.howl_scarf(arm,ph,am)]
    for o,c in zip(L,((.03,.03,.05),(.05,.2,.4),(.7,.15,.03)) if WHO=='wave' else ((.12,.04,.02),(.7,.2,.03))): m=bpy.data.materials.new(o.name); m.use_nodes=True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value=c+(1,); o.data.materials.append(m)
    return L
def shoot(k):
    L=props_on(k/N,k==min(DO)); d=f'{OUT}/{CLIP}{k}'; os.makedirs(d,exist_ok=True)
    bpy.context.view_layer.update(); M=cast2.thaw(d) if MODE=='redo' else cast2.freeze(d) if MODE=='sim' else None
    if M:
        L+=cast2.stand_in(M)
        if WHO=='wave': L+=cast2.over(*M,ob)
        else: L+=cast2.legs_behind()
    if MODE in('sim','redo') and len(sys.argv)<=6:
        q=lambda p:(800+(p.dot(props.R_)-CX)*1600/1.72,800-(p.z-CZZ)*1600/1.72); j={'bones':{b.name:q(b.head) for b in arm.pose.bones},'floor':q(V((0,0,FL)))[1],'root':q(V((0,BASE['y'],0)))[0]}
        if WHO=='wave': pa=O['Crest']['path']; j['crest']=[q(V(pa[i:i+3])) for i in range(0,len(pa),3)]; j['w']=[w*1600/1.72 for w in O['Crest']['w']]
        json.dump(j,open(d+'/geo.json','w')); passes.run(d,1600,1600,1.72,CX,CZZ)
    else: cast2.look(sc,cam,ob,f'{d}.png',50,1.9,CZZ,CX,420)
    for o in L: bpy.data.objects.remove(o)
    for n in('Coat','Trousers','Sash','Boots','Body'):
        if n in O: O[n].hide_render=False
CZZ=(1.10 if WHO=='wave' else .82)
if MODE=="joints": sys.exit()
if MODE in("check","redo"):
    for k in DO: sc.frame_set(S0+k*SUB); shoot(k)
else:
    w=bpy.data.objects.new('wind',None); sc.collection.objects.link(w); bpy.context.view_layer.objects.active=w; w.location=(0,-2,1); w.rotation_euler=V((g.WIND)).to_track_quat('Z','Y').to_euler(); w.select_set(True); bpy.ops.object.forcefield_toggle(); w.field.type='WIND'; w.field.strength=55; w.field.noise=1.5; w.field.seed=4
    # fold modifiers wait until the cloth has run up to the last round; they do not change the cloth itself
    for f in range(1,END+1):
        sc.frame_set(f)
        k=(f-(END-TOT))/SUB
        if f>=END-TOT and f<END and k==int(k) and int(k) in DO: print('SHOOT',int(k),round(time.time()-t),flush=True); shoot(int(k)); sc.frame_set(f)
print('DONE',WHO,CLIP)
