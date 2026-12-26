"""Shape Up shouted attack lines: one CONFIG for text, voice and delivery (leo 2026-12-22: Qwen + Kokoro, then Chatterbox for emotion, must suit the art style).
leo 2026-12-22: "it is like street fighter shouting their move, not a dialouge": every clip is the move's name only.
leo 12-22: "yes but to match their art": the name comes from the painter's own shapes and paint, and the delivery performs the style.
Renames asked of the fight-feel thread: Rising Whorl > Rising Swirl, Starry Sky > Swirling Starfall, Shard Volley > Shard Storm, Railing Rise > Bending Rail, Tile Palm > Golden Tile, Howl Ripple > Howling Ripple, Panel Drop > Red Panel, Tree Rise > Golden Branch, Great Curl > Wave Claw (Foam Claw was heard 0 of 6, Great Curl as 'great girl'), Sunday Park > Thousand Dots."""
SLOTS = ['sp1', 'sp2', 'sp3', 'sup']
# shared delivery words for every Qwen prompt; no real person or accent is imitated
SHOUT = 'Yelling the names of special moves at full force like a fighter in an arcade fighting game, each name one explosive battle cry, loud projected chest voice, serious and intense, dry close microphone, no music, no reverb.'
# id, name, move names on the plan (rev 37), shouted lines, Qwen voice brief, Kokoro blend, Kokoro speed, Chatterbox emotion (exaggeration) and cfg per slot
FIGHTERS = {
  # swirl: feverish, everything swells and turns
  'swirl': dict(name='Nocturne', moves=['Spiral Comet', 'Rising Whorl', 'Night Flame', 'Starry Sky'],
    lines=['Spiral Comet!', 'Rising Swirl!', 'Night Flame!', 'Swirling Starfall!'],
    voice='A man in his thirties, low husky baritone with a rough grain, feverish and passionate. Every shout swells up from low, curls over the top and spins away in one round sweeping motion.',
    kokoro=dict(am_michael=.6, bm_george=.4), speed=.95, exag=[.8, .85, .8, 1.0]),
  # grid: flat, exact, stops dead
  'grid': dict(name='Quadra', moves=['Ruler Rush', 'Vertical Line', 'Panel Drop', 'Composition'],
    lines=['Ruler Rush!', 'Vertical Line!', 'Red Panel!', 'Composition!'],
    voice='A woman in her thirties, low cool alto, exact and severe. Every shout is square and clipped: hard straight attack, one flat level pitch, equal beats, then a dead stop with no held ending.',
    kokoro=dict(bf_emma=.6, af_heart=.4), speed=1.05, exag=[.6, .6, .65, .75]),
  # constellation: sharp, precise, accelerating
  'constellation': dict(name='Vektor', moves=['Shard Volley', 'Diagonal Snap', 'Orbit Mine', 'Convergence'],
    lines=['Shard Storm!', 'Diagonal Snap!', 'Orbit Mine!', 'Convergence!'],
    voice='A man in his twenties, bright clear tenor, sharp and commanding. Every shout is a spike: pointed hard consonants, fast, the pitch snaps straight up at the end.',
    kokoro=dict(am_michael=.45, bm_george=.2, am_fenrir=.35), speed=1.1, exag=[.75, .8, .7, .9]),
  # mosaic: regal, heavy, slow
  'mosaic': dict(name='Gilda', moves=['Tile Palm', 'Tree Rise', 'Golden Embrace', 'Tree of Life'],
    lines=['Golden Tile!', 'Golden Branch!', 'Golden Embrace!', 'Tree of Life!'],
    voice='A woman in her forties, deep rich contralto, regal and imposing. Every shout is rich, slow and weighty like poured gold, with full resonant vowels.',
    kokoro=dict(af_bella=.5, bf_isabella=.5), speed=.9, exag=[.7, .75, .7, .95]),
  # wave: rises, then crashes
  'wave': dict(name='Namiko', moves=['Great Curl', 'Rising Crest', 'Undertow', 'Great Wave'],
    lines=['Wave Claw!', 'Rising Crest!', 'Undertow!', 'Great Wave!'],
    voice='A young woman, strong athletic mezzo voice, fierce and brave. Every shout rolls like a wave: starts low, rises, then crashes down hard on the last word.',
    kokoro=dict(af_heart=.6, af_bella=.4), speed=1.05, exag=[.8, .85, .75, 1.0]),
  # howl: strained, wavering, on the edge
  'howl': dict(name='Wail', moves=['Howl Ripple', 'Railing Rise', 'Scream Counter', 'The Howl'],
    lines=['Howling Ripple!', 'Bending Rail!', 'Scream Counter!', 'The Howl!'],
    voice='A woman in her thirties, raw strained voice on the edge of breaking, anguished and haunted. Every shout is a scream with a long wavering vowel that bends up and down like a wavy line.',
    kokoro=dict(af_nicole=.3, bf_emma=.7), speed=.92, exag=[1.0, 1.0, 1.05, 1.25]),
  # dot: light, quick, staccato
  'dot': dict(name='Pointelle', moves=['Dot Rush', 'Parasol Rise', 'Dot Field', 'Sunday Park'],
    lines=['Dot Rush!', 'Parasol Rise!', 'Dot Field!', 'Thousand Dots!'],
    voice='A woman in her late twenties, clear light soprano, adult, poised and cutting. Every shout is staccato: short separate syllables placed one by one like dots of paint, with tiny gaps.',
    kokoro=dict(bf_isabella=.5, af_heart=.5), speed=1.1, exag=[.7, .75, .7, .9]),
}
# length limits in seconds: a special opens in 24 frames (0.4 s) and the shout must not hang over the next move
MAX_S = dict(sp1=1.3, sp2=1.3, sp3=1.3, sup=2.0)
MIN_S = dict(sp1=.3, sp2=.3, sp3=.3, sup=.45)
# the voice each fighter keeps (run 50994137669): the Qwen clip that shouts, is heard most often and fits the character's pitch (median Hz of its takes). Kokoro read calmly in all 7 (1-4 kHz 6 to 11 dB weaker), so none was kept
VOICE = dict(swirl=('qwen_ref0', 275), grid=('pick0', 430), constellation=('qwen_ref2', 314), mosaic=('qwen_ref0', 413), wave=('a4s2', 460), howl=('a2s0', 320), dot=('pick1', 395))
# try another base voice without editing: VO="wave:a17s3:400"
import os
if os.environ.get('VO'): _f, _t, _h = os.environ['VO'].split(':'); VOICE[_f] = (_t, int(_h))
# pack 2 (run 51020117426): grid, wave, howl and dot use the new base voices
# other shouts tried for a slot, used only when the move is renamed with the fight-feel thread
ALT = {}
# a take longer than its limit is sped up without changing the pitch, at most this much
MAX_TEMPO = 1.25

