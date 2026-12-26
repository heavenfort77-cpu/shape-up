"""Guide passes for the painter: light, fill, rim, class, rest position, normal, depth. 16:16 float EXR, one camera for every pose."""
import bpy, os, sys, math, mathutils, json, numpy as np
CLS_BODY=0
# pictures posed upright and turned at the end, degrees counter-clockwise (the game draws the knockdown as painted, lying)
ROLL={'knockdown':58}
def attr_mat(kind):
    m=bpy.data.materials.new('p_'+kind); m.use_nodes=True; N=m.node_tree.nodes; L=m.node_tree.links; N.clear(); o=N.new('ShaderNodeOutputMaterial'); e=N.new('ShaderNodeEmission'); L.new(e.outputs[0],o.inputs[0])
    if kind in('rest','cls'):
        a=N.new('ShaderNodeAttribute'); a.attribute_name=kind
        if kind=='rest': L.new(a.outputs['Vector'],e.inputs[0])
        else: L.new(a.outputs['Fac'],e.inputs[0])
    if kind=='normal': g=N.new('ShaderNodeNewGeometry'); L.new(g.outputs['Normal'],e.inputs[0])
    if kind=='depth': g=N.new('ShaderNodeCameraData'); L.new(g.outputs['View Z Depth'],e.inputs[0])
    return m
