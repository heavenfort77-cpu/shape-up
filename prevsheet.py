import sys
from PIL import Image
f = sys.argv[1]; P = ['stance','lightWind','lightHit','specWind','specHit','def','superWind','superHit']
H = 300
ims = [Image.open(f'/mnt/project-files/art-study/fighters/roster/final-r11-graded/{f}_full.png').convert('RGBA')] + [Image.open(f'mvb/{f}/preview_{p}.png').convert('RGBA') for p in P]
ims = [i.resize((int(i.width * H / i.height), H)) for i in ims]
W = sum(i.width for i in ims); s = Image.new('RGBA', (W, H), (235, 232, 225, 255)); x = 0
for i in ims: s.alpha_composite(i, (x, 0)); x += i.width
s.convert('RGB').save(f'prev_{f}.png'); print(s.size)
