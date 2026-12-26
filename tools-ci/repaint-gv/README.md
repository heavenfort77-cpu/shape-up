# Quadra (grid) and Vektor (constellation): new stance samples, 2026-12-26
STATE (round 2, after the look check; round 1 is in stance-round1): one still each, waiting for leo's yes. Not in the game. No motion test, no game check. Current art unchanged.
Files: ../quadra/stance, ../vektor/stance: *-now-vs-new.png (sheet), fig.png (cut out), stance_200/400.png, big.png, p_*.png (raw Pigment), rec.json.gz (strokes), guides.tar, stance.blend.
Run (needs the repaint-kit set-up, MPFB_DATA set): `sp.sh ID` (body, cloth, guides), `both.sh` (face marks, strokes, Pigment, cut out, sheet for both), `save.py OUT DEST` (200/400 px). ID = grid or constellation. `q.sh quick` = fast look, `guide.py` = face pixel grid.
gv_body, gv_garment, gv_poses, gv_props = character; gvpaint.py = strokes (settings at the top); tuned_gv.json = paint mixes. gvcomp.py reads the arenas from /home/user/shape-up/game/.
Face: face_ID.json = strokes placed on the stance picture; gvmarks.py ties them to the head bone (marks_ID.json); gvpaint projects them for any pose and drops hidden ones. Tried on the stance only.
Edge read on the own arena, mean (worst): Quadra now 98 (96), new 93 (92). Vektor now 96 (96), new 94 (93). Broken edge light 11 px, 80%, with lighter cloth paint beside the rim (EDGE_LIFT).
Size in game: Quadra 154 x 194, Vektor 217 x 223 (now 85 x 200 and 141 x 200). Soles level within 0.3 cm. Joint gate passes.
Credits: body, targets, rig = MakeHuman assets, CC0 (makehumancommunity.org). Clothes, hair, props, strokes = own code. Paint = Pigment Studio.
- body-cc0.tgz: MakeHuman body, face targets and rig, CC0 (only the files used). Pigment Studio v0.5.0, GPL-3.0, github.com/becool3000/PigmentStudio, built from source by build_pigment.sh; internal tool, not part of the game.
