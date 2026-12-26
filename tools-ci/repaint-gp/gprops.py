"""Hair, hats and hand props of Gilda and Pointelle, built on the posed rig (head and hand bones), same every time."""
import bpy,math,random,mathutils,numpy as np
from props import tube,spiral_path,R_,U_,D_
from looks import C
V=mathutils.Vector; Q=mathutils.Quaternion
# ---------------- CONFIG ----------------
# hair volume over the skull (m): sides and back, top
BOUFF={'mosaic':(.075,.085),'dot':(.018,.012)}
HAIRLINES={'mosaic':([0,30,60,82,100,130,180],[36,33,20,-12,-34,-42,-46]),'dot':([0,30,60,82,100,130,180],[38,36,22,-10,-36,-42,-46])}
PARASOL_R,PARASOL_DEEP,PARASOL_ARM=.33,.13,.50
DISC_R=.125
# Pointelle: True = long loose hair (as in her current picture), False = pinned up
LOOSE_HAIR=True
# loop phase and motion while moving (None = the approved still stance); swing of hair ends, ribbon ends (m) and rock of the parasol (degrees)
MOT=None
# action pictures: air stream felt by loose ends (right, up), -1..1; parasol direction (world vector) and how far it is open, 1 .. 0
FLOW=None
PAR=None
# how far a loose end streams at full speed (m): hair, ribbon
STREAM=(.30,.26)
SWING={'idle':(.050,.045,6),'walk':(.085,.070,9)}
def lag(t,back):
    # sideways and up-down travel of a loose end: a wave that runs from the root to the tip, later the further out it is
    if FLOW is not None: return (R_*FLOW[0]+U_*FLOW[1])*STREAM[back]*t**1.4+D_*(.02*math.sin(5*t+FLOW[2]))*t+U_*(.018*math.sin(6*t+FLOW[2]))*t
    if MOT is None: return V((0,0,0))
    ph,mot=MOT; A=SWING[mot][back]; k=2 if mot=='walk' else 1; w=2*math.pi*(ph*k-.62*t)
    return (-R_*(A*(math.sin(w)+(.55 if mot=='walk' else .1)))+U_*(A*.45*math.sin(w+1.1)))*t**1.3
# ----------------------------------------
def mesh(name,vs,fs,rest,cls):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in vs],[],fs); me.update(); o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o)
    a=me.attributes.new('rest','FLOAT_VECTOR','POINT'); a.data.foreach_set('vector',np.array(rest,'f').ravel()); c=me.attributes.new('cls','INT','FACE'); c.data.foreach_set('value',cls if isinstance(cls,list) else [cls]*len(fs))
    for p in me.polygons: p.use_smooth=True
    return o
def lathe(name,prof,F,cls,n=64,mod=lambda a,i:(1,0)):
    """prof=[(r,z,class?)]; F(x,y,z)->world. rest = (x,y,z) in the prop's own space"""
    vs=[];rs=[];fs=[];cl=[]
    for i,p in enumerate(prof):
        for k in range(n):
            a=2*math.pi*k/n; s,dz=mod(a,i); x,y,z=p[0]*s*math.cos(a),p[0]*s*math.sin(a),p[1]+dz; vs.append(F(x,y,z)); rs.append((x,y,z))
    for i in range(len(prof)-1):
        for k in range(n): k2=(k+1)%n; fs.append((i*n+k,i*n+k2,(i+1)*n+k2,(i+1)*n+k)); cl.append(prof[i][2] if len(prof[i])>2 else cls)
    return mesh(name,vs,fs,rs,cl)
def head_frame(ob,arm):
    hb=arm.data.bones['J_Bip_C_Head']; M=arm.pose.bones['J_Bip_C_Head'].matrix@hb.matrix_local.inverted(); gi=ob.vertex_groups['J_Bip_C_Head'].index
    H=np.array([v.co for v in ob.data.vertices if any(g.group==gi and g.weight>.95 for g in v.groups)]); top=H[:,2].max(); up=H[H[:,2]>top-.13]
    c=V((0,(up[:,1].min()+up[:,1].max())/2,top-.095)); ax=V((up[:,0].max(),(up[:,1].max()-up[:,1].min())/2,.095)); return M,c,ax
