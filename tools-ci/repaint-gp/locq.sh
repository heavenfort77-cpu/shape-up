# paints moves here that no GitHub machine has started yet, last ones first
cd /home/user/gp; while true; do [ -f stop ] && break
L=$(gh api "repos/heavenfort77-cpu/shape-up/actions/runs/51919045809/jobs?per_page=100" -q '.jobs[]|select(.status=="queued")|.name' | grep -oE "(mosaic|dot)_[a-z0-9]+" | sort -r)
P=; for x in $L; do [ -f loc/$x.line ] || { P=$x; break; }; done; [ -z "$P" ] && break; touch loc/$P.line; bash locl.sh $P; done; echo ALLDONE
