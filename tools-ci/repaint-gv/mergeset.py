# swaps single repainted pictures into a packed set: python3.11 mergeset.py NAME SRC PIC PIC ...   (SRC/<PIC>/fig.png + cam.json)
import sys,os,json,shutil,subprocess,tempfile
from PIL import Image
nm,src=sys.argv[1:3]; P=sys.argv[3:]; O=f'/mnt/project-files/art-study/fighters/{nm}/set'; t=tempfile.mkdtemp(); os.mkdir(t+'/s'); [os.symlink(os.path.abspath(f'{src}/{p}'),f'{t}/s/{p}') for p in P]
subprocess.run(['python3.11','gvfin.py',t+'/s',t+'/o'],check=True); an=json.load(open(O+'/anchors.json')); new=json.load(open(t+'/o/anchors.json')); assert set(new)==set(P)<=set(an)
for p in P:
    print(p,'old',an[p]['200'],'new',new[p]['200']); [shutil.copy(f'{t}/o/{p}/g{z}.png',f'{O}/{p}/g{z}.png') for z in(400,200,120)]; an[p]=new[p]
json.dump(an,open(O+'/anchors.json','w')); print(len(an),'poses, size faults',[(p,z) for p in an for z in('400','200','120') if Image.open(f'{O}/{p}/g{z}.png').size!=tuple(an[p][z][:2])])
