#!/bin/bash
# The one full check round, from one command. Run it in a clone of the repo, on the branch that holds the finished build, after pushing it.
#   bash game/tools/allchecks/start-round.sh            checks that it may start, then starts all jobs at once on GitHub runners
#   bash game/tools/allchecks/start-round.sh status RUN  how far the round is; the full result once it is done (never trust the green tick, read the lines)
#   FORCE=1 starts although other runs hold runners or a fighter is still in the old art
# It replaces go-round.sh, which copied the game from the project folder: that copy is the build of 22 December.
set -u
R=heavenfort77-cpu/shape-up; cd "$(dirname "$0")/../../.." || exit 1
if [ "${1:-}" = status ]; then
  ID=${2:?run number}
  gh api "repos/$R/actions/runs/$ID" --jq '"RUN \(.id) commit \(.head_sha[0:7]) \(.status) \(.conclusion // "")"' || exit 1
  for p in 1 2; do gh api "repos/$R/actions/runs/$ID/jobs?per_page=100&page=$p" --jq '.jobs[]|.status'; done | sort | uniq -c
  git fetch -q origin ci-out --depth 1 && git show "FETCH_HEAD:runs/$ID/SUMMARY.txt" 2>/dev/null | grep -E '^(FAIL|ALLCHECKS|allchecks)|^    .*FAIL' || echo "no summary yet"
  exit 0
fi
stop() { echo "NOT STARTED: $1"; [ "${FORCE:-}" = 1 ] && [ "${2:-}" = soft ] && { echo "  FORCE=1: going on"; return; }; exit 1; }
B=$(git branch --show-current); [ -n "$B" ] || stop "not on a branch"
[ -z "$(git status --porcelain)" ] || stop "uncommitted files in the clone"
git fetch -q origin "$B" || stop "cannot read origin/$B"
SHA=$(git rev-parse HEAD); [ "$SHA" = "$(git rev-parse FETCH_HEAD)" ] || stop "origin/$B is not this commit (push first)"
W=.github/workflows/allchecks.yml; N=$(grep -c '^          - { name: ' $W); E=$(grep -o 'expected [0-9]* jobs' $W | tr -dc 0-9)
[ "$N" = "$E" ] || stop "$W lists $N jobs but its summary expects $E"
D=$(grep -o '^          - { name: [^,]*' $W | sort | uniq -d); [ -z "$D" ] || stop "two jobs with one name:$D"
(cd game && node tools/static-check.js | tail -3) | grep -q 'STATIC CHECK: PASS' || stop "static-check fails"
O=$(cd game && ALLNEW=1 node tools/files-check.js); echo "$O" | grep -E '^(FAIL|HEAVIEST|FILES)'; echo "$O" | grep -q 'FILES CHECK: PASS' || stop "files-check fails (or a fighter is not repainted yet)" soft
Q=$(for s in in_progress queued; do gh api "repos/$R/actions/runs?status=$s&per_page=50" --jq '.workflow_runs[]|"  \(.name) \(.id) \(.head_branch) \(.status)"'; done)
[ -z "$Q" ] || { echo "$Q"; stop "other runs hold GitHub runners (20 at once): the round would wait behind them" soft; }
T=$(date -u +%Y-%m-%dT%H:%M:%SZ)
gh api -X POST "repos/$R/actions/workflows/allchecks.yml/dispatches" -f ref="$B" -f 'inputs[only]=.*' -f "inputs[sha]=$SHA" || stop "GitHub refused the start"
for i in 1 2 3 4 5 6; do sleep 4; ID=$(gh api "repos/$R/actions/workflows/allchecks.yml/runs?event=workflow_dispatch&per_page=5" --jq "[.workflow_runs[]|select(.created_at>=\"$T\" and .head_branch==\"$B\")][0].id // empty"); [ -n "$ID" ] && break; done
[ -n "$ID" ] && echo "STARTED run $ID, $N jobs, commit $SHA. Next: bash game/tools/allchecks/start-round.sh status $ID" || { echo "start sent, but no run is listed yet: look at the run list"; exit 1; }
