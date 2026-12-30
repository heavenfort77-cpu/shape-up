#!/usr/bin/env bash
# One command for the itch.io package: zip, serve tests, five screenshots, cover. Publishes nothing: results land on the ci-out branch, runs/itch-<run>/.
#   bash tools-ci/itch/make.sh test  <40-letter commit>   any commit; every picture is stamped TEST ONLY
#   bash tools-ci/itch/make.sh final <40-letter commit>   the finished build only: refuses while the store text is not true of it
#   bash tools-ci/itch/make.sh status RUN                 result of a run (never trust the green tick, read the lines)
#   bash tools-ci/itch/make.sh deliver RUN <text dir> <out dir> [picture 1]   the folder that is handed over: zip, cover, pictures, texts with this build's name filled in.
#                                                         refuses on any FAIL of the run, and when a text names another build
# Other pictures than the script chose: look at media/candidates.jpg, write tools-ci/itch/picks.json (see pick.py), run it again.
set -euo pipefail
cd "$(dirname "$0")/../.."; REPO=heavenfort77-cpu/shape-up
if [ "$1" = status ]; then
  gh api "repos/$REPO/actions/runs/$2" --jq '"RUN \(.id) \(.status) \(.conclusion // "")"'
  git fetch -q origin ci-out --depth 1; git show "FETCH_HEAD:runs/itch-$2/SUMMARY.txt" 2>/dev/null || echo "no summary yet"; exit 0
fi
if [ "$1" = deliver ]; then
  R=runs/itch-$2; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; git fetch -q origin ci-out --depth 1; git archive FETCH_HEAD "$R" | tar x -C "$T"; R=$T/$R
  if ! grep -q '^TOTAL .* 0 FAIL' "$R/SUMMARY.txt"; then echo "REFUSED: run $2 is not all green"; exit 1; fi
  SHA=$(awk '/^game commit/{print $3}' "$R/pack.txt"); git fetch -q origin "$SHA"; git worktree add -q --detach "$T/b" "$SHA"; trap 'git worktree remove --force "$T/b"; rm -rf "$T"' EXIT
  node tools-ci/itch/claims-check.js "$T/b" > "$T/claims" || { grep FAIL "$T/claims" || true; echo "REFUSED: the text says things this build does not have"; exit 1; }
  mkdir -p "$T/o/screenshots"; cp "$R/shape-up-itch.zip" "$T/o/shape-up-itch-${SHA:0:7}.zip"; cp "$R"/media/store/cover-630x500.png "$T/o/"; cp "$R"/media/store/shape-up-*.png "$T/o/screenshots/"; cp tools-ci/itch/CREDITS.txt "$T/o/"
  [ -z "${5:-}" ] || { rm "$T"/o/screenshots/shape-up-1-*; cp "$5" "$T/o/screenshots/"; }
  for f in itch-page.md devlog.md; do sed "s/{BUILD}/${SHA:0:7}/g; s/{DATE}/$(date -u +%F)/g" "$3/$f" > "$T/o/$f"; done
  node tools-ci/itch/text-check.js "$T/o" || exit 1
  rm -rf "$4"; mkdir -p "$4"; cp -r "$T/o/." "$4/"; echo "$(grep -c '^PASS' "$T/claims") claims true of ${SHA:0:7}"; (cd "$4" && md5sum ./*.zip && ls . screenshots); exit 0
fi
MODE=$1; SHA=$2; [[ $MODE =~ ^(test|final)$ && $SHA =~ ^[0-9a-f]{40}$ ]] || { sed -n 2,7p "$0"; exit 1; }
bash tools-ci/itch/faults.sh || { echo "NOT STARTED: fix the open faults first"; exit 1; }
git fetch -q origin "$SHA" || { echo "NOT STARTED: commit $SHA is not on GitHub"; exit 1; }
if [ "$MODE" = final ]; then
  D=$(mktemp -d); trap 'git worktree remove --force "$D/b"' EXIT; git worktree add -q --detach "$D/b" "$SHA"
  node tools-ci/itch/claims-check.js "$D/b" || { echo "NOT STARTED: the text says things this build does not have"; exit 1; }
fi
printf '{ "sha": "%s", "mode": "%s", "asked": "%s" }\n' "$SHA" "$MODE" "$(date -u +%FT%TZ)" > tools-ci/itch/build.json
git add tools-ci/itch && git commit -qm "itch package: $MODE run of ${SHA:0:7}" ${TRAILER:+-m "$TRAILER"}
B=$(git branch --show-current); git push -q -u origin "$B"; H=$(git rev-parse HEAD)
for i in 1 2 3 4 5 6; do sleep 4; ID=$(gh api "repos/$REPO/actions/runs?head_sha=$H&per_page=5" --jq '[.workflow_runs[]|select(.name=="itch-pack")][0].id // empty'); [ -n "$ID" ] && break; done
echo "STARTED run ${ID:-(not listed yet)}. Next: bash tools-ci/itch/make.sh status ${ID:-RUN}"
