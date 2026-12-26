"""Free phoneme listener: writes the speech sounds it hears and never sees the expected word (facebook/wav2vec2-lv-60-espeak-cv-ft, Apache-2.0, checks only, not shipped). Usage: phones.py <wav...>"""
import sys,json,numpy as np,librosa,torch
from transformers import Wav2Vec2ForCTC
from huggingface_hub import hf_hub_download as g
N='facebook/wav2vec2-lv-60-espeak-cv-ft'; M=None
def phones(y,sr):
    global M,V
    if M is None: M=Wav2Vec2ForCTC.from_pretrained(N).eval(); V={i:t for t,i in json.load(open(g(N,'vocab.json'))).items()}
    y=librosa.resample(np.asarray(y,float),orig_sr=sr,target_sr=16000); y=np.concatenate([np.zeros(3200),y,np.zeros(3200)]); y=(y-y.mean())/(y.std()+1e-7)
    with torch.no_grad(): P=M(torch.tensor(y,dtype=torch.float32)[None]).logits[0].softmax(-1)
    a=P.argmax(-1).tolist(); out=[]; last=0
    for i,k in enumerate(a):
        if k!=last and k>3: out.append((V[k],round(float(P[i,k]),2)))
        last=k
    return out
if __name__=='__main__':
    for p in sys.argv[1:]: y,sr=librosa.load(p,sr=None); print(p.split('/')[-1],' '.join(a+('' if b>.8 else '(%.1f)'%b) for a,b in phones(y,sr)),flush=True)
