import json,sys,os
b=sys.argv[1]; A={}
for s in 'swirl grid constellation mosaic wave howl dot'.split(): A.update({s:json.load(open(f'{b}/{"nocturne" if s=="swirl" else s}/anchors.json'))[s]})
json.dump(A,open(f'{b}/all/anchors.json','w'),indent=1)
