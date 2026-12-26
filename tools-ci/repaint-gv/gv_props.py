"""Hair and props. Quadra: blunt bob, ruler staff. Vektor: spikes, orbit wand, floating discs and wedges."""
import bpy,math,random,mathutils,numpy as np
from props import tube,R_,U_,D_
V=mathutils.Vector
# how far hair and floating shapes trail behind (set per picture by gvclip), and (clip, phase)
LAG={}; PHASE=('still',0)
# set per picture by gv_moves.props: staff slid through the hand, wand direction, floating shapes at the palm and the knee moved
GRIP=0; WAND=None; FLY=(0,0); KF=(0,0)
trail=lambda n:LAG.get(n,V())
def solid(name,parts,smooth=False):
    """parts: (verts, faces, class); rest = own local place"""
    vs,fs,cl,rs=[],[],[],[]
    for i,(v,f,c) in enumerate(parts):
        b=len(vs); m=sum((V(q) for q in v),V())/len(v); vs+=[tuple(q) for q in v]; fs+=[tuple(b+k for k in q) for q in f]; cl+=[c]*len(f); rs+=[(i+(V(q)-m).dot(R_),(V(q)-m).dot(U_),(V(q)-m).dot(D_)) for q in v]
    me=bpy.data.meshes.new(name); me.from_pydata(vs,[],fs); me.update(); o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o)
    me.attributes.new('rest','FLOAT_VECTOR','POINT').data.foreach_set('vector',np.array(rs,'f').ravel()); me.attributes.new('cls','INT','FACE').data.foreach_set('value',cl)
    if smooth: [setattr(p,'use_smooth',True) for p in me.polygons]
    return o
def prism(P,d,c):
    n=len(P); v=[p-d for p in P]+[p+d for p in P]; return (v,[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(k,(k+1)%n,n+(k+1)%n,n+k) for k in range(n)],c)
def box(a,b,s,u,c): return prism([a-s-u,a+s-u,a+s+u,a-s+u],V(),c) if 0 else ([a-s-u,a+s-u,a+s+u,a-s+u,b-s-u,b+s-u,b+s+u,b-s+u],[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],c)
def disc(c,r,t,k,cl,nrm=None):
    n=(nrm or D_).normalized(); s=n.cross(U_).normalized(); u=s.cross(n); P=[c+(s*math.cos(a)+u*math.sin(a))*r for a in np.linspace(0,2*math.pi,k,endpoint=False)]; return prism(P,n*t,cl)
def skull(ob,arm):
    hb=arm.data.bones['J_Bip_C_Head']; M=arm.pose.bones['J_Bip_C_Head'].matrix@hb.matrix_local.inverted(); gi=ob.vertex_groups['J_Bip_C_Head'].index
    H=np.array([v.co for v in ob.data.vertices if any(g.group==gi and g.weight>.95 for g in v.groups)]); top=H[:,2].max(); up=H[H[:,2]>top-.13]
    return M,V((0,(up[:,1].min()+up[:,1].max())/2,top-.095)),V((up[:,0].max(),(up[:,1].max()-up[:,1].min())/2,.095)),top
def bob(ob,arm):
    # flat ribbons from the crown straight down to one ruled line: fringe at the brow, sides at the jaw
    M,c,ax,top=skull(ob,arm); rnd=random.Random(3); paths=[]
    for ring,off in((0,.012),(1,.022)):
        N=44
        for i in range(N):
            az=2*math.pi*(i+.5*ring)/N; d=abs(math.degrees((az+math.pi)%(2*math.pi)-math.pi)); front=d<(98 if math.sin(az)>0 else 64)
            end=top-.074 if front else top-.225; P=[]
            for t in np.linspace(.03,1,10):
                a=t*math.pi/2; P.append(V((c.x+math.sin(az)*math.sin(a)*(ax.x+off),c.y-math.cos(az)*math.sin(a)*(ax.y+off),c.z+math.cos(a)*(ax.z+off))))
            e=P[-1]; P=[p for p in P if p.z>end]
            if not front:
                for z in np.linspace(c.z,end,7)[1:]: k=(c.z-z)/.13; P.append(V((e.x*(1+.04*k),c.y+(e.y-c.y)*(1+.02*k),z))+M.to_3x3().inverted()@(trail('head')*.9*k*k))
            else: P.append(V((P[-1].x*1.0,P[-1].y-.004,end)))
            A=[M@p for p in P]; hc=M@c; n=len(A); w=2*math.pi*(ax.y+off)/N*.62
            paths.append((A,[w*min(1,.25+s*.2) for s in range(n)],.22,[(p-hc).normalized() if s<8 else ((p-hc)-(M.to_3x3()@V((0,0,1)))*((p-hc).dot(M.to_3x3()@V((0,0,1))))).normalized() for s,p in enumerate(A)]))
    return tube('Hair',paths,9,6)
