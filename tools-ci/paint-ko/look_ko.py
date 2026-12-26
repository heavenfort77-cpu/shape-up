"""Shaded look of a simulated pose with hair, scarf and brush: look_ko.py <pose> <out.png> [size]"""
import bpy, sys, os, math
pose, out = sys.argv[1:3]; bpy.ops.wm.open_mainfile(filepath=os.path.abspath(pose + '.blend')); sc = bpy.context.scene; sc.frame_set(sc.frame_current)
import props_ko; props_ko.add(pose)
cols = {'Coat': (.05, .12, .5), 'Shirt': (.8, .7, .4), 'Trousers': (.05, .06, .2), 'Boots': (.2, .1, .05), 'Body': (.8, .5, .4), 'Hair': (.02, .05, .16), 'Scarf': (.8, .4, .03), 'BrushHandle': (.3, .15, .05), 'BrushFerrule': (.6, .6, .6), 'BrushTuft': (.8, .55, .1)}
for n, c in cols.items():
    o = bpy.data.objects[n]; m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs[0].default_value = c + (1,); b.inputs['Roughness'].default_value = .9; o.data.materials.clear(); o.data.materials.append(m)
from props import R_, U_, D_
cam = sc.camera; a = math.radians(50); cam.rotation_euler = (math.radians(90), 0, -a); cam.data.ortho_scale = props_ko.CAM[pose][0]; cam.location = R_ * props_ko.CAM[pose][1] + U_ * props_ko.CAM[pose][2] + D_ * 6
sc.cycles.samples = 12; sc.cycles.use_denoising = True; sc.render.resolution_x = sc.render.resolution_y = int((sys.argv + [900])[3]) if len(sys.argv) > 3 else 900; sc.render.filepath = os.path.abspath(out); bpy.ops.render.render(write_still=True)
if pose == 'koFloor':
    from PIL import Image; Image.open(out).transpose(Image.ROTATE_90).save(out)
