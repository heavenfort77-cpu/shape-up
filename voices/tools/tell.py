"""Does a clip end in "tell" or "tail"? Formants of the last vowel (LPC). "tell": F1 high and level. "tail": F1 falls while F2 climbs. Usage: tell.py <wav...>"""
import sys,numpy as np,librosa
def tr(p):
    y,sr=librosa.load(p,sr=8000); y=np.append(y[0],y[1:]-.97*y[:-1]); e=librosa.feature.rms(y=y,frame_length=200,hop_length=40)[0]; on=np.where(e>e.max()*.06)[0]; n=int(on[-1])
    q=np.where(e[:n]<e.max()*.05)[0]; out=[]
    for i in range(max(0,n-90),n):
        w=y[i*40:i*40+240]
        if len(w)<240 or e[i]<e.max()*.12: out.append(None); continue
        r=np.roots(librosa.lpc(w*np.hamming(240)+1e-9*np.random.randn(240),order=10)); r=r[np.imag(r)>0]; f=np.angle(r)*8000/2/np.pi; b=-np.log(abs(r))*8000/np.pi; f=sorted(f[(f>200)&(b<500)]); out.append((round(f[0]),round(f[1])) if len(f)>1 else None)
    return out
for p in sys.argv[1:] if __name__ == "__main__" else []:
    print(p.split('/')[-1]); print('  ',' '.join('%d/%d'%x if x else '-' for x in tr(p)[::4]))
