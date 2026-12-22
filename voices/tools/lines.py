"""Shape Up shouted attack lines: one CONFIG for text, voice and delivery (leo 2026-12-22: Qwen + Kokoro, then Chatterbox for emotion, must suit the art style)."""
SLOTS = ['sp1', 'sp2', 'sp3', 'sup']
# shared delivery words for every Qwen prompt; no real person or accent is imitated
SHOUT = 'Shouting at full force in the middle of a fight, loud projected battle cry, chest voice, serious and intense, dry close microphone, no music, no reverb.'
# id, name, move names on the plan (rev 37), shouted lines, Qwen voice brief, Kokoro blend, Kokoro speed, Chatterbox emotion (exaggeration) and cfg per slot
FIGHTERS = {
  # swirl: feverish, everything swells and turns
  'swirl': dict(name='Nocturne', moves=['Spiral Comet', 'Rising Whorl', 'Night Flame', 'Starry Sky'],
    lines=['Spiral Comet!', 'Rising Swirl!', 'Night Flame!', 'Starry Sky!'],
    ref='The night is turning! Every star burns! Come, spin with me, and burn!',
    voice='A man in his thirties, low husky baritone with a rough grain, feverish and passionate, the pitch swells and rolls through each phrase.',
    kokoro=dict(am_michael=.6, bm_george=.4), speed=.95, exag=[.8, .85, .8, 1.0]),
  # grid: flat, exact, stops dead
  'grid': dict(name='Quadra', moves=['Ruler Rush', 'Vertical Line', 'Panel Drop', 'Composition'],
    lines=['Hard Edge!', 'Vertical!', 'Panel Drop!', 'Composition!'],
    ref='Straight lines! Right angles! Nothing is wasted! Hold your place, and stop!',
    voice='A woman in her thirties, low cool alto, exact and severe, clipped consonants, flat level pitch, every word stops dead.',
    kokoro=dict(bf_emma=.6, af_heart=.4), speed=1.05, exag=[.6, .6, .65, .75]),
  # constellation: sharp, precise, accelerating
  'constellation': dict(name='Vektor', moves=['Shard Volley', 'Diagonal Snap', 'Orbit Mine', 'Convergence'],
    lines=['Shard Volley!', 'Diagonal!', 'Orbit!', 'Convergence!'],
    ref='Point! Line! Plane! Every angle leads to you! Now, all of them, strike!',
    voice='A man in his twenties, bright clear tenor, sharp and commanding, fast attack on every word, pitch snaps upward.',
    kokoro=dict(am_michael=.45, bm_george=.2, am_fenrir=.35), speed=1.1, exag=[.75, .8, .7, .9]),
  # mosaic: regal, heavy, slow
  'mosaic': dict(name='Gilda', moves=['Tile Palm', 'Tree Rise', 'Golden Embrace', 'Tree of Life'],
    lines=['Gilded Palm!', 'Rise, Gold!', 'Golden Embrace!', 'Tree of Life!'],
    ref='Kneel before the gold! You will shine, and you will not move! Be still!',
    voice='A woman in her forties, deep rich contralto, regal and imposing, weighty and slow, full resonant vowels.',
    kokoro=dict(af_bella=.5, bf_isabella=.5), speed=.9, exag=[.7, .75, .7, .95]),
  # wave: rises, then crashes
  'wave': dict(name='Namiko', moves=['Great Curl', 'Rising Crest', 'Undertow', 'Great Wave'],
    lines=['Claw of Foam!', 'Rising Crest!', 'Undertow!', 'Great Wave!'],
    ref='The sea is coming! It rises, it curls, and it breaks on you! Drown!',
    voice='A young woman, strong athletic mezzo voice, fierce and brave, starts low and rises, then crashes down on the last word.',
    kokoro=dict(af_heart=.6, af_bella=.4), speed=1.05, exag=[.8, .85, .75, 1.0]),
  # howl: strained, wavering, on the edge
  'howl': dict(name='Wail', moves=['Howl Ripple', 'Railing Rise', 'Scream Counter', 'The Howl'],
    lines=['Shudder!', 'Cut the Sky!', 'Scream Back!', 'Hear Me Howl!'],
    ref='The sky is red! Can you hear it? It never stops! It is screaming through me!',
    voice='A woman in her thirties, raw strained voice on the edge of breaking, anguished and haunted, long wavering vowels, screaming.',
    kokoro=dict(af_nicole=.3, bf_emma=.7), speed=.92, exag=[1.0, 1.0, 1.05, 1.25]),
  # dot: light, quick, staccato
  'dot': dict(name='Pointelle', moves=['Dot Rush', 'Parasol Rise', 'Dot Field', 'Sunday Park'],
    lines=['Point by Point!', 'Parasol, Rise!', 'Field of Color!', 'A Thousand Points!'],
    ref='One point! Then another! Step back, and you will see it! Too late for you!',
    voice='A woman in her late twenties, clear light soprano, poised and cutting, crisp staccato syllables, each one placed apart, confident, adult.',
    kokoro=dict(bf_isabella=.5, af_heart=.5), speed=1.1, exag=[.7, .75, .7, .9]),
}
# length limits in seconds: a special opens in 24 frames (0.4 s) and the shout must not hang over the next move
MAX_S = dict(sp1=1.15, sp2=1.15, sp3=1.15, sup=1.7)
MIN_S = dict(sp1=.3, sp2=.3, sp3=.3, sup=.45)
