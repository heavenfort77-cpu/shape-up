import bpy,sys,math,os,json,random
"""nudges arm directions until every joint is inside human limits, the brush points where the pose wants it and stays off the face: solve.py out.json pose,pose"""
bpy.ops.wm.read_factory_settings(use_empty=True)
import body,swirl_fighter as sf,pose_check as pc,moves,mathutils,io,contextlib,time
from props import R_,U_,D_
ob,sh,arm=body.build()
for o in list(bpy.data.objects):
    if o.type=='MESH': bpy.data.objects.remove(o)
V=mathutils.Vector; P=arm.pose.bones; H=lambda n:P['J_Bip_'+n].head
def over(m):
    t=0
    for j in m.values():
        for k,x in j.items():
            if k not in pc.LIM: continue
            L=pc.LIM[k]; L=L if isinstance(L,tuple) else (-L,L); e=max(L[0]+3-x,x-L[1]+3,0); t+=e+(4 if e>0 else 0)
    return t
nz=lambda t:tuple(V(t).normalized())
KEYS=('ru','rl','br','lu','ll','lh')
def cost(n,k,k0):
    with contextlib.redirect_stdout(io.StringIO()): moves.make(sf,arm,n,k,use_fix=False)
    bpy.context.view_layer.update(); j=over(pc.measure(arm)); q=(H('R_Index1')-H('R_Little1')).normalized(); want=moves.w(k0['br']); a=math.degrees(q.angle(want))
    c=(H('R_Index1')+H('R_Little1'))/2; hd=H('C_Head')+V((0,0,.09)); s=lambda v:V((v.dot(R_),v.dot(U_)))
    d=min((s(c+q*t*.05)-s(hd)).length for t in range(-9,20)); face=max(0,.17-d)*300
    dev=sum(math.degrees(moves.w(k[x]).angle(moves.w(k0[x]))) for x in KEYS if x!='br')
    return j*1.0+max(0,a-12)*.35+face+dev*.1,(round(j,1),round(a),round(d,2),round(dev))
out={}
for n in sys.argv[2].split(','):
    random.seed(7); k0=dict(moves.K[n]); b=k0; c,i=cost(n,k0,k0); t0=time.time(); i0=i; sz=.35
    while time.time()-t0<float(os.environ.get('T','10')) and c>1.2:
        k=dict(b); 
        for x in random.sample(KEYS,random.choice((1,1,2,3))): k[x]=tuple(p+random.gauss(0,sz) for p in nz(k[x]))
        c2,i2=cost(n,k,k0)
        if c2<c: b,c,i=k,c2,i2
        else: sz=max(.06,sz*.985)
    if i[0]>0 or b is not k0: out[n]={x:[round(p,3) for p in nz(b[x])] for x in KEYS}
    print('SOLVE',n,'joint,brush,face,dev',i0,'->',i,flush=True)
json.dump(out,open(sys.argv[1],'w'))
