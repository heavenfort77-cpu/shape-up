# paints the manifest with N Pigment processes at once: python3 paint4.py [N]
import json,subprocess,time,os,sys
from concurrent.futures import ThreadPoolExecutor
os.makedirs('out/transparent',exist_ok=True)
def go(a):
    i,j=a
    if os.path.exists(j['out']): return
    f='job_%d.json'%i; json.dump({"format":"pigment-studio-batch-v1","jobs":[j]},open(f,'w')); t=time.time()
    r=subprocess.run(['bash','/mnt/project-files/tools/pigment-linux/pig.sh','--batch',f],capture_output=True,text=True,timeout=300)
    os.remove(f); print(j['out'],r.returncode,os.path.exists(j['out']),round(time.time()-t,1),r.stderr[-200:] if r.returncode else '',flush=True)
with ThreadPoolExecutor(int(sys.argv[1]) if len(sys.argv)>1 else 4) as p: list(p.map(go,enumerate(json.load(open('manifest.json'))['jobs'])))