def hair(fid,ob,arm):
    M,c,ax=head_frame(ob,arm); rnd=random.Random(5); side,topv=BOUFF[fid]; HAIRLINE=HAIRLINES[fid]; paths=[]; N=230 if fid=='mosaic' else 190
    pole=V((0,.42,.90)).normalized() if fid=='mosaic' else V((0,.93,-.30)).normalized(); ga=math.pi*(3-5**.5)
    for i in range(N*3):
        z=1-2*(i+.5)/(N*3); r=math.sqrt(1-z*z); a=i*ga; n=V((r*math.sin(a),-r*math.cos(a),z)); az=abs(math.degrees(math.atan2(n.x,-n.y))); el=math.degrees(math.asin(n.z)); lim=np.interp(az,*HAIRLINE)
        if el<lim: continue
        q=n.copy(); T=q.angle(pole); 
        if T<.12: continue
        axis=q.cross(pole).normalized(); axis=(axis+q*.25*(1 if n.x>0 else -1)).normalized() if fid=='mosaic' else axis; m=max(5,int(T/.05)); P=[];U=[]; e0=min(1,(el-lim)/22)
        for j in range(m+1):
            t=j/m; e=min(1,e0+t*2.2); vol=(e**.6); hgt=max(0,q.z); off=.012+vol*(side*(1-.4*hgt)*(1-.35*max(0,-q.y))+topv*hgt*.7)*(1+.10*math.sin(i*1.7))
            P.append(M@V((c.x+q.x*(ax.x+off),c.y+q.y*(ax.y+off),c.z+q.z*(ax.z+off)))); U.append((P[-1]-M@c).normalized()); q=(q+(pole-q)*0).normalized(); q.rotate(Q(q.cross(pole).normalized() if q.angle(pole)>.03 else axis,min(T/m,q.angle(pole))))
        W=[(.017+.006*rnd.random())*(.45+.55*math.sin(math.pi*min(1,.25+.75*j/m))) for j in range(m+1)]; paths.append((P,W,.45,U))
    tube('Hair',paths,C['hair'])
    # inside of the volume, so no gap shows
    off=lambda n:.004+(side*(1-.4*max(0,n.z))+topv*max(0,n.z)*.7)*.72*min(1,max(0,(math.degrees(math.asin(max(-1,min(1,n.z))))-np.interp(abs(math.degrees(math.atan2(n.x,-n.y))),*HAIRLINE))/22))
    vs=[];fs=[];nu,nv=48,28
    for j in range(nv+1):
        for i in range(nu):
            a=2*math.pi*i/nu; b=math.pi*j/nv; n=V((math.sin(b)*math.sin(a),-math.sin(b)*math.cos(a),math.cos(b))); o=off(n); inn=math.degrees(math.asin(max(-1,min(1,n.z))))<np.interp(abs(math.degrees(math.atan2(n.x,-n.y))),*HAIRLINE); k=.80 if inn else 1; vs.append(M@V((c.x+n.x*(ax.x+o)*k,c.y+n.y*(ax.y+o)*k,c.z+n.z*(ax.z+o)*k)))
    for j in range(nv):
        for i in range(nu): fs.append((j*nu+i,j*nu+(i+1)%nu,(j+1)*nu+(i+1)%nu,(j+1)*nu+i))
    mesh('HairCore',vs,fs,[tuple(v) for v in vs],C['hair'])
    return M,c,ax
def coil(name,o,e1,e2,nm,r,turns,w,cls,flat=.6):
    P=[];n=int(turns*26)
    for i in range(n): t=i/(n-1); a=2*math.pi*turns*t; P.append(o+(e1*math.cos(a)+e2*math.sin(a))*r*(1-.86*t)+nm*(.035*t))
    return tube(name,[(P,[w*(1-.45*i/n) for i in range(n)],flat,[nm]*n)],cls,10)
