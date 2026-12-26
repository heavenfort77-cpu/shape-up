# collects the painted new moves of the other threads: new/*.png + new.json
import json,os,shutil,glob,sys
B='/mnt/project-files/fixes/';M={}
for d,src in (('fx-new-gilda-pointelle','painted'),('new-moves-nnw','raw'),('fx-new-gv','painted')):
    m=json.load(open(B+d+'/meta.json'))
    for n in m:
        f=f'{B}{d}/{src}/{n}.png'
        if os.path.exists(f): shutil.copy(f,'new/'); M[n]=m[n]
# second pass (second_gp.py, second_grid.py) replaces the first pictures of the same name; the last step pair of Gold Leaf has no warning of its own
m=json.load(open(B+'fx-art/render-second/meta.json'))
for n in m:
    if n!='mosaic_leafb_t': shutil.copy(f'{B}fx-art/render-second/{n}.png','new/'); M[n]=m[n]
json.dump(M,open('new.json','w')); print(len(M),sorted({n.rsplit('_',1)[0] for n in M}))
