#!/usr/bin/env bash
# itch.io HTML5 package from game/ exactly as it is (no game file changed): index.html at the zip root.
# Usage: bash tools-ci/itch/pack.sh <out dir>   -> <out>/shape-up-itch.zip, <out>/pkg/ (unzipped copy), <out>/pack.txt
set -euo pipefail
OUT=$(realpath -m "${1:-out}"); mkdir -p "$OUT"
cd "$(dirname "$0")/../../game"
mkdir -p build && python3 tools/build_single.py > /dev/null
rm -rf "$OUT/pkg" && mkdir -p "$OUT/pkg/stages" "$OUT/pkg/lib"
cp build/shape-up.html "$OUT/pkg/index.html"
cp stages/*.webp stages/*_lum.json "$OUT/pkg/stages/"
cp lib/peerjs-1.5.4.min.js lib/peerjs-LICENSE.txt "$OUT/pkg/lib/"
cp ../tools-ci/itch/CREDITS.txt "$OUT/pkg/CREDITS.txt"
rm -f "$OUT/shape-up-itch.zip"
( cd "$OUT/pkg" && TZ=UTC zip -qrX "$OUT/shape-up-itch.zip" index.html CREDITS.txt stages lib )
{
  echo "ZIP $(stat -c %s "$OUT/shape-up-itch.zip") bytes, $(unzip -Z1 "$OUT/shape-up-itch.zip" | grep -vc '/$') files"
  echo "game commit $(git rev-parse HEAD)"
  md5sum index.html sim.js arcade.js audio.js moves7.js build/shape-up.html | sed 's/  / /'
  unzip -Z1 "$OUT/shape-up-itch.zip" | head -1 | grep -qx index.html && echo "PASS index.html at zip root" || echo "FAIL index.html not first/root"
} | tee "$OUT/pack.txt"
