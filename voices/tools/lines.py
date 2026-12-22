"""Shape Up shouted attack lines: one CONFIG for text, voice and delivery (leo 2026-12-22: Qwen + Kokoro, then Chatterbox for emotion, must suit the art style).
leo 2026-12-22: "it is like street fighter shouting their move, not a dialouge": every clip is the move's name only."""
SLOTS = ['sp1', 'sp2', 'sp3', 'sup']
# shared delivery words for every Qwen prompt; no real person or accent is imitated
SHOUT = 'Yelling the names of special moves at full force like a fighter in an arcade fighting game, each name one explosive battle cry with a held final vowel, loud projected chest voice, serious and intense, dry close microphone, no music, no reverb.'
# id, name, move names on the plan (rev 37), shouted lines, Qwen voice brief, Kokoro blend, Kokoro speed, Chatterbox emotion (exaggeration) and cfg per slot
FIGHTERS = {
  # swirl: feverish, everything swells and turns
  'swirl': dict(name='Nocturne', moves=['Spiral Comet', 'Rising Whorl', 'Night Flame', 'Starry Sky'],
    lines=['Spiral Comet!', 'Rising Swirl!', 'Night Flame!', 'Starry Sky!'],
    voice='A man in his thirties, low husky baritone with a rough grain, feverish and passionate, the pitch swells and rolls through each phrase.',
    kokoro=dict(am_michael=.6, bm_george=.4), speed=.95, exag=[.8, .85, .8, 1.0]),
  # grid: flat, exact, stops dead
  'grid': dict(name='Quadra', moves=['Ruler Rush', 'Vertical Line', 'Panel Drop', 'Composition'],
    lines=['Ruler Rush!', 'Vertical Line!', 'Panel Drop!', 'Composition!'],
    voice='A woman in her thirties, low cool alto, exact and severe, clipped consonants, flat level pitch, every word stops dead.',
    kokoro=dict(bf_emma=.6, af_heart=.4), speed=1.05, exag=[.6, .6, .65, .75]),
  # constellation: sharp, precise, accelerating
  'constellation': dict(name='Vektor', moves=['Shard Volley', 'Diagonal Snap', 'Orbit Mine', 'Convergence'],
    lines=['Shard Volley!', 'Diagonal Snap!', 'Orbit Mine!', 'Convergence!'],
    voice='A man in his twenties, bright clear tenor, sharp and commanding, fast attack on every word, pitch snaps upward.',
    kokoro=dict(am_michael=.45, bm_george=.2, am_fenrir=.35), speed=1.1, exag=[.75, .8, .7, .9]),
  # mosaic: regal, heavy, slow
  'mosaic': dict(name='Gilda', moves=['Tile Palm', 'Tree Rise', 'Golden Embrace', 'Tree of Life'],
    lines=['Tile Palm!', 'Tree Rise!', 'Golden Embrace!', 'Tree of Life!'],
    voice='A woman in her forties, deep rich contralto, regal and imposing, weighty and slow, full resonant vowels.',
    kokoro=dict(af_bella=.5, bf_isabella=.5), speed=.9, exag=[.7, .75, .7, .95]),
  # wave: rises, then crashes
  'wave': dict(name='Namiko', moves=['Great Curl', 'Rising Crest', 'Undertow', 'Great Wave'],
    lines=['Great Curl!', 'Rising Crest!', 'Undertow!', 'Great Wave!'],
    voice='A young woman, strong athletic mezzo voice, fierce and brave, starts low and rises, then crashes down on the last word.',
    kokoro=dict(af_heart=.6, af_bella=.4), speed=1.05, exag=[.8, .85, .75, 1.0]),
  # howl: strained, wavering, on the edge
  'howl': dict(name='Wail', moves=['Howl Ripple', 'Railing Rise', 'Scream Counter', 'The Howl'],
    lines=['Howl Ripple!', 'Railing Rise!', 'Scream Counter!', 'The Howl!'],
    voice='A woman in her thirties, raw strained voice on the edge of breaking, anguished and haunted, long wavering vowels, screaming.',
    kokoro=dict(af_nicole=.3, bf_emma=.7), speed=.92, exag=[1.0, 1.0, 1.05, 1.25]),
  # dot: light, quick, staccato
  'dot': dict(name='Pointelle', moves=['Dot Rush', 'Parasol Rise', 'Dot Field', 'Sunday Park'],
    lines=['Dot Rush!', 'Parasol Rise!', 'Dot Field!', 'Sunday Park!'],
    voice='A woman in her late twenties, clear light soprano, poised and cutting, crisp staccato syllables, each one placed apart, confident, adult.',
    kokoro=dict(bf_isabella=.5, af_heart=.5), speed=1.1, exag=[.7, .75, .7, .9]),
}
# length limits in seconds: a special opens in 24 frames (0.4 s) and the shout must not hang over the next move
MAX_S = dict(sp1=1.3, sp2=1.3, sp3=1.3, sup=2.0)
MIN_S = dict(sp1=.3, sp2=.3, sp3=.3, sup=.45)
