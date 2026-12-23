"""Quadra sweepSwing was painted with the ruler's red cap cut by the picture's top edge. Puts the whole cap (same paint, from sweepRec)
on the ruler, so the ruler is about 7 px shorter at play size for this one 3-frame picture. Usage: fix_ruler.py <raw dir with the painted PNGs>"""
import sys, numpy as np
from PIL import Image
R = sys.argv[1]; a = np.array(Image.open(f'{R}/grid_sweepSwing.png')); b = np.array(Image.open(f'{R}/grid_sweepRec.png'))
cx = lambda m, y0, y1: np.where((m[y0:y1, :, 0] > 180) & (m[y0:y1, :, 1] < 70) & (m[y0:y1, :, 2] < 70) & (m[y0:y1, :, 3] > 60))[1].min()
dx = cx(a, 0, 62) - cx(b, 77, 168); top = np.where((b[..., 3] > 0).any(1))[0][0]; x0, x1, y1 = 1085, 1207, 182
piece = b[top:y1, x0:x1]; T = 8; assert a[0, :, 3].max() > 0, 'already fixed'
a[:T + len(piece), x0 + dx:x1 + dx] = 0; a[T:T + len(piece), x0 + dx:x1 + dx] = piece
Image.fromarray(a).save(f'{R}/grid_sweepSwing.png'); print('cap moved', dx, 'rows', T, T + len(piece))
