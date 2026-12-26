# FXART: attack shapes painted in Pigment Studio
State 2026-12-26 12:35 Brunei: all current attacks of all 7 painters are painted, in Pigment's own colours (leo's card). fxart-check PASS on 0395109 with the wave at 56/56. Real speed on the laptop: not measured. New moves are merged next and come as a second drop of the same files.

- Copy game/fxart.js and ALL of game/fx/ together (file names carry a hash; delete older fx files). 7 painters x 1 sheet (desktop 1024, phone 512) + the Great Wave's 5 pictures.
- Load fxart.js before index.html's main script. When a fight is picked: `FXART.want(P[pick].id, P[cpu].id, warmPush)`; FXART.ready() goes into the VS card's wait with the card's own cap.
- Hooks, first line of each: fxBox `if (FXART.box(cx, K.style, x, y, hw, hh, circ, f, on, g.frame)) return;`, fxProj `FXART.proj(cx, K.style, shape, x, y, s, f, on, g.frame)`, fxDefence `FXART.defence(cx, K.style, kind, x, y, r, f, on, g.frame)`. false = the flat shape draws.
- Set FXART.mv = the sim move number before each draw call (0395109 does). With it a set-down shot that comes through fxDefence is drawn as its own hit shape. Without it use FXART.mine (see the code).
- The Great Wave: sim.js sup.size 56 and sup.y 56 must equal WAVE.SIZE and WAVE.Y (fxart-check compares them). The picture is about a fighter tall.
- Draw Gilda's defence BEFORE her body (like supers): it is a gold screen behind her; in front it hides her.
- on = painted (two pictures, 7 frames each); off = the warning, thin lines over the full hit shape, at 0.95 whatever the caller's alpha.
- static-check: add box, defence, mine, named, put, disc, flat, has to FXART_HOT.
- Redo: tools/attacks.py -> tools/paint_cloud.sh (Pigment in the cloud) -> tools/finish_attacks.py RENDER_DIR META GAME_DIR -> tools/fxart-check.js GAME_DIR. Great Wave: great_wave.py, finish_fx.py. Raw paintings: render-attacks/, render-w3/. Sheet: proof/all-attacks.jpg.
