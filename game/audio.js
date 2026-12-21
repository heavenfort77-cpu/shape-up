// Shape Up audio (batch A1, 2026-12-21). Every sound is generated in code: recipes below are rendered ONCE
// to AudioBuffers with OfflineAudioContext after the first tap, then played as one-shot sources into
// a fixed chain built at unlock. No graph is built per hit. Works offline in the one-file build.
(function (root) {
'use strict';
// ===================== AUDIO CONFIG =====================
const AUD_CONFIG = {
  // master volume (0..1), kept below full so stacked hits never clip
  MASTER: 0.8,
  // effects bus volume
  SFX: 0.9,
  // music bus volume
  MUSIC: 0.55,
  // starting master intensity (0 calm menu .. 1 super climax); drives the music lowpass and level
  INTENSITY: 0.35,
  // music lowpass cutoff in Hz at intensity 0 and at intensity 1
  LP_LOW: 1400, LP_HIGH: 7000,
  // music level multiplier at intensity 0 and at intensity 1
  MUS_LOW: 0.7, MUS_HIGH: 1.0,
  // seconds to glide to a new intensity (setTargetAtTime time constant = this / 3)
  INTENSITY_GLIDE: 0.9,
  // duck on a super hit: music gain multiplier, attack and recovery seconds
  DUCK: 0.3, DUCK_IN: 0.03, DUCK_OUT: 0.5,
  // number of pooled effect voices (panner chains built once)
  VOICES: 8,
  // stereo spread of a fighter's sound: pan = (fighter x - camera x) / this, capped at PAN_MAX
  PAN_SPAN: 480, PAN_MAX: 0.6,
  // seconds ahead on the audio clock when an effect is scheduled (keeps sources in step)
  LEAD: 0.005,
  // final soft clip drive (tanh); output never exceeds about 0.89
  CLIP: 0.89,
  // sound mode cycle (M key): ON, MUSIC only, FX only, OFF
  MODES: ['ON', 'MUSIC', 'FX', 'OFF'],
  // painter sound sets the game plays (others stay silent until Gemini says APPROVE; leo 2026-12-21 "if gemini approve it goes in")
  LIVE_SETS: ['swirl'],
  // menu theme tempo (3/4 night waltz) in beats per minute
  THEME_BPM: 96,
  // menu theme level of each layer: music box, pad, upright bass pluck, waltz pluck, star sparkle, B-section swirl counter-line, brushed percussion
  // A2 (Gemini critic 2026-12-21): bass pluck with 2x/3x harmonics, counter-line and brushes added
  THEME_MIX: { box: 0.22, pad: 0.05, bass: 0.2, pluck: 0.06, star: 0.05, counter: 0.07, brush: 0.035, timp: 0.14 },
  // brushed percussion uses soft noise swishes (slow attack); off if phones report crackle
  THEME_BRUSH: true,
  // reverb on the theme: decay seconds (RT60) and wet level
  THEME_RT60: 1.4, THEME_WET: 0.22,
  // music box humanising: velocity spread (share) and detune spread in cents, seeded so every load sounds the same
  THEME_VEL: 0.2, THEME_DETUNE: 6,
  // saturation drive on the impact body layers (asymmetric tanh: adds 150-450 Hz harmonics phones can play)
  // A3 (Gemini pass 2: superHit/specialHit grit): drive 3.5 -> 2, and the saturated layer is lowpassed so its harmonics stay in 150-1000 Hz
  SAT_DRIVE: 2,
  // lowpass after the saturator, Hz
  SAT_LP: 1800,
  // menu theme peak after render (normalised)
  THEME_PEAK: 0.6,
};
// ===================== end AUDIO CONFIG =====================

// Event ids (numbers, so per-event code does no string lookup)
const EV = { LIGHT_HIT: 0, SPECIAL_TELL: 1, SPECIAL_HIT: 2, BLOCK: 3, DEFENCE: 4, SUPER_TELL: 5, SUPER_HIT: 6, KO: 7, UI_MOVE: 8, UI_OK: 9, ROUND: 10 };
const EV_N = 11;
const EV_NAMES = ['lightHit', 'specialTell', 'specialHit', 'block', 'defence', 'superTell', 'superHit', 'ko', 'uiMove', 'uiOk', 'round'];

// A recipe is a list of tonal voices, then its target peak. Voice: [wave, f0 Hz, f1 Hz, dur s, gain, delay s, attack s, vib Hz, vib depth]
// Tonal only (no noise bursts): filtered noise read as crackle on phone speakers (Briar Prince, 2026-11-09).
// Every gameplay sound has a 1-4 kHz layer so it carries on laptop speakers.
// Nocturne (night swirl impasto): round, thick bodies (impasto), swirling vibrato (brush spirals), starry bell pings.
const BELL = [1, 2.76, 5.4];
function bell(f, t, g, dur) { const out = []; for (let i = 0; i < 3; i++) out.push(['sine', f * BELL[i], f * BELL[i], dur / (1 + i), g / (1 + 1.6 * i), t, 0.002, 0, 0]); return out; }
const NOCTURNE = [];
// Voice field 10 (optional) = 1: the voice goes through the saturator (impact bodies). CRACK = a 4 ms 4->1.5 kHz chirp: the hit transient.
function crack(t, g) { return ['sine', 4000, 1500, 0.004, g, t, 0.0005, 0, 0]; }
// A2 changes follow the Gemini critic review (2026-12-21, APPROVE WITH CHANGES, top 5), game/reports/a1/gemini-review.md
// light hit: crisp 2.8 kHz brush slap + tiny star glint over a short mid body (no sub, so it differs from block by brightness, not bass)
NOCTURNE[EV.LIGHT_HIT] = { peak: 0.5, sat: 1, v: [crack(0, 0.5), ['sine', 3000, 2600, 0.05, 0.6, 0, 0.0008, 0, 0], ['triangle', 300, 170, 0.05, 0.22, 0, 0.002, 0, 0, 1], ['sine', 3520, 3520, 0.12, 0.15, 0.012, 0.002, 9, 0.006]] };
// special tell (0.27 s = 16 startup frames): onset sparkle, rising swirl, swept saw for urgency
NOCTURNE[EV.SPECIAL_TELL] = { peak: 0.38, v: [['sine', 2637, 2637, 0.05, 0.25, 0, 0.001, 0, 0], ['sine', 330, 990, 0.28, 0.25, 0, 0.02, 14, 0.05], ['triangle', 165, 495, 0.28, 0.15, 0, 0.02, 14, 0.05], ['sawtooth', 440, 1320, 0.27, 0.05, 0, 0.02, 0, 0], ['sine', 1320, 2640, 0.28, 0.1, 0, 0.04, 14, 0.04]] };
// special hit: crack, saturated impasto thud, then the star bell blooms
NOCTURNE[EV.SPECIAL_HIT] = { peak: 0.72, sat: 1, v: [crack(0, 0.6), ['triangle', 220, 70, 0.2, 0.5, 0, 0.002, 0, 0, 1], ['sine', 3000, 1200, 0.03, 0.3, 0, 0.001, 0, 0], ['sine', 2637, 2637, 0.25, 0.18, 0.02, 0.002, 7, 0.005]].concat(bell(880, 0.02, 0.28, 0.6)) };
// blocked: hollow wooden stretcher-frame knock, 480 Hz + 1.15 kHz, no sub, no ping
NOCTURNE[EV.BLOCK] = { peak: 0.33, v: [['sine', 480, 470, 0.05, 0.5, 0, 0.001, 0, 0], ['sine', 1150, 1130, 0.03, 0.3, 0, 0.001, 0, 0], ['triangle', 960, 940, 0.02, 0.1, 0, 0.001, 0, 0]] };
// defence (swirl ring): crystalline lock-on at frame 1, then circling tones
NOCTURNE[EV.DEFENCE] = { peak: 0.4, v: [crack(0, 0.3), ['triangle', 240, 170, 0.12, 0.35, 0, 0.002, 0, 0]].concat(bell(1319, 0, 0.18, 0.3), [['sine', 660, 880, 0.26, 0.22, 0.01, 0.01, 18, 0.06], ['sine', 990, 1320, 0.26, 0.16, 0.01, 0.01, 18, 0.06], ['sine', 1980, 2640, 0.18, 0.06, 0.04, 0.01, 18, 0.04]]) };
// super tell (0.43 s = 26 startup frames): low saturated tension swell, rising bell arpeggio, apex flash at 0.40 s
// A4 (Gemini pass 3 + laptop measurement): apex was 4 dB brighter than v2 after the low swell was cut; swell restored, bells and apex softer
NOCTURNE[EV.SUPER_TELL] = { peak: 0.58, sat: 1, v: [['triangle', 55, 110, 0.43, 0.34, 0, 0.35, 6, 0.02, 1], ['triangle', 110, 220, 0.43, 0.17, 0, 0.35, 6, 0.02, 1], crack(0.4, 0.3), ['sine', 2349, 2349, 0.2, 0.1, 0.4, 0.002, 0, 0], ['sine', 1200, 2000, 0.4, 0.05, 0, 0.3, 6, 0.01]].concat(bell(587, 0, 0.17, 0.5), bell(698, 0.09, 0.17, 0.5), bell(880, 0.18, 0.17, 0.5), bell(1175, 0.27, 0.08, 0.5)) };
// super hit: sharp crack, heavily saturated boom (harmonics 150-450 Hz), then the star chord blooms
NOCTURNE[EV.SUPER_HIT] = { peak: 0.85, sat: 1, v: [crack(0, 0.7), ['sine', 3200, 1000, 0.04, 0.3, 0, 0.001, 0, 0], ['triangle', 150, 45, 0.45, 0.7, 0, 0.002, 0, 0, 1], ['triangle', 300, 90, 0.3, 0.4, 0, 0.002, 0, 0, 1], ['sine', 330, 220, 0.45, 0.22, 0.03, 0.03, 7, 0.04], ['sine', 495, 330, 0.4, 0.1, 0.03, 0.03, 7, 0.04]].concat(bell(1175, 0.04, 0.16, 1.2), bell(1397, 0.06, 0.14, 1.2), bell(1760, 0.08, 0.14, 1.2)) };
// KO: dark tolling midnight bell (D3, saturated) anchors a gentler falling swirl
NOCTURNE[EV.KO] = { peak: 0.72, sat: 1, v: [['sine', 147, 147, 1.8, 0.35, 0, 0.002, 0, 0, 1], ['sine', 147 * 2.76, 147 * 2.76, 1.2, 0.3, 0, 0.002, 0, 0], ['sine', 147 * 5.4, 147 * 5.4, 0.7, 0.14, 0, 0.002, 0, 0], ['sine', 660, 165, 0.9, 0.14, 0.18, 0.04, 4, 0.01], ['sine', 1320, 330, 0.7, 0.1, 0.18, 0.04, 4, 0.01], crack(0, 0.4)].concat(bell(1175, 0, 0.25, 1.4)) };
// shared UI sounds
const UI = [];
UI[EV.UI_MOVE] = { peak: 0.25, v: [['sine', 1320, 1320, 0.05, 0.3, 0, 0.002, 0, 0], ['sine', 2640, 2640, 0.03, 0.08, 0, 0.002, 0, 0]] };
// confirm: two bells with a small impasto thump under them
UI[EV.UI_OK] = { peak: 0.38, v: bell(880, 0, 0.25, 0.35).concat(bell(1320, 0.08, 0.15, 0.45), [['triangle', 160, 90, 0.07, 0.4, 0, 0.002, 0, 0]]) };
// round start: fast brush-swirl up, then a canvas-drum hit with a bell strike
// A4 (Gemini pass 3: 'polite, bell-forward'): a mid-range thwack on the downbeat, chime tucked 40 ms behind and softer
UI[EV.ROUND] = { peak: 0.55, sat: 1, v: [['sine', 400, 1600, 0.1, 0.2, 0, 0.015, 16, 0.04], ['sine', 800, 3200, 0.1, 0.05, 0, 0.015, 16, 0.04], crack(0.1, 0.6), ['triangle', 1300, 650, 0.035, 0.55, 0.1, 0.0005, 0, 0, 1], ['triangle', 200, 80, 0.2, 0.8, 0.1, 0.001, 0, 0, 1], ['triangle', 400, 160, 0.1, 0.35, 0.1, 0.001, 0, 0, 1]].concat(bell(880, 0.14, 0.13, 0.6), bell(1320, 0.17, 0.07, 0.5)) };

// ---------- A5: the other 6 painters (each must pass Gemini before it goes in; leo 2026-12-21) ----------
// Tell lengths match each painter's startup frames (sim.js): special startup / 60 s, super = max(24, startup + 10) / 60 s.
function steps(fs, t0, each, wave, g, bright) { const o = []; for (let i = 0; i < fs.length; i++) { o.push([wave, fs[i], fs[i], each * 0.9, g, t0 + i * each, 0.002, 0, 0]); if (bright) o.push(['sine', fs[i] * 4, fs[i] * 4, each * 0.5, g * bright, t0 + i * each, 0.001, 0, 0]); } return o; }
// Quadra (primary-colour grid): flat square blocks, exact steps in octaves and fifths, no vibrato, no blending
const QUADRA = [];
QUADRA[EV.LIGHT_HIT] = { peak: 0.5, sat: 1, v: [crack(0, 0.5), ['square', 1046, 1046, 0.04, 0.25, 0, 0.001, 0, 0], ['triangle', 262, 262, 0.05, 0.25, 0, 0.001, 0, 0, 1], ['sine', 2093, 2093, 0.05, 0.2, 0, 0.001, 0, 0]] };
QUADRA[EV.SPECIAL_TELL] = { peak: 0.38, v: steps([262, 392, 523, 784], 0, 0.1, 'square', 0.18, 0.5) };
QUADRA[EV.SPECIAL_HIT] = { peak: 0.72, sat: 1, v: [crack(0, 0.6), ['square', 196, 196, 0.12, 0.4, 0, 0.001, 0, 0, 1], ['triangle', 98, 98, 0.15, 0.3, 0, 0.001, 0, 0, 1], ['square', 1568, 1568, 0.08, 0.12, 0, 0.001, 0, 0], ['sine', 2093, 2093, 0.12, 0.15, 0.01, 0.001, 0, 0]] };
QUADRA[EV.BLOCK] = { peak: 0.33, v: [['sine', 440, 440, 0.05, 0.5, 0, 0.001, 0, 0], ['sine', 1100, 1100, 0.03, 0.3, 0, 0.001, 0, 0], ['square', 880, 880, 0.02, 0.06, 0, 0.001, 0, 0]] };
QUADRA[EV.DEFENCE] = { peak: 0.4, v: [crack(0, 0.3), ['square', 262, 262, 0.3, 0.14, 0, 0.008, 0, 0], ['square', 392, 392, 0.3, 0.12, 0, 0.008, 0, 0], ['square', 523, 523, 0.3, 0.1, 0, 0.008, 0, 0], ['sine', 2093, 2093, 0.3, 0.08, 0, 0.008, 0, 0]] };
QUADRA[EV.SUPER_TELL] = { peak: 0.58, sat: 1, v: steps([131, 196, 262, 392, 523, 784], 0, 0.095, 'square', 0.2, 0.9).concat([['triangle', 65, 131, 0.57, 0.2, 0, 0.5, 0, 0, 1], crack(0.54, 0.4)]) };
QUADRA[EV.SUPER_HIT] = { peak: 0.85, sat: 1, v: [crack(0, 0.7), ['square', 131, 131, 0.4, 0.5, 0, 0.001, 0, 0, 1], ['square', 262, 262, 0.3, 0.3, 0, 0.001, 0, 0, 1], ['sine', 1047, 1047, 0.6, 0.14, 0.02, 0.002, 0, 0], ['sine', 1568, 1568, 0.6, 0.12, 0.02, 0.002, 0, 0], ['sine', 2093, 2093, 0.6, 0.1, 0.02, 0.002, 0, 0]] };
QUADRA[EV.KO] = { peak: 0.72, sat: 1, v: steps([1046, 784, 523, 392, 262], 0, 0.15, 'square', 0.16, 0.4).concat([['square', 65, 65, 0.9, 0.3, 0.6, 0.002, 0, 0, 1], ['sine', 1568, 1568, 0.5, 0.1, 0.6, 0.002, 0, 0]]) };
// Vektor (geometric abstraction): triangle-wave shards, bright pinging intervals, orbiting wobble, volleys of three
const VEKTOR = [];
VEKTOR[EV.LIGHT_HIT] = { peak: 0.5, sat: 1, v: [crack(0, 0.5), ['triangle', 1760, 2637, 0.04, 0.4, 0, 0.001, 0, 0], ['triangle', 330, 200, 0.05, 0.25, 0, 0.001, 0, 0, 1], ['sine', 3136, 3136, 0.08, 0.12, 0.01, 0.002, 0, 0]] };
VEKTOR[EV.SPECIAL_TELL] = { peak: 0.38, v: [['triangle', 440, 1320, 0.33, 0.25, 0, 0.02, 11, 0.03], ['sine', 1320, 2640, 0.33, 0.12, 0, 0.03, 11, 0.03], ['triangle', 880, 880, 0.05, 0.15, 0, 0.002, 0, 0]] };
VEKTOR[EV.SPECIAL_HIT] = { peak: 0.72, sat: 1, v: [crack(0, 0.6), ['triangle', 240, 80, 0.15, 0.5, 0, 0.002, 0, 0, 1], ['triangle', 2637, 1760, 0.06, 0.25, 0, 0.001, 0, 0], ['triangle', 3136, 2093, 0.06, 0.2, 0.05, 0.001, 0, 0], ['triangle', 3520, 2349, 0.06, 0.18, 0.1, 0.001, 0, 0]] };
VEKTOR[EV.BLOCK] = { peak: 0.33, v: [['sine', 500, 490, 0.05, 0.5, 0, 0.001, 0, 0], ['sine', 1180, 1160, 0.03, 0.3, 0, 0.001, 0, 0], ['triangle', 1000, 980, 0.02, 0.1, 0, 0.001, 0, 0]] };
VEKTOR[EV.DEFENCE] = { peak: 0.4, v: [crack(0, 0.3), ['sine', 784, 784, 0.3, 0.2, 0, 0.01, 6, 0.08], ['sine', 1175, 1175, 0.3, 0.15, 0.03, 0.01, 6, 0.08], ['triangle', 220, 180, 0.12, 0.3, 0, 0.002, 0, 0]] };
VEKTOR[EV.SUPER_TELL] = { peak: 0.58, sat: 1, v: [['triangle', 110, 220, 0.5, 0.27, 0, 0.4, 5, 0.03, 1], ['triangle', 660, 1980, 0.5, 0.15, 0, 0.1, 9, 0.04], ['sine', 1320, 2640, 0.5, 0.08, 0, 0.1, 9, 0.04], crack(0.47, 0.4)].concat(steps([880, 1109, 1319, 1760], 0, 0.11, 'triangle', 0.12, 0)) };
VEKTOR[EV.SUPER_HIT] = { peak: 0.85, sat: 1, v: [crack(0, 0.7), ['triangle', 160, 50, 0.4, 0.6, 0, 0.002, 0, 0, 1], ['sine', 330, 220, 0.4, 0.2, 0.03, 0.03, 6, 0.05], ['triangle', 2637, 1760, 0.1, 0.2, 0.02, 0.001, 0, 0], ['triangle', 3136, 2093, 0.1, 0.18, 0.08, 0.001, 0, 0], ['triangle', 3520, 2349, 0.1, 0.16, 0.14, 0.001, 0, 0]].concat(bell(1319, 0.06, 0.14, 1.0)) };
VEKTOR[EV.KO] = { peak: 0.72, sat: 1, v: [crack(0, 0.4), ['triangle', 1760, 220, 0.9, 0.2, 0, 0.01, 6, 0.04], ['triangle', 110, 110, 1.2, 0.35, 0.05, 0.002, 0, 0, 1], ['sine', 1319, 1319, 0.6, 0.15, 0.05, 0.002, 0, 0]] };
// Gilda (gold-leaf mosaic): rich metallic partials, tile clinks, a gong for the armour
const GOLD = [1, 2.4, 3.9, 5.2];
function gold(f, t, g, dur) { const o = []; for (let i = 0; i < 4; i++) o.push(['sine', f * GOLD[i], f * GOLD[i], dur / (1 + 0.6 * i), g / (1 + i), t, 0.001, 0, 0]); return o; }
function clinks(t0, n, g) { const o = []; for (let i = 0; i < n; i++) o.push(['sine', 2200 + 370 * ((i * 7) % 5), 2200 + 370 * ((i * 7) % 5), 0.05, g, t0 + i * 0.03, 0.001, 0, 0]); return o; }
const GILDA = [];
GILDA[EV.LIGHT_HIT] = { peak: 0.5, sat: 1, v: [crack(0, 0.5), ['triangle', 280, 180, 0.05, 0.25, 0, 0.001, 0, 0, 1]].concat(gold(1175, 0, 0.3, 0.15)) };
GILDA[EV.SPECIAL_TELL] = { peak: 0.38, v: [['sine', 392, 784, 0.33, 0.2, 0, 0.05, 5, 0.01]].concat(clinks(0, 8, 0.1)) };
GILDA[EV.SPECIAL_HIT] = { peak: 0.72, sat: 1, v: [crack(0, 0.6), ['triangle', 200, 70, 0.2, 0.5, 0, 0.002, 0, 0, 1]].concat(gold(587, 0.01, 0.3, 0.7), clinks(0.02, 4, 0.08)) };
GILDA[EV.BLOCK] = { peak: 0.33, v: [['sine', 460, 450, 0.05, 0.5, 0, 0.001, 0, 0], ['sine', 1120, 1100, 0.03, 0.3, 0, 0.001, 0, 0], ['triangle', 920, 900, 0.02, 0.1, 0, 0.001, 0, 0]] };
GILDA[EV.DEFENCE] = { peak: 0.4, sat: 1, v: [crack(0, 0.3), ['sine', 196, 190, 0.5, 0.25, 0, 0.003, 0, 0, 1]].concat(gold(392, 0, 0.2, 0.5), clinks(0, 4, 0.12)) };
GILDA[EV.SUPER_TELL] = { peak: 0.58, sat: 1, v: [['triangle', 98, 196, 0.5, 0.25, 0, 0.4, 4, 0.02, 1], crack(0.47, 0.4)].concat(clinks(0, 14, 0.07), gold(1568, 0.47, 0.08, 0.2)) };
GILDA[EV.SUPER_HIT] = { peak: 0.85, sat: 1, v: [crack(0, 0.7), ['triangle', 130, 45, 0.45, 0.6, 0, 0.002, 0, 0, 1], ['sine', 330, 220, 0.45, 0.2, 0.03, 0.03, 5, 0.03]].concat(gold(392, 0.02, 0.3, 1.4), gold(587, 0.05, 0.2, 1.2), clinks(0.05, 6, 0.06)) };
GILDA[EV.KO] = { peak: 0.72, sat: 1, v: [crack(0, 0.4), ['sine', 98, 98, 1.8, 0.3, 0, 0.002, 0, 0, 1]].concat(gold(196, 0, 0.3, 1.6), gold(1175, 0, 0.12, 1.0)) };
// Namiko (woodblock waves): koto plucks in a pentatonic scale, wave swells that rise and break, flat and dry
function koto(f, t, g) { return [['triangle', f, f, 0.4, g, t, 0.001, 0, 0], ['sine', f * 2, f * 2, 0.25, g * 0.5, t, 0.001, 0, 0], ['sine', f * 3, f * 3, 0.12, g * 0.3, t, 0.001, 0, 0]]; }
const NAMIKO = [];
NAMIKO[EV.LIGHT_HIT] = { peak: 0.5, sat: 1, v: [crack(0, 0.5), ['triangle', 260, 170, 0.05, 0.25, 0, 0.001, 0, 0, 1], ['sine', 2349, 2100, 0.05, 0.3, 0, 0.001, 0, 0]].concat(koto(1175, 0.005, 0.12)) };
NAMIKO[EV.SPECIAL_TELL] = { peak: 0.38, v: [['sine', 220, 880, 0.4, 0.25, 0, 0.3, 3, 0.02], ['sine', 880, 2640, 0.4, 0.08, 0, 0.3, 3, 0.02]].concat(koto(587, 0, 0.12), koto(698, 0.1, 0.12), koto(880, 0.2, 0.12)) };
NAMIKO[EV.SPECIAL_HIT] = { peak: 0.72, sat: 1, v: [crack(0, 0.6), ['triangle', 240, 70, 0.25, 0.5, 0, 0.002, 0, 0, 1], ['sine', 1760, 440, 0.4, 0.15, 0.02, 0.01, 0, 0], ['sine', 3520, 880, 0.3, 0.06, 0.02, 0.01, 0, 0]].concat(koto(1175, 0.02, 0.12)) };
NAMIKO[EV.BLOCK] = { peak: 0.33, v: [['sine', 470, 460, 0.05, 0.5, 0, 0.001, 0, 0], ['sine', 1140, 1120, 0.03, 0.3, 0, 0.001, 0, 0], ['triangle', 940, 920, 0.02, 0.1, 0, 0.001, 0, 0]] };
NAMIKO[EV.DEFENCE] = { peak: 0.4, v: [crack(0, 0.3), ['triangle', 230, 170, 0.15, 0.35, 0, 0.002, 0, 0], ['sine', 440, 1320, 0.35, 0.15, 0, 0.15, 0, 0], ['sine', 1320, 2640, 0.3, 0.06, 0, 0.15, 0, 0]] };
NAMIKO[EV.SUPER_TELL] = { peak: 0.58, sat: 1, v: [['triangle', 73, 147, 0.57, 0.35, 0, 0.5, 3, 0.02, 1], ['sine', 220, 1320, 0.57, 0.15, 0, 0.5, 3, 0.02], crack(0.54, 0.4)].concat(koto(587, 0, 0.1), koto(698, 0.12, 0.1), koto(880, 0.24, 0.1), koto(1047, 0.36, 0.1), koto(1175, 0.48, 0.12)) };
NAMIKO[EV.SUPER_HIT] = { peak: 0.85, sat: 1, v: [crack(0, 0.7), ['triangle', 140, 45, 0.5, 0.6, 0, 0.002, 0, 0, 1], ['sine', 2637, 330, 0.7, 0.14, 0.03, 0.01, 0, 0], ['sine', 1319, 220, 0.7, 0.14, 0.03, 0.01, 0, 0]].concat(koto(587, 0.05, 0.14), koto(880, 0.05, 0.12), koto(1175, 0.05, 0.1)) };
NAMIKO[EV.KO] = { peak: 0.72, sat: 1, v: [crack(0, 0.4), ['triangle', 110, 110, 1.4, 0.35, 0, 0.002, 0, 0, 1], ['sine', 1760, 220, 1.0, 0.15, 0.05, 0.02, 0, 0]].concat(koto(880, 0.05, 0.12), koto(698, 0.3, 0.12), koto(587, 0.55, 0.12), koto(440, 0.8, 0.14)) };
// Wail (expressionist howl): long sliding cries, deep slow vibrato, tritones, waves of pitch like the bands
const WAIL = [];
WAIL[EV.LIGHT_HIT] = { peak: 0.5, sat: 1, v: [crack(0, 0.5), ['triangle', 300, 180, 0.05, 0.25, 0, 0.001, 0, 0, 1], ['sawtooth', 1400, 1000, 0.05, 0.12, 0, 0.002, 18, 0.04], ['sine', 2600, 1900, 0.06, 0.25, 0, 0.001, 18, 0.04]] };
WAIL[EV.SPECIAL_TELL] = { peak: 0.38, v: [['sawtooth', 311, 622, 0.3, 0.12, 0, 0.05, 5, 0.06], ['sine', 440, 880, 0.3, 0.2, 0, 0.05, 5, 0.06], ['sine', 1245, 2489, 0.3, 0.1, 0, 0.05, 5, 0.06]] };
WAIL[EV.SPECIAL_HIT] = { peak: 0.72, sat: 1, v: [crack(0, 0.6), ['triangle', 220, 70, 0.2, 0.5, 0, 0.002, 0, 0, 1], ['sine', 1760, 880, 0.45, 0.2, 0.02, 0.01, 6, 0.05], ['sine', 1245, 622, 0.45, 0.14, 0.02, 0.01, 6, 0.05]] };
WAIL[EV.BLOCK] = { peak: 0.33, v: [['sine', 450, 440, 0.05, 0.5, 0, 0.001, 0, 0], ['sine', 1090, 1070, 0.03, 0.3, 0, 0.001, 0, 0], ['triangle', 900, 880, 0.02, 0.1, 0, 0.001, 0, 0]] };
WAIL[EV.DEFENCE] = { peak: 0.4, v: [crack(0, 0.3), ['triangle', 230, 170, 0.15, 0.35, 0, 0.002, 0, 0], ['sine', 622, 622, 0.4, 0.18, 0, 0.02, 4, 0.05], ['sine', 880, 880, 0.4, 0.14, 0, 0.02, 4, 0.05], ['sine', 1760, 1760, 0.3, 0.06, 0, 0.02, 4, 0.05]] };
WAIL[EV.SUPER_TELL] = { peak: 0.58, sat: 1, v: [['triangle', 69, 139, 0.47, 0.27, 0, 0.4, 3, 0.04, 1], ['sawtooth', 311, 932, 0.47, 0.1, 0, 0.3, 5, 0.06], ['sine', 440, 1319, 0.47, 0.18, 0, 0.3, 5, 0.06], ['sine', 1245, 2489, 0.47, 0.07, 0, 0.3, 5, 0.06], crack(0.44, 0.4)] };
WAIL[EV.SUPER_HIT] = { peak: 0.85, sat: 1, v: [crack(0, 0.7), ['triangle', 140, 45, 0.45, 0.6, 0, 0.002, 0, 0, 1], ['sine', 1760, 440, 0.9, 0.2, 0.03, 0.01, 4, 0.06], ['sine', 1245, 311, 0.9, 0.16, 0.03, 0.01, 4, 0.06], ['sine', 2489, 622, 0.8, 0.07, 0.03, 0.01, 4, 0.06]] };
WAIL[EV.KO] = { peak: 0.72, sat: 1, v: [crack(0, 0.4), ['triangle', 104, 104, 1.4, 0.35, 0, 0.002, 0, 0, 1], ['sine', 1319, 330, 1.2, 0.2, 0.05, 0.02, 3, 0.05], ['sine', 932, 233, 1.2, 0.14, 0.05, 0.02, 3, 0.05], ['sine', 2637, 660, 1.0, 0.06, 0.05, 0.02, 3, 0.05]] };
// Pointelle (pointillist dots): every sound is built from tiny separate pings that never blend; a seeded spray of dots
const DOTR = rng32(7);
function dots(t0, n, span, lo, hi, g) { const o = []; for (let i = 0; i < n; i++) { const f = lo * Math.pow(hi / lo, DOTR()); o.push(['sine', f, f, 0.03 + 0.03 * DOTR(), g * (0.6 + 0.4 * DOTR()), t0 + span * DOTR(), 0.001, 0, 0]); } return o; }
const POINTELLE = [];
POINTELLE[EV.LIGHT_HIT] = { peak: 0.5, sat: 1, v: [crack(0, 0.5), ['triangle', 280, 180, 0.05, 0.25, 0, 0.001, 0, 0, 1]].concat(dots(0, 6, 0.05, 1500, 3500, 0.2)) };
POINTELLE[EV.SPECIAL_TELL] = { peak: 0.38, v: [['sine', 330, 660, 0.4, 0.15, 0, 0.3, 0, 0]].concat(dots(0, 10, 0.12, 700, 1200, 0.15), dots(0.12, 12, 0.14, 1100, 2000, 0.15), dots(0.26, 14, 0.14, 1800, 3500, 0.15)) };
POINTELLE[EV.SPECIAL_HIT] = { peak: 0.72, sat: 1, v: [crack(0, 0.6), ['triangle', 220, 70, 0.2, 0.5, 0, 0.002, 0, 0, 1]].concat(dots(0, 22, 0.25, 900, 3800, 0.18)) };
POINTELLE[EV.BLOCK] = { peak: 0.33, v: [['sine', 480, 470, 0.05, 0.5, 0, 0.001, 0, 0], ['sine', 1160, 1140, 0.03, 0.3, 0, 0.001, 0, 0], ['triangle', 960, 940, 0.02, 0.1, 0, 0.001, 0, 0]] };
POINTELLE[EV.DEFENCE] = { peak: 0.4, v: [crack(0, 0.3), ['triangle', 230, 170, 0.12, 0.35, 0, 0.002, 0, 0]].concat(dots(0, 24, 0.35, 1000, 2600, 0.14)) };
POINTELLE[EV.SUPER_TELL] = { peak: 0.58, sat: 1, v: [['triangle', 82, 165, 0.57, 0.35, 0, 0.5, 0, 0, 1], crack(0.54, 0.4)].concat(dots(0, 12, 0.2, 500, 1000, 0.12), dots(0.2, 16, 0.2, 900, 1900, 0.12), dots(0.4, 20, 0.15, 1700, 3800, 0.12)) };
POINTELLE[EV.SUPER_HIT] = { peak: 0.85, sat: 1, v: [crack(0, 0.7), ['triangle', 150, 45, 0.45, 0.6, 0, 0.002, 0, 0, 1], ['sine', 330, 220, 0.4, 0.2, 0.03, 0.03, 0, 0]].concat(dots(0.01, 40, 0.6, 700, 4000, 0.14)) };
POINTELLE[EV.KO] = { peak: 0.72, sat: 1, v: [crack(0, 0.4), ['triangle', 110, 110, 1.3, 0.35, 0, 0.002, 0, 0, 1]].concat(dots(0, 16, 0.3, 2000, 3800, 0.12), dots(0.3, 14, 0.4, 1000, 2000, 0.12), dots(0.7, 12, 0.5, 500, 1000, 0.12)) };
// painter id -> recipe set. Nocturne only until leo approves this set; the other 6 painters follow.
// A5: the other 6 sets are drafts until Gemini approves each; SETS_LIVE (CONFIG.LIVE_SETS) decides which ones the game plays
const SETS = { swirl: NOCTURNE, grid: QUADRA, constellation: VEKTOR, mosaic: GILDA, wave: NAMIKO, howl: WAIL, dot: POINTELLE };
const PAINTER_IDS = ['swirl', 'grid', 'constellation', 'mosaic', 'wave', 'howl', 'dot'];

// ---------- menu theme: 16 bars of 3/4 (A then B), D minor night waltz, 30 s ----------
// chord per bar: [bass midi, pad midi x3]; melody: [midi, beats] per bar (3 beats a bar)
const THEME_CHORDS = [[38, 57, 62, 65], [34, 58, 62, 65], [41, 57, 60, 65], [36, 55, 60, 64], [38, 57, 62, 65], [43, 55, 58, 62], [34, 58, 62, 65], [45, 57, 61, 64],
  [43, 55, 58, 62], [38, 57, 62, 65], [34, 58, 62, 65], [45, 57, 61, 64], [43, 55, 58, 62], [41, 57, 62, 65], [40, 55, 58, 64], [45, 55, 61, 64]];
const THEME_MEL = [[[77, 2], [81, 1]], [[74, 1], [77, 1], [81, 1]], [[84, 2], [81, 1]], [[79, 2], [76, 1]], [[77, 1], [76, 1], [74, 1]], [[74, 2], [70, 1]], [[72, 1], [74, 1], [77, 1]], [[76, 2], [73, 1]],
  [[79, 2], [82, 1]], [[81, 1], [77, 1], [74, 1]], [[77, 2], [74, 1]], [[76, 1], [73, 1], [69, 1]], [[70, 1], [74, 1], [79, 1]], [[77, 2], [81, 1]], [[82, 1], [79, 1], [76, 1]], [[73, 2], [76, 1]]];
// B section (bars 9-16) adds the swirl counter-line: chord tones an octave up, up and back down in eighths
const THEME_B = 8;
function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
// seeded random (mulberry32) so the humanised theme is identical on every load
function rng32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- offline rendering (load time only) ----------
function satCurve(drive) {
  const c = new Float32Array(1024), off = 0.2, n = Math.tanh(drive * (1 + off)) - Math.tanh(drive * off);
  for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; c[i] = (Math.tanh(drive * (x + off)) - Math.tanh(drive * off)) / n; }
  return c;
}
function renderVoices(oc, dest, v, t0, satDest) {
  for (let i = 0; i < v.length; i++) {
    const w = v[i], st = t0 + w[5], end = st + w[3];
    const o = oc.createOscillator(), g = oc.createGain();
    o.type = w[0]; o.frequency.setValueAtTime(w[1], st);
    if (w[2] !== w[1]) o.frequency.exponentialRampToValueAtTime(w[2], end);
    if (w[10]) o.detune.value = w[10];
    g.gain.setValueAtTime(0.0001, st); g.gain.linearRampToValueAtTime(w[4], st + w[6]); g.gain.exponentialRampToValueAtTime(0.0001, end);
    if (w[7] > 0) { const l = oc.createOscillator(), lg = oc.createGain(); l.frequency.value = w[7]; lg.gain.value = w[1] * w[8]; l.connect(lg); lg.connect(o.frequency); l.start(st); l.stop(end); }
    o.connect(g); g.connect(w[9] && satDest ? satDest : dest); o.start(st); o.stop(end + 0.01);
  }
}
function normalise(buf, peak) {
  let m = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > m) m = a; } }
  if (m > 0) { const k = peak / m; for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= k; } }
  return buf;
}
function recipeLen(r) { let e = 0; for (const w of r.v) e = Math.max(e, w[5] + w[3]); return e + 0.03; }
async function renderSfx(r, sr) {
  const oc = new OfflineAudioContext(1, Math.ceil(recipeLen(r) * sr), sr);
  let sat = null;
  if (r.sat) { sat = oc.createWaveShaper(); sat.curve = satCurve(AUD_CONFIG.SAT_DRIVE); sat.oversample = '4x'; const sl = oc.createBiquadFilter(); sl.type = 'lowpass'; sl.frequency.value = AUD_CONFIG.SAT_LP; sat.connect(sl); sl.connect(oc.destination); }
  renderVoices(oc, oc.destination, r.v, 0, sat);
  return normalise(await oc.startRendering(), r.peak);
}
// The theme is rendered loop length + a tail, then the tail is folded onto the start so the loop is seamless (reverb tail included).
async function renderTheme(sr) {
  const C = AUD_CONFIG, beat = 60 / C.THEME_BPM, bar = beat * 3, L = bar * THEME_CHORDS.length, tail = C.THEME_RT60 + 1.5;
  const n = Math.ceil(L * sr), oc = new OfflineAudioContext(2, Math.ceil((L + tail) * sr), sr), M = C.THEME_MIX, R = rng32(1889);
  const lp = oc.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200; lp.connect(oc.destination);
  // generated room impulse (decaying noise, darker as it fades) shared by every layer
  const rv = oc.createConvolver(), irN = Math.ceil(C.THEME_RT60 * sr), ir = oc.createBuffer(2, irN, sr);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lpS = 0; for (let i = 0; i < irN; i++) { const t = i / sr, k = 0.15 + 0.8 * t / C.THEME_RT60; lpS += (R() * 2 - 1 - lpS) * (1 - k); d[i] = lpS * Math.pow(10, -3 * t / C.THEME_RT60); } }
  rv.buffer = ir; const wet = oc.createGain(); wet.gain.value = C.THEME_WET; rv.connect(wet); wet.connect(lp);
  const bus = oc.createGain(); bus.connect(lp); bus.connect(rv);
  const panL = oc.createStereoPanner(); panL.pan.value = -0.35; panL.connect(bus);
  const panR = oc.createStereoPanner(); panR.pan.value = 0.35; panR.connect(bus);
  const v = [];
  for (let b = 0; b < THEME_CHORDS.length; b++) {
    const t = b * bar, ch = THEME_CHORDS[b], fb = mtof(ch[0]);
    // upright bass pluck on beat 1: fundamental plus 2x and 3x harmonics (150-450 Hz) so phones carry the line; a ghost note on beat 3
    v.push(['triangle', fb, fb, bar * 0.8, M.bass, t, 0.006, 0, 0], ['sine', fb * 2, fb * 2, 0.5, M.bass * 0.55, t, 0.004, 0, 0], ['sine', fb * 3, fb * 3, 0.25, M.bass * 0.3, t, 0.003, 0, 0]);
    v.push(['triangle', fb * 1.5, fb * 1.5, 0.35, M.bass * 0.4, t + 2 * beat, 0.006, 0, 0], ['sine', fb * 3, fb * 3, 0.18, M.bass * 0.2, t + 2 * beat, 0.003, 0, 0]);
    for (let k = 1; k < 4; k++) v.push(['sine', mtof(ch[k]), mtof(ch[k]), bar * 1.05, M.pad, t, 0.35, 0.3, 0.002]);
    for (let bt = 1; bt < 3; bt++) for (let k = 1; k < 4; k++) v.push(['triangle', mtof(ch[k] + 12), mtof(ch[k] + 12), 0.22, M.pluck, t + bt * beat, 0.004, 0, 0]);
    // A3: B-section timpani on beats 1 and 3 (root, with 2x and 3x so phones hear it) for fighting-game tension
    if (b >= THEME_B) for (let bt = 0; bt < 3; bt += 2) v.push(['triangle', fb * 2, fb * 1.8, 0.35, M.timp, t + bt * beat, 0.003, 0, 0], ['sine', fb * 4, fb * 3.6, 0.2, M.timp * 0.4, t + bt * beat, 0.003, 0, 0]);
  }
  renderVoices(oc, bus, v, 0, null);
  // music box melody, left of centre, with seeded velocity and detune; partials 1, 3 and 4.2 like tuned steel
  const box = [];
  for (let b = 0; b < THEME_MEL.length; b++) {
    let t = b * bar;
    for (const [m, beats] of THEME_MEL[b]) {
      const f = mtof(m), vel = 1 + (R() * 2 - 1) * C.THEME_VEL, dt = (R() * 2 - 1) * C.THEME_DETUNE;
      box.push(['sine', f, f, 1.4, M.box * vel, t, 0.003, 0, 0, 0, dt], ['sine', f * 3, f * 3, 0.5, M.box * 0.25 * vel, t, 0.002, 0, 0, 0, dt], ['sine', f * 4.2, f * 4.2, 0.25, M.box * 0.12 * vel, t, 0.002, 0, 0, 0, dt]);
      t += beats * beat;
    }
  }
  renderVoices(oc, panL, box, 0, null);
  // star sparkle every second bar; B section: the swirl counter-line (chord tones up an octave, rising then falling, gentle vibrato)
  const star = [];
  for (let b = 1; b < THEME_CHORDS.length; b += 2) star.push(['sine', mtof(93), mtof(93), 0.9, M.star, b * bar + 2 * beat, 0.002, 5, 0.004], ['sine', mtof(100), mtof(100), 0.6, M.star * 0.5, b * bar + 2 * beat + 0.06, 0.002, 5, 0.004]);
  const ORDER = [1, 2, 3, 3, 2, 1];
  for (let b = THEME_B; b < THEME_CHORDS.length; b++) for (let e = 0; e < 6; e++) { const f = mtof(THEME_CHORDS[b][ORDER[e]] + 12 + (e === 2 || e === 3 ? 12 * (e === 3) : 0)); star.push(['sine', f, f, beat * 0.6, M.counter * (e === 0 ? 1.2 : 1), b * bar + e * beat / 2, 0.01, 6, 0.006]); }
  renderVoices(oc, panR, star, 0, null);
  // brushed percussion: soft swish on beat 1, light taps on beats 2 and 3 (noise through a highpass, slow attack so it never reads as a click)
  if (C.THEME_BRUSH) {
    const nb = oc.createBuffer(1, Math.ceil(0.4 * sr), sr), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = R() * 2 - 1;
    const hp = oc.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 2600; hp.Q.value = 1.1; hp.connect(bus);
    for (let b = 0; b < THEME_CHORDS.length; b++) for (let bt = 0; bt < 3; bt++) {
      const t = b * bar + bt * beat, d = bt === 0 ? 0.3 : 0.09, g = bt === 0 ? M.brush : M.brush * 0.6;
      const s = oc.createBufferSource(), e = oc.createGain(); s.buffer = nb; s.connect(e); e.connect(hp);
      e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(g, t + (bt === 0 ? 0.06 : 0.015)); e.gain.exponentialRampToValueAtTime(0.0001, t + d);
      s.start(t, R() * 0.05); s.stop(t + d + 0.01);
    }
  }
  const full = await oc.startRendering(), out = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: sr });
  for (let c = 0; c < 2; c++) { const s = full.getChannelData(c), d = out.getChannelData(c); for (let i = 0; i < n; i++) d[i] = s[i]; for (let i = n; i < s.length; i++) d[i - n] += s[i]; }
  return normalise(out, C.THEME_PEAK);
}

