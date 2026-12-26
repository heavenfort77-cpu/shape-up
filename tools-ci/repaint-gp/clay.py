"""clay.py BLEND OUT [props]: quick look, coloured by class, stance camera"""
import bpy,sys,math,os,mathutils
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(sys.argv[1])); sc=bpy.context.scene; sc.frame_set(sc.frame_current)
if len(sys.argv)>3: import fix; (fix.fist(bpy.data.objects["Arm"]) if sys.argv[3]=="dot" else 0); import gprops; gprops.add(sys.argv[3],bpy.data.objects['Arm'],bpy.data.objects['Body'])
from props import R_,U_,D_
import passes
for o in list(bpy.data.objects):
    if o.type=='LIGHT': bpy.data.objects.remove(o)
col={1:(.8,.5,.08),2:(.3,.1,.05),3:(.9,.8,.5),4:(.2,.25,.6),5:(.15,.3,.6),6:(.2,.1,.1),9:(.12,.05,.03),10:(.9,.8,.4),11:(.4,.2,.1),12:(.8,.3,.3),13:(.5,.15,.3),14:(1,.8,.2),15:(1,.7,.1),16:(.7,.3,.1),17:(.2,.3,.8)}
m=bpy.data.materials.new('k'); m.use_nodes=True; N=m.node_tree.nodes; L=m.node_tree.links; a=N.new('ShaderNodeAttribute'); a.attribute_name='cls'; r=N.new('ShaderNodeValToRGB'); r.color_ramp.interpolation='CONSTANT'; mm=N.new('ShaderNodeMath'); mm.operation='DIVIDE'; mm.inputs[1].default_value=32
L.new(a.outputs['Fac'],mm.inputs[0]); L.new(mm.outputs[0],r.inputs[0]); L.new(r.outputs[0],N['Principled BSDF'].inputs[0]); N['Principled BSDF'].inputs['Roughness'].default_value=.8
E=r.color_ramp.elements; E[0].position=0; E[0].color=(.85,.55,.42,1); E[1].position=18.5/32; E[1].color=(.85,.55,.42,1)
for k,c in col.items(): e=E.new((k-.5)/32); e.color=c+(1,)
e=E.new(7/32); e.color=(.85,.55,.42,1)
sc.view_layers[0].material_override=m
passes.sun('key',R_*.75+U_*.8+D_*.55,3,6); sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value=.5
cam=sc.camera; an=math.radians(50); cam.rotation_euler=(math.radians(90),0,-an); cam.data.ortho_scale=2.1; cam.location=R_*-.05+U_*.88-D_*-6
sc.render.resolution_x=sc.render.resolution_y=900; sc.cycles.samples=12; sc.cycles.use_denoising=True; sc.render.film_transparent=False; sc.render.image_settings.file_format='PNG'; sc.render.filepath=os.path.abspath(sys.argv[2]); bpy.ops.render.render(write_still=True)
