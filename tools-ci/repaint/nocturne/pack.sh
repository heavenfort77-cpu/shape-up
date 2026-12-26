# finished fighter for the game: pictures at three sizes, anchors, camera file, card
D=/mnt/project-files/art-study/fighters/nocturne/repaint/set/; cd /home/user/nq/v2
for p in $(ls -d set5/*/ | xargs -n1 basename); do mkdir -p $D$p; cp set5/$p/g400.png set5/$p/g200.png set5/$p/g120.png set5/$p/meta.json $D$p/; done
python3 - <<'P'
import json
D='/mnt/project-files/art-study/fighters/nocturne/repaint/set/'; A=json.load(open('/home/user/nq/v2/set5/anchors.json')); K=json.load(open(D+'ko-anchors.json')); print(str(K)[:300])
for p in('koFloor','win'): A[p]=K[p]
json.dump(A,open(D+'anchors.json','w')); print(len(A))
P
cp /home/user/nq/v2/card/out3/card.png ${D}card-1280x1120.png; ls $D | wc -l
