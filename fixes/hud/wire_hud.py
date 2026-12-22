"""HUD1 wiring: python3 wire_hud.py <gameDir>. Replaces drawHud in index.html and moves the touch '?' button below the bars (it covered the right one). Works before or after color1's wire_color.py. Each edit must match once."""
import sys, re
d = sys.argv[1].rstrip('/'); p = d + '/index.html'; s = open(p).read()
def one(a, b):
    global s
    n = s.count(a)
    if n != 1: sys.exit('FAIL wire_hud: %d matches for %r' % (n, a[:70]))
    s = s.replace(a, b)
one('<script src="audio.js"></script>', '<script src="audio.js"></script>\n<script src="hud.js"></script>')
one("  LES.all = fill(", "  HUD.init(TOUCH); HUD.setPrompt('PRESS ' + kn('sup'));\n  LES.all = fill(")
s, n = re.subn(r"function drawHud\(\) \{.*?\n\}\n", "// HUD1: bars, names, round pips and clock live in hud.js (redrawn only on change)\nfunction drawHud() { HUD.draw(); ShapeArcade.netHud(); }\n", s, flags=re.S)
if n != 1: sys.exit('FAIL wire_hud: drawHud matched %d' % n)
open(p, 'w').write(s)
p = d + '/controls.js'; s = open(p).read()
one("'position:fixed;top:8px;right:8px;", "'position:fixed;top:calc(min(56.25vw,100vh)*0.16 + 6px);right:8px;")
# the controls card uses the same name as the bar (one source: GAUGE_NAME in hud.js) and says READY, not "white"
name = re.search(r"GAUGE_NAME: '([^']+)'", open(d + '/hud.js').read()).group(1).title() + ' bar'
one("SUPER: 'Super: when your Shape bar is white'", "SUPER: 'Super: when your %s says READY'" % name)
one("HEAD_METER: 'The Shape bar'", "HEAD_METER: 'The %s'" % name)
one("The thin bar under your health fills as you own the stage.", "The bar under your health fills as you own the stage.")
one("When it turns white, press {super}", "When it says READY, press {super}")
one("Shape bar: land hits to repaint the stage. When the thin bar under your health turns white,", name + ": land hits to repaint the stage. When the bar under your health says READY,")
one("STRIP_SUPER: 'super (white bar)'", "STRIP_SUPER: 'super (bar READY)'")
one("HP_COL: '#d8453a', METER_COL: '#dddc8e', READY_COL: '#ffffff'", "HP_COL: '#8fe04a', METER_COL: '#4d93ff', READY_COL: '#ffd84a'")
open(p, 'w').write(s); print('wire_hud: 11 of 11 edits')
