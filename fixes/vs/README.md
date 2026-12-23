# VS1: painted VS card (leo 2026-12-23)
leo: "do something for the vs screen, currently it is a blue screen with word, the name is good but blue does not sell the theme nor the idea".
Base: next/update3 e1c0d92 + fixes/load/wire_load.py. Drawing only: sim.js, the warm-up steps, LOAD_MIN_S and LOAD_CAP_S are untouched.

## Wire (after fixes/load/wire_load.py)
1. Copy game/vscard.js, game/vs/ (7 files, 333 KB) and game/tools/vs-check.js into game/.
2. `python3 fixes/vs/wire_vs.py game` (index.html, arcade.js, tools/static-check.js). It stops if an anchor is not found exactly once.
3. allchecks.yml, next to art-load-check: `- { name: vs-check, cmd: "node tools/vs-check.js", browser: true }`

## Ship
- Game page: publish the folder vs/ beside index.html, like frames/ and cards/.
- itch zip (tools-ci/itch/pack.sh): add vs to the `cp -r frames cards` line, to the zip line and to its file check.
- Without the folder the card still works, with the small select-card pictures.

## Behaviour
- Pictures: the approved select-card paintings (800x700) scaled to 640x560; made by export_pictures.py. The right half is mirrored.
- They download after FR.background() has ended, one at a time, and decode in the menus only. Not there yet = small select card; neither = painter's colours in code.
- A pairing is painted once in startFight. While moving (0.31 s) a frame is at most 4 drawImage, then 1.
- "Screen shake" off in the settings = no slide, the finished card at once.
- Touch pad: body.vs fades it out while the card is up (it covered the names in landscape); it still takes touches.
- AR_CONFIG.LOAD_BAR (place and size) is only used by the old card; the new bar is VS_CONFIG.BAR_*. VS_CONFIG.ON false = old card.

## Checks run (local container, software GPU, on next/update3 e1c0d92 + LOAD1 8e4fdec + this)
PASS: static-check, vs-check (13), win-slice-check, art-load-check, late-map-check 1500, paint-check, load-check fast20 and phone.
Old card against new card, same page, switch only: card up 1369-1498 ms old, 1361-1380 ms new (4 runs each); frames over 40 ms from fight pick to 3.5 s: old 2 in 6 runs, new 0 in 6.
Not run: late-map-check 8000, laptop speed on a real GPU, the full round.
