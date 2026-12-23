"""VS1: wire the painted VS card. Usage: python3 wire_vs.py <game dir>. Run AFTER fixes/load/wire_load.py. Every anchor must match exactly once.
Needs game/vscard.js and game/vs/ (7 files). Drawing only: sim.js, the warm-up and the card's timing are not touched."""
import sys
G = sys.argv[1]
def edit(path, reps):
    s = open(path).read()
    for a, b in reps:
        assert s.count(a) == 1, (path, s.count(a), a[:80]); s = s.replace(a, b)
    open(path, 'w').write(s)
edit(G + '/index.html', [
('<script src="arcade.js"></script>\n', '<script src="arcade.js"></script>\n<script src="vscard.js"></script>\n'),
# phones: the touch pad covered the names in landscape. It fades out while the card is up and still takes touches
("  #touch { position: fixed;", "  body.vs #touch { opacity: 0; }\n  #touch { position: fixed;"),
("  lastScene = scene;\n", "  lastScene = scene; document.body.classList.toggle('vs', scene === 'load');\n"),
('.then(() => FR.background())', '.then(() => FR.background()).then(() => ShapeVs.warm())'),
])
s = open(G + '/index.html').read(); i = s.index('const CARD_IMG = '); j = s.index('return im; });\n', i) + len('return im; });\n')
s = s[:j] + """// VS1: the painted VS card (vscard.js); its pictures download from the menu on, the small select cards stand in until then
ShapeVs.init({ painters: P, fx: id => VIEW.COLOR_FX[id], card: i => CARD_IMG[i].complete && CARD_IMG[i].naturalWidth ? CARD_IMG[i] : null, busy: () => FR.busy() || scene === 'load' || scene === 'fight', warm: warmPush, still: () => !FEEL.FEEL_CONFIG.SHAKE_ON });
""" + s[j:]
open(G + '/index.html', 'w').write(s)
edit(G + '/arcade.js', [
("  if (AR_CONFIG.LOAD_CARD) { scene = 'load';", "  if (AR_CONFIG.LOAD_CARD) { root.ShapeVs.begin(p0, p1); scene = 'load';"),
("function drawLoad() {\n  const K = AR_CONFIG;\n", """function drawLoad() {
  const K = AR_CONFIG;
  // VS1 (leo 2026-12-23): two paintings clash instead of words on blue; the bar shows on a slow download only
  if (root.ShapeVs.VS_CONFIG.ON) { root.ShapeVs.draw(cx, LW.t, LW.t >= K.LOAD_BAR_S && FR.busy() ? FR.progress() : -1, TEXT.LOAD_ART); return; }
"""),
])
edit(G + '/tools/static-check.js', [
("const ARC_HOT = [", "// VS1: vscard.js per frame\nconst VS_HOT = ['draw', 'scene', 'out'];\nconst ARC_HOT = ["),
("[rd('arcade.js'), ARC_HOT],", "[rd('arcade.js'), ARC_HOT], [rd('vscard.js'), VS_HOT],"),
])
print('wired VS1')
