# LOAD1: faster first load (thread "Speed up the first load")
The painted fighters and select cards leave the page and load as files. The title waits for neither; the VS card waits for its two fighters.
Base: release 1 (2a3b4b2, winner colours as ready-made pictures). Branch: claude/project-thread-1t1azp. sim.js and all sounds are untouched, no picture is re-encoded.

## Wire (in this order, after wire_a1.py if A1 is in the same update)
1. Copy from the branch into game/: frames.js, tools/split_moves.py, tools/serve.js, tools/art-load-check.js, tools/net-late-check.js, tools/load-check.js, tools/load-perf.ps1.
2. `python3 fixes/load/wire_load.py game` (index.html, arcade.js, build_single.py, six checks). It stops if an anchor text is not found exactly once.
3. After the LAST change to moves7.js, sprites.js or cards.js: `python3 game/tools/split_moves.py`. It writes frames/ (15 files), cards/ (7 files) and frames-meta.js. File names carry a hash of their content, so a player never gets an old picture with a new table.
4. allchecks.yml: add the jobs art-load-check, net-late-check and load-check (copy the three lines from this branch).

## Ship
- Game page: publish index.html PLUS the new folders frames/ and cards/ (22 files). Without them every fighter is a plain box.
- itch.io zip: add `cp -r frames cards "$OUT/pkg/"` to tools-ci/itch/pack.sh, add both folders to its zip line and to its file check.
- moves7.js, sprites.js and cards.js stay in the repo as sources. They are no longer in the built page, so do not upload them.

## Behaviour
- After the opening's sounds: small stand-in sprites, the highlighted fighter, then the other fighters, one at a time.
- VS card and ladder screen: FR.want(p0, p1) paints two fighters and lets the others go. The 4 s cap now counts from the moment the art is in.
- A file that fails: 3 tries; no byte for 6 s counts as a failure. Then the fight starts with the small standing sprite, and the next fight tries again.
- Checks that look at fighters without going through a VS card must call `await FR.all()` first.
- Settings: FR_CONFIG in frames.js, LOAD_BAR and LOAD_BAR_S in AR_CONFIG, CARD_RETRY_MS in VIEW.
- Opened as a local file (file://) the page cannot fetch, so fighters are boxes. It needs a web address, as on itch.io and claude.ai.
