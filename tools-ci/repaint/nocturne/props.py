"""Hair, scarf and brush: big swirls drawn in the picture plane (camera yaw 50), built after the pose, same seed every time."""
import bpy, math, random, mathutils, numpy as np
V=mathutils.Vector
YAW=math.radians(50)
R_=V((math.cos(YAW),-math.sin(YAW),0)); U_=V((0,0,1)); D_=V((-math.sin(YAW),-math.cos(YAW),0))   # screen right, up, toward viewer
# ---------------- CONFIG ----------------
SEED=5
HAIR_N=150          # locks
HAIR_LEN=(.26,.46)  # metres past the skull
# big curls, top to bottom: length, wave, wind slope, curl radius, where the curl starts, turn direction, wave phase
CURLS=[(.50,.50,.10,.050,.50,1,.2),(.62,.40,-.16,.066,.52,-1,1.0),(.46,.45,-.42,.044,.48,1,.4),(.40,.35,-.85,.040,.45,-1,1.4)]
# share of the wave that travels from picture to picture
WAVE=.45
HAIR_OFF=.014       # hair thickness over the skull
# ----------------------------------------
def tube(name,paths,cls,sides=8):
    """paths: list of (points, half widths, flatness, up hints); uv-like rest = (path id, along, around)"""
    vs=[];fs=[];rest=[]
    for pi,(P,W,flat,up) in enumerate(paths):
        n=len(P); b=len(vs)
        for i,p in enumerate(P):
            t=(P[min(n-1,i+1)]-P[max(0,i-1)]).normalized(); s=t.cross(up[i]).normalized(); u=s.cross(t).normalized()
            for k in range(sides):
                a=2*math.pi*k/sides; vs.append(p+s*math.cos(a)*W[i]+u*math.sin(a)*W[i]*flat); rest.append((pi,i/(n-1),k/sides))
        for i in range(n-1):
            for k in range(sides): k2=(k+1)%sides; fs.append((b+i*sides+k,b+i*sides+k2,b+(i+1)*sides+k2,b+(i+1)*sides+k))
        fs.append(tuple(b+k for k in range(sides))[::-1]); fs.append(tuple(b+(n-1)*sides+k for k in range(sides)))
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in vs],[],fs); me.update()
    o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o)
    a=me.attributes.new('rest','FLOAT_VECTOR','POINT'); a.data.foreach_set('vector',np.array(rest,'f').ravel())
    c=me.attributes.new('cls','INT','FACE'); c.data.foreach_set('value',[cls]*len(me.polygons))
    for p in me.polygons: p.use_smooth=True
    return o
def spiral_path(p,v,L,n,turn,wind,curl,curl_at,sgn,bias=.0,flow=(0,0,0)):
    """walk in the picture plane: follow the wind with a wave, then wind up into a spiral"""
    out=[]; ds=L/n; ang=math.atan2(v.dot(U_),v.dot(R_)); dep=v.dot(D_); fx,fy,ph=flow; wind=(min(-.30,wind[0]+2.0*fx),wind[1]+1.5*fy+max(0,wind[0]+2.0*fx+.30)*.35); s=max(0,-fx); wa=math.atan2(wind[1],wind[0])
    # fast air pulls the wave flat and opens the curl
    turn*=1-.45*s; curl*=1+.9*s; curl_at+=(.93-curl_at)*.45*s
    for i in range(n):
        t=i/n
        if t<curl_at:
            tgt=wa+turn*(math.sin(t*5.2+bias)+min(1,1.6*t)*WAVE*(math.sin(t*5.2+bias-ph)-math.sin(t*5.2+bias))); d=(tgt-ang+math.pi)%(2*math.pi)-math.pi; ang+=d*min(1,ds*16)
        else:
            q=(t-curl_at)/(1-curl_at); ang+=sgn*ds*(1/curl)*(1+2.6*q*q)
        dep*=.93; p=p+(R_*math.cos(ang)+U_*math.sin(ang)+D_*dep*.5)*ds; out.append(p.copy())
    return out
