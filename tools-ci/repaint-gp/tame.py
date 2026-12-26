"""tame.py: Pointelle's walk skirt keeps more of its bell. Every cloth point moves back toward its middle place over the loop, measured from the hips, more the lower it hangs."""
import bpy,os,numpy as np
# share of the swing taken away at the hem
TAME=.45
bpy.ops.wm.open_mainfile(filepath=os.path.abspath('m_dot_walk.blend')); sc=bpy.context.scene; Z=dict(np.load('m_dot_walk_before_tame.npz')); A=bpy.data.objects['Arm']; b=next(p for p in A.pose.bones if 'Hips' in p.name); H=[]
for f in Z['frames']: sc.frame_set(int(f)); H.append(np.array(A.matrix_world@b.head))
H=np.array(H); V=np.stack([Z[f'Coat_{k}'] for k in range(8)]); V=V.reshape(8,-1,3); print('hips',H.round(3)[:3],'z',V[...,2].min(),V[...,2].max())
Q=V-H[:,None]; M=Q.mean(0); d=np.clip((-.02-M[:,2])/.55,0,1); w=(d*d*(3-2*d))*TAME
print('hem swing cm before',100*np.ptp(Q[:,d>.95],axis=0).mean(0).round(3)); Q=M+(Q-M)*(1-w)[None,:,None]; print('after',100*np.ptp(Q[:,d>.95],axis=0).mean(0).round(3))
for k in range(8): Z[f'Coat_{k}']=(Q[k]+H[k]).astype('f4').reshape(Z[f'Coat_{k}'].shape)
np.savez_compressed('m_dot_walk.npz',**Z)
