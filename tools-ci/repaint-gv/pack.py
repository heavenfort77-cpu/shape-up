# whole fighter for the game: python3.11 pack.py ID NAME SRC   -> art-study/fighters/NAME/set/
import sys,json,os,shutil,subprocess
fid,nm,src=sys.argv[1:4]; B='/mnt/project-files/art-study/fighters'; O=f'{B}/{nm}/set'; os.makedirs(O,exist_ok=True)
print(subprocess.run(['python3.11','gvfin.py',src,O],capture_output=True,text=True).stdout.strip()); an=json.load(open(O+'/anchors.json'))
for p in('koFloor','win'):
    s=f'{B}/repaint-kit/ko-win-six/painted/{fid}_{p}'; os.makedirs(f'{O}/{p}',exist_ok=True); [shutil.copy(f'{s}/g{z}.png',f'{O}/{p}/') for z in(400,200,120)]; an[p]=json.load(open(s+'/anchor.json'))
json.dump(an,open(O+'/anchors.json','w'))
from PIL import Image
bad=[(p,z) for p in an for z in('400','200','120') if Image.open(f'{O}/{p}/g{z}.png').size!=tuple(an[p][z][:2])]
print(len(an),'poses, size faults',bad)
