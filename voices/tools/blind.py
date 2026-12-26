import json,random,os,sys,subprocess,shutil,librosa,numpy as np,soundfile as sf
F,O=sys.argv[1:3]; SR=48000; shutil.rmtree(O,ignore_errors=True); os.makedirs(O+'/part1'); os.makedirs(O+'/part2')
def clips(n):
    m=json.load(open(n+'.json')); a=librosa.load(n+'.mp3',sr=SR)[0]; s=int(np.abs(a[:m['mark']+3840]).argmax())-m['mark']; return {k:a[t+s:t+s+l] for k,c,t,l in m['s']}
def save(p,x): sf.write('/tmp/_b.wav',x,SR); subprocess.run(['ffmpeg','-loglevel','error','-y','-i','/tmp/_b.wav','-map_metadata','-1','-c:a','libmp3lame','-b:a','160k',p],check=True); os.remove('/tmp/_b.wav')
pad=lambda x: np.concatenate([np.zeros(SR//2),x,np.zeros(SR//2)])
A={f:clips(f'{F}/A2/audio-voices-{f}-2') for f in ('grid','dot')}; B={f:clips(f'{F}/B2/audio-voices-{f}-2') for f in ('grid','dot')}
N={'grid_sp6':'Blue Block!','grid_su1':'Three Panels!','grid_sp5':'Yellow Square!','dot_sp5':'Parasol Drop!','dot_sp6':'Dot Decoy!'}
L=[(k,v,S[k.split('_')[0]][k]) for k in N for v,S in (('A',A),('B',B))]+[('grid_sp4','approved',A['grid']['grid_sp4']),('dot_su1','approved',A['dot']['dot_su1'])]
random.seed(1226); random.shuffle(L); key=[]; T={**N,'grid_sp4':'Black Line!','dot_su1':'Colour Spray!'}; W={'grid':'Quadra','dot':'Pointelle'}
for i,(k,v,x) in enumerate(L,1): save(f'{O}/part1/clip_{i:02d}.mp3',pad(x)); key.append((i,k,v))
for f in W:
    n=W[f].lower(); old=clips(f'game/audio-voices-{f}'); a=np.zeros(int(SR*5.6))
    for i,s in enumerate(('_sp1','_sup')): x=old[f+s]; a[int((.4+2.6*i)*SR):][:len(x)]+=x
    save(f'{O}/part2/{n}_approved_before.mp3',a); mix=librosa.load(f'voices/mixes/{n}_fight_mix.mp3',sr=SR)[0]; Q=[(i,k,v,L[i-1][2]) for i,k,v in key if k.startswith(f) and v!='approved']
    b=mix[SR*20:int(SR*(22+2.9*len(Q)))].copy()
    for j,(i,k,v,x) in enumerate(Q): b[int((1+2.9*j)*SR):][:len(x)]+=x
    save(f'{O}/part2/{n}_over_fight.mp3',b); print(n,'over fight order',[q[0] for q in Q],'peak',round(float(abs(b).max()),2))
    globals()['O_'+f]=', '.join(f'clip {q[0]:02d}' for q in Q)
open(O+'/part1/MESSAGE-1.md','w').write('''Twelve short sound files, clip_01.mp3 to clip_12.mp3. Each is one shout from a fighting game. I am not telling you what is said.

Listen to every file on its own. For each one, write exactly the words you hear, even if they sound odd. Say how sure you are, and add one short remark if you notice a pause, a glitch or a weak delivery. If you cannot open or hear a file, say so and do not guess.
''')
open(O+'/part2/MESSAGE-2.md','w').write('''Now the names. Keep your first list as it is and do not correct it. These are retakes of five shouts you sent back, two takes of each, mixed with two you already approved.

| Clip | Fighter | Name of the move |
|---|---|---|
'''+''.join(f"| {i:02d} | {W[k.split('_')[0]]} | {T[k]} |\n" for i,k,v in key)+f'''
What you sent back last time: Blue Block! for a dead gap, Three Panels! because it was heard as "Tree Panels!", Parasol Drop! for a halting pause, Yellow Square! for a drawn-out "Yellow", Dot Decoy! for a calm delivery with a hesitation.

Four more files:
- `quadra_approved_before.mp3` and `pointelle_approved_before.mp3`: two older approved shouts of each fighter, for comparing the voice.
- `quadra_over_fight.mp3`: over the fight music, in this order: {O_grid}.
- `pointelle_over_fight.mp3`: over the fight music, in this order: {O_dot}.

For each of the twelve clips say:
1. Did the words in your first list match the name?
2. Is the problem from last time gone?
3. Is it a real shout by a serious adult, and the same person as the older approved shouts?
4. Is it clear over the fight?
5. Is there a gap, stray sound, glitch, cut-off or processed sound?

Give APPROVE or REDO for each clip with the reason, and mark each change MUST or OPTIONAL. Then name the better take of each pair. Do not state durations or levels as measurements.
''')
json.dump(key,open(O+'/../key.json','w')); print(key)
