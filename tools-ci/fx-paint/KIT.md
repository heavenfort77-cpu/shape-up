# Kit for painting more attacks (state 2026-12-26 12:10 Brunei)
Look approved by leo: the painter's own brushwork in Pigment's own colours. fxart.js, its sheets and finish_attacks.py have ONE writer: "Paint attacks from Pigment art".

1. Generator: tools/attacks.py. Do not edit it; copy nothing. In your own file (fixes/<your folder>/):
   `import sys; sys.path.insert(0, '/mnt/project-files/fixes/fx-art/tools'); import attacks as A`
   `A.SPEC.clear(); A.SPEC.update({'swirl_comet2': (w, h, margin, px_per_unit)})`, `A.swirl_comet2 = my_function`, `A.main(OUT, [])`.
   Helpers: P.line, P.fill, P.turn, P.poly, A.pick, A.spiral, A.circ, A.wavy; A.tiles, A.claws, A.foam, A.disc, A.tri, A.grid, A.bands, A.ribbons, A.dset per painter.
2. Names: `<painter id>_<short name>`, lower case, no second underscore, not one already in A.SPEC. Ids: swirl grid constellation mosaic wave howl dot.
   w x h = the hit shape in game units, facing right, middle of the picture = middle of the hit shape. Foam, tips and guide lines may stick out into the margin; paint must fill the hit shape.
   8 px per unit up to about 90 units, less for bigger ones; canvas max 1024.
3. Three pictures each: _0 and _1 (painted, small change between them) and _t (warning: a few thin lines or sparse dots only, `if P.t:`). The warning must show the full extent of the hit.
4. Look at OUT/preview with tools/sheet_attacks.py before the laptop. Traps met: Wail's orange bands in a rounded box read as a sandwich; clean parallel lanes read as stripes.
5. Paint in the cloud: tools/paint_cloud.sh OUT '*' (Pigment on Linux, matches the laptop). Keep `transparent` mode so all attacks share one look. Whites come out see-through: finish_attacks.py fixes that. Paint is see-through over dark paint: bright ground, no dark layer under light colours. Look at the real paint, not only the preview.
6. Hand over to me: folder with the raw PNGs, OUT/meta.json, and a list "move -> picture name, spin or not". I merge and send one fxart.js.
7. In sim data give the move `art: '<picture name>'`. The view calls `FXART.named(cx, K.style, art, x, y, hw, hh, f, on, g.frame)` first; false = draw the old way.
