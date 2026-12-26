# Painting attacks with Pigment Studio in the cloud (2026-12-26 12:35 Brunei)
Full notes: /mnt/project-files/tools/pigment-linux/README.md (built by "Repaint the fighters better", compared by "Paint attacks from Pigment art").

1. Once per container: `apt-get install -y mesa-vulkan-drivers libvulkan1`
2. In the folder with manifest.json and rec/: one Pigment process per picture (one job per manifest), so no paint carries over:
   `bash /mnt/project-files/tools/pigment-linux/pig.sh --batch job.json`   Loop script: fixes/fx-new-gv/tools/paint.py (run it in that folder; it skips finished pictures).
3. No laptop queue and no upload to the public repo: PNGs stay in the project files.
4. pig.sh keeps a copy in /tmp/pigment-linux. Delete that folder once if you ran it before 12:30 and need canvases over about 1550 px.

Speed: 7 to 19 s for an attack picture on 4 cores, about 1 s for a warning sketch. One at a time.

## Does it match the laptop?
Same recordings, cloud against laptop:
- "Paint attacks from Pigment art": 3 pictures, mean difference 0.02 to 0.03 of 255, no pixel more than 20 off.
- "Paint new moves: Quadra, Vektor": see the last lines of this file.

## Colour traps (the stroke preview shows none of them)
- Paint is see-through over dark paint: no bright colour on a dark ground.
- `--mode transparent` distorts light colours that lie over dried dark paint; `--mode color` does not. The approved attacks are painted with transparent, so stay with it for attacks and don't lay light over dark. A switch would change the approved look: ask leo first.
- A flat stroke starts ragged for about 6 game units: paint the ground coat in both directions.
- Whites come out see-through: finish_attacks.py makes them solid.

## Second comparison
