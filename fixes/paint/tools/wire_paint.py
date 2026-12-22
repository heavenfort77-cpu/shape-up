"""PAINT1 wiring: python3 wire_paint.py <gameDir>. After COLOR1 (needs VIEW.COLOR's stage state). Each edit must match exactly once."""
import sys
p = sys.argv[1] + '/index.html'; s = open(p).read()
E = [
 ('<script src="feel.js"></script>', '<script src="paint.js"></script>\n<script src="feel.js"></script>'),
 ("  const fh = STG.far.height, nh = STG.near.height;", "  // PAINT1: the combined pictures (same size as the plain layers, same number of draws)\n  const far = PAINT.far(), near = PAINT.near(), fh = far.height, nh = near.height;"),
 ("cx.drawImage(STG.far, fo * sc,", "cx.drawImage(far, fo * sc,"),
 ("cx.drawImage(STG.near, no * sc,", "cx.drawImage(near, no * sc,"),
 ("function stageResetTiles() {\n", "function stageResetTiles() {\n  PAINT.reset(ShapeArcade.A.m ? ShapeArcade.A.m.round : 0);\n"),
 ("function stageTiles(dt) {\n", "function stageTiles(dt) {\n  PAINT.step(dt, g.f[0].hp, g.f[1].hp, C.HP, g.frame, g.f[0].x, g.f[1].x);\n"),
 ("// new round: floor back to neutral", "// PAINT1: damage paints the arena in the leader's colours and brushwork (paint.js)\nPAINT.init(STG, i => KPS[i ? cpu : pick].fx);\ncv.addEventListener('contextrestored', PAINT.lost);\n// new round: floor back to neutral"),
]
for a, b in E:
    n = s.count(a); assert n == 1, (n, a[:60]); s = s.replace(a, b)
open(p, 'w').write(s); print('wire_paint', len(E))
