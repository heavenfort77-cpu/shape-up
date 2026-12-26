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
        for n,f in(('400',2),('200',1),('120',.6)):
            s=K200*f; g=small(im,s); b=g.getchannel('A').point(lambda v:255 if v>24 else 0).getbbox(); g=g.crop(b); g.save(f'{d}/{p}/g{n}.png'); out[p][n]=[g.width,g.height,round(ax*s-b[0]),g.height-1]
    old=json.load(open(f'{d}/anchors.json')) if os.path.exists(f'{d}/anchors.json') else {}; old.update(out); json.dump(old,open(f'{d}/anchors.json','w')); print({p:out[p]['200'] for p in out})
