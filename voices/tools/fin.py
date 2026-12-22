import sys; sys.path.insert(0,'t'); sys.argv=['x','nf_end','nf_end']
from narrator_end import *
from finish import hp
rep=json.load(open('nf_end/report.json')); J=[dict(r,p=os.path.dirname(p)+'/'+r['file']) for p in glob.glob('n3/51047601124/**/njudge.json',recursive=True) for r in json.load(open(p)) if r['key']=='n_dot']
L=sf.read('nf_end/clips/e_left.wav')[0]; Ls=[r for r in rep if r['key']=='e_left'][0]['speech']
def ctx(x): # as in the game: the name right after "Its name is..."
    n=int((Ls+.35)*SR); b=np.zeros(n+len(x)+SR//2); b[:len(L)][:len(b)]+=L[:len(b)]; b[n:n+len(x)]+=x; return hear(b,SR)[0]
for r in rep:
    if r['key'][0]=='n' and r['key']!='n_dot': r['in_sentence']=ctx(sf.read(f"nf_end/clips/{r['key']}.wav")[0]); print(r['key'],r['in_sentence'],flush=True)
for s in (20,15,13,22):
    r=[q for q in J if q['seed']==s][0]; q='nf_end/cut_'+r['file']; x,sp=make(dict(r,p=q)); c=ctx(x); print(s,c,flush=True)
    if any(k in ''.join(words(c)) for k in ('nameispointel','nameispoyntel')):
        lo,med,hi=pitch(q); sf.write('nf_end/clips/n_dot.wav',x,SR,subtype='PCM_16'); d=[k for k in rep if k['key']=='n_dot'][0]; d.update(take=r['file'],said=r['said'],ok=True,heard=hear(x,SR)[0],in_sentence=c,speech=round(sp,2),total=round(len(x)/SR,2),f0=[lo,med,hi],sim=r['sim'],peak=round(float(abs(x).max()),2)); break
json.dump(rep,open('nf_end/report.json','w'),indent=1)
