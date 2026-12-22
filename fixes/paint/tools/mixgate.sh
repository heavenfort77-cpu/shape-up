# mixgate.sh <name> <cfg json> [pairs] [state]
rm -rf /tmp/col/m_$1; node /tmp/col/tools/paint-layers.js /tmp/b/game /tmp/col/m_$1 "$2" "$3" "$4" >/dev/null
cd /tmp/col/tools; ls /tmp/col/m_$1 | OMP_NUM_THREADS=1 xargs -P4 -I{} sh -c "s=\$(echo {} | cut -d_ -f1); python3 stage_check.py \$s /tmp/col/m_$1/{} > /tmp/col/m_$1/{}/gate.txt 2>&1"
echo "$1: $(grep -l '7 of 7' /tmp/col/m_$1/*/gate.txt | wc -l) of $(ls -d /tmp/col/m_$1/*/ | wc -l)"; grep -h FAIL /tmp/col/m_$1/*/gate.txt | awk '{n[$1]++; if(!($1 in m)||$2<m[$1])m[$1]=$2} END{for(k in n)print "  ",k,n[k],"worst",m[k]}'
