"""fix6 recipes: gold (Gilda) less sienna/black, indigo (Namiko) ultramarine-led (round 5 real: gold (170,124,63), indigo teal (24,120,141)).
Per-fighter paint: palette (Pigment tube recipes), class ramps and the brush technique of each art style.
Tube order: 0 Hansa Yellow, 1 Phthalo Blue, 2 Quin Magenta, 3 Ti White, 4 Ultramarine, 5 Burnt Sienna, 6 Cadmium Red, 7 Bone Black.
Techniques: folds (long ribbons along the drawn folds), flat (few values, straight strokes snapped to the region's axis),
tiles (square dabs in rows), bands (long wavy strokes), dots (single dabs, colours side by side)."""
import paint_nocturne_r4 as r4

MIX = dict(r4.MIX)
MIX.update({
    "red":       [.10, 0, .05, 0, 0, 0, .85, 0],
    "red_dk":    [.05, 0, .08, 0, 0, .07, .65, .15],
    "yellow":    [.85, 0, 0, .15, 0, 0, 0, 0],
    "yellow_dk": [.75, 0, 0, .05, 0, .15, .05, 0],
    "mblue":     [0, .15, 0, .10, .70, 0, 0, .05],
    "mblue_dk":  [0, .15, 0, 0, .65, 0, 0, .20],
    "white":     [.03, 0, 0, .95, 0, .02, 0, 0],
    "white_sh":  [.04, 0, 0, .82, .06, .04, 0, .04],
    "black":     [0, 0, 0, 0, .10, 0, 0, .90],
    "grey":      [0, 0, 0, .60, .05, 0, 0, .35],
    "grey_lt":   [0, 0, 0, .80, .04, 0, 0, .16],
    "violet":    [0, 0, .40, .15, .45, 0, 0, 0],
    "violet_dk": [0, 0, .35, 0, .45, 0, 0, .20],
    "pink":      [0, 0, .35, .60, 0, 0, .05, 0],
    "green":     [.50, .30, 0, .20, 0, 0, 0, 0],
    # fix10 Scream palette (recipes picked with km_fit.py, the model fitted to measured Pigment colours)
    # fix11: round 10 real render: black in the golds turned them khaki (201,195,127); golds and Scream oranges now black-free
    "fjord_dk":  [0, .05, 0, 0, .22, .13, 0, .60],
    "fjord":     [.08, .08, 0, .03, .12, .09, 0, .60],
    "scream_or": [.67, 0, 0, 0, 0, .16, .17, 0],
    "scream_och": [.84, 0, 0, 0, 0, .11, .05, 0],
    "skull":     [.30, 0, 0, .35, 0, .35, 0, 0],
    "gold_dk": [.45, 0, 0, 0, 0, .45, .10, 0],
    "gold": [.92, 0, 0, 0, 0, .08, 0, 0],
    "gold_lt": [.71, 0, 0, .21, 0, .07, 0, 0],
    # fix6: Pigment rack slot 15, 24K Shell Gold in Oil (metallic); this recipe is only the preview stand-in
    "shellgold": [.75, 0, 0, .10, 0, .12, .03, 0],
    "indigo_dk": [0, .25, 0, 0, .40, 0, 0, .35],
    "indigo":    [0, .30, 0, .10, .45, 0, 0, .15],
    "indigo_lt": [0, .20, 0, .55, .25, 0, 0, 0],
    "paper":     [.06, 0, 0, .88, 0, .06, 0, 0],
    "rust":      [.15, 0, 0, 0, 0, .70, .15, 0],
    "orange":    [.45, 0, 0, .05, 0, .10, .40, 0],
    "blood":     [.10, 0, .10, 0, 0, .20, .60, 0],
    "sick":      [.55, .15, 0, .20, 0, .10, 0, 0],
    "navy":      [0, .10, 0, 0, .55, 0, 0, .35],
    "coral":     [.20, 0, .10, .45, 0, 0, .25, 0],
    "teal":      [.15, .45, 0, .40, 0, 0, 0, 0],
    "lilac":     [0, 0, .20, .65, .15, 0, 0, 0],
    "leaf":      [.45, .25, 0, .10, 0, .20, 0, 0],
    "hair_brn":  [.05, 0, 0, 0, .10, .60, 0, .25],
    "hair_blk":  [0, 0, 0, 0, .25, .10, 0, .65],
    # fix5: charcoal for black hair/limbs that must still read on night stages
    "charcoal":  [0, 0, 0, .28, .10, .02, 0, .60],
})
SKIN = ("skin_dark", "skin_mid", "skin_lite", "skin_lite")
EYES = ("line", "ochre", "chrome", "moonwhite")
FACEL = ("line", "line", "line", "line")

