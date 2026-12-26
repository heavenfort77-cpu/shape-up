"""Hit pose and attack picture together at play size (1.82 px per game unit): does the body carry the move, does the picture stay at the hand or foot?
Usage: together.py POSE_DIR PICTURE_DIR OUT.png [0|1|t]   (POSE_DIR holds cut-<painter>.<pose>.png from poses_nnw.py)"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import newmoves_nnw as N
# picture, painter, pose, name, x and y of its middle, drawn behind the body (all supers)
L = [('swirl_moon','swirl','sp2Hit','Falling Moon',62,120,0), ('swirl_cypress','swirl','rise2Hit','Cypress Flame',130,70,0), ('swirl_away','swirl','back2Hit','Whirl Away',56,34,1), ('swirl_crescent','swirl','sup1Hit','Crescent Stroke (super 1)',90,65,1), ('swirl_night','swirl','sup3Hit','Endless Night (super 3)',170,66,1),
     ('wave_breaker','wave','sp2Hit','Breaker Kick',63,45,0), ('wave_burst','wave','rise2Hit','Foam Burst',60,109,0), ('wave_rip','wave','back2Swing','Rip Current',91,50,0), ('wave_twin','wave','sup1Hit','Twin Crest (super 1)',80,62,1), ('wave_mountain','wave','sup3Hit','Mountain Of Water (super 3)',120,68,1),
     ('howl_rail','howl','sp2Hit','Bridge Kick',80,62,0), ('howl_rings','howl','rise2Hit','Hollow Cry',40,62,2), ('howl_echo','howl','back2Hit','Swallowed Echo',0,55,1), ('howl_silent','howl','sup1Hit','Silent Scream (super 1)',0,55,1), ('howl_sky','howl','sup3Hit','Blood Red Sky (super 3)',90,68,2)]
def main(pd, fd, out, fr='0'):
    k = 1.82; CW, CH = 480, 330; W = Image.new('RGB', (CW * 5, CH * 3), (74, 84, 110)); D = ImageDraw.Draw(W); F = ImageFont.load_default(19)
    for i, (n, p, pose, t, x, y, back) in enumerate(L):
        cx, fl = i % 5 * CW + (240 if back == 2 or n in ('howl_echo','howl_silent') else 90), i // 5 * CH + CH - 22; w, h, m, u = N.SPEC[n]; D.line([(i % 5 * CW, fl), ((i % 5 + 1) * CW - 6, fl)], fill=(40, 46, 66), width=3)
        if not os.path.exists(f'{fd}/{n}_{fr}.png'): continue
        a = Image.open(f'{fd}/{n}_{fr}.png').convert('RGBA'); q = f'{fd}/{n}_{fr}_mask.png'
        if os.path.exists(q): a.putalpha(Image.open(q).convert('L').resize(a.size))
        sw, sh = a.width / u * k, a.height / u * k; a = a.resize((round(sw), round(sh)), Image.LANCZOS); fx = [(a, x)] + ([(a.transpose(Image.FLIP_LEFT_RIGHT), -x)] if back == 2 else []); b = Image.open(f'{pd}/cut-{p}.{pose}.png'); s = k / 1.7; b = b.resize((round(b.width * s), round(b.height * s)), Image.LANCZOS)
        put = lambda: [W.paste(e, (round(cx + ex * k - sw / 2), round(fl - y * k - sh / 2)), e) for e, ex in fx]
        if back: put()
        W.paste(b, (round(cx - 130 * s), round(fl - (b.height - 34 * s))), b)
        if not back: put()
        D.text((i % 5 * CW + 8, i // 5 * CH + 5), t, font=F, fill=(245, 240, 225))
    W.save(out)
main(*sys.argv[1:])
