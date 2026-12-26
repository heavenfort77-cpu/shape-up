# find recipes whose real Pigment colour is nearest the wanted colour: random tries round the best, a few rounds
import json,numpy as np,subprocess,os
from PIL import Image
from skimage.color import rgb2lab
src=open('paint2.py').read(); i=src.index('MIX={'); MIX=eval(src[i+4:src.index('\n}\n',i)+2])
T={k:v[1] for k,v in MIX.items()}; best={k:(1e9,np.array(v[0],float)/sum(v[0]),None) for k,v in MIX.items()}
if os.path.exists('tuned.json'):
    for k,v in json.load(open('tuned.json')).items():
        if k in best: best[k]=(1e9,np.array(v['r']),None)
INK=[float(v) for v in best['ink'][1]]
rg=np.random.RandomState(3); import detail
def shoot(rs):
    ev=[{'type':'clear','surface':'canvas'}]; C=50; n=len(rs); H=max(128,(n//C+1)*36+10)
    ev+=[{'type':'set_mix','brush':'round','recipe':INK,'clean':True},{'type':'auto_flow','brush':'round','enabled':True}]
    for rep in range(2):
        for yy in range(10,H,24): ev.append({'type':'stroke','surface':'canvas','brush':'round','diameter':44,'round_pressure':True,'transfer':{'pickup':0,'laydown':1.8},'samples':[{'x':a,'y':yy,'pressure':1,'timestamp_ms':a} for a in range(0,C*36+10,12)]})
    ev.append({'type':'dry_canvas'})
    for j,r in enumerate(rs):
        x,y=20+(j%C)*36,20+(j//C)*36
        ev+=[{'type':'set_mix','brush':'round','recipe':[round(float(v),4) for v in r],'clean':True},{'type':'auto_flow','brush':'round','enabled':True}]
        for q in range(1):
            for o in(-6,3): ev.append({'type':'stroke','surface':'canvas','brush':'round','diameter':18,'round_pressure':True,'transfer':{'pickup':0,'laydown':1.8},'samples':[{'x':x-8+a*4,'y':y+o,'pressure':1,'timestamp_ms':16*a} for a in range(5)]})
    json.dump(detail.wrap(ev,C*36+10,H),open('tu.json','w')); subprocess.run(['./pig.sh','--render','tu.json','--out','tu.png','--mode','transparent'],check=True,stdout=subprocess.DEVNULL)
    A=np.asarray(Image.open('tu.png').convert('RGB')).astype(float); return [A[20+(j//C)*36-5:20+(j//C)*36+4,20+(j%C)*36-7:20+(j%C)*36+7].reshape(-1,3).mean(0) for j in range(n)]
K=20
for rd in range(8):
    rs=[];ow=[]
    for k,(e,r,c) in best.items():
        for j in range(K):
            q=r.copy()
            if j or rd: 
                q=np.maximum(0,q*np.exp(rg.randn(8)*.45*(.8**rd))+ (rg.rand(8)<.22)*rg.rand(8)*.16*(.8**rd)); z=q.copy(); z[rg.rand(8)<.1]=0; q=z if z.sum()>.05 else q; q=q/q.sum()
            rs.append(q); ow.append(k)
    for k,r,c in zip(ow,rs,shoot(rs)):
        e=np.linalg.norm(rgb2lab(c/255)-rgb2lab(np.array(T[k])/255.))
        if e<best[k][0]: best[k]=(e,r,c)
json.dump({k:{'r':[round(float(v),4) for v in b[1]],'c':[int(v) for v in b[2]],'e':round(float(b[0]),1)} for k,b in best.items()},open('tuned.json','w'),indent=0)
for k,b in best.items(): print(k,'want',T[k],'got',b[2].astype(int),'dE',round(b[0],1))