def staff(arm):
    P=arm.pose.bones; H=lambda n:P['J_Bip_L_'+n].head.copy(); T=lambda n:P['J_Bip_L_'+n].tail.copy()
    c=(H('Middle1')+H('Middle2')+H('Middle3')+T('Middle3'))/4; import gv_poses; ax=gv_poses.STAFF.normalized(); X=ax.cross(D_).normalized(); s,d=X*.011,D_*.011; slide=GRIP; low=min((c+ax*(slide-.52)).z,(c+ax*(slide+.50)).z)-.02; slide+=(-low/ax.z if low<0 and abs(ax.z)>.5 else 0); lo,hi=c+ax*(slide-.52),c+ax*(slide+.50); parts=[box(lo,hi,s,d,11)]
    S,D=X*.028,D_*.028
    parts+=[box(hi-ax*.13,hi,S,D,12),box(lo,lo+ax*.10,S,D,13)]
    for z,h in((hi-ax*.142,.012),(hi,.012),(lo-ax*.012,.012),(lo+ax*.10,.012)): parts.append(box(z,z+ax*h,S*1.12,D*1.12,14))
    for k in range(5): z=hi-ax*(.20+.055*k); parts.append(box(z,z+ax*.007,s*1.35,d*1.35,14))
    return solid('Staff',parts)
# length of the crown spikes, share of the first sample
SPIKE=.56
def spikes(ob,arm):
    M,c,ax,top=skull(ob,arm); parts=[]; rnd=random.Random(2); hc=M@c
    # one shell of short wedges, then nine long ones that make the crown in the picture plane
    ga=math.pi*(3-5**.5)
    def wedge(n,L,w,bend=V(),sides=4):
        b=M@V((c.x+n.x*(ax.x-.004),c.y+n.y*(ax.y-.004),c.z+n.z*(ax.z-.004))); d=(M.to_3x3()@n+bend).normalized(); s=d.cross(D_).normalized(); u=s.cross(d); P=[b+(s*math.cos(a)*w+u*math.sin(a)*w*.8) for a in np.linspace(0,2*math.pi,sides,endpoint=False)]+[b+d*L]
        return (P,[tuple(range(sides))[::-1]]+[(k,(k+1)%sides,sides) for k in range(sides)],9)
    for i in range(170):
        z=1-2*(i+.5)/170; r=math.sqrt(1-z*z); a=i*ga; n=V((r*math.sin(a),-r*math.cos(a),z)); az=abs(math.degrees(math.atan2(n.x,-n.y))); el=math.degrees(math.asin(n.z))
        if el<np.interp(az,[0,30,60,85,100,130,180],[40,35,18,-6,-18,-36,-46]): continue
        parts.append(wedge(n,.060+.03*rnd.random(),.036,(M.to_3x3()@V((0,.5,.2)))))
    inv=M.to_3x3().inverted()
    for k,(a,L) in enumerate(((22,.15),(47,.19),(72,.17),(97,.22),(122,.18),(147,.21),(172,.16),(196,.17),(219,.12))):
        d=inv@(R_*math.cos(math.radians(a))+U_*math.sin(math.radians(a))); n=(d+V((0,0,.0))).normalized(); parts.append(wedge(n,(L+.03)*SPIKE,.050,sides=4))
    solid('Hair',parts); return locks(ob,arm,M,c,ax,top)
