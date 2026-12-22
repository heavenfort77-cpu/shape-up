"""Nocturne with a clear last n: keep the quiet ending (trim2), lift it (LIFT dB), test the last sound with a listener that is not told the word. Usage: noc2.py <takes glob dir> <out> <k> <n>"""
import sys; sys.path.insert(0,'t'); D,O,K,NN=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]); sys.argv=['x','nf_end','nf_end']
import torch; torch.set_num_threads(1)
from narrator_end import *
import narrator_finish as N
from finish import trim2, env
from phones import phones
LIFT=9
def ending(w,sr):
    x=trim2(w,sr).astype(float); h=int(.01*sr); e=librosa.feature.rms(y=x.astype(np.float32),frame_length=2*h,hop_length=h)[0]; d=20*np.log10(e/e.max()+1e-7); i=len(d)-1
    # the last n: everything after the vowel has dropped 16 dB, at most 0.22 s
    j=np.where(d>-16)[0][-1]; j=max(j,len(d)-22); g=np.ones(len(x)); a=j*h; m=int(.03*sr); r=10**(LIFT/20); g[a:]=r; g[a:a+m]=np.linspace(1,r,m)[:len(g[a:a+m])]; q=int(.025*sr); y=x*g; y[-q:]*=np.linspace(1,0,q); return y
def hall_after(x,s,d,seed):
    # same hall, but it steps back while the word sounds and opens after it: the full hall covered the last n (23 of 23 dry takes had the n, 0 of 20 finished ones)
    n=int(.03*SR); v=env(np.concatenate([x[n:],np.zeros(n)]),.003,.05); v=20*np.log10(v/v.max()+1e-6); return ROOM(x,s,d,seed)*(1-DUCK*np.clip((v+42)/10,0,1))
DUCK=float(os.environ.get('DUCK','.9')); ROOM=N.room; N.room=hall_after
N.trim=ending; os.makedirs(O,exist_ok=True); F=[]
for p in sorted(glob.glob(D+'/**/njudge.json',recursive=True)):
    for r in json.load(open(p)):
        if r['key']=='n_swirl' and 'Its name' in r['said'] and r['sim']>.84: F.append((r,os.path.dirname(p)+'/'+r['file']))
for r,p in F[K::NN]:
    w,sr=sf.read(p); x=cut(w,sr)
    if x is None: continue
    q=O+'/cut_'+r['file']; sf.write(q,x,sr); y,sp=make(dict(r,p=q)); sf.write(O+'/fin_s%d.wav'%r['seed'],y,SR,subtype='PCM_16'); a=phones(x,sr); b=phones(y,SR)
    end=[k for k,_ in b][-1:]==['n']; print('N' if end else '-',r['seed'],r['said'][-12:],'| dry',' '.join(k for k,_ in a),'| clip',' '.join(f'{k}({v})' if k=='n' else k for k,v in b),'|',round(sp,2),pitch(q),r['sim'],flush=True)