def hair(ob,arm):
    rnd=random.Random(SEED); hb=arm.data.bones['J_Bip_C_Head']; M=arm.pose.bones['J_Bip_C_Head'].matrix@hb.matrix_local.inverted()
    gi=ob.vertex_groups['J_Bip_C_Head'].index
    H=np.array([v.co for v in ob.data.vertices if any(g.group==gi and g.weight>.95 for g in v.groups)]); top=H[:,2].max(); up=H[H[:,2]>top-.13]
    c=V((0,(up[:,1].min()+up[:,1].max())/2,top-.095)); ax=V((up[:,0].max(),(up[:,1].max()-up[:,1].min())/2,.095))
    print('HAIR skull',c[:],ax[:])
    pole=V((-.25,.80,-.55)).normalized()
    paths=[]; k=0
    ga=math.pi*(3-5**.5)
    for i in range(HAIR_N*3):
        z=1-2*(i+.5)/(HAIR_N*3); r=math.sqrt(1-z*z); a=i*ga; n=V((r*math.sin(a),-r*math.cos(a),z))
        az=abs(math.degrees(math.atan2(n.x,-n.y))); el=math.degrees(math.asin(n.z))
        lim=np.interp(az,[0,30,60,85,100,130,180],[48,46,32,6,-14,-34,-44])
        if el<lim: continue
        front=el<lim+14 and az<70
        P=[];q=n.copy(); ang=q.angle(pole); steps=max(4,int(ang/.10)); axis=q.cross(pole).normalized()
        stop=rnd.uniform(.25,.65)
        j=0
        while q.angle(pole)>stop and j<60:
            lift=HAIR_OFF*(1+.7*rnd.random())*(min(1,j/3) if front else 1)+(.022*math.sin(min(1,j/7)*math.pi) if front else 0)
            P.append(M@V((c.x+q.x*(ax.x+lift),c.y+q.y*(ax.y+lift),c.z+q.z*(ax.z+lift)))); q.rotate(mathutils.Quaternion(axis,.09)); j+=1
        if len(P)<3: P=[M@V((c.x+n.x*(ax.x+.01+.012*s),c.y+n.y*(ax.y+.01+.012*s),c.z+n.z*(ax.z+.008)-.012*s)) for s in range(3)]
        # clusters by height on the skull: each cluster winds into ONE big curl
        rh=max(-.09,min(.09,P[-1].dot(U_)-(M@c).dot(U_)-.0)); ci=min(len(CURLS)-1,int((.09-rh)/.1801*len(CURLS))); C=CURLS[ci]
        v=(P[-1]-P[-2]).normalized(); j2=rnd.gauss(0,1)
        T=spiral_path(P[-1],v,C[0]*(1+.05*j2),40,C[1],(-1,C[2]+.05*rnd.gauss(0,1)),C[3]*(1+.22*rnd.random()),C[4],C[5],bias=C[6],flow=arm.get('flow',(0,0,0)))
        A=P+T; m=len(A); W=[(.013+.009*rnd.random())*min(1,.35+s*.25)*(1 if s/m<.55 else max(.10,1-(s/m-.55)/.47)) for s in range(m)]
        hc=M@c
        paths.append((A,W,.34,[((p-hc).normalized()*.6+D_*.8) if s<len(P) else D_ for s,p in enumerate(A)])); k+=1
    print('HAIR locks',k)
    return tube('Hair',paths,9)
def ribbon(name,P,w,cls):
    n=len(P); W=[w*(.55+.45*math.sin(min(1,i/(n*.25))*math.pi/2))*(1 if i<n*.7 else 1-.62*(i-n*.7)/(n*.3)) for i in range(n)]
    # the band rolls slowly, so both faces and folds show
    up=[(D_*math.cos(.9*math.sin(i/n*7))+U_*math.sin(.9*math.sin(i/n*7))) for i in range(n)]
    return (P,W,.16,up)
def scarf(arm):
    nk=arm.pose.bones['J_Bip_C_Neck']; h=nk.head.copy(); t=arm.pose.bones['J_Bip_C_Head'].head.copy(); axis=(t-h).normalized(); c=h.lerp(t,.35)
    s=axis.cross(V((0,1,0))).normalized(); f=s.cross(axis).normalized(); wraps=[]
    for k in range(2):
        P=[c+axis*(.012*math.sin(a*1+k*2)+.018*k-.012)+s*math.cos(a)*(.072+.008*k)+f*math.sin(a)*(.078+.008*k) for a in np.linspace(0,2*math.pi,30)]
        wraps.append((P,[.022]*30,.55,[axis]*30))
    b=c-f*0+V((0,.075,0))-U_*.01
    if (b-c).dot(R_)>0: b=c-R_*.08
    tails=[ribbon('t',[b.copy()]+spiral_path(b,-R_*.8-U_*.3,.86,70,.45,(-1,-.30),.075,.60,1,bias=.3,flow=arm.get('flow',(0,0,0))),.040,10),
           ribbon('t',[b.copy()]+spiral_path(b-U_*.02,-R_*.6-U_*.7,.62,60,.40,(-1,-.75),.052,.62,-1,bias=1.6,flow=arm.get('flow',(0,0,0))),.032,10)]
    return tube('Scarf',wraps+tails,10,10)
def brush(arm):
    P=arm.pose.bones; H=lambda n:P['J_Bip_R_'+n].head.copy()
    ax=(H('Index1')-H('Little1')).normalized(); palm=(H('Middle1')+H('Middle3'))/2; T=lambda n:P['J_Bip_R_'+n].tail.copy(); mid=(H('Middle1')+H('Middle2')+H('Middle3')+T('Middle3'))/4
    print('BRUSH axis screen',round(ax.dot(R_),2),round(ax.dot(U_),2),round(ax.dot(D_),2))
    c=mid; a0=c-ax*.26; a1=c+ax*.24
    n=20; hP=[a0.lerp(a1,i/(n-1)) for i in range(n)]
    handle=(hP,[.006+.0045*math.sin(math.pi*min(1,i/n*1.2)) for i in range(n)],1,[D_]*n)
    fP=[a1+ax*(.012*i) for i in range(8)]; fer=(fP,[.013+.0012*i for i in range(8)],1,[D_]*8)
    b=fP[-1]; side=ax.cross(D_).normalized(); side=side if side.dot(R_)<0 else -side; tP=[];tW=[]
    for i in range(18):
        t=i/17; tP.append(b+ax*(.24*t)+side*(.085*t**3)); tW.append(.021+.026*math.sin(math.pi*min(1,t*1.25))**.9*(1-t*.3) if t<.75 else max(.002,.040*(1-t)/.25*.8))
    return tube('BrushHandle',[handle],11,12),tube('BrushFerrule',[fer],12,12),tube('BrushTuft',[(tP,tW,.75,[D_]*18)],13,16)
