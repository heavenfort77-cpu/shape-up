"""painted picture -> game sizes with a floor anchor. finish.py DIR POSE...   writes DIR/POSE/g400.png g200.png g120.png and DIR/anchors.json"""
import sys,json,os,numpy as np; from PIL import Image
# game pixels per picture pixel at the 200 size (stance body 1290 px = 186 px)
K200=186/1290
# walk and air pictures hang on the hips so they do not jump; the rest stand on the middle between the feet
HIPS=('walk','jump','air')
# hips to middle of the feet in the stance, metres
OFF=None
def px(m,p):
    y=np.radians(50); R=np.array((np.cos(y),-np.sin(y),0)); return (np.array(p)@R-m['cx'])*m['ppm']+m['W']/2
def anchor(m,name,off):
    j=m['joints']; mid=(px(m,j['L_Foot'])+px(m,j['R_Foot']))/2; hip=px(m,j['C_Hips']); return hip+off if name.startswith(HIPS) else mid
def small(im,s):
    a=np.asarray(im).astype('f4'); a[...,:3]*=a[...,3:]/255; w,h=round(im.width*s),round(im.height*s)
    c=np.stack([np.asarray(Image.fromarray(a[...,k]).resize((w,h),Image.LANCZOS)) for k in range(4)],-1); A=np.clip(c[...,3:],0,255); return Image.fromarray(np.dstack([np.clip(c[...,:3]*255/np.maximum(A,1),0,255),A]).round().astype('u1'),'RGBA')
if __name__=='__main__':
    d=sys.argv[1]; ms=json.load(open(f'{d}/stance/meta.json')); j=ms['joints']; off=(px(ms,j['L_Foot'])+px(ms,j['R_Foot']))/2-px(ms,j['C_Hips']); out={}
    for p in sys.argv[2:]:
        m=json.load(open(f'{d}/{p}/meta.json')); im=Image.open(f'{d}/{p}/fig.png').convert('RGBA'); ax=anchor(m,p,off); out[p]={}
        # the 400 picture is exactly twice the 200 one in size and anchor: one box for both
        big=small(im,K200*2); al=big.getchannel('A').point(lambda v:255 if v>24 else 0).getbbox(); x0,y0=al[0]//2*2,al[1]//2*2; w,h=(al[2]-x0+1)//2,(al[3]-y0+1)//2
        a2=round((ax*K200*2-x0)/2); g=big.crop((x0,y0,x0+2*w,y0+2*h)); g.save(f'{d}/{p}/g400.png'); out[p]['400']=[2*w,2*h,2*a2,2*(h-1)]
        for n,f in(('200',1),('120',.6)):
            t=small(im.crop((round(x0/K200/2),round(y0/K200/2),round((x0+2*w)/K200/2),round((y0+2*h)/K200/2))),K200*f); W,H=(w,h) if n=='200' else (round(w*.6),round(h*.6)); t=t.resize((W,H),Image.LANCZOS) if t.size!=(W,H) else t; t.save(f'{d}/{p}/g{n}.png'); out[p][n]=[W,H,round(a2*f),H-1]
    old=json.load(open(f'{d}/anchors.json')) if os.path.exists(f'{d}/anchors.json') else {}; old.update(out); json.dump(old,open(f'{d}/anchors.json','w')); print({p:out[p]['200'] for p in out})
