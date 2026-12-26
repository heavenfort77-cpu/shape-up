
import sys; from PIL import Image, ImageDraw, ImageFont
N={'swirl':('Nocturne','Falling Moon,Cypress Flame,Whirl Away,Crescent Stroke,Endless Night'),'grid':('Quadra','Black Line,Yellow Square,Blue Block,Three Panels,Full Grid'),'constellation':('Vektor','Circle Return,Acute Angle,Falling Wedge,Tangent Line,Point Of Origin'),'mosaic':('Gilda','Mosaic March,Gilded Snatch,Gold Leaf,Tile Fall,Golden Age'),'wave':('Namiko','Breaker Kick,Foam Burst,Rip Current,Twin Crest,Mountain Of Water'),'howl':('Wail','Bridge Kick,Hollow Cry,Swallowed Echo,Silent Scream,Blood Red Sky'),'dot':('Pointelle','Scatter Step,Parasol Drop,Dot Decoy,Colour Spray,Every Dot At Once')}
K=['SPECIAL2','RISE2','BACK2','SUPER1','SUPER3']; w,h=480,216; S=Image.new('RGB',(w*5,h*7)); F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',19)
for r,(i,(n,m)) in enumerate(N.items()):
    for c,(k,t) in enumerate(zip(K,m.split(','))):
        a=Image.open(f'a7/{i}_{k}_b.jpg').convert('RGB'); a=a.crop((0,108,a.width,a.height)) if a.width==960 else a.crop((0,a.height//5,a.width,a.height)); a=a.resize((w,h),Image.LANCZOS); ImageDraw.Draw(a).text((8,4),n+': '+t,font=F,fill='white',stroke_width=3,stroke_fill='black'); S.paste(a,(c*w,r*h))
S.save('new.jpg',quality=88)