def diffuse():
    m=bpy.data.materials.new('p_diff'); m.use_nodes=True; N=m.node_tree.nodes; L=m.node_tree.links; N.clear(); o=N.new('ShaderNodeOutputMaterial'); d=N.new('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value=(.8,.8,.8,1); L.new(d.outputs[0],o.inputs[0]); return m
def sun(name,d,e,ang):
    l=bpy.data.objects.new(name,bpy.data.lights.new(name,'SUN')); l.data.energy=e; l.data.angle=math.radians(ang); l.rotation_euler=(-mathutils.Vector(d)).to_track_quat('-Z','Y').to_euler(); bpy.context.scene.collection.objects.link(l); return l
# picture pixels per metre, the same in every picture; free space round the figure in metres
PPM=1600/1.72
PAD=.03
def frame():
    from props import R_,U_
    dg=bpy.context.evaluated_depsgraph_get(); xs=[];ys=[]
    for o in bpy.data.objects:
        if o.type!='MESH' or o.hide_render: continue
        e=o.evaluated_get(dg); me=e.to_mesh(); n=len(me.vertices); co=np.empty(n*3,'f'); me.vertices.foreach_get('co',co); m=np.array(e.matrix_world); co=co.reshape(-1,3)@m[:3,:3].T+m[:3,3]; xs+=[(co@np.array(R_)).min(),(co@np.array(R_)).max()]; ys+=[(co@np.array(U_)).min(),(co@np.array(U_)).max()]; e.to_mesh_clear()
    return min(xs)-PAD,max(xs)+PAD,min(ys)-PAD,max(ys)+PAD
def run(out):
    from props import R_,U_,D_
    sc=bpy.context.scene; os.makedirs(out,exist_ok=True)
    x0,x1,y0,y1=frame(); W,H=int((x1-x0)*PPM)//2*2,int((y1-y0)*PPM)//2*2; scale=max(W,H)/PPM; cx,cz=(x0+x1)/2,(y0+y1)/2
    arm=bpy.data.objects['Arm']; bones={b.name:[list(r) for r in arm.matrix_world@b.matrix@arm.data.bones[b.name].matrix_local.inverted()] for b in arm.pose.bones if b.name[6:] in('C_Head','C_Neck','C_Hips','C_UpperChest','L_Foot','R_Foot')}
    H_=lambda n:list(arm.matrix_world@arm.pose.bones['J_Bip_'+n].head)
    # floor point the game stands him on: under the stance hips plus the weight shift of this picture
    import moves; st=moves.STEP.get(arm.get('pose',''),(0,0,0,0)); hp=arm.matrix_world@arm.pose.bones['J_Bip_C_Hips'].head; walk=str(arm.get('pose','')).startswith(('walk','jump','air')); tz=min((arm.matrix_world@arm.pose.bones['J_Bip_%s_ToeBase'%s].head).z for s in 'LR')
    org=[hp.dot(R_)-st[2]*.766,tz if arm.get('pose','') not in moves.STEP else hp.z-.617-st[3]]
    json.dump({'roll':ROLL.get(arm.get('pose',''),0),'org':org,'W':W,'H':H,'cx':cx,'cz':cz,'ppm':PPM,'bones':bones,'joints':{n:H_(n) for n in('C_Hips','C_Head','L_Hand','R_Hand','L_Foot','R_Foot','L_ToeBase','R_ToeBase')}},open(f'{out}/meta.json','w')); print('GATE frame',W,H,round(W*H/1e6,2),'Mpx')
    for o in list(bpy.data.objects):
        if o.type=='LIGHT': bpy.data.objects.remove(o)
    cam=sc.camera; a=math.radians(50); cam.rotation_euler=(math.radians(90),0,-a); cam.data.ortho_scale=scale; cam.location=R_*cx+U_*cz+D_*6
    sc.render.resolution_x=W; sc.render.resolution_y=H; sc.render.resolution_percentage=100
    sc.render.image_settings.file_format='OPEN_EXR'; sc.render.image_settings.color_depth='32'; sc.render.image_settings.color_mode='RGBA'
    sc.view_settings.view_transform='Raw'; sc.render.use_freestyle=False
    vl=sc.view_layers[0]; bg=sc.world.node_tree.nodes['Background'].inputs
    # classes for the body: skin 20, eye 21
    b=bpy.data.objects['Body']
    if 'cls' not in b.data.attributes:
        at=b.data.attributes.new('cls','INT','FACE'); gi=b.vertex_groups['EYES'].index; ey={v.index for v in b.data.vertices if any(g.group==gi for g in v.groups)}
        at.data.foreach_set('value',[21 if p.vertices[0] in ey else 4 if .85<p.center.z<1.24 and abs(p.center.x)<.19 else 20 for p in b.data.polygons])
    def shoot(name,mat,samples,fw,den=False):
        vl.material_override=mat; sc.cycles.samples=samples; sc.cycles.use_denoising=den; sc.cycles.filter_width=fw; sc.render.filepath=os.path.abspath(f'{out}/{name}.exr'); bpy.ops.render.render(write_still=True)
    bg['Strength'].default_value=0
    for k in('rest','cls','normal','depth'): shoot(k,attr_mat(k),1,.01)
    d=diffuse(); ro=math.radians(ROLL.get(arm.get('pose',''),0)); T=lambda v:R_*(v.dot(R_)*math.cos(ro)+v.dot(U_)*math.sin(ro))+U_*(v.dot(U_)*math.cos(ro)-v.dot(R_)*math.sin(ro))+D_*v.dot(D_)
    k=sun('key',T(R_*.75+U_*.80+D_*.55),3.1,6); shoot('key',d,32,1.5,True); bpy.data.objects.remove(k)
    k=sun('rim',T(-R_*.85+U_*.45-D_*.60),3.1,8); shoot('rim',d,24,1.5,True); bpy.data.objects.remove(k)
    bg['Color'].default_value=(1,1,1,1); bg['Strength'].default_value=1; shoot('sky',d,32,1.5,True)
if __name__=='__main__':
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(sys.argv[1])); sc=bpy.context.scene; sc.frame_set(sc.frame_current)
    import props,fix; O=bpy.data.objects; fix.fist(O['Arm']); fix.smooth(); fix.trim_shirt(); fix.cut_flap(O['Arm'].get('pose','')); props.hair(O['Body'],O['Arm']); props.scarf(O['Arm']); props.brush(O['Arm'])
    run(sys.argv[2])