# ---- pack 2 (Gemini, 2026-12-22: Quadra and Pointelle had no shout, Namiko and Wail sounded like children). Adult voices with the effort already in the base; three briefs each, the best base clips are picked by the gate
SHOUT2 = 'She is in a deadly duel and shouts the names of her attacks at full force: huge effort from the chest and belly, hoarse martial battle cries, fast, no pause inside a name. A grown adult, serious and dangerous, never cute, never calm. Dry close microphone, no music, no reverb.'
VOICE2 = {
  'grid': ['A woman of forty-five with a low hard contralto, barking commands across a parade ground. Every shout is square and clipped: hard attack, one level pitch, a dead stop.',
           'A mature woman with a dark steel voice, a sword master shouting each strike. Severe, exact, low, every word hits like a hammer and stops.',
           'A tall woman with a very low, almost masculine alto, a commander roaring orders over a battlefield. Flat pitch, brutal consonants, abrupt endings.'],
  'wave': ['A grown woman of forty with a strong low chest voice like a war drum, a veteran warrior of the sea. Every shout starts low, surges and crashes down.',
           'A woman samurai general, deep fierce alto with grit, roaring a charge. The shout swells from the belly and breaks like a wave.',
           'A woman sea captain in her forties, deep weathered voice, roaring over a storm. Heavy, rolling, powerful.'],
  'howl': ['A grown woman of fifty with a ruined, hoarse, raspy low voice. She screams from a torn throat, tortured and desperate, the vowel wavers.',
           'A middle-aged woman, ragged dark alto, howling in agony with a growl under every word, vocal cords tearing.',
           'A gaunt older woman with a deep gravelly voice, raging and haunted, every shout is a harrowing raw scream from the chest.'],
  'dot': ['A woman of forty with a clear ringing mezzo, a fencing master yelling at every thrust. Each shout is short, stabbing and tight, with razor-sharp consonants.',
          'A mature stage actress with a bright powerful belting voice, furious. Rapid hard staccato, every syllable a needle.',
          'A sharp smoky-voiced woman in her late thirties, aggressive and quick, snapping each attack out like a whip crack.'] }
