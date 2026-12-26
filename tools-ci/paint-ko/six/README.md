# koFloor and win for the other six fighters, ready to paint (2026-12-26)
Built on each team's own body, clothes and props code. Unpainted. previews/all-12.png shows them all.
Per pose: `guides/FID_POSE.tar` (cam.json, rest cls normal depth key rim sky .exr; Gilda and Pointelle also body.npz, Namiko and Wail also geo.json) and `blend/FID_POSE_ready.blend` (cloth done, hair and props inside, fists closed, cloth smoothed: do not run your finish step on it again).
FID = grid (Quadra), constellation (Vektor), mosaic (Gilda), dot (Pointelle), wave (Namiko), howl (Wail).
Rules
- Scale 1600 px = 1.72 m, camera and lights as in passes.py. The canvas is cut to the figure and differs per picture: read W, H, cx, cz in cam.json. The largest is 1360 x 1960; Vektor's stance was painted at 2000 x 1860, so Pigment takes them all.
- koFloor is painted UPRIGHT and turned 90 degrees counter-clockwise at the very end (kw_finish.py does it). The key and rim light are already turned the other way here. Turn every brush direction, outline side or drip that is given as a screen direction too.
- koFloor eyes are shut and the mouth is a little open: paint no open eye. Win smiles; Wail's win keeps the open cry.
- Face, marks and pattern placed by hand for the stance do not fit: tie them to the body or the cloth.
- Keep hair in its own colour on the floor; Nocturne's first floor picture turned almost black there.
- Hair on the floor is one mesh more: Locks (Vektor), HairFall (Pointelle, Wail), hair class as usual.
After painting: `kw_finish.py FID POSE fig.png cam.json K OUT [x,y]` (x,y only for a cropped fig.png) with K = your fixed size number (200 / stance height in px at 1600 px = 1.72 m). It writes 400, 200, 120 px pictures (400 is exactly twice 200) and the anchors, then put fig.png and the result in painted/FID_POSE/.
Remake: tools/ (kw_poses.py = poses, kw_sim.py = cloth, kw_props.py = hair and props), run in the team's tool folder: `kw.py FID POSE quick|solve|sim|look|guides`.
Checks: joint limits PASS 12 of 12 (pose_check.py). Credits: MakeHuman base, targets and rig CC0; everything else own code.
