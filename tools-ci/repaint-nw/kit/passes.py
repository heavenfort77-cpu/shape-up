"""Guide passes for the painter: light, fill, rim, class, rest position, normal, depth. 16:16 float EXR, one camera for every pose."""
import bpy, os, sys, math, mathutils
CLS_BODY=0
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
def run(out,W,H,scale,cx,cz,crop=None):
    from props import R_,U_,D_
    sc=bpy.context.scene; os.makedirs(out,exist_ok=True)
    for o in list(bpy.data.objects):
        if o.type=='LIGHT': bpy.data.objects.remove(o)
    cam=sc.camera; a=math.radians(50); cam.rotation_euler=(math.radians(90),0,-a); cam.data.ortho_scale=scale; c=R_*cx+U_*cz-D_*-6; cam.location=c
    sc.render.resolution_x=W; sc.render.resolution_y=H; sc.render.resolution_percentage=100
    sc.render.image_settings.file_format='OPEN_EXR'; sc.render.image_settings.color_depth='32'; sc.render.image_settings.color_mode='RGBA'
    sc.render.use_persistent_data=True; sc.view_settings.view_transform='Raw'; sc.render.use_freestyle=False
    vl=sc.view_layers[0]; bg=sc.world.node_tree.nodes['Background'].inputs
    # classes for the body: skin 20, eye 21
    b=bpy.data.objects['Body']
    if 'cls' not in b.data.attributes:
        at=b.data.attributes.new('cls','INT','FACE'); gi=b.vertex_groups['EYES'].index; ey={v.index for v in b.data.vertices if any(g.group==gi for g in v.groups)}
        at.data.foreach_set('value',[21 if p.vertices[0] in ey else 20 for p in b.data.polygons])
    def shoot(name,mat,samples,fw,den=False):
        vl.material_override=mat; sc.cycles.samples=samples; sc.cycles.use_denoising=den; sc.cycles.filter_width=fw; sc.render.filepath=os.path.abspath(f'{out}/{name}.exr'); bpy.ops.render.render(write_still=True)
    bg['Strength'].default_value=0
    for k in('rest','cls','normal','depth'): shoot(k,attr_mat(k),1,.01)
    if os.environ.get('QUICK'): return
    d=diffuse()
    k=sun('key',R_*.75+U_*.80+D_*.55,3.1,6); shoot('key',d,16,1.5,True); bpy.data.objects.remove(k)
    k=sun('rim',-R_*.85+U_*.45-D_*.60,3.1,8); shoot('rim',d,12,1.5,True); bpy.data.objects.remove(k)
    bg['Color'].default_value=(1,1,1,1); bg['Strength'].default_value=1; shoot('sky',d,16,1.5,True)
if __name__=='__main__':
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(sys.argv[1])); sc=bpy.context.scene; sc.frame_set(sc.frame_current)
    import props,fix; O=bpy.data.objects; fix.fist(O['Arm']); fix.smooth(); fix.trim_shirt(); props.hair(O['Body'],O['Arm']); props.scarf(O['Arm']); props.brush(O['Arm'])
    run(sys.argv[2],1600,1600,1.72,-.10,.84)