EXAG2 = dict(grid=[.9, .9, .9, 1.0], wave=[.9, .9, .9, 1.0], howl=[1.0, 1.0, 1.0, 1.1], dot=[.9, .9, .9, 1.0])
# the gate, set from Gemini's verdicts on pack 1. shout and adult: CLAP text match (approved clips 5 to 24 and -11 to +19; Quadra -4 to 3; Namiko and Wail -18 to -29). gap: longest quiet stretch inside a name in ms (approved up to 170 to 210, rejected 270 to 580)
GATE = dict(shout=8, adult=-11, gap=210)
# a fighter's four clips together must shout as hard as the approved fighters (averages 14 to 16)
GATE_MEAN = 12

# ---- audition (Gemini, pack 2a: the adult sound must be in the source voice, no pitch shift). Worded like the briefs of the approved fighters: age, register and weight, no "scream", because screaming pushed the pitch up and made the voices young
VOICE3 = {
  'wave': ['A woman in her forties, strong mezzo, weathered and fierce, a veteran sea captain. Every shout starts low in the chest, swells and crashes down hard on the last word.',
           'A woman of fifty, dark husky alto, a martial arts grandmaster. Every shout is a deep kiai from the belly, rolling and heavy.',
           'A woman in her late thirties, full rich mezzo with grit, a warrior leading a charge. Every shout surges forward and breaks like a wave.',
           'A mature woman with a broad powerful chest voice, a dramatic stage actress playing a warrior queen of the sea. Rolling, weighty, fierce.',
           'A woman in her forties, low smoky voice, hard and commanding, never bright. Every shout rises once and lands with full weight.',
           'A tall strong woman of forty-five, resonant contralto, a taiko master shouting on the beat. Open vowels, deep breath, powerful.',
           'A grown woman, seasoned soldier, rough warm alto. Every shout is forceful and wide, building to the last word.',
           'A woman in her fifties, deep dramatic mezzo with an edge of gravel, stern and dangerous. Every shout crests and falls.'],
  'howl': ['A woman in her fifties, hoarse smoky contralto, worn and haunted. Every shout is dragged out of a raw throat, low and ragged.',
           'A woman of sixty, cracked gravelly voice, desperate and bitter. Every shout is rough, breathy and torn.',
           'A gaunt man in his forties, ragged hoarse tenor, tormented. Every shout is strained and cracks with anguish.',
           'A man in his fifties, broken raspy voice, haunted and desperate. Every shout tears at the throat, bending down in pain.',
           'A mature woman, dark damaged alto with heavy vocal fry, grieving and furious. Every shout is a torn groan turned into a cry.',
           'An androgynous adult of about forty-five, dry hoarse mid-low voice, on the edge of madness. Every shout wavers and breaks.',
           'A tragic stage actress in her fifties, deep hoarse voice, harrowing and raw. Every shout is anguish pressed out of the chest.',
           'A thin man in his late thirties, high strained raspy voice, terrified and raging. Every shout is raw and uncontrolled.'] }
EXAG2.update({'wave': [.8, .85, .8, 1.0], 'howl': [.9, .9, .9, 1.1]})

# Namiko, second audition: worded like the briefs that gave Gilda (deep rich contralto, regal, weighty) and Pointelle (mature stage actress, fencing master), which passed the adult gate at natural pitch
VOICE3['wave'] += [
  'A mature stage actress with a powerful belting voice, furious. Every shout surges up and crashes down like a wave.',
  'A woman of forty with a clear ringing mezzo, a naginata master yelling at every strike. Each shout swells and lands hard.',
  'A woman in her forties, deep rich contralto, fierce and imposing. Every shout is heavy and rolling like the sea, with full resonant vowels.',
  'A mature opera mezzo, dark dramatic chest voice, enraged. Every shout crests on the last word.',
  'A woman of fifty, commanding and battle-worn, full rich voice with resonance. Every shout is slow to start and breaks with great weight.',
  'A mature stage actress playing a sea goddess in anger, powerful full voice, wide open vowels, thunderous.',
  'A woman in her forties, strong clear chest voice, a sword teacher shouting commands in a storm. Fierce, short, weighty.',
  'A mature woman with a rich brassy belting voice, furious and proud. Every shout rolls forward and hits.',
  'A woman of forty-five, dramatic mezzo, regal and fierce. Every shout is broad and powerful like a breaker on rocks.',
  'A mature stage actress, smoky powerful voice, deadly serious. Every shout rises from low to high and slams down.']


