import sys; sys.path.insert(0,'t')
from finish import *
k,n=int(sys.argv[1]),3; mix=librosa.load('mx/wail_fight_mix.mp3',sr=SR,mono=True)[0]; R=[]
for p in glob.glob('p6b/howl/*/judge.json'):
    for r in json.load(open(p)):
        if r['src']=='a2s0' and r['slot']=='sp3' and r['ok']: R.append(dict(r,p=os.path.dirname(p)+'/'+r['file']))
R.sort(key=lambda r:(r['gap'],-r['shout'])); os.makedirs('sp3alt',exist_ok=True)
for r in R[:9][k::n]:
    w,sr=sf.read(r['p']); x=finish(w,sr,'howl','sp3'); h=hear(x,SR)[0]; ok=words(h)==words('Scream Counter!'); g=gate(x); hits,mh=over_mix(x,mix,'Scream Counter!') if ok and g['gate'] else (0,[])
    print(r['p'],r['line'],'raw',r['dur'],r['gap'],r['f0'],'->',h,g,hits,mh,flush=True); sf.write('sp3alt/'+r['p'].split('/')[2]+'__'+r['file'],x,SR)
