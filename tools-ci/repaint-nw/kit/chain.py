"""One move of Namiko or Wail: the cloth runs through all its pictures, guides are shot on the way. chain.py WHO CHAIN sim|check|joints|redo OUTDIR [pictures]"""
import sys,os,math,json,time,io,contextlib; WHO,CHAIN,MODE,OUT=sys.argv[1:5]
import bpy,mathutils,cast2,body,garment as g,swirl_fighter as sf,pose_check as pc,props,passes,nwmoves as nm
from cast2 import V,tools
# ---------------- CONFIG ----------------
# picture frames a second of the simulation, how many times slower than the game the body moves while the cloth is worked out
FPS,SLOW=24,4
# frame at which the cloth hangs still on the first pose
SETTLE=84
# how late hair, crest and scarf follow the head: near the root, middle, tip (s)
TAUS=(.04,.09,.15)
# furthest the tip may trail behind (m)
FAR=.26
# pictures in which Wail's loose hair is drawn behind her rear arm
HAIR_BEHIND=('heavySwing','superSwing')
# how much Wail's hair and scarf sink per metre behind her head in low moves (m)
DROOP=.42
# air round the picture (m)
AIR=.06
# ----------------------------------------
IDLE=['stance','idle2','idle3','idle1','idle4','idle5']
def main():
    quiet=lambda:contextlib.redirect_stdout(io.StringIO()); ch=nm.CHAIN[CHAIN]; only=sys.argv[5].split(',') if len(sys.argv)>5 else [n for n,_ in ch if n not in nm.SEEN.get(CHAIN,[])]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if WHO=='howl': body.HEAD_SCALE=1.06
    if WHO=='wave': cast2.SKIRT,cast2.SLEEVE=(.97,.14)
    if WHO=='wave' and CHAIN in('sweep','low'): cast2.TILT=30
    with quiet(): ob,sh,arm=body.build(WHO); objs=cast2.dress(WHO,ob,sh,arm); B=nm.base(arm,WHO)
    for b in arm.pose.bones: b.rotation_mode='QUATERNION'
    H=lambda n:arm.pose.bones['J_Bip_'+n].head.copy(); O=bpy.data.objects; FL=min(H(f'{S}_ToeBase').z for S in 'LR'); root=B['mid'].copy(); Q={}; heads=[]; bad=0
    start=nm.START.get(CHAIN,'stance'); seq=[(start,0)]+ch
    for n,_ in seq:
        with quiet(): nm.make(arm,WHO,n,B)
        Q[n]={b.name:(b.location.copy(),b.rotation_quaternion.copy()) for b in arm.pose.bones}; j=pc.judge(pc.measure(arm)); bad+=bool(j); print('POSE',WHO,n,j or 'PASS')
    print('GATE',WHO,CHAIN,'bad',bad)
    if MODE=='joints': return
    fr=[(1,None),(g.SIM_POSE,start),(SETTLE,start)]; f=SETTLE; AT={}
    for n,t in ch: f+=max(4,round(t*FPS/60*SLOW)); fr.append((f,n)); AT[f]=n
    END=f; last={}
    for f,n in fr:
        for b in arm.pose.bones:
            l,r=Q[n][b.name] if n else (V((0,0,0)),mathutils.Quaternion()); r=r.copy()
            if b.name in last and last[b.name].dot(r)<0: r.negate()
            last[b.name]=r; b.location=l; b.rotation_quaternion=r; b.keyframe_insert('location',frame=f); b.keyframe_insert('rotation_quaternion',frame=f)
    sc,cam=sf.scene_setup(); sc.render.use_freestyle=False; sc.cycles.samples=8; sc.cycles.use_denoising=True; sc.render.fps=FPS; sc.frame_end=END+2; os.makedirs(OUT,exist_ok=True)
    for o in objs:
        if 'cloth' not in o.modifiers: continue
        if MODE!='sim': o.modifiers.remove(o.modifiers['cloth']); continue
        c=o.modifiers['cloth']; c.point_cache.frame_end=END+2; c.settings.time_scale=1.4; c.settings.keyframe_insert('time_scale',frame=SETTLE-1); c.settings.time_scale=1.7/SLOW if WHO=='wave' else 1.25/SLOW; c.settings.keyframe_insert('time_scale',frame=SETTLE); c.settings.quality=max(8,c.settings.quality)
    if MODE=='sim':
        # the floor: long cloth lies on it when the body goes down
        sc.frame_set(SETTLE); dg=bpy.context.evaluated_depsgraph_get(); lo=[]
        for o in objs+[ob]:
            if 'cloth' in o.modifiers: continue
            e=o.evaluated_get(dg); me=e.to_mesh(); lo.append(min((o.matrix_world@v.co).z for v in me.vertices)) if len(me.vertices) else None; e.to_mesh_clear()
        zf=min(lo); m=bpy.data.meshes.new('Floor'); m.from_pydata([(x*3,y*3,zf) for x,y in((-1,-1),(1,-1),(1,1),(-1,1))],[],[(0,1,2,3)]); fo=bpy.data.objects.new('Floor',m); fo.hide_render=True; sc.collection.objects.link(fo); fo.modifiers.new('col','COLLISION'); fo.collision.thickness_outer=.012; fo.collision.cloth_friction=20; print('FLOOR',round(zf,3))
        for o in objs:
            if 'cloth' in o.modifiers: c_=o.modifiers['cloth'].collision_settings.collection; c_.objects.link(fo) if c_ and fo.name not in c_.objects else None
    # the head's way in game time, for everything that comes after it
    sc.frame_set(SETTLE); h=H('C_Head'); lag=[h.copy() for _ in TAUS]; LAGS={}
    for f in range(SETTLE,END+1):
        sc.frame_set(f); h=H('C_Head'); dt=1/(FPS*SLOW)
        lag=[l+(h-l)*(1-math.exp(-dt/t)) for l,t in zip(lag,TAUS)]
        if f in AT: LAGS[f]=[(l-h)*min(1,FAR/max(1e-6,(l-h).length)) for l in lag]
    if MODE=='sim':
        w=bpy.data.objects.new('wind',None); sc.collection.objects.link(w); bpy.context.view_layer.objects.active=w; w.location=(0,-2,1); w.rotation_euler=V((g.WIND)).to_track_quat('Z','Y').to_euler(); w.select_set(True); bpy.ops.object.forcefield_toggle(); w.field.type='WIND'; w.field.strength=55; w.field.noise=1.5; w.field.seed=4
    for n,i in(('Coat',5),('Trousers',5)): m=O[n].modifiers.new('sm','SMOOTH'); m.factor=.5; m.iterations=i; m=O[n].modifiers.new('sub','SUBSURF'); m.levels=m.render_levels=1
    def shoot(f,n):
        bpy.context.view_layer.update(); ph=2*math.pi*(f-SETTLE)/(FPS*SLOW)/1.1; d=f'{OUT}/{n}'; os.makedirs(d,exist_ok=True); hd=H('C_Head'); nk=H('C_Neck'); cast2.LAG=LAGS[f]
        with quiet(): L=[cast2.bob(ob,arm,ph,.4),cast2.crest(ob,arm,ph,.4),O['Tie']] if WHO=='wave' else [cast2.howl_hair(ob,arm,ph,.4),cast2.howl_scarf(arm,ph,.4)]
        for o,k in zip(L,((.10,.34,.30),(.12,.55,1.0),(9,10,0)) if WHO=='wave' else ((.12,.50,.9),(.13,.80,1.0))): cast2.trail(o,hd if o.name!='Scarf' else nk,*k)
        # low moves: Wail's hair and scarf sink behind her, so the crouch stays low in the picture
        if WHO=='howl' and CHAIN in('sweep','low'):
            for o in L:
                iv=o.matrix_world.inverted()
                for v in o.data.vertices:
                    p=o.matrix_world@v.co; back=-(p-hd).dot(props.R_)-.10
                    if back>0: p.z-=DROOP*back; v.co=iv@p
        # Wail's loose hair lies behind a raised rear hand and sleeve; seen from the front the outline stays the same
        if WHO=='howl' and n in HAIR_BEHIND:
            for o in L:
                if not o.name.startswith('Hair'): continue
                iv=o.matrix_world.inverted()
                for v in o.data.vertices:
                    p=o.matrix_world@v.co; back=-(p-hd).dot(props.R_)-.10
                    if back>0: v.co=iv@(p-V(props.D_)*(.35*min(1,back/.06)))
        M=cast2.thaw(d) if MODE=='redo' else cast2.freeze(d) if MODE=='sim' else None
        if M:
            L+=cast2.stand_in(M)
            if WHO=='wave': L+=cast2.over(*M,ob)
            else: L+=cast2.legs_behind()
        bpy.context.view_layer.update()
        # the picture is cut to the figure
        dg=bpy.context.evaluated_depsgraph_get(); lo,hi=[1e9]*2,[-1e9]*2; import numpy as np
        for o in sc.objects:
            if o.type!='MESH' or o.hide_render: continue
            e=o.evaluated_get(dg); me=e.to_mesh(); co=np.empty(len(me.vertices)*3,'f'); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)@np.array(o.matrix_world.to_3x3()).T+np.array(o.matrix_world.translation); e.to_mesh_clear()
            for a,v in enumerate((co@np.array(props.R_),co[:,2])): lo[a]=min(lo[a],v.min()); hi[a]=max(hi[a],v.max())
        PX=1600/1.72; W,Hh=[int(math.ceil((hi[a]-lo[a]+2*AIR)*PX/10)*10) for a in(0,1)]; cx,cz=[(lo[a]+hi[a])/2 for a in(0,1)]; q=lambda p:(W/2+(p.dot(props.R_)-cx)*PX,Hh/2-(p.z-cz)*PX)
        j={'bones':{b.name:q(b.head) for b in arm.pose.bones},'floor':q(V((0,0,FL)))[1],'root':q(root)[0],'W':W,'H':Hh,'cx':cx,'cz':cz}
        if WHO=='wave': pa=O['Crest']['path']; j['crest']=[q(V(pa[i:i+3])) for i in range(0,len(pa),3)]; j['w']=[w*PX for w in O['Crest']['w']]
        json.dump(j,open(d+'/geo.json','w'))
        if MODE in('sim','redo') : passes.run(d,W,Hh,max(W,Hh)/PX,cx,cz)
        else: cast2.look(sc,cam,ob,f'{d}.png',50,2.3,.95,.2,420)
        for o in L: bpy.data.objects.remove(o)
        for k in('Coat','Trousers','Sash','Boots','Body'):
            if k in O: O[k].hide_render=False
        print('SHOT',WHO,n,W,Hh,round(time.time()-t0),flush=True)
    t0=time.time()
    for f in range(1,END+1) if MODE=='sim' else sorted(AT):
        sc.frame_set(f)
        if AT.get(f) in only: shoot(f,AT[f]); sc.frame_set(f)
    print('DONE',WHO,CHAIN,round(time.time()-t0))
main()
