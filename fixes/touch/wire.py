"""Wire touchpad.js into a copy of game/index.html (FP1 M2, M6, m8). Usage: python3 wire.py <index.html in> <index.html out>
Each edit must match exactly once, or nothing is written."""
import sys
src = open(sys.argv[1]).read()
EDITS = [
  ('<script src="controls.js"></script>\n',
   '<script src="controls.js"></script>\n<script src="touchpad.js"></script>\n'),
  ('function releaseAll() { for (const k in keys) keys[k] = false; }',
   'function releaseAll() { for (const k in keys) keys[k] = false; TP.release(); }'),
  ("""for (const b of document.querySelectorAll('#touch button')) {
  const k = b.dataset.k;
  b.addEventListener('pointerdown', e => { e.preventDefault(); audioUnlock(); keys[k] = true; });
  b.addEventListener('pointerup', () => { keys[k] = false; });
  b.addEventListener('pointerleave', () => { keys[k] = false; });
}
""",
   """// FP1 M2/M6/m8: touchpad.js lays the buttons out to fit portrait and landscape and follows sliding fingers (8-way d-pad)
const TP = ShapeTouch.attach(document.getElementById('touch'), keys, audioUnlock);
"""),
]
for a, b in EDITS:
    n = src.count(a)
    if n != 1: sys.exit('wire.py: expected 1 match, found %d: %r' % (n, a[:60]))
    src = src.replace(a, b)
open(sys.argv[2], 'w').write(src); print('wired', sys.argv[2])