# outline per style: (lit-side mix, shadow-side mix, share of gaps); light enough to read on night stages
# fix10: Wail and Pointelle outlines brightened (round 9 real render: 39% and 24% edge read on a neutral stage)
# fix11: their outlines solid (gap 0; the gaps left Pointelle's edge half see-through: 28% edge read on neutral in round 10)
OUTLINE = {'grid': ("white", "white_sh", 0), 'constellation': ("yellow", "lilac", 0), 'mosaic': ("gold_lt", "gold", .1),
           'wave': ("paper", "indigo_lt", 0), 'howl': ("yellow", "scream_och", 0), 'dot': ("yellow", "white", 0),
           'block': ("white", "grey_lt", 0)}
STYLES = {
    'grid': dict(tech='flat', line='black', line_k=1.0, rim=False, ramps={
        'white': ("white_sh", "white", "white", "white"), 'red': ("red_dk", "red", "red", "red"),
        'yellow': ("yellow_dk", "yellow", "yellow", "yellow"), 'blue': ("mblue_dk", "mblue", "mblue", "mblue"), 'sleeve': ("mblue", "sky", "sky", "white"),
        'black': ("black", "charcoal", "charcoal", "grey"), 'trousers': ("grey", "grey_lt", "white_sh", "white"), 'boot': ("black", "charcoal", "charcoal", "grey"),
        'hair': ("black", "charcoal", "grey", "grey_lt"), 'skin': SKIN, 'eyes': EYES, 'facelines': FACEL}),
    'constellation': dict(tech='flat', line='black', line_k=.8, rim=False, ramps={
        'violet': ("violet_dk", "violet", "violet", "lilac"), 'blue': ("mblue_dk", "mblue", "mblue", "indigo_lt"),
        'red': ("red_dk", "red", "red", "coral"), 'yellow': ("yellow_dk", "yellow", "yellow", "yellow"),
        'black': ("black",) * 4, 'hair': ("black", "navy", "navy", "violet"), 'cream': ("white_sh", "paper", "white", "white"),
        'skin': SKIN, 'eyes': EYES, 'facelines': FACEL}),
    'mosaic': dict(tech='tiles', line='gold_dk', line_k=.7, rim=True, ramps={
        'gold': ("gold_dk", "gold", "gold", "gold_lt"), 'goldtile': ("gold_dk", "gold", "gold_lt", "white"),
        'golddisc': ("gold", "gold", "gold_lt", "white"), 'eye': ("black", "white", "white", "white"),
        'hair': ("hair_brn", "rust", "orange", "gold_lt"), 'skin': SKIN, 'eyes': EYES, 'facelines': FACEL}),
    'wave': dict(tech='flat', line='indigo_dk', line_k=.8, rim=False, ramps={
        'indigo': ("indigo_dk", "indigo", "indigo", "indigo_lt"), 'hakama': ("indigo_dk", "indigo", "indigo_lt", "indigo_lt"),
        'sash': ("red_dk", "red", "red", "coral"), 'sock': ("white_sh", "white", "white", "white"), 'foam': ("indigo_lt", "white", "white", "white"),
        'paper': ("indigo_lt", "paper", "paper", "white"), 'hair': ("hair_blk", "hair_blk", "indigo_dk", "indigo"),
        'skin': SKIN, 'eyes': EYES, 'facelines': FACEL}),
    # fix10 (leo: "Wail color dont scream"): The Scream's own palette (measured from the_scream.jpg): blue-green-black fjord
    # robe whose lit side burns into the blood-orange and ochre of the sky bands, pale ochre skull face (was teal and navy)
    'howl': dict(tech='bands', line='fjord_dk', line_k=.9, rim=True, ramps={
        'coat': ("fjord_dk", "fjord", "scream_or", "scream_och"), 'trousers': ("fjord_dk", "fjord_dk", "fjord", "fjord"),
        'scarf': ("blood", "scream_or", "scream_och", "yellow"), 'shoe': ("black",) * 4,
        'hair': ("rust", "scream_or", "blood", "scream_och"), 'skin': ("sienna", "skull", "skull", "cream"),
        'eyes': EYES, 'facelines': FACEL}),
    'dot': dict(tech='dots', line='navy', line_k=.6, rim=False, ramps={
        'jacket': ("navy", "teal", "lilac", "moonwhite"), 'skirt': ("navy", "mblue", "teal", "lilac"),
        'parasol': ("coral", "pink", "yellow", "white"), 'hat': ("navy", "red", "coral", "yellow"),
        'shoe': ("black", "navy", "navy", "mblue"), 'hair': ("hair_brn", "rust", "orange", "yellow"),
        'skin': ("coral", "skin_mid", "skin_lite", "yellow"), 'eyes': EYES, 'facelines': FACEL}),
    'block': dict(tech='flat', line='black', line_k=1.0, rim=False, ramps={
        'white': ("white_sh", "white", "white", "white"), 'black': ("black", "charcoal", "charcoal", "grey"), 'red': ("red_dk", "red", "red", "red"),
        'grey': ("grey", "grey_lt", "grey_lt", "white"), 'trousers': ("charcoal", "grey", "grey", "grey_lt"),
        'hair': ("black", "charcoal", "grey", "grey_lt"), 'limb': ("grey", "grey_lt", "white_sh", "white"), 'limb_b': ("black", "charcoal", "grey", "grey"), 'skin': SKIN, 'eyes': EYES, 'facelines': FACEL}),
}
for _k, _v in STYLES.items(): _v["outline"] = OUTLINE[_k]

