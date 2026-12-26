# New specials and supers of Quadra and Vektor: attack pictures and poses (2026-12-26)
Branch claude/project-thread-w3jtjl, tools-ci/fx-new-gv. Move data: fixes/movelist2/MOVES.md. Look: approved Great Wave rule, Pigment's own colours.
**ON HOLD 2026-12-26 12:09 (leo: "super should not take up such large space"): the 4 supers (grid_panels, grid_full, constellation_tangent, constellation_origin) are redrawn smaller; do not paint gv-kit.zip as it is. The 6 specials stay.**


## Move -> picture (for fxart.js)
| Move | Picture | Turning |
|---|---|---|
| grid.special2 Black Line | grid_line | no |
| grid.rise2 Yellow Square | grid_yellow | no |
| grid.back2 Blue Block | grid_block | no (middle is 35 over the foot) |
| grid.sup1 Three Panels | grid_panels | no |
| grid.sup3 Full Grid | grid_full | no |
| constellation.special2 Circle Return | constellation_return | yes, about 0.2 a frame |
| constellation.rise2 Acute Angle | constellation_acute | no |
| constellation.back2 Falling Wedge | constellation_falling | no, points down |
| constellation.sup1 Tangent Line | constellation_tangent | no |
| constellation.sup3 Point Of Origin | constellation_origin | no |

## Files
- tools/new_gv.py: stroke generator (needs fx-art/tools/attacks.py). tools/mock.py: play-size mock-up. gv-kit.zip: Pigment batch, 30 pictures.
- poses/add_poses_gv.py: 43 poses, body first (Street Fighter reference, leo 2026-12-26 12:09): Wind, Swing, Hit, Rec per move, plus Wind2 where a super has an extra beat. Run after the current style_poses.json. gate_a1.py (joint limits, arm to face): 22 of 22 and 21 of 21. Sheet: poses/beats.png. poses/blockouts.png is the older version with the old big supers.
- Do not paint the fighter frames before leo picks the new fighter look ("Repaint the fighters better").
