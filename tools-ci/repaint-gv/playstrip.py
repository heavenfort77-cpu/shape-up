# every action as a row on one floor line at play size: strip.py NAME ARENA out.jpg
import sys,json; from PIL import Image,ImageDraw
O='/mnt/project-files/art-study/fighters/%s/set'%sys.argv[1]; A=json.load(open(O+'/anchors.json')); far=Image.open('/home/user/shape-up/game/stages/%s_c_far.webp'%sys.argv[2]).convert('RGB')
R=['stance idle2 idle3 idle1 idle4 idle5','walk0 walk4 walk1 walk5 walk2 walk6 walk3 walk7','lightWind lightSwing lightHit lightRec lightEnd stance','heavyWind heavySwing heavyHit heavyRec','specWind specSwing specHit specRec','backWind backSwing backHit backRec','riseWind riseUp riseSwing riseHit riseFall riseRec','crouch sweepWind sweepSwing sweepHit sweepRec lowHit','superWind superIn superSwing superHit superFall superRec','sp2Wind sp2Swing sp2Hit sp2Rec','rise2Wind rise2Swing rise2Hit rise2Rec','back2Wind back2Swing back2Hit back2Rec','sup1Wind sup1Swing sup1Hit sup1Rec','sup3Wind sup3Swing sup3Hit sup3Rec','jumpUp jumpTop jumpDown land dash airWind airHit','block guardIn def washSoak hit hitRec','throwGrab throwToss knockdown koFloor win']
W,H=1960,290; s=Image.new('RGB',(W,H*len(R)),(150,150,150)); d=ImageDraw.Draw(s)
for r,l in enumerate(R):
    b=far.crop((0,max(0,far.height-H),min(far.width,W),far.height)).resize((W,H)); s.paste(b,(0,r*H)); L=l.split(); g=W/len(L)
    d.line((0,r*H+268,W,r*H+268),fill=(200,0,120))
    for i,p in enumerate(L): im=Image.open(f'{O}/{p}/g200.png'); a=A[p]['200']; s.paste(im,(int(i*g+min(130,g/2))-a[2],r*H+268-a[3]),im); d.text((int(i*g)+4,r*H+2),p,fill=(200,0,120))
n=(len(R)+3)//4
for k in range(4): s.crop((0,k*n*H,W,min(len(R),(k+1)*n)*H)).save(sys.argv[3].replace('.jpg',f'{k}.jpg'),quality=88)