def gilda(ob,arm):
    M,c,ax=hair('mosaic',ob,arm); R3=M.to_3x3(); X,Y,Z=[(R3@V(v)).normalized() for v in((1,0,0),(0,1,0),(0,0,1))]
    top=M@V((c.x,c.y+.045,c.z+ax.z+.072)); nm=(Z*.8+Y*.35).normalized(); e1=X; e2=nm.cross(e1).normalized(); coil('Bun',top+nm*.012,e1,e2,nm,.066,2.6,.024,C['hair'],.8)
    # gold ornaments in the hair: discs on the side the viewer sees, and a comb
    rnd=random.Random(2)
    for i,(az,el,r) in enumerate(((-58,28,.026),(-84,8,.020),(-40,46,.019),(-108,26,.024),(-76,48,.017),(-22,62,.015),(20,58,.017))):
        a,b=math.radians(az),math.radians(el); n=V((math.cos(b)*math.sin(a),-math.cos(b)*math.cos(a),math.sin(b))); s,t=BOUFF['mosaic']; o=.026+s*(1-.4*max(0,n.z))*(1-.35*max(0,-n.y))+t*max(0,n.z)*.7
        p=M@V((c.x+n.x*(ax.x+o),c.y+n.y*(ax.y+o),c.z+n.z*(ax.z+o))); N=(R3@n).normalized(); u=N.cross(Z).normalized(); v=N.cross(u).normalized(); lathe(f'Orn{i}',[(r,-.004),(r,.004),(r*.8,.007),(.0005,.009)],lambda x,y,z,p=p,u=u,v=v,N=N:p+u*x+v*y+N*z,C['orn'],24)
    # the gold disc floating before the front palm
    P=arm.pose.bones; hd=P['J_Bip_L_Middle1'].head.copy(); w=P['J_Bip_L_Hand'].head.copy(); p=(hd+w)/2+R_*.10+D_*.115+U_*.03; N=(R_*.45+D_*.89).normalized(); u=N.cross(U_).normalized(); v=u.cross(N).normalized()
    lathe('Disc',[(.0005,-.012),(DISC_R*.97,-.010),(DISC_R,0),(DISC_R*.93,.012),(DISC_R*.86,.008),(.0005,.012)],lambda x,y,z:p+u*x+v*y+N*z,C['disc'],72)
