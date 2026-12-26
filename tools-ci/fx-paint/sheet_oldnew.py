from PIL import Image, ImageDraw, ImageFont
F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',22); w,h=520,350
S=Image.new('RGB',(w*4,h*5+16),(255,255,255))
def put(p,c,r,t,x0):
    a=Image.open(p).crop((x0,150,x0+520,500)); ImageDraw.Draw(a).text((8,5),t,font=F,fill='white',stroke_width=3,stroke_fill='black'); S.paste(a,(c*w,r*h+(16 if r else 0)))
put('a9o/mosaic_BACK2_24.jpg',0,0,'Gold Leaf: old',60)
for i,(f,t) in enumerate(((24,'new: it starts'),(31,'new: sheets fly up'),(38,'new: they settle'))): put(f'a9/mosaic_BACK2_{f}.jpg',i+1,0,t,60)
L=[('mosaic_SPECIAL2','Mosaic March',340),('mosaic_SUPER1','Tile Fall',330),('grid_RISE2','Yellow Square',300),('grid_BACK2','Blue Block',200),('grid_SUPER1','Three Panels',280),('grid_SUPER3','Full Grid',280),('dot_SUPER1','Colour Spray',300),('dot_SUPER3','Every Dot At Once',300)]
for i,(n,t,x) in enumerate(L):
    r=1+i//2; c=2*(i%2); put(f'old5/{n}_b.jpg',c,r,t+': old',x); put(f'a9/{n}_b.jpg',c+1,r,'new',x)
S.save('oldnew.jpg',quality=88)