// ---------- live chain (built once at unlock) ----------
const A = { ctx: null, ready: false, mode: 0, intensity: AUD_CONFIG.INTENSITY, buf: [], theme: null, themeSrc: null, voices: [], vi: 0,
  master: null, sfx: null, music: null, duck: null, lp: null, last: new Int8Array(4), lastMv: new Int8Array(2), lastSt: new Int8Array(2), silent: null };
function setMode(m) {
  A.mode = m;
  try { localStorage.setItem('shapeup.sound', String(m)); } catch (e) { /* storage blocked: keep the mode for this visit */ }
  if (!A.ctx) return;
  const name = AUD_CONFIG.MODES[m], t = A.ctx.currentTime;
  A.sfx.gain.setTargetAtTime(name === 'ON' || name === 'FX' ? AUD_CONFIG.SFX : 0, t, 0.02);
  A.music.gain.setTargetAtTime(name === 'ON' || name === 'MUSIC' ? AUD_CONFIG.MUSIC : 0, t, 0.02);
}
function buildChain() {
  const c = A.ctx, C = AUD_CONFIG;
  const sh = c.createWaveShaper(), curve = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; curve[i] = C.CLIP * Math.tanh(x * 1.2) / Math.tanh(1.2); }
  sh.curve = curve; sh.connect(c.destination);
  const comp = c.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.15; comp.connect(sh);
  A.master = c.createGain(); A.master.gain.value = C.MASTER; A.master.connect(comp);
  A.sfx = c.createGain(); A.sfx.connect(A.master);
  A.music = c.createGain(); A.music.connect(A.master);
  A.duck = c.createGain(); A.duck.connect(A.music);
  A.lp = c.createBiquadFilter(); A.lp.type = 'lowpass'; A.lp.connect(A.duck);
  for (let i = 0; i < C.VOICES; i++) { const p = c.createStereoPanner(); p.connect(A.sfx); A.voices.push(p); }
  setIntensity(A.intensity, true);
}
function setIntensity(v, now) {
  const C = AUD_CONFIG; A.intensity = v < 0 ? 0 : v > 1 ? 1 : v;
  if (!A.ctx) return;
  const t = A.ctx.currentTime, tc = now ? 0.001 : C.INTENSITY_GLIDE / 3, k = A.intensity * A.intensity * (3 - 2 * A.intensity);
  A.lp.frequency.setTargetAtTime(C.LP_LOW * Math.pow(C.LP_HIGH / C.LP_LOW, k), t, tc);
  A.duck.gain.setTargetAtTime(C.MUS_LOW + (C.MUS_HIGH - C.MUS_LOW) * k, t, tc);
}
// One-time unlock: call inside the first tap / key. Creates the context, starts the iOS keep-alive, bakes every buffer.
function unlock() {
  if (A.ctx) { if (A.ctx.state !== 'running') A.ctx.resume().catch(() => {}); return A.bake; }
  const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return null;
  A.ctx = new AC();
  try { if ('audioSession' in navigator) navigator.audioSession.type = 'playback'; } catch (e) { /* older iOS: silent <audio> below */ }
  try { const s = new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA='); s.loop = true; s.volume = 0.01; s.play().catch(() => {}); A.silent = s; } catch (e) { /* no media element: Web Audio only */ }
  A.ctx.resume().catch(() => {});
  buildChain();
  try { A.mode = +(localStorage.getItem('shapeup.sound') || 0) || 0; } catch (e) { A.mode = 0; }
  setMode(A.mode);
  A.bake = bake();
  return A.bake;
}
async function bake() {
  const sr = A.ctx.sampleRate;
  A.theme = await renderTheme(sr);
  for (let p = 0; p < PAINTER_IDS.length; p++) {
    const set = AUD_CONFIG.LIVE_SETS.indexOf(PAINTER_IDS[p]) >= 0 ? SETS[PAINTER_IDS[p]] : null; A.buf[p] = [];
    for (let e = 0; e < EV_N; e++) { const r = (set && set[e]) || UI[e]; A.buf[p][e] = r ? await renderSfx(r, sr) : null; }
  }
  A.ready = true;
}
// ---------- per-event playback (no graph building: one source into a pooled voice) ----------
// at: audio-clock time to start (0 = now); sequences schedule ahead on the audio clock, never with timers
function play(painter, ev, pan, at) {
  if (!A.ready) return;
  const b = A.buf[painter] && A.buf[painter][ev]; if (!b) return;
  const t = at > A.ctx.currentTime ? at : A.ctx.currentTime + AUD_CONFIG.LEAD;
  const v = A.voices[A.vi]; A.vi = (A.vi + 1) % A.voices.length;
  v.pan.setValueAtTime(pan, t);
  const s = A.ctx.createBufferSource(); s.buffer = b; s.connect(v); s.start(t);
  if (ev === EV.SUPER_HIT || ev === EV.KO) duck(t);
}
function duck(t) {
  const C = AUD_CONFIG, g = A.duck.gain, k = A.intensity * A.intensity * (3 - 2 * A.intensity), base = C.MUS_LOW + (C.MUS_HIGH - C.MUS_LOW) * k;
  g.cancelScheduledValues(t); g.setTargetAtTime(base * C.DUCK, t, C.DUCK_IN / 3); g.setTargetAtTime(base, t + C.DUCK_IN + 0.15, C.DUCK_OUT / 3);
}
function startTheme() {
  if (!A.ready || A.themeSrc) return;
  const s = A.ctx.createBufferSource(); s.buffer = A.theme; s.loop = true; s.connect(A.lp); s.start(A.ctx.currentTime + 0.05); A.themeSrc = s;
}
function stopTheme() { if (A.themeSrc) { A.themeSrc.stop(A.ctx.currentTime + 0.05); A.themeSrc = null; } }
function panOf(x, camX) { const C = AUD_CONFIG; let p = (x - camX) / C.PAN_SPAN; return p < -C.PAN_MAX ? -C.PAN_MAX : p > C.PAN_MAX ? C.PAN_MAX : p; }
// painter sound-set index, stamped on each sim painter once in attach() so events do no lookup
function painterIndex(a) { return a.p.aud; }

// ---------- game hooks ----------
// attach(g, sim, camRef): chain the sim's onHit. camRef() returns the camera x (view only).
let SIM = null, CAMX = null;
function onHit(g, att, def, mv, dmg, blocked, isProj, start) {
  const p = painterIndex(att), pan = panOf(def.x, CAMX ? CAMX() : def.x);
  if (blocked) play(p, EV.BLOCK, pan);
  else if (mv === SIM.MV.SUPER) play(p, EV.SUPER_HIT, pan);
  else if (mv === SIM.MV.SPECIAL) play(p, EV.SPECIAL_HIT, pan);
  else play(p, EV.LIGHT_HIT, pan);
  if (def.hp <= 0) play(p, EV.KO, pan);
}
function attach(g, sim, camRef) {
  SIM = sim; CAMX = camRef || null;
  for (const p of sim.PAINTERS) { const i = PAINTER_IDS.indexOf(p.id); p.aud = i < 0 ? 0 : i; }
  const prev = g.onHit;
  g.onHit = prev ? function (a, b, c, d, e, f, h, i) { prev(a, b, c, d, e, f, h, i); onHit(a, b, c, d, e, f, h, i); } : onHit;
}
// step(g): call once per sim step; plays the audible tell at the first frame of a special, super or defence.
function step(g) {
  if (!A.ready || !SIM) return;
  for (let i = 0; i < 2; i++) {
    const a = g.f[i];
    if (a.st === SIM.ST.MOVE && a.mf === 1) {
      const p = painterIndex(a), pan = panOf(a.x, CAMX ? CAMX() : a.x);
      if (a.mv === SIM.MV.SPECIAL) play(p, EV.SPECIAL_TELL, pan);
      else if (a.mv === SIM.MV.SUPER) play(p, EV.SUPER_TELL, pan);
      else if (a.mv === SIM.MV.DEFENCE) play(p, EV.DEFENCE, pan);
    }
  }
}
function pause(on) { if (!A.ctx) return; if (on) A.ctx.suspend().catch(() => {}); else A.ctx.resume().catch(() => {}); }
function cycleMode() { setMode((A.mode + 1) % AUD_CONFIG.MODES.length); return AUD_CONFIG.MODES[A.mode]; }

root.ShapeAudio = { CONFIG: AUD_CONFIG, EV, EV_NAMES, PAINTER_IDS, unlock, play, startTheme, stopTheme, setIntensity, attach, step, pause, cycleMode, panOf,
  // read-only test hooks: rendered buffers and the theme (for the audio check)
  get ready() { return A.ready; }, get buffers() { return A.buf; }, get theme() { return A.theme; }, get ctx() { return A.ctx; },
  renderSfx, renderTheme, SETS, UI, THEME_CHORDS, THEME_MEL, mtof };
})(typeof window !== 'undefined' ? window : globalThis);