def locks(ob,arm,M,c,ax,top):
    """long loose hair under the spikes: from the skull down past the shoulders, kept off the clothes, drawn back by the wind; thin pointed ribbons"""
    from mathutils.bvhtree import BVHTree
    dg=bpy.context.evaluated_depsgraph_get(); T=[BVHTree.FromObject(bpy.data.objects[n],dg) for n in('Coat','Shirt')]; rnd=random.Random(5); paths=[]; hc=M@c; back=V((0,1,0))
    for ring,off,N in((0,.004,34),(1,.018,30)):
        for i in range(N):
            az=2*math.pi*(i+.5*ring)/N; d=math.degrees((az+math.pi)%(2*math.pi)-math.pi); ad=abs(d)
            if ad<62: continue
            side=ad<100; L=rnd.uniform(.26,.36) if side else rnd.uniform(.36,.50); P=[]
            for t in np.linspace(.2,1,6): a=t*math.pi/2; P.append(M@V((c.x+math.sin(az)*math.sin(a)*(ax.x+off),c.y-math.cos(az)*math.sin(a)*(ax.y+off),c.z+math.cos(a)*(ax.z+off))))
            p=P[-1].copy(); out=(p-hc); out.z=0; out.normalize(); n=14; ph=rnd.uniform(0,6.3); bl=.10 if side else .42
            for k in range(1,n+1):
                s=k/n; v=V((0,0,-1))+back*(bl*s**1.3)+out*(.12*math.sin(s*5+ph)); p=p+v.normalized()*L/n+trail('head')*(1.5*(s*s-((k-1)/n)**2))
                for b in T:
                    q,nr,_,ds=b.find_nearest(p,.12)
                    if q is not None and (p-q).dot(nr)<.016: p=q+nr*.016
                P.append(p.copy())
            m=len(P); w=.021 if ring else .024; up=[]
            for k,q in enumerate(P): o_=q-hc; o_.z*=.2 if k>5 else 1; up.append(o_.normalized())
            paths.append((P,[w*(min(1,.4+k*.15) if k<m*.55 else max(.08,1-(k-m*.55)/(m*.45))) for k in range(m)],.30,up))
    return tube('Locks',paths,9,6)
def ringed(c,r,cols,t=.010):
    """disc with rings: outer to inner, each one a little nearer the viewer"""
    return [disc(c+D_*(.004*k),r*q,t,36,cl) for k,(q,cl) in enumerate(cols)]