# ---------------- MEDIUM: each artist's real material and tools, as Pigment Studio settings ----------------
# finish: Pigment material preset for incoming paint; gold_finish for shell gold. pickup/laydown: wet transfer
# multipliers (0 = no blending into wet paint underneath, 1 = Pigment default). impasto: lighting impasto depth (0-2);
# weave: canvas weave show-through (0 = smooth paper/board). knife: passes painted with the palette knife.
MEDIUM = {
    # Van Gogh: thick oil impasto, loaded brush, knife-laid highlights, wet-in-wet within a session
    'nocturne':      dict(finish='gloss',      pickup=1.0, laydown=1.4, impasto=1.6, weave=.5, knife=('hi',)),
    # Mondrian: oil, smooth flat layers built up and left to dry, little blending
    'grid':          dict(finish='satin',      pickup=.3,  laydown=1.0, impasto=.4,  weave=.4, knife=()),
    # Kandinsky: oil, smooth even shapes, clean edges
    'constellation': dict(finish='satin',      pickup=.5,  laydown=1.0, impasto=.5,  weave=.4, knife=()),
    # Klimt: oil with gold; fix10: tube gold (rack shell gold dried copper-orange (216,113,0) in round 9), high gloss, low pickup so tiles stay clean
    'mosaic':        dict(finish='satin',      pickup=.2,  laydown=1.0, impasto=.6,  weave=.4, knife=(), gold_finish='high_gloss'),
    # Hokusai woodblock: flat water-based colour printed on paper; no blending, no relief, matte, smooth ground
    'wave':          dict(finish='matte',      pickup=0.0, laydown=1.0, impasto=.1,  weave=0., knife=()),
    # Munch (The Scream): tempera, oil and crayon on cardboard; thin matte bands, some blending
    # fix11: pickup .2 (was higher): the orange bands mixed into the wet fjord and dried brown (113,88,60) in round 10
    'howl':          dict(finish='matte',      pickup=.2,  laydown=.8,  impasto=.3,  weave=.15, knife=()),
    # Seurat: oil dots side by side, never blended
    'dot':           dict(finish='eggshell',   pickup=0.0, laydown=1.0, impasto=.8,  weave=.5, knife=()),
    # Malevich: oil, flat matte planes
    'block':         dict(finish='matte',      pickup=.3,  laydown=1.0, impasto=.3,  weave=.4, knife=()),
}
