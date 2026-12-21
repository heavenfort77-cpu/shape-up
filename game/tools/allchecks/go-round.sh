#!/bin/bash
# One-round launcher: rebuild moves7.js (refuses unless all 23x7 frames exist), sync game/ + fixes/touch to branch ci/allchecks-s1b
# in the CI clone, secret-scan, push, dispatch the full parallel round (allchecks.yml). Prints the run id.
set -eu
G=/mnt/project-files/game; C=/home/user/shape-up
NO_LOCAL_CHECK=1 bash $G/tools/build_moves7.sh
cd $C && git checkout -q ci/allchecks-s1b
(cd game && tar -C $G --exclude='*_before_*' --exclude='./reports' --exclude='./build' --exclude='__pycache__' --exclude='.m7*' --exclude='./experiments' -cf - . | tar -xf -)
rm -rf fixes/touch && mkdir -p fixes && cp -r /mnt/project-files/fixes/touch fixes/
# secret scan: the pattern lives outside the repo (SCAN_PATTERN_FILE, default the session scratchpad); no pattern, no push
SP=${SCAN_PATTERN_FILE:-/tmp/claude-0/-home-user/d820bff9-1291-5bf7-a1f4-7f93867b5ce6/scratchpad/scan-pattern.txt}
[ -s "$SP" ] || { echo "SCAN PATTERN FILE MISSING ($SP): not pushing"; exit 1; }
if grep -rlEf "$SP" game fixes .github; then echo "SECRET SCAN HIT: not pushing"; exit 1; fi
git add -A game fixes && git commit -qm "game: one-round content ($(md5sum $G/index.html | cut -c1-8) index, $(md5sum $G/moves7.js | cut -c1-8) moves7, $(md5sum $G/audio.js | cut -c1-8) audio)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_015w2gCDpN8D4kYVH3jhgXLk" || true
git -c push.negotiate=true push -qf origin ci/allchecks-s1b
gh api -X POST repos/heavenfort77-cpu/shape-up/actions/workflows/allchecks.yml/dispatches -f ref=ci/allchecks-s1b -f 'inputs[only]=.*'
sleep 6; gh api "repos/heavenfort77-cpu/shape-up/actions/workflows/allchecks.yml/runs?per_page=1" --jq '.workflow_runs[0]|"RUN \(.id) \(.head_sha[0:7]) \(.status)"'