def tri(a,b,c,cl,t=.010): return prism([a,b,c],D_*t,cl)
def bar(a,b,w,cl): x=(b-a).normalized(); s=x.cross(D_).normalized()*w; return box(a,b,s,D_*w,cl)
def orbit(arm):
    """classes: 30 red 31 yellow 32 blue 33 violet 34 black 35 cream"""
    P=arm.pose.bones; H=lambda S,n:P[f'J_Bip_{S}_{n}'].head.copy(); at=lambda c,x,y,z=0:c+R_*x+U_*y+D_*z; parts=[]
    # wand in the back hand: a long line with three discs round its end
    g=(H('R','Middle1')+H('R','Middle2')+H('R','Middle3'))/3; d=(WAND or (-R_*.60-U_*.80).normalized())+trail('wand')*1.2; d.normalize(); a,b=g-d*.05,g+d*.32
    parts+=[bar(a,b,.0085,34)]; parts+=ringed(b,.062,((1,34),(.86,30),(.45,31)))+ringed(at(b,-.10,.075),.036,((1,34),(.82,33)))+ringed(at(b,.075,-.09),.040,((1,34),(.82,31),(.4,34)))
    parts.append(bar(at(b,-.10,.075),at(b,.075,-.09),.005,34))
    # hover group over the front palm
    p=P['J_Bip_L_Middle1'].head.copy()+trail('hand')*1.1+U_*(.012*math.sin(2*math.pi*PHASE[1])); q=at(p,-.015+FLY[0],.15+FLY[1])
    parts+=[tri(at(q,.0,-.055),at(q,.155,-.02),at(q,.085,.115),31),tri(at(q,.012,-.05,-.012),at(q,.166,-.03,-.012),at(q,.088,.130,-.012),34)]+ringed(at(q,-.045,.045,.02),.056,((1,34),(.86,30),(.42,31)))+ringed(at(q,.13,-.075,.02),.034,((1,34),(.8,33)))
    parts.append(bar(at(q,-.12,.10),at(q,.20,-.11),.005,34))
    # wing on the back: red wedge, yellow disc, blue wedge
    s=P['J_Bip_C_UpperChest'].head.copy()+V((0,.17,.02))+trail('back')*1.3; s=at(s,-.02,.0,-.10)
    parts+=[tri(at(s,.02,-.02),at(s,-.36,.20),at(s,-.20,-.05),30),tri(at(s,.03,-.035,-.012),at(s,-.39,.215,-.012),at(s,-.21,-.068,-.012),34),
            tri(at(s,.02,-.06),at(s,-.31,-.16),at(s,-.17,-.26),31),tri(at(s,.03,-.05,-.012),at(s,-.337,-.158,-.012),at(s,-.168,-.283,-.012),34)]
    parts+=ringed(at(s,-.17,.19,.015),.074,((1,34),(.88,31),(.5,30),(.2,34)))+ringed(at(s,-.33,.02,.015),.044,((1,34),(.84,33),(.4,31)))
    parts.append(bar(at(s,-.42,-.14,.01),at(s,-.05,.30,.01),.006,34))
    # ring on the lower back wedge, and the small group in front of the front knee
    parts+=ringed(at(s,-.18,-.165,.015),.036,((1,34),(.84,33),(.40,31)))
    k=P['J_Bip_L_LowerLeg'].head.copy()
    if PHASE[0]=='walk': h=P['J_Bip_C_Hips'].head; k=h+R_*.27+U_*(k.dot(U_)-h.dot(U_))*.6-U_*.12+trail('back')*1.5      # walking: they float ahead of the hips, so no leg passes through them
    else: k+=trail('knee')*.9
    k=at(k,.185+KF[0],KF[1],.05)
    parts+=[tri(at(k,-.045,.0),at(k,.055,.065),at(k,.050,-.060),30),tri(at(k,-.066,.0,-.012),at(k,.067,.086,-.012),at(k,.062,-.081,-.012),34)]+ringed(at(k,.125,.004,.0),.052,((1,34),(.86,33),(.42,31)))+ringed(at(k,.045,-.115),.026,((1,34),(.8,31)))
    return solid('Orbit',parts)
def scalp(ob,arm,lims):
    # hair colour on the skull itself, so no bald strip shows between hair and brow
    M,c,ax,top=skull(ob,arm); gi=ob.vertex_groups['EYES'].index; ey={v.index for v in ob.data.vertices if any(g.group==gi for g in v.groups)}; o=[]
    for p in ob.data.polygons:
        q=p.center; k=21 if p.vertices[0] in ey else 20
        if q.z>top-.28 and k==20:
            d=V(((q.x-c.x)/ax.x,(q.y-c.y)/ax.y,(q.z-c.z)/ax.z)); az=abs(math.degrees(math.atan2(d.x,-d.y))); el=math.degrees(math.asin(max(-1,min(1,d.z/d.length))))
            if el>np.interp(az,[0,30,60,85,100,130,180],lims): k=9
        o.append(k)
    ob.data.attributes.new('cls','INT','FACE').data.foreach_set('value',o)
def finish(fid,quick=False):
    import fix; O=bpy.data.objects; arm,ob=O['Arm'],O['Body']
    import bmesh,gv_garment as gg; o=O['Shirt']; bm=bmesh.new(); bm.from_mesh(o.data); k=gg.CFG[fid]['arm']-.03; rl=bm.verts.layers.float_vector['rest']
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if all(abs(v[rl].x)<k for v in f.verts)],context='FACES'); bm.to_mesh(o.data); bm.free()
    if fid=='grid': fix.fist(arm,'L'); fix.fist(arm,'R')
    else: fix.fist(arm,'R')
    if not quick: fix.SMOOTH.update({'Coat':3,'Trousers':5,'Shirt':4}); fix.smooth()
    scalp(ob,arm,[44,40,24,-2,-14,-34,-46] if fid=='grid' else [38,33,14,-8,-18,-36,-46]); hang(fid,ob,arm)
def hang(fid,ob,arm):
    if fid=='grid': bob(ob,arm); staff(arm)
    else: spikes(ob,arm); orbit(arm)
