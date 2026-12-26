"""cache key of one pose's cloth run and guide pictures: changes only when its pose or the 3D code changes"""
import bpy,sys,hashlib,json,os
d=sys.argv[1]; sys.path.insert(0,d); import moves
h=hashlib.sha256(json.dumps([moves.K.get(sys.argv[2]),moves.FIX.get(sys.argv[2])],sort_keys=True).encode())
for f in('body.py','garment.py','props.py','fix.py','drape.py','passes.py','swirl_fighter.py'): h.update(open(os.path.join(d,f),'rb').read())
s=open(os.path.join(d,'moves.py')).read(); h.update(s[s.index('def make('):].encode()); h.update(s[s.index('def heel'):s.index('def make(')].encode())
print('KEY='+h.hexdigest()[:20])
