"""Packs the checked ending clips in the kit format of audio.js: endpack.py <dir>"""
import sys,json,os,subprocess,hashlib,numpy as np,soundfile as sf
O=sys.argv[1]; SR=48000; rep=json.load(open(O+'/report.json')); assert all(r['ok'] for r in rep) and len(rep)==11
MARK,GAP=4800,9600; t=MARK+GAP; m=[]; P=[]
for r in rep:
    x=sf.read(f"{O}/clips/{r['key']}.wav")[0]; e=np.sqrt(np.convolve(x**2,np.ones(480)/480,'same')); r['speech_start']=round(float(np.where(e>e.max()*.05)[0][0]/SR),2); r['speech_end']=r.pop('speech') if 'speech' in r else r['speech_end']
    m.append([r['key'],1,t,len(x)]); P.append((t,x)); t+=len(x)+GAP; print(r['key'],r['speech_start'],r['speech_end'],r['total'],r['peak'],r['take'])
b=np.zeros((t,2),np.float32); b[MARK]=.9
for s,x in P: b[s:s+len(x)]=x[:,None]
n=O+'/audio-narrator-ending'; sf.write(O+'/_k.wav',b,SR,subtype='PCM_16'); subprocess.run(['ffmpeg','-loglevel','error','-y','-i',O+'/_k.wav','-map_metadata','-1','-c:a','libmp3lame','-b:a','96k','-joint_stereo','1',n+'.mp3'],check=True); os.remove(O+'/_k.wav')
json.dump({'sr':SR,'mark':MARK,'s':m},open(n+'.json','w'),separators=(',',':')); json.dump(rep,open(O+'/report-ending.json','w'),indent=1)
for e in('.mp3','.json'): print(os.path.basename(n+e),os.path.getsize(n+e),hashlib.sha256(open(n+e,'rb').read()).hexdigest())
