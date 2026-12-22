import glob,os,sys,json,torch,numpy as np,librosa
from transformers import ClapModel, ClapProcessor
M='laion/larger_clap_music_and_speech'; m=ClapModel.from_pretrained(M).eval(); p=ClapProcessor.from_pretrained(M)
AX={'shout':(['a person shouting loudly','a warrior yelling a battle cry','an angry scream','a fighter shouting an attack in a fighting game'],['a person speaking calmly','someone reading words aloud in a quiet room','a soft polite voice','quiet speech']),
'adult':(['an adult woman speaking','a mature deep voice','a grown man shouting','a fierce adult woman shouting'],['a child speaking','a little boy shouting','a cartoon kid voice','a young anime girl voice'])}
def emb_t(L): 
    with torch.no_grad(): e=m.get_text_features(**p(text=L,return_tensors='pt',padding=True))
    return (e/e.norm(dim=-1,keepdim=True)).numpy()
T={k:(emb_t(a),emb_t(b)) for k,(a,b) in AX.items()}
def score(w):
    w=np.concatenate([w/np.abs(w).max()*.7,np.zeros(4800)]).astype(np.float32); w=np.tile(w,4)
    try: x=p(audios=w,sampling_rate=48000,return_tensors='pt')
    except Exception: x=p(audio=w,sampling_rate=48000,return_tensors='pt')
    with torch.no_grad(): e=m.get_audio_features(**x)[0].numpy()
    e=e/np.linalg.norm(e); return {k:round(float((a@e).mean()-(b@e).mean())*100,1) for k,(a,b) in T.items()}
if __name__=='__main__':
    P={}
    for q in glob.glob('**/*_s*.wav',recursive=True): P.setdefault(os.path.basename(q),q)
    for r in json.load(open('f/report.json')): print(r['key'],score(librosa.load(P[r['take']],sr=48000)[0]))
