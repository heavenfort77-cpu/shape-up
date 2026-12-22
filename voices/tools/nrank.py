import sys; sys.path.insert(0,'t')
import json,glob,os,numpy as np,librosa
from concurrent.futures import ProcessPoolExecutor
def g(a):
    r,p=a; y,sr=librosa.load(p,sr=16000); f,_,_=librosa.pyin(y,fmin=50,fmax=350,sr=sr,frame_length=1024); f=f[~np.isnan(f)]
    r['p']=p; r['lo'],r['med'],r['hi']=[int(x) for x in np.percentile(f,[10,50,90])]; e=librosa.feature.rms(y=y,frame_length=400,hop_length=160)[0]; r['dyn']=round(float(20*np.log10(np.percentile(e,95)/np.percentile(e,40))),1); return r
if __name__=='__main__':
    L=[(r,os.path.dirname(p)+'/'+r['file']) for p in glob.glob('n*/**/njudge.json',recursive=True) for r in json.load(open(p)) if r['src'] in('qwenb1','qwena0')]
    L={r['file']+r.get('said',''):(r,p) for r,p in L}.values()
    with ProcessPoolExecutor(3) as e: R=list(e.map(g,L))
    json.dump(R,open('n2/rank.json','w'))
    for k in ('frame','seven','take','end'):
        for s in ('qwenb1','qwena0'):
            q=[r for r in R if r['key']==k and r['src']==s]; ok=sorted((r for r in q if r['ok'] and r['sim']>.84),key=lambda r:r['med'])
            print(k,s,sum(r['ok'] for r in q),'/',len(q)); [print('   s',r['seed'],r['dur'],'s f0',r['lo'],r['med'],r['hi'],'ex',r['exag'],'sim',r['sim'],'lp',r['lp']) for r in ok[:9]]
