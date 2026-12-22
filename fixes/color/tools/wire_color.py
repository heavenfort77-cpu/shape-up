"""COLOR1 wiring: python3 wire_color.py <index.html>. Each edit must match exactly once. VIEW.COLOR false = the game as before."""
import sys
E = [
 ("  // batch S4 (leo 2026-12-21 \"have the background swap", """  // COLOR1 (leo 2026-12-22 "color is lacking"): full-colour arena files (<id>_c_*), brighter effect colours and health bars. false = as before
  COLOR: true,
  // arenas that have a full-colour version in game/stages/
  COLOR_STAGES: { swirl: true, grid: true, constellation: true, mosaic: true, wave: true, howl: true, dot: true },
  // effect and health bar colours per painter while COLOR is on: [ink, colour 1, colour 2, colour 3]
  COLOR_FX: {
    swirl: ['#0f1c3a', '#2f7bff', '#ffc81f', '#fff08a'], grid: ['#111111', '#f0231a', '#ffd800', '#1f4fd8'],
    constellation: ['#1b1b1b', '#ff5a2a', '#ffc93c', '#7a5cf0'], mosaic: ['#2a1d0e', '#f2b21a', '#fff1b8', '#2fa36b'],
    wave: ['#0c1f4a', '#2f6fd6', '#ffffff', '#63b4f0'], howl: ['#1a2230', '#ff6a1a', '#ffc24a', '#3d6bd6'],
    dot: ['#1a2540', '#3b82f0', '#ffd84a', '#ff6f61'],
  },
  // opacity of the dark plate behind the fighter names and the round clock
  COLOR_PLATE: 0.6,
  // opacity of an attack shape before it is active and while active (before COLOR1: 0.35 and 0.9)
  COLOR_TELL: 0.6, COLOR_ACTIVE: 1,
  // batch S4 (leo 2026-12-21 "have the background swap"""),
 ("VIEW.STAGE_DIR + pid + '_far'", "VIEW.STAGE_DIR + art + '_far'"),
 ("VIEW.STAGE_DIR + pid + '_near'", "VIEW.STAGE_DIR + art + '_near'"),
 ("VIEW.STAGE_DIR + pid + '_lum.json'", "VIEW.STAGE_DIR + art + '_lum.json'"),
 ("    STG.id = pid + suf; STG.ready = 0;", "    const art = VIEW.COLOR && VIEW.COLOR_STAGES[pid] ? pid + '_c' : pid;\n    STG.id = pid + suf; STG.ready = 0;"),
 ("fx: on ? st.fx :", "fx: on ? (VIEW.COLOR && VIEW.COLOR_FX[p.id]) || st.fx :"),
 ("if (K.style) { cx.globalAlpha = active ? 0.9 : 0.35;", "if (K.style) { cx.globalAlpha = VIEW.COLOR ? (active ? VIEW.COLOR_ACTIVE : VIEW.COLOR_TELL) : active ? 0.9 : 0.35;"),
 ("if (K.style) { cx.globalAlpha = 0.45; fxProj", "if (K.style) { cx.globalAlpha = VIEW.COLOR ? VIEW.COLOR_TELL : 0.45; fxProj"),
 ("const a = g.f[i], x = i ? 520 : 40, w = 400;", "const a = g.f[i], x = i ? 520 : 40, w = 400, on = VIEW.COLOR && VIEW.COLOR_FX[a.p.id], c1 = on ? on[1] : a.p.color, c2 = on ? on[2] : a.p.accent;"),
 ("cx.fillStyle = a.p.color; const hw", "cx.fillStyle = c1; const hw"),
 ("cx.strokeStyle = a.p.accent; cx.lineWidth = 2; cx.strokeRect(x, 20, w, 18);", "cx.strokeStyle = c2; cx.lineWidth = 2; cx.strokeRect(x, 20, w, 18);"),
 ("'#fff' : a.p.accent; cx.fillRect(x, 44,", "'#fff' : c2; cx.fillRect(x, 44,"),
 ("    cx.fillStyle = '#ddd'; cx.font = '14px system-ui';", "    cx.fillStyle = '#ddd'; cx.font = '14px system-ui';\n    // COLOR1: dark plate so the name reads on a bright arena\n    if (VIEW.COLOR) { cx.globalAlpha = VIEW.COLOR_PLATE; cx.fillStyle = '#0b0d1c'; cx.fillRect(x, 56, w, 22); cx.globalAlpha = 1; cx.fillStyle = '#fff'; }"),
 ("  cx.fillStyle = '#fff'; cx.font = 'bold 22px system-ui'; cx.textAlign = 'center';\n  // T1", "  // COLOR1: dark plate behind the round clock\n  if (VIEW.COLOR) { cx.globalAlpha = VIEW.COLOR_PLATE; cx.fillStyle = '#0b0d1c'; cx.fillRect(454, 16, 52, 26); cx.globalAlpha = 1; }\n  cx.fillStyle = '#fff'; cx.font = 'bold 22px system-ui'; cx.textAlign = 'center';\n  // T1"),
]
p = sys.argv[1]; s = open(p).read()
for a, b in E:
    n = s.count(a); assert n == 1, (n, a[:60]); s = s.replace(a, b)
open(p, 'w').write(s); print('wired', len(E))
