import builtins,gzip,sys,os,shutil
seen=set(); o=builtins.open; go=gzip.open
def w(f):
    def g(p,*a,**k):
        if isinstance(p,str) and 'mpfb/data' in p: seen.add(p)
        return f(p,*a,**k)
    return g
builtins.open=w(o); gzip.open=w(go)
import bpy
import body,looks
for f in('mosaic','dot'):
    bpy.ops.wm.read_factory_settings(use_empty=True); body.MACRO=looks.BODY[f]; body.FACES[f]=looks.FACE[f]; body.build(f)
d='/home/user/shape-up/tools-ci/repaint-gp/mpfb/'
for p in seen: q=d+p.split('/data/')[1]; os.makedirs(os.path.dirname(q),exist_ok=True); shutil.copy(p,q)
print(len(seen))
