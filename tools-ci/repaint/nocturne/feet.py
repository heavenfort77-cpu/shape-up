"""feet check without pictures: both feet on the floor where they should be, walking foot does not slide, joints inside limits"""
import bpy,sys,io,contextlib
bpy.ops.wm.read_factory_settings(use_empty=True)
import body,swirl_fighter as sf,pose_check as pc,poses,moves; from props import R_
ob,sh,arm=body.build(); [bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o.type=='MESH']
P=arm.pose.bones; bad=0; tr={}
for n in moves.ORDER+moves.NEW+moves.MORE:
    with contextlib.redirect_stdout(io.StringIO()): poses.make(sf,arm,n)
    bpy.context.view_layer.update(); j=pc.judge(pc.measure(arm)); z={s:min(P[f'J_Bip_{s}_ToeBase'].head.z-.025,P[f'J_Bip_{s}_Foot'].head.z-.085) for s in 'LR'}; d=z['L']-z['R']
    if n.startswith('walk'): tr[n]={s:(P[f'J_Bip_{s}_Foot'].head.dot(R_)-P['J_Bip_C_Hips'].head.dot(R_),z[s]) for s in 'LR'}
    elif not n.startswith(('jump','air')) and abs(d)>.035: print('FLOOR',n,'front minus back foot cm',round(d*100,1)); bad+=1
    if j: print('JOINT',n,j); bad+=1
W=moves.WO; print('GATE bad',bad)
for i in range(8):
    a,b=tr[W[i]],tr[W[(i+1)%8]]; s=min('LR',key=lambda s:a[s][1]); print(W[i],'standing',s,'moves',round(b[s][0]-a[s][0],3),'m (want -0.169), height',round(a[s][1],3))
