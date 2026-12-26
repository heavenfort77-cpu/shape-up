# Quadra (grid) and Vektor (constellation): new stance samples, 2026-12-26
STATE: one still each, waiting for leo's yes. Not in the game. No motion test, no game check. Current art unchanged.
Files: ../quadra/stance, ../vektor/stance: *-now-vs-new.png (sheet), fig.png (cut out), stance_200/400.png, big.png, p_*.png (raw Pigment), rec.json.gz (strokes), guides.tar, stance.blend.
Run (needs the repaint-kit set-up, MPFB_DATA set): `sp.sh ID` (body, cloth, guides), `paint.sh ID OUT` (strokes, Pigment, cut out), `gvcomp.py ID OUT Name` (sheet and edge read). ID = grid or constellation. `q.sh` = quick look, `guide.py` = face pixel grid.
gv_body, gv_garment, gv_poses, gv_props = character; gvpaint.py = strokes (settings at the top); face_*.json = face strokes placed by hand for THIS pose only; tuned_gv.json = paint mixes. gvcomp.py reads the arenas from /home/user/shape-up/game/.
Edge read on the own arena, mean (worst): Quadra now 98 (96), new 93 (92). Vektor now 96 (96), new 95 (94). New is still a little under now. RIM_W is 12 px at 100%, wider than the shared rule (10 px, 80%), because 10 px gave 82 and 83.
Soles level within 0.2 cm. Joint gate passes.
Credits: body, targets, rig = MakeHuman assets, CC0 (makehumancommunity.org). Clothes, hair, props, strokes = own code. Paint = Pigment Studio.
