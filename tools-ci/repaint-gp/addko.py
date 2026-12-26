import json,shutil,os,sys
f=sys.argv[1]; p=f'/home/user/gp/set/{f}/anchors.json'; a=json.load(open(p))
for n in('koFloor','win'):
    s=f'/mnt/project-files/art-study/fighters/repaint-kit/ko-win-six/painted/{f}_{n}'; d=f'/home/user/gp/set/{f}/{n}'; os.makedirs(d,exist_ok=True); [shutil.copy(f'{s}/g{z}.png',d) for z in(400,200,120)]; a[n]=json.load(open(s+'/anchor.json'))
json.dump(a,open(p,'w')); from PIL import Image; bad=0
for n,o in a.items():
    for z in o:
        im=Image.open(f'/home/user/gp/set/{f}/{n}/g{z}.png'); bad+=im.size!=tuple(o[z][:2])
    bad+=any(o['400'][i]!=2*o['200'][i] for i in range(3)) or abs(o['400'][3]-2*o['200'][3])>1
print(f,len(a),'pictures, size or anchor faults',bad)
