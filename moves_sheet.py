"""Self-check sheet for a fighter's move frames: approved puppet pose (stick figure from the STYLE angles) above
each painted preview (or graded frame), same order as the game. Usage: python3 moves_sheet.py <fid> <src: preview|final> out.png"""
import json, math, sys
from PIL import Image, ImageDraw
POSES = ['stance', 'lightWind', 'lightHit', 'specWind', 'specHit', 'def', 'superWind', 'superHit']
fid, src, outp = sys.argv[1:4]; sid = {'nocturne': 'swirl'}.get(fid, fid)
S = json.load(open('style_poses.json'))[sid]
CW = 260; sheet = Image.new('RGB', (CW * 8, 560), '#1c1c22'); d = ImageDraw.Draw(sheet)
def seg(x, y, a, L): a = math.radians(a); return x + L * math.sin(a), y + L * math.cos(a)
for i, p in enumerate(POSES):
    v = S[p]; lean, drop = v[0], v[1]; ox = i * CW + 130; hy = 170 + drop
    sh = (ox + 60 * math.sin(math.radians(lean)), hy - 60 * math.cos(math.radians(lean)))
    for th, kn, col in ((v[4], v[5], '#777'), (v[2], v[3], '#ddd')):
        k = seg(ox, hy, th, 45); f = seg(*k, th - kn, 45); d.line([(ox, hy), k, f], fill=col, width=6)
    d.line([(ox, hy), sh], fill='#ddd', width=8)
    hd = (sh[0] + 22 * math.sin(math.radians(lean + v[10])), sh[1] - 22 * math.cos(math.radians(lean + v[10]))); d.ellipse([hd[0] - 14, hd[1] - 14, hd[0] + 14, hd[1] + 14], outline='#ddd', width=4)
    for up, el, col in ((v[8], v[9], '#777'), (v[6], v[7], '#ddd')):
        e = seg(*sh, up + lean, 38); h = seg(*e, up + el + lean, 34); d.line([sh, e, h], fill=col, width=5)
    d.text((i * CW + 8, 8), p, fill='#fff')
    try:
        im = Image.open(f'mvb/{fid}/preview_{p}.png' if src == 'preview' else f'mvb/{fid}/final/{fid}_{p}_200.png').convert('RGBA')
        bb = im.getbbox() if src != 'preview' else Image.open(f'mvb/{fid}/preview_{p}_mask.png').getbbox()
        im = im.crop(bb); k = min(250 / im.width, 300 / im.height); im = im.resize((int(im.width * k), int(im.height * k)))
        sheet.paste(im, (i * CW + (CW - im.width) // 2, 250), im)
    except FileNotFoundError: d.text((i * CW + 8, 300), 'missing', fill='#f66')
sheet.save(outp)
