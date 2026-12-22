import sys,glob,librosa,perth
w=perth.PerthImplicitWatermarker()
for p in sorted(glob.glob(sys.argv[1]+'/audio-voices-*.mp3')):
    y,sr=librosa.load(p,sr=None); print(p.split('-')[-1],float(w.get_watermark(y,sample_rate=sr)))
