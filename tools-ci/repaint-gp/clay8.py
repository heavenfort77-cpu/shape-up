"""clay8.py FID MOT k..: small clay pictures of loop frames, to judge the motion before painting"""
import bpy,sys,os; a=sys.argv; import frame
src=open('clay.py').read().split('\n'); body='\n'.join(src[4:])
for k in map(int,a[3:]):
    sc,O=frame.load(a[1],a[2],k); sys.argv=['clay',None,f'c_{a[1]}_{a[2]}_{k}.png']; g={'bpy':bpy,'sys':sys,'os':os,'math':__import__('math'),'mathutils':__import__('mathutils'),'sc':sc}
    exec(body.replace('resolution_y=900','resolution_y=600').replace('resolution_x=sc','resolution_x=sc').replace('=900','=600'),g)
