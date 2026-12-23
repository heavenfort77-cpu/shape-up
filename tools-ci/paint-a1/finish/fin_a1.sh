#!/bin/bash
# usage: fin_a1.sh fid "poses" ; finishes the A1 poses from raw_a1/ into a1_out/<fid> (lift fitted on the 16 approved poses only)
cd /tmp/claude-0/sw
M7="stance lightWind lightHit specWind specHit def superWind superHit walk0 walk1 walk2 walk3 block jumpUp jumpDown hit"
mkdir -p a1_out/$1; OUTD=$PWD/a1_out/$1 POSES="$M7 $2" LIFT_POSES="$M7" /tmp/claude-0/venv/bin/python finish_moves.py $1 raw_a1 > a1_out/$1.log 2>&1; echo "$1 exit $?"
