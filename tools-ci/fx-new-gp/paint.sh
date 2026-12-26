#!/bin/bash
# paint.sh KITDIR picture ...   one Pigment process per picture, one at a time
cd "$1"; shift; mkdir -p out/transparent logs
for n in "$@"; do
  echo "{\"format\":\"pigment-studio-batch-v1\",\"jobs\":[{\"recording\":\"rec/$n.json\",\"out\":\"out/transparent/$n.png\",\"mode\":\"transparent\"}]}" > job_$n.json
  t=$SECONDS; bash /mnt/project-files/tools/pigment-linux/pig.sh --batch job_$n.json > logs/$n.log 2>&1; e=$?; rm job_$n.json
  [ $e = 0 ] && [ -s out/transparent/$n.png ] && echo "PASS $n $((SECONDS-t))s" || echo "FAIL $n exit $e $(tail -c 300 logs/$n.log)"
done