# ---- MORE1 (2026-12-26): the second specials and the level 1 and level 3 supers (sim.js special2, rise2, back2, sup1, sup3). Same base voice, delivery and gates as the approved clips; those are not touched.
SLOTS = SLOTS + ['sp4', 'sp5', 'sp6', 'su1', 'su3']
NEW_SLOTS = ['su1', 'su3', 'sp4', 'sp5', 'sp6']
# sp4 special2, sp5 rise2, sp6 back2, su1 sup1, su3 sup3
# renamed because the shout was always misheard (12-26, agreed with the thread that made the moves): Tile Fall > Falling Gold, Foam Burst > Water Spout, Hollow Cry > Broken Cry
MORE = {
  'swirl': ['Falling Moon!', 'Cypress Flame!', 'Whirl Away!', 'Crescent Stroke!', 'Endless Night!'],
  'grid': ['Black Line!', 'Yellow Square!', 'Blue Block!', 'Three Panels!', 'Full Grid!'],
  'constellation': ['Circle Return!', 'Acute Angle!', 'Falling Wedge!', 'Tangent Line!', 'Point Of Origin!'],
  'mosaic': ['Mosaic March!', 'Gilded Snatch!', 'Gold Leaf!', 'Falling Gold!', 'Golden Age!'],
  'wave': ['Breaker Kick!', 'Water Spout!', 'Rip Current!', 'Twin Crest!', 'Mountain Of Water!'],
  'howl': ['Bridge Kick!', 'Broken Cry!', 'Swallowed Echo!', 'Silent Scream!', 'Blood Red Sky!'],
  'dot': ['Scatter Step!', 'Parasol Drop!', 'Dot Decoy!', 'Colour Spray!', 'Every Dot At Once!'] }
# emotion: specials like the approved specials, supers like the approved super
for _f, _l in MORE.items():
    FIGHTERS[_f]['lines'] = FIGHTERS[_f]['lines'] + _l
    for _d in ([FIGHTERS[_f]['exag']] + ([EXAG2[_f]] if _f in EXAG2 else [])): _d.extend([_d[0], _d[1], _d[2], _d[3], _d[3]])
MAX_S.update(sp4=1.3, sp5=1.3, sp6=1.3, su1=1.6, su3=2.0)
MIN_S.update(sp4=.3, sp5=.3, sp6=.3, su1=.45, su3=.45)
# (run 51898498042, the 28 approved clips: the listener misses the last l of Swirl and Starfall and the last f of Life although Gemini hears them, so l and f are only noted, never judged)
# speech sounds that must be heard at the end of the name (phones.py is never told the word); empty = the name ends in a vowel
# longest dip inside a new name in ms (voicefeat.dip); first sound that must be heard; per-name shout floor and length cap from Gemini's review of 12-26 (Dot Decoy "calmer", Yellow Square "drawn-out")
DIP = 75
STARTS = {'Three Panels': 'θ ð'}
TIGHT = dict(dot_sp6=dict(shout=22), grid_sp5=dict(dur=1.15))
ENDS = {'Falling Moon': 'n', 'Cypress Flame': 'm', 'Crescent Stroke': 'k', 'Endless Night': 't', 'Black Line': 'n', 'Blue Block': 'k', 'Three Panels': 'z s', 'Full Grid': 'd t', 'Circle Return': 'n', 'Falling Wedge': 'dʒ tʃ',
  'Tangent Line': 'n', 'Point Of Origin': 'n', 'Mosaic March': 'tʃ', 'Gilded Snatch': 'tʃ', 'Golden Age': 'dʒ tʃ', 'Breaker Kick': 'k', 'Water Spout': 't', 'Falling Gold': 'd', 'Rip Current': 't', 'Twin Crest': 't s',
  'Bridge Kick': 'k', 'Silent Scream': 'm', 'Scatter Step': 'p', 'Parasol Drop': 'p', 'Every Dot At Once': 's'}
# shout gate on the finished clip per fighter: the strict one (12, -9), or the weakest clip Gemini approved for that fighter where that is lower (run 51898498042, baseline.json)
FLOOR = dict(swirl=(6.4, -9), constellation=(6.6, -9), mosaic=(10, -10.8))
