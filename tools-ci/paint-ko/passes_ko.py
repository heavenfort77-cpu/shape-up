"""Guide passes for koFloor and win: same three lights and the same scale as every other picture (1600 px = 1.72 m), larger canvas.
koFloor is rendered upright and turned 90 degrees counter-clockwise at the very end, so its lights are turned the other way here.
Usage: passes_ko.py <pose> <out dir>"""
import bpy, os, sys
pose, out = sys.argv[1:3]; bpy.ops.wm.open_mainfile(filepath=os.path.abspath(pose + '.blend')); sc = bpy.context.scene; sc.frame_set(sc.frame_current)
import props_ko, props; props_ko.add(pose); src = open('passes.py').read(); src = src[:src.index("if __name__")]
if pose == 'koFloor':
    for o, n in (("R_*.75+U_*.80+D_*.55", "-U_*.75+R_*.80+D_*.55"), ("-R_*.85+U_*.45-D_*.60", "U_*.85+R_*.45-D_*.60")): assert src.count(o) == 1; src = src.replace(o, n)
ns = {'__name__': 'p'}; exec(src, ns); s, cx, cz = props_ko.CAM[pose]; n = round(1600 * s / 1.72 / 2) * 2; print('CANVAS', n); ns['run'](out, n, n, s, cx, cz)