def pointelle(ob,arm):
    M,c,ax=hair('dot',ob,arm); R3=M.to_3x3(); X,Y,Z=[(R3@V(v)).normalized() for v in((1,0,0),(0,1,0),(0,0,1))]
    nape=M@V((c.x,c.y+ax.y+.028,c.z-.050)); LOOSE_HAIR or coil('Bun',nape,Z,X,(Y*.95-Z*.2).normalized(),.050,2.4,.024,C['hair'],.9)
    # long loose hair down the back to the waist, lifted a little by the wind
    if LOOSE_HAIR:
        rnd=random.Random(9); fall=[]
        for k in range(140):
            u=(k%20)/19*2-1; lay=(k//20)/6; p=M@V((c.x+(ax.x+.012)*math.sin(u*1.35),c.y+(ax.y+.016)*math.cos(u*1.35)*(1-.25*lay),c.z-.005-.02*lay)); L=.70+.12*rnd.random()-.10*abs(u); m=30; P=[];ph=rnd.uniform(-.5,.5)
            for i in range(m):
                t=i/(m-1); sw=math.sin(min(1,t*1.9)*math.pi/2); w=.024*math.sin(6.5*t+.4+lay)*min(1,t*3); P.append(p+lag(t,0)+Y*(.050*sw)-R_*((.085+.045*lay+.030*u)*sw+.05*t*t+w)-U_*(L*t)-D_*(.03*sw)+X*(.012*math.sin(6*t+ph)))
            fall.append((P,[(.014+.006*rnd.random())*(1-.80*max(0,(i/(m-1)-.6)/.4)**1.5) for i in range(m)],.6,[(D_+Y*.3).normalized()]*m))
        # one lock in front of the shoulder on the viewer's side
        near=-1 if (R3@V((-1,0,0))).dot(D_)>0 else 1
        for k in range(22):
            q=(k%11)/10; p=M@V((c.x+near*(ax.x+.010),c.y+.012+.030*q,c.z-.02-.004*k%.02)); L=.36+.07*rnd.random(); m=20; P=[]
            for i in range(m): t=i/(m-1); P.append(p+lag(t,0)*.35+D_*(.075*math.sin(min(1,t*2.4)*math.pi/2)+.004*(k//11))+R_*(.030*t+.016*math.sin(6*t+.5)+(q-.5)*-.030*t)-U_*(L*t))
            fall.append((P,[(.011+.004*rnd.random())*(1-.85*max(0,(i/(m-1)-.5)/.5)**1.4) for i in range(m)],.6,[D_]*m))
        tube('HairFall',fall,C['hair'])
    # straw hat tipped forward, wide oval brim that dips, ribbon band and two loose ribbon ends
    t=Q(X,math.radians(-9)); zz=t@Z; yy=t@Y; o=M@V((c.x,c.y+.004,c.z+.050)); F=lambda x,y,z:o+X*x+yy*y+zz*z; h=C['hat']; b=C['ribbon']
    lathe('Hat',[(.168,.000,h),(.172,.006,h),(.110,.012,h),(.092,.016,b),(.090,.046,h),(.086,.078,h),(.070,.094,h),(.0005,.100,h)],F,h,72,lambda a,i:((1+.10*abs(math.sin(a))) if i<3 else 1,(-.026*math.cos(a)**2+.010*math.sin(a)) if i<2 else 0))
    lathe('HatUnder',[(.166,-.002),(.085,.004)],F,h,72,lambda a,i:((1+.10*abs(math.sin(a))) if i<1 else 1,(-.026*math.cos(a)**2+.010*math.sin(a)) if i<1 else 0))
    for i,(x,y,z,r) in enumerate(((-.070,-.062,.040,.026),(-.092,-.028,.036,.022),(-.052,-.085,.050,.018))):
        p=F(x,y,z); lathe(f'Pom{i}',[(r*math.sin(math.pi*k/8)+1e-4,r*math.cos(math.pi*k/8)) for k in range(9)],lambda x,y,z,p=p:p+X*x+Y*y+Z*z,b if i%2 else C['orn'],20)
    s=F(-.02,.095,.022); tails=[]
    for L,wv,wind,w,bi in((.42,.42,(-1,-.10),.020,.3),(.34,.50,(-1,-.45),.017,1.5)):
        T=[s.copy()]+spiral_path(s,-R_*.9-U_*.3,L,40,wv,wind,.05,.99,1,bias=bi); m=len(T); T=[q_+lag(i/(m-1),1)*1.3 for i,q_ in enumerate(T)]; tails.append((T,[w*(.6+.4*min(1,i/6)) for i in range(m)],.14,[(D_*math.cos(.8*math.sin(i/m*8))+U_*math.sin(.8*math.sin(i/m*8))) for i in range(m)]))
    tube('Ribbon',tails,b,10)
    # parasol: stick in the back fist, canopy open behind head and shoulder
    P=arm.pose.bones; H=lambda n:P['J_Bip_R_'+n].head.copy(); g=(H('Index1')+H('Little1'))/2; g=(g+(H('Middle1')+H('Middle2')+H('Middle3')+P['J_Bip_R_Middle3'].tail)/4)/2
    a=(-R_*.60+U_*.70-D_*.34).normalized()
    if PAR: a=PAR[0].normalized()
    elif MOT: ph_,m_=MOT; a=Q(D_,math.radians(SWING[m_][2]*math.sin(2*math.pi*(ph_-.22))))@a
    e1=R_-a*R_.dot(a); e1=(e1 if e1.length>.25 else -U_-a*(-U_).dot(a)).normalized(); e2=a.cross(e1).normalized(); op=PAR[1] if PAR else 1; A=PARASOL_ARM; r=PARASOL_R*(.13+.87*op); dp=PARASOL_DEEP+(.34-PARASOL_DEEP)*(1-op)**1.5
    n=24; S=[g+a*(-.16+(A+.20)*i/(n-1)) for i in range(n)]; tube('Stick',[(S,[.0075]*n,1,[D_]*n)],C['stick'],10)
    q=S[0]; hk=[q+(-a)*(.045*math.sin(t))+e1*(.045*(1-math.cos(t))) for t in np.linspace(0,math.pi*1.15,16)]; tube('Crook',[(hk,[.009]*16,1,[D_]*16)],C['stick'],10)
    F=lambda x,y,z:g+a*(A-dp+z)+e1*x+e2*y; k=9; prof=[(r*math.sin(t*math.pi/2)+1e-4,dp*math.cos(t*math.pi/2)**.8) for t in np.linspace(1,0,14)]
    def mod(an,i): f=i/13; u=abs(math.sin(an*k/2)); return(1-.075*(1-f)*(1-abs(math.cos(an*k/2))**2*0-u**.7*1)*0-.06*(1-f)*(u**.8),-.035*(1-f)*(1-u)*1)
    lathe('Canopy',prof,F,C['canopy'],k*12,mod); lathe('CanopyIn',[(x*.985,z-.006) for x,z in prof],F,C['canopy_in'],k*12,mod)
    ribs=[]
    for j in range(k):
        an=2*math.pi*(j+.0)/k; ribs.append(([F(x*.97*math.cos(an),x*.97*math.sin(an),z-.012-.035*(1-i/13)) for i,(x,z) in enumerate(prof)],[.0042]*14,1,[a]*14))
    tube('Ribs',ribs,C['stick'],6)
def add(fid,arm,ob): (gilda if fid=='mosaic' else pointelle)(ob,arm)
