"""cache key of one pose's cloth run and guide pictures: changes only when its pose or the 3D code changes"""
import bpy,sys,hashlib,json,os
d=sys.argv[1]; sys.path.insert(0,d); import moves,motion
h=hashlib.sha256(json.dumps([[n,moves.K.get(n),moves.FIX.get(n),moves.STEP.get(n)] for n,_ in motion.chain(sys.argv[2])[0]],sort_keys=True).encode())
for f in('body.py','garment.py','props.py','fix.py','drape.py','motion.py','passes.py','swirl_fighter.py'): h.update(open(os.path.join(d,f),'rb').read())
s=open(os.path.join(d,'moves.py')).read(); h.update(s[s.index('def make('):].encode()); h.update((s[s.index('def heel'):s.index('def make(')]+s[s.index('def legs3'):s.index("NEW=['sp2Wind'")]).encode())
print('KEY='+h.hexdigest()[:20])
