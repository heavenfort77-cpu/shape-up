"""Body-only strips: Wind, Swing, Hit, Rec per move, silhouettes in costume, hit box as a thin line. Usage: strip_new.py JOINTS_DIR OUT"""
import sys, json, re, os
jd, out = sys.argv[1:3]; src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'draw_new.py')).read(); src = src[src.index('from PIL'):src.index("W = Image.new('RGB', (CW * 4")]
import math, numpy as np
src = re.sub(r"jd, pv, meta, out = .*?; K = 2.0; CW, CH = 560, 500", "K = 1.35; CW, CH = 215, 235", src); exec(src)
AIR.update(dropWind=60, dropSwing=48, dropHit=24)
W = Image.new('RGB', (CW * 8, CH * 5))
for c0, fid in enumerate(MOV):
    J = json.load(open(f'{jd}/{fid}_joints.json'))
    for i, (mv, pic, x, y, w, h) in enumerate(MOV[fid]):
        for j, ph in enumerate(('Wind', 'Swing', 'Hit', 'Rec')):
            c = Image.new('RGB', (CW * SS, CH * SS), (70, 84, 100) if fid == 'mosaic' else (92, 104, 84)); d = ImageDraw.Draw(c); fy = (CH - 14) * SS; d.rectangle([0, fy, CW * SS, CH * SS], fill=(44, 50, 58)); ox = 85 * SS
            fig(d, fid, mv + ph, J, 0, ox, fy)
            if ph == 'Hit': k = K * SS; d.rectangle([ox + (x - w / 2) * k, fy - (y + h / 2) * k, ox + (x + w / 2) * k, fy - (y - h / 2) * k], outline=(250, 120, 90), width=3)
            W.paste(c.resize((CW, CH), Image.LANCZOS), ((c0 * 4 + j) * CW, i * CH))
W.save(out)
