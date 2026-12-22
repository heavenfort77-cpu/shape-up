import sys; sys.path.insert(0,'t')
from finish import *; import json
f=sys.argv[1]; T=sys.argv[2].split(','); sl=sys.argv[3]; line=FIGHTERS[f]['lines'][SLOTS.index(sl)]; n=FIGHTERS[f]['name'].lower(); mix=librosa.load(f'mx/{n}_fight_mix.mp3',sr=SR,mono=True)[0]
R=[dict(r,p=os.path.dirname(p)+'/'+r['file']) for q in ('au','au2','p2','aw') for p in glob.glob(f'{q}/{f}/*/judge.json') for r in json.load(open(p))]
os.makedirs(f'aud_{f}_{sl}',exist_ok=True); rep=[]
for i,t in enumerate(T):
    C=sorted((r for r in R if r['src']==t and r['slot']==sl and r['ok']),key=lambda r:-(r['lp']*4+min(r['shout'],22)*.15+r['adult']*.12+(0 if r['gap']<=210 else -3))); b=None
    for r in C[:5]:
        w,sr=sf.read(r['p']); x=finish(w,sr,f,sl,1.0); h=hear(x,SR)[0]; ok=''.join(words(h))==''.join(words(line)); g=gate(x); hits=over_mix(x,mix,line)[0] if ok else 0
        k=(ok,g['adult']>=-11 and g['shout']>=12,hits,g['adult'])
        if b is None or k>b[0]: b=(k,x,dict(cand=t,take=r['file'],heard=h,hits=hits,f0=r['f0'],dur=round(len(x)/SR,2),**g))
        if ok and g['gate'] and hits==3: break
    if b: rep.append(b[2]); sf.write(f'aud_{f}_{sl}/{t}.wav',b[1],SR,subtype='PCM_16')
    print(t,len(C),b and b[2],flush=True)
json.dump(rep,open(f'aud_{f}_{sl}/rep.json','w'),indent=1)
