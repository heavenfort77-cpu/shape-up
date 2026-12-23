#!/usr/bin/env bash
# itch.io HTML5 package from game/ exactly as it is (no game file changed): index.html at the zip root.
# Usage: bash tools-ci/itch/pack.sh <out dir>   -> <out>/shape-up-itch.zip, <out>/pkg/ (unzipped copy), <out>/pack.txt
set -euo pipefail
OUT=$(realpath -m "${1:-out}"); mkdir -p "$OUT"
cd "$(dirname "$0")/../../game"
mkdir -p build && python3 tools/build_single.py > /dev/null
rm -rf "$OUT/pkg" && mkdir -p "$OUT/pkg/stages" "$OUT/pkg/lib" "$OUT/pkg/frames" "$OUT/pkg/cards" "$OUT/pkg/vs"
cp build/shape-up.html "$OUT/pkg/index.html"
# 12-23 build: stage layers, tiles, wave paper and 98 winner pictures (stages/*_c_win_*.webp); _lum.json files are gone
cp stages/*.webp "$OUT/pkg/stages/"
# 12-23 fast load: painted fighter frames, select cards, VS pictures, and frames-meta.js (build_single.py does not inline hyphenated names)
cp frames/*.webp "$OUT/pkg/frames/"
cp cards/*.jpg "$OUT/pkg/cards/"
cp vs/*.webp "$OUT/pkg/vs/"
# from next/update4 frames-meta.js is inlined: ship it only while the built page still loads it
EXT=$(grep -o '<script[^>]*src="[^"]*"' build/shape-up.html | sed 's/.*src="//;s/"$//' || true)
for f in $EXT; do cp "$f" "$OUT/pkg/$f"; done
# 12-22 build: sampled fight music and hits, shouts, narrator, opening cue (fetched by audio.js at run time)
cp audio-*.mp3 audio-*.json "$OUT/pkg/"
cp lib/peerjs-1.5.4.min.js lib/peerjs-LICENSE.txt "$OUT/pkg/lib/"
cp ../tools-ci/itch/CREDITS.txt "$OUT/pkg/CREDITS.txt"
rm -f "$OUT/shape-up-itch.zip"
( cd "$OUT/pkg" && TZ=UTC zip -qrX "$OUT/shape-up-itch.zip" index.html $EXT CREDITS.txt audio-*.mp3 audio-*.json stages frames cards vs lib )
{
  echo "ZIP $(stat -c %s "$OUT/shape-up-itch.zip") bytes, $(unzip -Z1 "$OUT/shape-up-itch.zip" | grep -vc '/$') files"
  echo "game commit $(git rev-parse HEAD)"
  md5sum index.html sim.js arcade.js audio.js moves7.js ending.js build/shape-up.html | sed 's/  / /'
  # every run-time file of the build is in the zip (audio kits, voices, narrator, stage layers, PeerJS)
  L=$(unzip -Z1 "$OUT/shape-up-itch.zip")
  miss=0; RT="audio-*.mp3 audio-*.json stages/*.webp frames/*.webp cards/*.jpg vs/*.webp $EXT lib/peerjs-1.5.4.min.js"
  for f in $RT; do grep -qx "$f" <<< "$L" || { echo "FAIL missing $f"; miss=1; }; done
  [ $miss = 0 ] && echo "PASS all $(ls $RT | wc -l) run-time files in the zip"
  [ "$(sed -n 1p <<< "$L")" = index.html ] && echo "PASS index.html at zip root" || echo "FAIL index.html not first/root"
  # every external script the built page still loads is in the zip
  for f in $(grep -o '<script[^>]*src="[^"]*"' build/shape-up.html | sed 's/.*src="//;s/"$//'); do grep -qx "$f" <<< "$L" && echo "PASS script $f in zip" || echo "FAIL script $f missing"; done
  # itch.io HTML5 limits: 1000 files, 500 MB extracted, 200 MB per file
  n=$(grep -vc '/$' <<< "$L"); tot=$(du -sb "$OUT/pkg" | cut -f1); big=$(find "$OUT/pkg" -type f -printf '%s\n' | sort -n | tail -1)
  [ $n -le 1000 ] && [ $tot -le 524288000 ] && [ $big -le 209715200 ] && echo "PASS itch limits: $n files, $tot bytes extracted, largest $big" || echo "FAIL itch limits: $n files, $tot bytes, largest $big"
} | tee "$OUT/pack.txt"
