# V1 wiring of modes.js, net.js, cpu.js and arcade.js into index.html. Anchored string edits; stops with a message if any anchor is missing. Usage: python3 tools/v1-wire-index.py [index.html]
import sys
p=sys.argv[1] if len(sys.argv) > 1 else "/mnt/project-files/game/index.html"; s=open(p).read()
rep=[
('<script src="bot.js"></script>\n', '<script src="bot.js"></script>\n<script src="modes.js"></script>\n<script src="net.js"></script>\n<script src="cpu.js"></script>\n<script src="arcade.js"></script>\n'),
("  if (scene === 'opening') { if (OPN.input() === 'start') scene = 'select'; return; }\n  if (scene === 'select') {\n    if (e.code === 'ArrowRight'",
 "  if (scene === 'opening') { if (OPN.input() === 'start') scene = 'select'; return; }\n  // V1: menu, ladder, local 2P, online and end screens are handled in arcade.js first\n  if (ShapeArcade.key(e)) return;\n  if (scene === 'select') {\n    if (e.code === 'ArrowRight'"),
("addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) keys[k] = false; });",
 "addEventListener('keyup', e => { ShapeArcade.keyup(e); const k = KEYMAP[e.code]; if (k) keys[k] = false; });"),
("  if (scene === 'select') { const i = cardAt(x, y);", "  if (ShapeArcade.tap(x, y)) return;\n  if (scene === 'select') { const i = cardAt(x, y);"),
]
for a,b in rep:
    if s.count(a)!=1: sys.exit('anchor not unique/missing: '+a[:70])
    s=s.replace(a,b)
# V1: the opening hands over to the mode menu (2 places: key and tap)
a="if (OPN.input() === 'start') scene = 'select';"
if s.count(a)!=2: sys.exit('opening handover')
s=s.replace(a, "if (OPN.input() === 'start') scene = 'menu';")
# startMatch and newRound: whole functions replaced
import re
def func(name):
    m=re.search(r'\nfunction '+name+r'\(\) \{\n.*?\n\}\n', s, re.S)
    if not m: sys.exit('no func '+name)
    return m.group(0)
s=s.replace(func('startMatch'), "\n// V1: match flow lives in modes.js / arcade.js (arcade ladder, versus CPU, local 2P, online)\nfunction startMatch() { ShapeArcade.startMatch(); }\n")
s=s.replace(func('newRound'), "\n// view reset at the start of each round (arcade.js calls it when the match's round number changes)\nfunction newRound() {\n  stageResetTiles();\n  for (let i = 0; i < 2; i++) { VS[i].dist = 0; VS[i].lastX = g.f[i].x; }\n  camUpdate(1);\n  banner = 'Round ' + ShapeArcade.match.round; bannerT = ShapeArcade.match.banner;\n}\n")
# frame loop fight block
m=re.search(r"    if \(scene === 'fight'\) \{\n      acc \+= dt;\n.*?\n    \}\n(?=    if \(scene === 'fight' \|\| scene === 'end'\))", s, re.S)
if not m: sys.exit('no fight loop')
s=s.replace(m.group(0), "    if (scene === 'fight') ShapeArcade.steps(dt);\n")
# draw
a="  if (scene === 'select') return drawSelect();"
if s.count(a)!=1: sys.exit('draw select')
s=s.replace(a, "  if (ShapeArcade.draw()) return;\n  if (scene === 'select') { drawSelect(); ShapeArcade.selectOverlay(); return; }")
m=re.search(r"  if \(scene === 'end'\) \{\n    cx\.fillStyle = '#000a';.*?\n  \}\n", s, re.S)
if not m: sys.exit('end text')
s=s.replace(m.group(0), "  if (scene === 'end') ShapeArcade.endText();\n")
a="cx.fillText(a.p.name + (i ? ' (CPU)' : '')"
if s.count(a)!=1: sys.exit('hud tag')
s=s.replace(a, "cx.fillText(a.p.name + ShapeArcade.tag(i)")
a="  cx.fillText(String(Math.ceil((C.ROUND_FRAMES - g.frame) / C.HZ)), 480, 36); cx.textAlign = 'left';\n"
if s.count(a)!=1: sys.exit('hud timer')
s=s.replace(a, a+"  ShapeArcade.netHud();\n")
open(p,'w').write(s); print('patched')
