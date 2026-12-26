# FXART: attack shapes painted in Pigment Studio
State 2026-12-26 12:35 Brunei: all current attacks of all 7 painters are painted, in Pigment's own colours (leo's card). fxart-check PASS on 0395109 with the wave at 56/56. Real speed on the laptop: not measured. New moves are merged next and come as a second drop of the same files.

## Third drop: Gold Leaf and 8 of the new moves redrawn (base d85600f)
- fxart.js + all of fx/ (delete the older sheets), index-gold-leaf.patch in the same commit: Gold Leaf stays on screen for its whole recovery and sets FXART.at (0..1), which picks one of its four pictures.
- static-check: add 'leaf' to FXART_HOT. fxart-check PASS and static-check PASS on d85600f + this drop.
- Redrawn: Gold Leaf, Mosaic March, Tile Fall (tools/second_gp.py), Colour Spray, Every Dot At Once (same file; it spins now), Yellow Square, Blue Block, Three Panels, Full Grid (tools/second_grid.py). Raw: render-second/. The first versions stay in fixes/fx-new-gilda-pointelle/painted and fixes/fx-new-gv/painted.
- Hit shapes, damage and frames are unchanged. Sheet: proof/second-pass.jpg.

## Second drop: the 35 new moves (base 2927129)
- fxart.js + all of fx/ (7 painters, sheet 0 = the same pictures as the first drop, sheets 1 and 2 = new moves). CF.MOVES picks the picture by move number.
- Apply index-behind-body.patch (made on 2927129) in the same commit: moveBehind also takes steps, floor paint, counters and strikes to both sides; set-down shots go behind both fighters; FXART.shown(p, i, frame, rival state) keeps a landed set-down shot's picture (at most KEEP 12 frames, plus the hit freeze). Hits don't change.
- static-check: add 'shown' to FXART_HOT. Use tools/fxart-check.js from this drop: 95 shapes, sizes read from sim.js. PASS on 2927129 + this drop.
- Sheet: proof/new-moves.jpg. Raw paintings: render-new/.
- Repack: finish_attacks.py render-attacks meta.json GAME render-new new.json (meta files sit in those folders).

## Hooks (already in since 2927129)
- Copy game/fxart.js and ALL of game/fx/ together (file names carry a hash; delete older fx files). 7 painters x 1 sheet (desktop 1024, phone 512) + the Great Wave's 5 pictures.
- Load fxart.js before index.html's main script. When a fight is picked: `FXART.want(P[pick].id, P[cpu].id, warmPush)`; FXART.ready() goes into the VS card's wait with the card's own cap.
- Hooks, first line of each: fxBox `if (FXART.box(cx, K.style, x, y, hw, hh, circ, f, on, g.frame)) return;`, fxProj `FXART.proj(cx, K.style, shape, x, y, s, f, on, g.frame)`, fxDefence `FXART.defence(cx, K.style, kind, x, y, r, f, on, g.frame)`. false = the flat shape draws.
- Set FXART.mv = the sim move number before each draw call (0395109 does). With it a set-down shot that comes through fxDefence is drawn as its own hit shape. Without it use FXART.mine (see the code).
- The Great Wave: sim.js sup.size 56 and sup.y 56 must equal WAVE.SIZE and WAVE.Y (fxart-check compares them). The picture is about a fighter tall.
- Draw Gilda's defence BEFORE her body (like supers): it is a gold screen behind her; in front it hides her.
- on = painted (two pictures, 7 frames each); off = the warning, thin lines over the full hit shape, at 0.95 whatever the caller's alpha.
- static-check: add box, defence, mine, named, put, disc, flat, has to FXART_HOT.
- Redo: tools/attacks.py -> tools/paint_cloud.sh (Pigment in the cloud) -> tools/finish_attacks.py RENDER_DIR META GAME_DIR -> tools/fxart-check.js GAME_DIR. Great Wave: great_wave.py, finish_fx.py. Raw paintings: render-attacks/, render-w3/. Sheet: proof/all-attacks.jpg.
