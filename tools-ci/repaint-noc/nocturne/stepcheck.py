"""planted feet: where each foot, the hips and the head are against the stance, screen px at the 200 size"""
import bpy,sys,io,contextlib
bpy.ops.wm.read_factory_settings(use_empty=True)
import body,swirl_fighter as sf,pose_check as pc,poses,moves; from props import R_
ob,sh,arm=body.build(); [bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o.type=='MESH']
P=arm.pose.bones; Q=134.2; g=lambda n:P['J_Bip_'+n].head; base=None; bad=0
for n in ['stance']+[x for x in moves.STEP if x!='stance']:
    with contextlib.redirect_stdout(io.StringIO()): poses.make(sf,arm,n)
    bpy.context.view_layer.update(); st=moves.STEP[n]; hx=g('C_Hips').dot(R_); r=dict(f=(g("L_Foot").dot(R_)-hx)*Q,b=(g('R_ToeBase').dot(R_)-hx)*Q,z=min(g('L_ToeBase').z,g('R_ToeBase').z),hd=(g('C_Head').dot(R_)-hx)*Q,hz=g('C_Hips').z)
    base=base or r; s=st[2]*.766*Q; lz=(g('L_ToeBase').z-g('R_ToeBase').z)*Q; j=pc.judge(pc.measure(arm)); er=(r['f']+s-base['f']-st[0]*.766*Q, r['b']+s-base['b']-st[1]*.766*Q)
    b=max(map(abs,er))>3 or j; bad+=bool(b)
    print(n,'front err %.1f back err %.1f'%er,'hips %+.0f'%s,'head %+.0f'%(r['hd']+s-base['hd']),'front minus back toe height %.1f'%lz,j or '','BAD' if b else '')
print('GATE bad',bad)
