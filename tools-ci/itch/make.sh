#!/usr/bin/env bash
# One command for the itch.io package: zip, serve tests, five screenshots, cover. Publishes nothing: results land on the ci-out branch, runs/itch-<run>/.
#   bash tools-ci/itch/make.sh test  <40-letter commit>   any commit; every picture is stamped TEST ONLY
#   bash tools-ci/itch/make.sh final <40-letter commit>   the finished build only: refuses while the store text is not true of it
#   bash tools-ci/itch/make.sh status RUN                 result of a run (never trust the green tick, read the lines)
# Other pictures than the script chose: look at media/candidates.jpg, write tools-ci/itch/picks.json (see pick.py), run it again.
set -euo pipefail
cd "$(dirname "$0")/../.."; REPO=heavenfort77-cpu/shape-up
if [ "$1" = status ]; then
  gh api "repos/$REPO/actions/runs/$2" --jq '"RUN \(.id) \(.status) \(.conclusion // "")"'
  git fetch -q origin ci-out --depth 1; git show "FETCH_HEAD:runs/itch-$2/SUMMARY.txt" 2>/dev/null || echo "no summary yet"; exit 0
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
