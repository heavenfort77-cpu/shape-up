#!/usr/bin/env bash
# itch.io HTML5 package of a game/ folder exactly as it is (no game file changed): index.html at the zip root.
# Left out: the old pictures of repainted fighters (old-art.js), which the game never asks for.
# Usage: bash tools-ci/itch/pack.sh <repo clone at the build's commit> <out dir> [final]  -> <out>/shape-up-itch.zip, <out>/pkg/ (unzipped copy), <out>/pack.txt
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd); SRC=$(realpath "$1"); OUT=$(realpath -m "$2"); mkdir -p "$OUT"
bash "$HERE/faults.sh"
cd "$SRC/game"
mkdir -p build && python3 tools/build_single.py > /dev/null
rm -rf "$OUT/pkg"; mkdir -p "$OUT/pkg/lib"
cp build/shape-up.html "$OUT/pkg/index.html"
# whole folders the game loads from at run time; fx/ (painted attacks) is new in this update
for d in stages frames cards vs fx; do mkdir "$OUT/pkg/$d"; cp $d/* "$OUT/pkg/$d/"; done
OLD=$(node "$HERE/old-art.js" "$SRC" $([ "${3:-}" = final ] && echo all))
for f in $OLD; do rm "$OUT/pkg/$f"; done
echo "$OLD" > "$OUT/left-out.txt"
cp audio-*.mp3 audio-*.json "$OUT/pkg/"
cp lib/peerjs-1.5.4.min.js lib/*LICENSE.txt lib/*OFL.txt "$OUT/pkg/lib/"
cp "$HERE/CREDITS.txt" "$OUT/pkg/CREDITS.txt"
rm -f "$OUT/shape-up-itch.zip"
# unzipping the zip gives the copy that is tested, so what is tested is what ships
( cd "$OUT/pkg" && TZ=UTC zip -qrX "$OUT/shape-up-itch.zip" index.html CREDITS.txt audio-*.mp3 audio-*.json stages frames cards vs fx lib )
rm -rf "$OUT/pkg" && mkdir "$OUT/pkg" && unzip -q "$OUT/shape-up-itch.zip" -d "$OUT/pkg"
{
  L=$(unzip -Z1 "$OUT/shape-up-itch.zip")
  # itch labels every file that starts with the gzip mark (1f 8b) as gzip, the browser unpacks it, and a page that unpacks it again never starts (Lantern Gate, 2026-12-27)
  gz=$(find "$OUT/pkg" -type f -exec sh -c 'for f; do [ "$(head -c2 "$f" | od -An -tx1 | tr -d " ")" = 1f8b ] && echo "$f"; done; true' _ {} +)
  [ -z "$gz" ] && echo "PASS no gzip-marked file (itch would unpack it)" || echo "FAIL gzip-marked files: $gz"
  echo "ZIP $(stat -c %s "$OUT/shape-up-itch.zip") bytes, $(grep -vc '/$' <<< "$L") files, md5 $(md5sum < "$OUT/shape-up-itch.zip" | cut -c1-32)"
  echo "game commit $(git rev-parse HEAD)"
  echo "INFO left out $(wc -l < "$OUT/left-out.txt") old pictures, $(cd "$SRC/game" && cat $OLD /dev/null | wc -c) bytes (left-out.txt)"
  [ "$(sed -n 1p <<< "$L")" = index.html ] && echo "PASS index.html at the zip root" || echo "FAIL index.html is not first in the zip"
  E=$(grep -o '<script[^>]*src="[^"]*"' "$OUT/pkg/index.html" || true); [ -z "$E" ] && echo "PASS the page loads no outside script" || echo "FAIL script not inlined: $E"
  # every hashed picture the page names is in the zip (the game builds stage and sound names itself: files-check covers those)
  miss=0; for f in $(grep -oE '\b[a-z]+_[A-Za-z0-9_]*[0-9a-f]{8}\.(webp|jpg)\b' "$OUT/pkg/index.html" | sort -u); do grep -q "/$f\$" "$OUT/left-out.txt" || grep -q "/$f\$" <<< "$L" || { echo "FAIL missing $f"; miss=1; }; done; [ $miss = 0 ] && echo "PASS every picture the page names is in the zip or on the left-out list"
  F=$(node tools/files-check.js || true); grep -E '^(FAIL|INFO frames|FILES)' <<< "$F"; grep -q 'FILES CHECK: PASS' <<< "$F" && echo "PASS files-check of the build" || echo "FAIL files-check of the build"
  # itch.io HTML5 limits: 1000 files, 500 MB extracted, 200 MB per file, path length 240
  n=$(grep -vc '/$' <<< "$L"); tot=$(du -sb "$OUT/pkg" | cut -f1); big=$(find "$OUT/pkg" -type f -printf '%s\n' | sort -n | tail -1)
  [ $n -le 1000 ] && [ $tot -le 524288000 ] && [ $big -le 209715200 ] && echo "PASS itch limits: $n files, $tot bytes unzipped, largest $big" || echo "FAIL itch limits: $n files, $tot bytes, largest $big"
  # nothing private in what goes public (PeerJS lists its own contributors' published addresses, so its file is left out of this)
  P=$(grep -rIlE --exclude='peerjs-*.min.js' '[A-Za-z0-9._%+-]+@(gmail|outlook|hotmail|yahoo|icloud)\.|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_|sk-[A-Za-z0-9-]{20,}|AIza[0-9A-Za-z_-]{30}' "$OUT/pkg" || true); [ -z "$P" ] && echo "PASS no private mail address or key in the package" || echo "FAIL private text in: $P"
} | tee "$OUT/pack.txt"
! grep -q '^FAIL' "$OUT/pack.txt"
