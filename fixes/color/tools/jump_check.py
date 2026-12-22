"""Jump-peak edge read (camera lifted 67 px, feet at world height ~90): mean and worst per stage, fighters in front of the sky. Usage: jump_check.py <stage> <dir>"""
import sys, json, numpy as np, stage_check as SC
from measure import lab
from scipy import ndimage
from PIL import Image
sid, d = sys.argv[1:3]; L = json.load(open(f'{d}/{sid}_layers.json')); far = Image.open(f'{d}/{sid}_far.png').convert('RGB'); near = Image.open(f'{d}/{sid}_near.png').convert('RGBA'); o = []; q = []
def colour_read(bg, s, x, y):
    # share of the outline ring more than 20 Lab units (light or hue) from the stage behind it
    m = s[..., 3] > 128; m = m & ~ndimage.binary_erosion(m, iterations=2); b = np.asarray(bg)[y:y + s.shape[0], x:x + s.shape[1]].astype(float)
    return 100 * (np.sqrt(((lab(s[..., :3]) - lab(b)) ** 2).sum(-1))[m] > 20).mean()
for k in SC.ROSTER:
    s = SC.load_sprite(SC.SPR.format(k)); v = []; w = []
    for wx in range(110, 860, 150):
        c = min(max(wx, 264), 696); bg = SC.frame(far, near, L, c, 67, [-1] * 32, None); x, y = round(480 + SC.Z * (wx - c) - s.shape[1] / 2), 478 + 67 - 164 - s.shape[0]; v.append(SC.edge_read(bg, s, x, y)); w.append(colour_read(bg, s, x, y))
    o.append(np.mean(v)); q.append(np.mean(w))
print('jump %-14s' % sid, ' '.join('%s %3.0f' % (SC.NAMES[k][:4], x) for k, x in zip(SC.ROSTER, o)))
print('     light+hue      ', ' '.join('%s %3.0f' % (SC.NAMES[k][:4], x) for k, x in zip(SC.ROSTER, q)))
