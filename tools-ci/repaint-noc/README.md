# Repaint of the fighters (new look)
jobs.json lists the fighter and poses; a push that changes it starts the `repaint` workflow. Result: branch ci-out, repaint/<fighter>/<pose>/ (fig.png, meta.json, rec.json.gz).
- Body, targets and rig: MakeHuman assets, CC0 (body-cc0.tgz holds only the files used).
- Paint: Pigment Studio v0.5.0, GPL-3.0, github.com/becool3000/PigmentStudio, built from source by build_pigment.sh; internal tool, not part of the game.
