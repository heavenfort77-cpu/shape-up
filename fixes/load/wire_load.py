"""LOAD1 first load (2026-12-23): painted fighters and select cards leave the page and load as files. Drawing and loading only: sim.js is not touched.
Usage: python3 wire_load.py <game dir>   edits index.html, arcade.js, tools/build_single.py and six checks; every anchor text must match exactly once.
Run after wire_a1.py (works before it too: the MFR loader block is replaced whole, with A1's flash rule kept). Needs frames.js, frames-meta.js, frames/, cards/ (tools/split_moves.py makes the last three) and the new tools."""
import re, sys
G = sys.argv[1]
def edit(path, reps):
    s = open(path).read()
    for a, b in reps:
        if hasattr(a, 'sub'): n = len(a.findall(s)); assert n == 1, (path, n, a.pattern[:80]); s = a.sub(lambda m: b, s)
        else: assert s.count(a) == 1, (path, s.count(a), a[:80]); s = s.replace(a, b)
    open(path, 'w').write(s)
edit(G + '/index.html', [
('<script src="cards.js"></script>\n<script src="sprites.js"></script>\n<script src="moves7.js"></script>\n', '<script src="frames-meta.js"></script>\n<script src="frames.js"></script>\n'),
('<canvas id="c" width="960" height="540"></canvas>\n', '<canvas id="c" width="960" height="540"></canvas>\n<div id="boot">Loading</div>\n'),
('  #touch { position: fixed;', '  /* LOAD1: seen while the page is still arriving on a slow connection; the first drawn frame removes it */\n  #boot { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 22px; color: #a9acc4; pointer-events: none; }\n  #touch { position: fixed;'),
# painted sprites + move frames: from frames.js
(re.compile(r"// painted fighters: both LOD sizes decoded once at load.*?\n\}\);\n(?=// painted move frames)", re.S), ''),
(re.compile(r"// painted move frames \(M2\):.*?\n(?=const MOVE_POSES)", re.S), '// MOVE_POSES order = frame index used per frame (no name lookups while drawing). Until a frame is painted, the standing sprite is drawn.\n'),
(re.compile(r"(?:// A1 memory: [^\n]*\nconst FLASH_POSE = [^\n]*\n)?const MOVE_SMALL = [^\n]*\n"), 'const MOVE_SMALL = window.innerWidth < VIEW.SPRITE_SMALL_BELOW;\n') if 'FLASH_POSE = ' not in open(G + '/index.html').read() else (re.compile(r"// A1 memory: [^\n]*\nconst FLASH_POSE = [^\n]*\n"), ''),
(re.compile(r"// painted frames: moves7\.js.*?for \(const fr of MFR\) \{[^\n]*\n", re.S), """// LOAD1: painted fighters load as one file per fighter (frames.js): the title waits for none, a fight's VS card for its two.
// The white hit flash is only ever drawn over stance, jumpUp, jumpTop, jumpDown and hit (held or in hitstun), so only those get a silhouette
const FR = ShapeFrames.create({ meta: FRAME_META, painters: P, poses: MOVE_POSES, flash: ['stance', 'jumpUp', 'jumpTop', 'jumpDown', 'hit'], bodyH: C.BODY_H, small: MOVE_SMALL, warm: warmPush, next: () => pick });
const SPR = FR.SPR, MFR = FR.MFR;
"""),
(re.compile(r"const CARD_IMG = [^\n]*\n"), """// LOAD1: files now, asked for right after the title; one more try if one fails (the select screen shows a colour block until then)
const CARD_IMG = P.map(p => { const im = new Image(), src = FRAME_META.cards[p.id]; let again = true; im.onload = () => { im.decode().then(() => warmPush(im), () => warmPush(im)); };
  im.onerror = () => { if (again) { again = false; setTimeout(() => { im.src = src; }, VIEW.CARD_RETRY_MS); } }; im.src = src; return im; });
"""),
("""  CARD_ART: true,
""", """  CARD_ART: true,
  // LOAD1: wait before a card picture that failed to load is asked for again (ms)
  CARD_RETRY_MS: 1500,
"""),
# a canvas let go before its warm-up draw has no size
("""    cx.drawImage(im, 0, 0, 2, 2); px += im.width * im.height; WARM.drawn++;
""", """    // LOAD1: a fighter let go before its warm-up draw has an empty canvas
    if (!im.width) continue;
    cx.drawImage(im, 0, 0, 2, 2); px += im.width * im.height; WARM.drawn++;
"""),
(re.compile(r"// R4: the arenas' luminance maps load with the page[^\n]*\nif \(VIEW\.STAGE_WIN_SWAP\)[^\n]*\n"), """// LOAD1: after the opening's sounds (heard first), the rest of the visit's files come quietly in the background: the highlighted fighter,
// the other fighters, then the arenas' luminance maps (R4). A fight that starts sooner asks for its own files under the VS card
Promise.all([SA.preloadOpening(), SA.preloadKit()]).then(() => FR.background(async () => { if (VIEW.STAGE_WIN_SWAP) for (let i = 0; i < P.length; i++) await lumFetch(P[i].id); }));
"""),
("""let acc = 0, last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  try {
""", """let acc = 0, last = performance.now(), BOOT_EL = document.getElementById('boot');
function frame(now) {
  requestAnimationFrame(frame);
  try {
    if (BOOT_EL) { BOOT_EL.remove(); BOOT_EL = null; }
"""),
])
edit(G + '/arcade.js', [
("""  LOAD_CAP_S: 4,
""", """  LOAD_CAP_S: 4,
  // LOAD1: a slow connection: from this many seconds on, the VS card shows a bar while the fighters' art arrives. The cap above counts from
  // the moment the art is in (or has failed for good), so a slow download never starts a fight without its painted fighters
  LOAD_BAR_S: 1, LOAD_BAR: [340, 420, 280, 8],
"""),
("BTN_FIGHT: 'Fight', LOAD_VS: 'VS',", "BTN_FIGHT: 'Fight', LOAD_VS: 'VS', LOAD_ART: 'Loading the painters',"),
("""  loadStage(P[stageOf].id, P[p0].id, P[p1].id);
""", """  loadStage(P[stageOf].id, P[p0].id, P[p1].id);
  FR.want(p0, p1); LW.artT = 0;
"""),
("const LW = { ws: 0,", "const LW = { artT: 0, ws: 0,"),
("B.rng); scene = 'ladder'; return; }", "B.rng); toLadder(); return; }"),
("""function ladderFight() {
""", """// the ladder screen: the next rival is known, so both fighters' art starts coming while the player reads
function toLadder() { scene = 'ladder'; FR.want(A.L.pick, MO.ladderOpponent(A.L)); }
function ladderFight() {
"""),
("""  if (scene === 'load') {
    const ok = loadStep(dt) && A.prep && endingPrep();
    if ((ok && LW.t >= AR_CONFIG.LOAD_MIN_S) || LW.t >= AR_CONFIG.LOAD_CAP_S)""", """  if (scene === 'load') {
    const ok = loadStep(dt) && A.prep && endingPrep();
    // LOAD1: the cap counts from the moment the art is in (frames.js gives up on its own)
    if (FR.busy()) LW.artT = LW.t;
    if ((ok && LW.t >= AR_CONFIG.LOAD_MIN_S) || LW.t - LW.artT >= AR_CONFIG.LOAD_CAP_S)"""),
("scene = r === 'next' ? 'ladder' : r === 'champion' ? 'champion' : 'end';", "scene = r === 'champion' ? 'champion' : 'end'; if (r === 'next') toLadder();"),
("""  cx.font = 'bold 48px system-ui'; cx.fillStyle = P[cpu].color; cx.fillText(P[cpu].name, 480, 345);
""", """  cx.font = 'bold 48px system-ui'; cx.fillStyle = P[cpu].color; cx.fillText(P[cpu].name, 480, 345);
  if (LW.t >= K.LOAD_BAR_S && FR.busy()) {
    const b = K.LOAD_BAR; cx.fillStyle = K.COL_PANEL; cx.fillRect(b[0], b[1], b[2], b[3]); cx.fillStyle = K.COL_HI; cx.fillRect(b[0], b[1], b[2] * FR.progress(), b[3]);
    cx.fillStyle = K.COL_DIM; cx.font = '15px system-ui'; cx.fillText(TEXT.LOAD_ART, 480, b[1] + 34);
  }
"""),
# the rehearsal draws the painted fighters, so it waits for them (the stage work above runs meanwhile)
("function warmStates() {\n", "function warmStates() {\n  if (FR.busy() || WARM.i !== WARM.n) return false;\n"),
# no luminance map yet but still on its way: wait for it (the cap still ends the card)
("  } else if (VIEW.STAGE_WIN_SWAP && LW.t < AR_CONFIG.LOAD_MIN_S) return false;\n  // (no luminance map by LOAD_MIN_S, e.g. a page that cannot fetch:", "  } else if (VIEW.STAGE_WIN_SWAP && (LUM.wait[A.stageId] || LW.t < AR_CONFIG.LOAD_MIN_S)) return false;\n  // (a map still on its way is waited for, up to the cap; no map at all, e.g. a page that cannot fetch:"),
])
edit(G + '/tools/build_single.py', [
("open(f'{G}/build/shape-up.html', 'w').write(s);", "s = code(s); open(f'{G}/build/shape-up.html', 'w').write(s);"),
("G = os.path", "# LOAD1: whole-line comments stay in the source and leave the built page (about 150 KB less before the title)\ndef code(t): return re.sub(r'(?m)^[ \\t]*//.*\\n', '', t)\nG = os.path"),
])
# checks that look at painted fighters: the page is served over http and asked to paint everybody first
ALL = "  await pg.waitForFunction(() => typeof FR === 'object'); await pg.evaluate(() => FR.all());\n"
WAIT = "  await pg.waitForFunction(() => "
for f in ('hud-check', 'paint-check', 'feel-clip', 'frames-check'):
    a = WAIT + ('' if f == 'frames-check' else "typeof MFR !== 'undefined' && ") + 'MFR.every('
    r = [(a, ALL + a)]
    if f in ('feel-clip', 'frames-check'): r += [("  await pg.goto('file://' + page);", "  const web = await require('./serve.js')(page); await pg.goto(web.url);"), ("await b.close();", "await b.close(); web.close();")]
    edit(f'{G}/tools/{f}.js', r)
edit(G + '/tools/blockout-check.js', [("  await page.goto('file://' + path.join(__dirname, '..', 'index.html'));", "  const web = await require('./serve.js')(path.join(__dirname, '..', 'index.html')); await page.goto(web.url);\n  await page.waitForFunction(() => typeof FR === 'object'); await page.evaluate(() => FR.all());"), ("await browser.close();", "await browser.close(); web.close();")])
edit(G + '/tools/static-check.js', [("[rd('paint.js'), PAINT_HOT]]", "[rd('paint.js'), PAINT_HOT], [rd('frames.js'), FRAMES_HOT]]"), ("PAINT_HOT.length} per", "PAINT_HOT.length + FRAMES_HOT.length} per"), ("let fails = 0;", "// LOAD1: frames.js, asked every frame of the VS card\nconst FRAMES_HOT = ['busy', 'progress'];\nlet fails = 0;")])
print('wired LOAD1')
