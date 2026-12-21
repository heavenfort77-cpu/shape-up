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
  // 2026-12-21: Gemini APPROVE on all 7 sets (Nocturne pass 4, the other 6 pass 2; laptop shape-audio-a4 and a6 gemini-review.md)
  LIVE_SETS: ['swirl', 'grid', 'constellation', 'mosaic', 'wave', 'howl', 'dot'],
  // A9: painters whose new-move sounds (dash, air, throw, get-up, combo, motion) play; empty until Gemini says APPROVE (same rule)
  // 2026-12-21: Gemini APPROVE on all 7 (pass 3, laptop shape-audio-a11 status.txt); A13 toss + Gilda grab/combo: Gemini APPROVE pass 4 (shape-audio-a13)
  MOVE_SETS: ['swirl', 'grid', 'constellation', 'mosaic', 'wave', 'howl', 'dot'],
  // menu theme tempo (3/4 night waltz) in beats per minute
  THEME_BPM: 96,
  // menu theme level of each layer: music box, pad, upright bass pluck, waltz pluck, star sparkle, B-section swirl counter-line, brushed percussion
  // A2 (Gemini critic 2026-12-21): bass pluck with 2x/3x harmonics, counter-line and brushes added
  THEME_MIX: { box: 0.22, pad: 0.05, bass: 0.2, pluck: 0.06, star: 0.05, counter: 0.07, brush: 0.035, timp: 0.14 },
  // brushed percussion uses soft noise swishes (slow attack); off if phones report crackle
  THEME_BRUSH: true,
  // A7 (index.html thread profile 2026-12-21: 36-43 ms main-thread blocks after the theme render): main-thread buffer work is done in slices of this many samples, yielding between slices
  BAKE_SLICE: 65536,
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
  // A10: voices added to an offline graph per main-thread task while baking (the theme's ~46 ms graph build was one task)
  BAKE_VOICES: 8,
  // A16: main-thread ms of bake work per task before it yields (fixed-count yields cost 500 x 3.75 ms of timer clamping = 1.9 s)
  BAKE_BUDGET: 6,
  // A10: the theme reverb impulse is split into this many convolvers so no single main-thread set-up task is long
  THEME_IR_PARTS: 4,
  // A18: the theme's offline render pauses every this many seconds of music to check that no fight has started
  THEME_SUSPEND: 4,
  // A10: silence in seconds between sounds rendered together in one offline context (saturator lowpass tail dies out)
  SET_GAP: 0.25,
};
// ===================== end AUDIO CONFIG =====================

// Event ids (numbers, so per-event code does no string lookup)
// A9: new moves (New-Moves-N1): dash, back-dash, crouch, air attack start/contact/landing, throw reach/grab/break/toss, get-up, combo and motion accents
const EV = { LIGHT_HIT: 0, SPECIAL_TELL: 1, SPECIAL_HIT: 2, BLOCK: 3, DEFENCE: 4, SUPER_TELL: 5, SUPER_HIT: 6, KO: 7, UI_MOVE: 8, UI_OK: 9, ROUND: 10,
  DASH: 11, BACKDASH: 12, CROUCH: 13, AIR_START: 14, AIR_HIT: 15, LAND: 16, THROW_START: 17, GRAB: 18, BREAK: 19, TOSS: 20, GETUP: 21, COMBO: 22, MOTION: 23 };
const EV_N = 24;
// first event id of the A9 move sounds (these play only for painters in CONFIG.MOVE_SETS)
const EV_MOVES = 11;
const EV_NAMES = ['lightHit', 'specialTell', 'specialHit', 'block', 'defence', 'superTell', 'superHit', 'ko', 'uiMove', 'uiOk', 'round',
  'dash', 'backDash', 'crouch', 'airStart', 'airHit', 'land', 'throwStart', 'grab', 'break', 'toss', 'getUp', 'combo', 'motion'];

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
// A6: v2 of the 6 sets after Gemini pass 1 (shape-audio-a5\<id>\gemini-review.md). Each block gets its own material plus a dull 1.2-1.8 kHz knock so it survives phone speakers.
function thud(t, f0, f1, d, g) { return ['triangle', f0, f1, d, g, t, 0.001, 0, 0, 1]; }
QUADRA[EV.LIGHT_HIT] = { peak: 0.5, sat: 1, v: [crack(0, 0.5), ['square', 1046, 1046, 0.04, 0.22, 0, 0.001, 0, 0], thud(0, 262, 150, 0.04, 0.13), ['sine', 2093, 2093, 0.05, 0.2, 0, 0.001, 0, 0]] };
QUADRA[EV.SPECIAL_TELL] = { peak: 0.38, v: steps([262, 392, 523, 784], 0, 0.1, 'square', 0.18, 0.5) };
QUADRA[EV.SPECIAL_HIT] = { peak: 0.72, sat: 1, v: [crack(0, 0.6), ['square', 196, 196, 0.12, 0.35, 0, 0.001, 0, 0, 1], thud(0, 120, 80, 0.15, 0.3), ['triangle', 1568, 1568, 0.1, 0.18, 0, 0.001, 0, 0], ['sine', 2349, 2349, 0.12, 0.18, 0.01, 0.001, 0, 0]] };
QUADRA[EV.BLOCK] = { peak: 0.33, v: [['triangle', 420, 420, 0.04, 0.5, 0, 0.001, 0, 0], ['sine', 1500, 1500, 0.02, 0.14, 0, 0.001, 0, 0], ['sine', 840, 840, 0.03, 0.15, 0, 0.001, 0, 0]] };
QUADRA[EV.DEFENCE] = { peak: 0.4, v: [crack(0, 0.35), thud(0, 240, 170, 0.1, 0.3), ['triangle', 262, 262, 0.3, 0.16, 0.01, 0.008, 0, 0], ['triangle', 392, 392, 0.3, 0.14, 0.01, 0.008, 0, 0], ['triangle', 523, 523, 0.3, 0.12, 0.01, 0.008, 0, 0], ['sine', 1568, 1568, 0.3, 0.08, 0.01, 0.008, 0, 0]] };
QUADRA[EV.SUPER_TELL] = { peak: 0.58, sat: 1, v: steps([131, 196, 262, 392, 523, 784], 0, 0.095, 'triangle', 0.2, 1.1).concat(steps([65, 98, 131, 196, 262, 392], 0, 0.095, 'square', 0.12, 0), [['triangle', 65, 131, 0.57, 0.2, 0, 0.5, 0, 0, 1], crack(0.54, 0.35)]) };
QUADRA[EV.SUPER_HIT] = { peak: 0.85, sat: 1, v: [crack(0, 0.7), ['square', 131, 131, 0.4, 0.5, 0, 0.001, 0, 0, 1], ['triangle', 262, 262, 0.3, 0.3, 0.02, 0.001, 0, 0, 1], ['sine', 1047, 1047, 0.6, 0.14, 0.03, 0.002, 0, 0], ['sine', 1568, 1568, 0.6, 0.11, 0.05, 0.002, 0, 0], ['sine', 2093, 2093, 0.6, 0.08, 0.07, 0.002, 0, 0]] };
QUADRA[EV.KO] = { peak: 0.72, sat: 1, v: [crack(0, 0.5), thud(0, 200, 70, 0.25, 0.5)].concat(steps([1046, 784, 523, 392, 262], 0.08, 0.15, 'triangle', 0.16, 0.4), [['square', 65, 65, 0.9, 0.25, 0.68, 0.002, 0, 0, 1], ['sine', 1568, 1568, 0.6, 0.14, 0.68, 0.002, 0, 0]]) };
const VEKTOR = [];
VEKTOR[EV.LIGHT_HIT] = { peak: 0.5, sat: 1, v: [crack(0, 0.5), thud(0, 260, 120, 0.04, 0.14), ['triangle', 1760, 2637, 0.04, 0.35, 0, 0.001, 0, 0], ['sine', 3136, 3136, 0.08, 0.12, 0.01, 0.002, 0, 0]] };
VEKTOR[EV.SPECIAL_TELL] = { peak: 0.38, v: [thud(0, 220, 220, 0.33, 0.12)].concat(steps([1319, 1760, 2349], 0, 0.11, 'triangle', 0.22, 0)) };
VEKTOR[EV.SPECIAL_HIT] = { peak: 0.72, sat: 1, v: [crack(0, 0.6), thud(0, 240, 80, 0.15, 0.5), ['triangle', 2637, 1760, 0.06, 0.2, 0, 0.001, 0, 0], ['triangle', 3136, 2093, 0.06, 0.16, 0.05, 0.001, 0, 0], ['triangle', 2349, 1568, 0.09, 0.26, 0.11, 0.001, 0, 0]] };
VEKTOR[EV.BLOCK] = { peak: 0.33, v: [['sine', 500, 490, 0.04, 0.5, 0, 0.001, 0, 0], ['triangle', 1600, 1580, 0.025, 0.42, 0, 0.001, 0, 0], ['sine', 1000, 990, 0.025, 0.25, 0, 0.001, 0, 0]] };
VEKTOR[EV.DEFENCE] = { peak: 0.4, v: [crack(0, 0.3), thud(0, 220, 180, 0.12, 0.3), ['sine', 784, 784, 0.32, 0.2, 0, 0.01, 6, 0.06], ['sine', 1175, 1175, 0.32, 0.16, 0.04, 0.01, 6, 0.06], ['triangle', 392, 392, 0.32, 0.1, 0.02, 0.01, 6, 0.06]] };
VEKTOR[EV.SUPER_TELL] = { peak: 0.58, sat: 1, v: [['triangle', 110, 110, 0.5, 0.16, 0, 0.4, 0, 0, 1], crack(0.47, 0.35)].concat(steps([440, 659, 880, 1319, 1760], 0, 0.095, 'triangle', 0.16, 0.25)) };
VEKTOR[EV.SUPER_HIT] = { peak: 0.85, sat: 1, v: [crack(0, 0.6), thud(0, 160, 50, 0.4, 0.6), ['sine', 330, 220, 0.4, 0.2, 0.03, 0.03, 6, 0.05], ['triangle', 2349, 1568, 0.08, 0.14, 0.005, 0.001, 0, 0], ['triangle', 2093, 1397, 0.08, 0.13, 0.04, 0.001, 0, 0], ['triangle', 1760, 1175, 0.08, 0.12, 0.075, 0.001, 0, 0]].concat(bell(1319, 0.1, 0.12, 1.0)) };
VEKTOR[EV.KO] = { peak: 0.72, sat: 1, v: [crack(0, 0.4), thud(0, 200, 70, 0.3, 0.4), ['triangle', 110, 110, 1.2, 0.3, 0.05, 0.002, 0, 0, 1], ['triangle', 2349, 2349, 0.12, 0.16, 0.05, 0.001, 0, 0], ['triangle', 1760, 1760, 0.14, 0.16, 0.2, 0.001, 0, 0], ['triangle', 1319, 1319, 0.2, 0.16, 0.4, 0.001, 0, 0], ['sine', 1319, 1319, 0.6, 0.1, 0.6, 0.002, 0, 0], ['sine', 659, 659, 0.8, 0.1, 0.6, 0.002, 0, 0]] };
const GOLD = [1, 2.4, 3.9, 5.2];
function gold(f, t, g, dur) { const o = []; for (let i = 0; i < 4; i++) o.push(['sine', f * GOLD[i], f * GOLD[i], dur / (1 + 0.6 * i), g / (1 + i), t, 0.001, 0, 0]); return o; }
function clinks(t0, n, g, gap) { const o = []; for (let i = 0; i < n; i++) o.push(['sine', 2200 + 370 * ((i * 7) % 5), 2200 + 370 * ((i * 7) % 5), 0.05, g, t0 + i * (gap || 0.03), 0.001, 0, 0]); return o; }
const GILDA = [];
GILDA[EV.LIGHT_HIT] = { peak: 0.5, sat: 1, v: [crack(0, 0.5), thud(0, 280, 120, 0.05, 0.3)].concat(gold(1175, 0.01, 0.25, 0.15)) };
GILDA[EV.SPECIAL_TELL] = { peak: 0.38, sat: 1, v: [['triangle', 196, 392, 0.33, 0.2, 0, 0.1, 0, 0, 1], ['sine', 784, 1568, 0.33, 0.14, 0, 0.1, 0, 0]].concat(clinks(0.2, 3, 0.07)) };
GILDA[EV.SPECIAL_HIT] = { peak: 0.72, sat: 1, v: [crack(0, 0.6), thud(0, 200, 70, 0.2, 0.5)].concat(gold(587, 0.025, 0.28, 0.7), clinks(0.03, 3, 0.07)) };
GILDA[EV.BLOCK] = { peak: 0.33, v: [['sine', 470, 450, 0.04, 0.5, 0, 0.002, 0, 0], ['sine', 1300, 1250, 0.02, 0.2, 0, 0.001, 0, 0], ['triangle', 760, 740, 0.025, 0.12, 0, 0.001, 0, 0]] };
GILDA[EV.DEFENCE] = { peak: 0.4, sat: 1, v: [crack(0, 0.3), ['sine', 196, 190, 0.5, 0.2, 0.05, 0.01, 0, 0, 1], ['sine', 199, 193, 0.5, 0.15, 0.05, 0.01, 0, 0, 1]].concat(clinks(0, 3, 0.13, 0.015), gold(392, 0.05, 0.18, 0.5)) };
GILDA[EV.SUPER_TELL] = { peak: 0.58, sat: 1, v: [['triangle', 98, 196, 0.5, 0.17, 0, 0.4, 0, 0, 1], ['triangle', 196, 392, 0.5, 0.12, 0, 0.3, 0, 0], ['sine', 3136, 3136, 0.12, 0.12, 0.46, 0.002, 0, 0], crack(0.47, 0.35)].concat(clinks(0, 10, 0.06, 0.045)) };
GILDA[EV.SUPER_HIT] = { peak: 0.85, sat: 1, v: [crack(0, 0.7), thud(0, 130, 45, 0.45, 0.6), thud(0, 300, 110, 0.12, 0.3), ['sine', 330, 220, 0.45, 0.2, 0.03, 0.03, 5, 0.03]].concat(gold(392, 0.03, 0.24, 1.4), gold(587, 0.06, 0.15, 1.2), clinks(0.07, 4, 0.04)) };
GILDA[EV.KO] = { peak: 0.72, sat: 1, v: [crack(0, 0.4), ['sine', 98, 98, 1.8, 0.2, 0, 0.002, 0, 0, 1]].concat(gold(196, 0, 0.3, 1.6), [0.1, 0.22, 0.38, 0.58, 0.84].map((t, i) => ['sine', 2600 - 260 * i, 2600 - 260 * i, 0.08, 0.22, t, 0.001, 0, 0])) };
function koto(f, t, g) { return [['triangle', f, f, 0.4, g, t, 0.001, 0, 0], ['sine', f * 2, f * 2, 0.25, g * 0.5, t, 0.001, 0, 0], ['sine', f * 3, f * 3, 0.12, g * 0.3, t, 0.001, 0, 0]]; }
const NAMIKO = [];
NAMIKO[EV.LIGHT_HIT] = { peak: 0.5, sat: 1, v: [crack(0, 0.5), thud(0, 260, 110, 0.045, 0.32), ['sine', 2349, 2100, 0.05, 0.3, 0, 0.001, 0, 0]].concat(koto(1175, 0.005, 0.1)) };
NAMIKO[EV.SPECIAL_TELL] = { peak: 0.38, v: [['sine', 220, 660, 0.4, 0.15, 0, 0.3, 0, 0]].concat(koto(587, 0, 0.18), koto(698, 0.1, 0.18), koto(880, 0.2, 0.18), koto(1175, 0.3, 0.2)) };
NAMIKO[EV.SPECIAL_HIT] = { peak: 0.72, sat: 1, v: [crack(0, 0.6), thud(0, 240, 70, 0.25, 0.5), ['sine', 1760, 440, 0.4, 0.13, 0.03, 0.01, 0, 0]].concat(koto(1175, 0.0, 0.12)) };
NAMIKO[EV.BLOCK] = { peak: 0.33, v: [['sine', 430, 410, 0.045, 0.6, 0, 0.002, 0, 0], ['triangle', 1150, 1100, 0.03, 0.52, 0, 0.001, 0, 0], ['sine', 800, 780, 0.025, 0.12, 0, 0.001, 0, 0]] };
NAMIKO[EV.DEFENCE] = { peak: 0.4, v: [crack(0, 0.3), thud(0, 260, 170, 0.12, 0.4), ['sine', 440, 880, 0.08, 0.15, 0, 0.02, 0, 0]].concat(koto(880, 0.06, 0.12), koto(587, 0.12, 0.14)) };
NAMIKO[EV.SUPER_TELL] = { peak: 0.58, sat: 1, v: [['triangle', 73, 147, 0.57, 0.2, 0, 0.5, 0, 0, 1], ['sine', 220, 880, 0.57, 0.12, 0, 0.5, 0, 0], crack(0.54, 0.4)].concat(koto(587, 0, 0.1), koto(698, 0.12, 0.1), koto(880, 0.24, 0.1), koto(1047, 0.36, 0.09), koto(1175, 0.48, 0.09)) };
NAMIKO[EV.SUPER_HIT] = { peak: 0.85, sat: 1, v: [crack(0, 0.7), thud(0, 140, 45, 0.5, 0.6), ['sine', 2093, 330, 0.7, 0.12, 0.03, 0.01, 0, 0], ['sine', 1319, 220, 0.7, 0.12, 0.03, 0.01, 0, 0]].concat(koto(587, 0, 0.14), koto(880, 0, 0.12), koto(1175, 0, 0.1)) };
NAMIKO[EV.KO] = { peak: 0.72, sat: 1, v: [crack(0, 0.4), ['triangle', 110, 110, 1.6, 0.22, 0, 0.002, 0, 0, 1]].concat(koto(880, 0.05, 0.2), koto(698, 0.33, 0.18), koto(587, 0.68, 0.16), koto(440, 1.1, 0.14)) };
const WAIL = [];
WAIL[EV.LIGHT_HIT] = { peak: 0.5, sat: 1, v: [crack(0, 0.5), thud(0, 300, 150, 0.05, 0.25), ['sine', 2600, 1900, 0.04, 0.3, 0, 0.001, 0, 0], ['sine', 1480, 1047, 0.09, 0.16, 0.02, 0.005, 9, 0.03]] };
WAIL[EV.SPECIAL_TELL] = { peak: 0.38, v: [['sawtooth', 311, 622, 0.3, 0.1, 0, 0.05, 5, 0.06], ['sine', 440, 880, 0.3, 0.2, 0, 0.05, 5, 0.06], ['sine', 622, 1245, 0.3, 0.12, 0, 0.05, 5, 0.06], ['sine', 1245, 2489, 0.3, 0.08, 0, 0.05, 5, 0.06], ['sine', 880, 1760, 0.15, 0.1, 0.15, 0.05, 5, 0.06]] };
WAIL[EV.SPECIAL_HIT] = { peak: 0.72, sat: 1, v: [crack(0, 0.6), ['sine', 2200, 1600, 0.025, 0.3, 0, 0.001, 0, 0], thud(0, 220, 70, 0.2, 0.5), ['sine', 1760, 880, 0.45, 0.18, 0.02, 0.01, 6, 0.05], ['sine', 1245, 622, 0.45, 0.13, 0.02, 0.01, 6, 0.05]] };
WAIL[EV.BLOCK] = { peak: 0.33, v: [['sine', 430, 430, 0.04, 0.5, 0, 0.001, 0, 0], ['sine', 1400, 1400, 0.022, 0.2, 0, 0.001, 0, 0], ['triangle', 860, 860, 0.025, 0.12, 0, 0.001, 0, 0]] };
WAIL[EV.DEFENCE] = { peak: 0.4, v: [crack(0, 0.3), thud(0, 230, 170, 0.15, 0.35), ['sine', 622, 622, 0.4, 0.18, 0, 0.02, 4, 0.05], ['sine', 880, 880, 0.4, 0.14, 0, 0.02, 4, 0.05], ['sine', 1760, 1760, 0.3, 0.06, 0, 0.02, 4, 0.05]] };
WAIL[EV.SUPER_TELL] = { peak: 0.58, sat: 1, v: [['sine', 1800, 1200, 0.05, 0.2, 0, 0.003, 0, 0], ['triangle', 69, 139, 0.47, 0.2, 0, 0.4, 3, 0.04, 1], ['sawtooth', 311, 932, 0.47, 0.08, 0, 0.3, 5, 0.06], ['sine', 440, 1319, 0.47, 0.18, 0, 0.3, 5, 0.06], ['sine', 600, 1200, 0.47, 0.14, 0, 0.3, 5, 0.06], ['sine', 1245, 2489, 0.47, 0.04, 0, 0.3, 5, 0.06], crack(0.44, 0.35)] };
WAIL[EV.SUPER_HIT] = { peak: 0.85, sat: 1, v: [crack(0, 0.7), ['sine', 3000, 1500, 0.035, 0.4, 0, 0.001, 0, 0], thud(0, 140, 45, 0.45, 0.6), ['sine', 1760, 440, 0.9, 0.16, 0.07, 0.01, 4, 0.06], ['sine', 1245, 311, 0.9, 0.14, 0.09, 0.01, 3.4, 0.06], ['sine', 880, 220, 0.9, 0.14, 0.11, 0.01, 4.6, 0.06], ['sine', 2489, 622, 0.8, 0.05, 0.07, 0.01, 4, 0.06]] };
WAIL[EV.KO] = { peak: 0.72, sat: 1, v: [crack(0, 0.4), ['sine', 2000, 1500, 0.03, 0.3, 0, 0.001, 0, 0], ['triangle', 104, 104, 1.4, 0.35, 0, 0.002, 0, 0, 1], ['sine', 1319, 330, 1.2, 0.2, 0.05, 0.02, 3, 0.05], ['sine', 932, 233, 1.2, 0.14, 0.05, 0.02, 3, 0.05], ['sine', 1600, 1200, 1.2, 0.08, 0.05, 0.02, 3, 0.05]] };
const DOTR = rng32(7);
function dots(t0, n, span, lo, hi, g) { const o = []; for (let i = 0; i < n; i++) { const f = lo * Math.pow(hi / lo, DOTR()); o.push(['sine', f, f, 0.03 + 0.03 * DOTR(), g * (0.6 + 0.4 * DOTR()), t0 + span * DOTR(), 0.001, 0, 0]); } return o; }
// evenly spaced dots with a gap that shrinks (accelerating) or grows (decelerating)
function dotRun(t0, n, gap0, gap1, lo, hi, g) { const o = []; let t = t0; for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) : 0, f = lo * Math.pow(hi / lo, u); o.push(['sine', f, f, 0.04, g, t, 0.001, 0, 0]); t += gap0 + (gap1 - gap0) * u; } return o; }
const POINTELLE = [];
POINTELLE[EV.LIGHT_HIT] = { peak: 0.5, sat: 1, v: [crack(0, 0.5), thud(0, 280, 110, 0.04, 0.3)].concat(dots(0, 6, 0.05, 1500, 3200, 0.2)) };
POINTELLE[EV.SPECIAL_TELL] = { peak: 0.38, v: [['sine', 330, 660, 0.4, 0.12, 0, 0.3, 0, 0]].concat(dotRun(0, 14, 0.045, 0.012, 800, 3000, 0.17)) };
POINTELLE[EV.SPECIAL_HIT] = { peak: 0.72, sat: 1, v: [crack(0, 0.6), thud(0, 240, 70, 0.2, 0.55)].concat(dots(0.005, 22, 0.25, 900, 3400, 0.17)) };
POINTELLE[EV.BLOCK] = { peak: 0.33, v: [['sine', 460, 450, 0.04, 0.5, 0, 0.002, 0, 0], ['sine', 1700, 1700, 0.015, 0.2, 0, 0.001, 0, 0], ['sine', 720, 720, 0.02, 0.12, 0, 0.001, 0, 0]] };
POINTELLE[EV.DEFENCE] = { peak: 0.4, v: [crack(0, 0.3), thud(0, 230, 170, 0.12, 0.35)].concat(dots(0, 22, 0.3, 800, 2200, 0.14), [['triangle', 1100, 900, 0.03, 0.2, 0.32, 0.001, 0, 0]]) };
POINTELLE[EV.SUPER_TELL] = { peak: 0.58, sat: 1, v: [['triangle', 82, 165, 0.57, 0.2, 0, 0.5, 0, 0, 1], crack(0.54, 0.35)].concat(dots(0, 12, 0.2, 500, 1000, 0.12), dots(0.2, 14, 0.16, 900, 1900, 0.12), dotRun(0.38, 4, 0.05, 0.05, 2000, 3000, 0.15)) };
POINTELLE[EV.SUPER_HIT] = { peak: 0.85, sat: 1, v: [crack(0, 0.7), thud(0, 150, 45, 0.45, 0.6), ['sine', 330, 220, 0.4, 0.2, 0.03, 0.03, 0, 0]].concat(dots(0.01, 36, 0.6, 700, 3000, 0.12)) };
POINTELLE[EV.KO] = { peak: 0.72, sat: 1, v: [crack(0, 0.55), thud(0, 200, 60, 0.3, 0.5), ['triangle', 110, 110, 1.3, 0.3, 0, 0.002, 0, 0, 1]].concat(dots(0, 14, 0.3, 2000, 3600, 0.12), dots(0.3, 12, 0.4, 1000, 2000, 0.12), dotRun(0.75, 5, 0.1, 0.2, 1400, 700, 0.18)) };
// ---------- A9: new-move sounds per painter (New-Moves-N1), drafts until Gemini says APPROVE ----------
// Each painter gives a root note, a signature tone (its timbre) and a sweep (how its brush moves); one template builds the 13 move sounds
// so every painter's dash, throw and get-up sounds like that painter. Times in s; frames from sim.js CONFIG (DASH_F 14, THROW.hold 24, KNOCKDOWN 40).
// A11: level of the toss's mid/high layers against its floor boom (keeps it under the super hit on phone speakers)
const AUDIO_TOSS_MID = 0.3;
// A11: latest end in seconds of any grab voice (the 0.4 s warning plus a short release)
const AUDIO_GRAB_END = 0.46;
// tossK / tossMid (A13): per-painter toss level and mid/high share; the toss sits 2+ dB under that painter's super above 500 Hz and A-weighted (audio-band.py)
// and about 3-6 dB under it full range (A13 laptop note: A11's toss was as quiet as a light hit)
const MOVE_STYLE = {
  // Nocturne: star bells, swirling vibrato sweeps, D
  swirl: { root: 587, tossK: 1.0, tone: bell,
    sweep: (f0, f1, d, g, t) => [['sine', f0, f1, d, g, t, 0.01, 14, 0.05], ['triangle', f0 / 2, f1 / 2, d, g * 0.4, t, 0.01, 14, 0.05], ['sine', f0 * 3, f1 * 3, d, g * 0.3, t, 0.01, 14, 0.04]] },
  // Quadra: square blocks, the sweep moves in exact steps (no glide)
  grid: { root: 523, tossK: 1.0, tossMid: 0.6, tone: (f, t, g, d) => [['square', f, f, d * 0.9, g * 0.5, t, 0.002, 0, 0], ['sine', f * 4, f * 4, d * 0.5, g * 0.5, t, 0.001, 0, 0]],
    sweep: (f0, f1, d, g, t) => { const o = []; for (let i = 0; i < 4; i++) { const f = f0 * Math.pow(f1 / f0, i / 3); o.push(['square', f, f, d / 4 * 0.9, g * 0.5, t + i * d / 4, 0.002, 0, 0], ['sine', f * 4, f * 4, d / 8, g * 0.4, t + i * d / 4, 0.001, 0, 0]); } return o; } },
  // Vektor: sharp triangle zaps, straight-line sweeps
  constellation: { root: 880, tossK: 1.0, tone: (f, t, g, d) => [['triangle', f * 1.06, f, d, g, t, 0.001, 0, 0], ['sine', f * 2, f * 2, d * 0.5, g * 0.3, t, 0.001, 0, 0]],
    sweep: (f0, f1, d, g, t) => [['triangle', f0, f1, d, g, t, 0.002, 0, 0], ['sine', f0 * 2, f1 * 2, d, g * 0.35, t, 0.002, 0, 0]] },
  // Gilda: gold partials, slow heavy sweeps with clinks riding on top
  mosaic: { root: 392, tossK: 1.0, tone: gold,
    sweep: (f0, f1, d, g, t) => [['triangle', f0, f1, d, g, t, d * 0.4, 0, 0], ['sine', f0 * 4, f1 * 4, d, g * 0.25, t, d * 0.4, 0, 0]].concat(clinks(t + d * 0.5, 2, g * 0.35, d * 0.2)) },
  // Namiko: koto plucks, surging sweeps with a slow swell
  wave: { root: 587, tossK: 1.0, tone: (f, t, g) => koto(f, t, g),
    sweep: (f0, f1, d, g, t) => [['sine', f0, f1, d, g, t, d * 0.3, 3, 0.03], ['sine', f0 * 2, f1 * 2, d, g * 0.4, t, d * 0.3, 3, 0.03], ['sine', f0 * 4, f1 * 4, d * 0.7, g * 0.2, t + d * 0.2, d * 0.2, 3, 0.03]] },
  // Wail: wavering bent tones, howling vibrato sweeps
  howl: { root: 622, tossK: 0.85, tone: (f, t, g, d) => [['sine', f, f * 0.9, d, g, t, 0.005, 5, 0.05], ['sine', f * 1.5, f * 1.35, d, g * 0.4, t, 0.005, 5, 0.05]],
    sweep: (f0, f1, d, g, t) => [['sawtooth', f0, f1, d, g * 0.25, t, 0.02, 5, 0.06], ['sine', f0, f1, d, g, t, 0.02, 5, 0.06], ['sine', f0 * 2, f1 * 2, d, g * 0.35, t, 0.02, 5, 0.06]] },
  // Pointelle: tones are three quick dots, sweeps are dot runs
  dot: { root: 659, tossK: 1.0, tone: (f, t, g) => [['sine', f, f, 0.04, g, t, 0.001, 0, 0], ['sine', f * 1.5, f * 1.5, 0.04, g * 0.8, t + 0.03, 0.001, 0, 0], ['sine', f * 2, f * 2, 0.05, g * 0.7, t + 0.06, 0.001, 0, 0]],
    sweep: (f0, f1, d, g, t) => { const n = Math.max(4, Math.round(d / 0.025)); return dotRun(t, n, d / n, d / n, f0, f1, g); } }
};
function addMoves(set, S) {
  const r = S.root, tn = S.tone, sw = S.sweep;
  // A10 = v2 after Gemini pass 1 (all 7 APPROVE WITH CHANGES, laptop shape-audio-a9) and the laptop measurements:
  // grab warning held through 0.4 s, toss >= 2 dB under the super and painter-led, land/toss carry more of the painter, accents later and softer,
  // dash / throw reach / air start / get-up each get their own gesture
  // dash (14 frames = 0.23 s): soft rising swish only (no end tone), quieter than the light hit
  set[EV.DASH] = { peak: 0.17, v: sw(r * 0.75, r * 1.5, 0.18, 0.25, 0).concat(sw(r * 2, r * 3, 0.14, 0.05, 0.02)) };
  // back-dash: the same brush pulled back (falling), darker and softer
  set[EV.BACKDASH] = { peak: 0.16, v: sw(r * 1.5, r * 0.6, 0.18, 0.25, 0).concat(sw(r * 3, r * 1.5, 0.14, 0.05, 0.02)) };
  // crouch: quiet cloth tuck with a tiny 1.5 kHz tick so it reads on phones, tiny tone on top
  set[EV.CROUCH] = { peak: 0.13, v: [['sine', 320, 220, 0.05, 0.3, 0, 0.003, 0, 0], ['sine', 1600, 1500, 0.015, 0.1, 0, 0.001, 0, 0]].concat(tn(r * 2, 0, 0.1, 0.06)) };
  // air attack start: an upward leap, the swish climbs and the tone lands at the top (2-3 dB under v1)
  set[EV.AIR_START] = { peak: 0.27, v: sw(r, r * 3, 0.1, 0.22, 0).concat(tn(r * 3, 0.08, 0.14, 0.18)) };
  // air attack contact: an overhead strike, crack + falling body + the painter's tone dropping in pitch
  set[EV.AIR_HIT] = { peak: 0.6, sat: 1, v: [crack(0, 0.5), thud(0, 260, 90, 0.08, 0.28), ['sine', r * 4, r * 2.5, 0.05, 0.3, 0, 0.001, 0, 0]].concat(tn(r * 2, 0.01, 0.2, 0.25), sw(r * 3, r * 1.5, 0.12, 0.1, 0.02)) };
  // landing after an air attack: small thump, the painter's own brush settling (sweep + tone carry the identity), 1.5 kHz tick
  set[EV.LAND] = { peak: 0.26, sat: 1, v: [thud(0, 180, 90, 0.05, 0.16), ['sine', 1500, 1200, 0.025, 0.12, 0, 0.001, 0, 0]].concat(sw(r * 2, r, 0.08, 0.2, 0), tn(r * 1.5, 0.01, 0.16, 0.12)) };
  // throw reach: an inward pull (falling sweep) ending in a small grasp tick, unlike the rising dash
  set[EV.THROW_START] = { peak: 0.22, v: sw(r * 2.5, r * 1.2, 0.07, 0.22, 0).concat([['triangle', 900, 860, 0.02, 0.18, 0.07, 0.001, 0, 0]]) };
  // grab: firm low clasp, then the painter's tone pulsing upward and louder for 0.4 s (the warning before the toss and the break window),
  // under a slow swell; the level holds to the toss (v1 faded to -80 dB by 0.4 s in 5 sets)
  set[EV.GRAB] = { peak: 0.5, v: [crack(0, 0.25), thud(0, 320, 200, 0.06, 0.4), ['sine', r * 0.5, r, 0.42, 0.12, 0, 0.36, 6, 0.02], ['sine', r * 2, r * 3, 0.42, 0.04, 0, 0.36, 6, 0.01]]
    .concat(tn(r, 0.08, 0.07, 0.1), tn(r * 1.19, 0.16, 0.09, 0.1), tn(r * 1.33, 0.24, 0.11, 0.1), tn(r * 1.5, 0.32, 0.13, 0.12), tn(r * 1.78, 0.38, 0.13, 0.1)) };
  // A11: the grab ends with its warning (0.46 s): no voice rings on under the toss or the break (wave's koto rang 0.4 s longer)
  for (const w of set[EV.GRAB].v) if (w[5] + w[3] > AUDIO_GRAB_END) w[3] = Math.max(0.02, AUDIO_GRAB_END - w[5]);
  // throw break / tech: two woody knocks pushed apart, tones falling away from each other (no chime)
  set[EV.BREAK] = { peak: 0.42, v: [crack(0, 0.15), ['triangle', 520, 500, 0.04, 0.35, 0, 0.002, 0, 0], ['triangle', 700, 680, 0.04, 0.3, 0.07, 0.002, 0, 0], ['sine', 1400, 1350, 0.02, 0.12, 0, 0.001, 0, 0], ['sine', 1800, 1750, 0.02, 0.1, 0.07, 0.001, 0, 0]].concat(tn(r * 1.5, 0, 0.1, 0.1), tn(r, 0.07, 0.1, 0.12)) };
  // toss = knockdown slam: crack, a shorter floor boom, the painter's falling sweep and tone lead (>= 2 dB under the super hit)
  // A13: the floor boom is also a clean (unsaturated) sine pair under 300 Hz: weight on speakers without adding phone-band harmonics
  // A11: toss mids lowered (phone check: it was 5-8 dB louder than the super above 500 Hz); TOSS_MID scales the crack, glint, sweep and tones
  const m = S.tossMid || AUDIO_TOSS_MID;
  set[EV.TOSS] = { peak: Math.min(0.85, 0.7 * (S.tossK || 1)), sat: 1, v: [crack(0, 0.5 * m), ['sine', 2400, 1300, 0.04, 0.2 * m, 0, 0.001, 0, 0], ['sine', 150, 50, 0.26, 1.1, 0, 0.001, 0, 0], ['sine', 280, 110, 0.1, 0.4, 0, 0.001, 0, 0], thud(0, 150, 50, 0.22, 0.28 * m), thud(0, 280, 110, 0.1, 0.14 * m)].concat(sw(r * 3, r * 0.75, 0.28, 0.32 * m, 0), tn(r * 2, 0.02, 0.28 * m, 0.3), tn(r, 0.05, 0.26 * m, 0.45)) };
  // get-up: two quick steps up (root, then a fifth), no sweep, quiet
  set[EV.GETUP] = { peak: 0.22, v: tn(r, 0, 0.16, 0.12).concat(tn(r * 1.5, 0.09, 0.18, 0.18), [['triangle', 300, 360, 0.05, 0.15, 0, 0.003, 0, 0]]) };
  // combo landed (layered on the special hit): starts 40 ms after the hit so it doesn't mask it, softer, root-third-fifth an octave up
  set[EV.COMBO] = { peak: 0.32, v: tn(r * 2, 0.04, 0.16, 0.14).concat(tn(r * 2.52, 0.08, 0.16, 0.14), tn(r * 3, 0.12, 0.18, 0.25)) };
  // motion special/super landed (layered on the hit): warmer shimmer one octave lower than v1, 45 ms late, soft attack
  set[EV.MOTION] = { peak: 0.25, v: tn(r * 2, 0.045, 0.16, 0.35).concat([['sine', r * 2, r * 3, 0.25, 0.08, 0.05, 0.04, 6, 0.01], ['sine', r * 3, r * 4, 0.2, 0.04, 0.06, 0.04, 6, 0.01]]) };
}
for (let i = 0; i < 7; i++) { const id = ['swirl', 'grid', 'constellation', 'mosaic', 'wave', 'howl', 'dot'][i]; addMoves([NOCTURNE, QUADRA, VEKTOR, GILDA, NAMIKO, WAIL, POINTELLE][i], MOVE_STYLE[id]); }
// A11 Gilda (Gemini pass 2, APPROVE WITH CHANGES): ceramic/gold double-clink break, gong-like grab pulses, tile clinks on land and toss,
// combo softer above 3.5 kHz, motion centred on 1.3-1.8 kHz
GILDA[EV.BREAK] = { peak: 0.42, v: [crack(0, 0.12), ['triangle', 520, 500, 0.035, 0.22, 0, 0.002, 0, 0]].concat(clinks(0, 2, 0.2, 0.012), clinks(0.07, 2, 0.17, 0.012), gold(588, 0, 0.1, 0.12), gold(392, 0.07, 0.1, 0.14)) };
// A13: gong pulses back up an octave (392-698 Hz, partials to 3.6 kHz) so the break-free cue carries on phones (A11 had 92% of its energy under 500 Hz)
GILDA[EV.GRAB].v = [crack(0, 0.25), thud(0, 320, 200, 0.06, 0.4), ['sine', 196, 392, 0.42, 0.12, 0, 0.36, 4, 0.01]].concat(gold(392, 0.08, 0.08, 0.36), gold(466, 0.16, 0.1, 0.28), gold(523, 0.24, 0.12, 0.2), gold(587, 0.32, 0.14, 0.14), gold(698, 0.38, 0.14, 0.08), clinks(0.38, 2, 0.05, 0.02));
GILDA[EV.LAND].v = GILDA[EV.LAND].v.concat(clinks(0.012, 2, 0.08, 0.018));
GILDA[EV.TOSS].v = GILDA[EV.TOSS].v.concat(clinks(0.03, 6, 0.05, 0.022));
// A13: the template's gold combo (A10) with the partials above 3.5 kHz 2.5 dB down
GILDA[EV.COMBO] = { peak: 0.32, v: [[784, 0.04, 0.14], [988, 0.08, 0.14], [1176, 0.12, 0.25]].map(([f, t, d]) => GOLD.map((k, i) => ['sine', f * k, f * k, d / (1 + 0.6 * i), 0.16 / (1 + i) * (f * k > 3500 ? 0.6 : 1), t, 0.001, 0, 0])).flat() };
GILDA[EV.MOTION] = { peak: 0.25, v: [['sine', 1568, 1568, 0.35, 0.16, 0.045, 0.02, 0, 0], ['sine', 1318, 1318, 0.3, 0.1, 0.05, 0.02, 0, 0], ['sine', 1760, 1760, 0.25, 0.07, 0.06, 0.02, 0, 0], ['sine', 784, 784, 0.35, 0.08, 0.045, 0.02, 0, 0]] };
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
// A10: renderVoices in slices of BAKE_VOICES voices with a yield between (load-time graph building never blocks a frame)
// A18: gate = the yield between slices (the theme passes themeGate so its graph building also waits out a fight)
async function renderVoicesSliced(oc, dest, v, t0, satDest, gate) {
  const K = AUD_CONFIG.BAKE_VOICES, y = gate || maybeYield;
  for (let i = 0; i < v.length; i += K) { renderVoices(oc, dest, v.slice(i, i + K), t0, satDest); await y(); }
}
// yields the main thread between slices of load-time work
function yieldTask() { return new Promise(r => setTimeout(r, 0)); }
// A16: yield only once this task has used BAKE_BUDGET ms (keeps tasks short with far fewer clamped timer waits)
let YT = 0;
async function maybeYield() { const t = performance.now(); if (t - YT > AUDIO_BUDGET()) { await yieldTask(); YT = performance.now(); } }
function AUDIO_BUDGET() { return AUD_CONFIG.BAKE_BUDGET; }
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
  await renderVoicesSliced(oc, oc.destination, r.v, 0, sat);
  return normalise(await oc.startRendering(), r.peak);
}
// A10: a painter's whole set in ONE offline context (77 contexts were 77 rounds of set-up, render and clean-up work on the main thread).
// Each recipe gets its own time slot with a silent gap, then is copied out and normalised alone, so every buffer matches renderSfx.
async function renderSet(rs, sr) {
  const C = AUD_CONFIG, at = [], len = []; let t = 0;
  for (let i = 0; i < rs.length; i++) { at.push(t); const n = Math.ceil(recipeLen(rs[i]) * sr); len.push(n); t += n + Math.ceil(C.SET_GAP * sr); t = Math.ceil(t / 128) * 128; }
  // slots start on a 128-sample render quantum (mid-quantum slots changed oscillator phase); a voice can still start 1 sample (21 us) apart from renderSfx
  // through float rounding of its start time: magnitude spectra of the 77 approved sounds stay within -28 dB, RMS within 0.003 dB (A10 measurement)
  const oc = new OfflineAudioContext(1, t, sr);
  const sat = oc.createWaveShaper(); sat.curve = satCurve(C.SAT_DRIVE); sat.oversample = '4x'; const sl = oc.createBiquadFilter(); sl.type = 'lowpass'; sl.frequency.value = C.SAT_LP; sat.connect(sl); sl.connect(oc.destination);
  for (let i = 0; i < rs.length; i++) await renderVoicesSliced(oc, oc.destination, rs[i].v, at[i] / sr, rs[i].sat ? sat : null);
  const full = await oc.startRendering(), src = full.getChannelData(0), out = [];
  for (let i = 0; i < rs.length; i++) {
    const b = new AudioBuffer({ length: len[i], numberOfChannels: 1, sampleRate: sr });
    b.getChannelData(0).set(src.subarray(at[i], at[i] + len[i])); out.push(normalise(b, rs[i].peak)); await maybeYield();
  }
  return out;
}
// The theme is rendered loop length + a tail, then the tail is folded onto the start so the loop is seamless (reverb tail included).
// A18: the theme renders only while a menu wants music. Every slice of its bake waits here while a fight runs, so none of its
// work or memory lands in a fight (S1 stage-perf: a theme finishing after the 6 s settle added 18-22 MB inside the timed window).
let gateOpen = null;
async function themeGate() { await maybeYield(); while (!A.wantTheme) await new Promise(r => { gateOpen = r; }); }
async function renderTheme(sr) {
  const C = AUD_CONFIG, beat = 60 / C.THEME_BPM, bar = beat * 3, L = bar * THEME_CHORDS.length, tail = C.THEME_RT60 + 1.5;
  const n = Math.ceil(L * sr), oc = new OfflineAudioContext(2, Math.ceil((L + tail) * sr), sr), M = C.THEME_MIX, R = rng32(1889);
  const lp = oc.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200; lp.connect(oc.destination);
  // generated room impulse (decaying noise, darker as it fades) shared by every layer
  // A10: built in slices (the IR loop and one convolver set were 13 ms and 10 ms main-thread tasks)
  const irN = Math.ceil(C.THEME_RT60 * sr), ir = [new Float32Array(irN), new Float32Array(irN)], K0 = C.BAKE_SLICE >> 2;
  let pw = 0;
  for (let c = 0; c < 2; c++) { const d = ir[c]; let lpS = 0; for (let i0 = 0; i0 < irN; i0 += K0) { const i1 = Math.min(irN, i0 + K0); for (let i = i0; i < i1; i++) { const t = i / sr, k = 0.15 + 0.8 * t / C.THEME_RT60; lpS += (R() * 2 - 1 - lpS) * (1 - k); d[i] = lpS * Math.pow(10, -3 * t / C.THEME_RT60); pw += d[i] * d[i]; } await themeGate(); } }
  // the convolver's own normalisation (Chromium Reverb: 1/rms * -58 dB * 44100/sr), applied once here so the IR can be split
  const irK = Math.pow(10, -58 * 0.05) * (44100 / sr) / Math.max(0.000125, Math.sqrt(pw / (2 * irN)));
  const wet = oc.createGain(); wet.gain.value = C.THEME_WET; wet.connect(lp);
  const bus = oc.createGain(); bus.connect(lp);
  // the IR is split into THEME_IR_PARTS consecutive pieces, each a convolver delayed by its start (convolution is linear: same sum)
  const P = C.THEME_IR_PARTS, seg = Math.ceil(irN / P);
  for (let q = 0; q < P; q++) {
    const a = q * seg, len = Math.min(seg, irN - a), pb = oc.createBuffer(2, len, sr);
    for (let c = 0; c < 2; c++) { const d = pb.getChannelData(c), src = ir[c]; for (let i = 0; i < len; i++) d[i] = src[a + i] * irK; }
    const cv = oc.createConvolver(); cv.normalize = false; cv.buffer = pb; cv.connect(wet);
    if (a > 0) { const dl = oc.createDelay(a / sr + 0.01); dl.delayTime.value = a / sr; bus.connect(dl); dl.connect(cv); } else bus.connect(cv);
    await themeGate();
  }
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
  await renderVoicesSliced(oc, bus, v, 0, null, themeGate);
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
  await renderVoicesSliced(oc, panL, box, 0, null, themeGate);
  // star sparkle every second bar; B section: the swirl counter-line (chord tones up an octave, rising then falling, gentle vibrato)
  const star = [];
  for (let b = 1; b < THEME_CHORDS.length; b += 2) star.push(['sine', mtof(93), mtof(93), 0.9, M.star, b * bar + 2 * beat, 0.002, 5, 0.004], ['sine', mtof(100), mtof(100), 0.6, M.star * 0.5, b * bar + 2 * beat + 0.06, 0.002, 5, 0.004]);
  const ORDER = [1, 2, 3, 3, 2, 1];
  for (let b = THEME_B; b < THEME_CHORDS.length; b++) for (let e = 0; e < 6; e++) { const f = mtof(THEME_CHORDS[b][ORDER[e]] + 12 + (e === 2 || e === 3 ? 12 * (e === 3) : 0)); star.push(['sine', f, f, beat * 0.6, M.counter * (e === 0 ? 1.2 : 1), b * bar + e * beat / 2, 0.01, 6, 0.006]); }
  await renderVoicesSliced(oc, panR, star, 0, null, themeGate);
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
  await themeGate();
  // A18: the offline render stops every THEME_SUSPEND seconds of music and goes on only through the gate
  for (let ts = C.THEME_SUSPEND; ts < oc.length / sr; ts += C.THEME_SUSPEND) oc.suspend(Math.floor(ts * sr / 128) * 128 / sr).then(() => themeGate().then(() => oc.resume()));
  const full = await oc.startRendering(), out = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: sr }), K = C.BAKE_SLICE;
  // copy, fold the tail and normalise in slices so no single main-thread task blocks a frame
  let m = 0;
  for (let c = 0; c < 2; c++) {
    const src = full.getChannelData(c), d = out.getChannelData(c);
    // A17: native block copy (was a per-sample JS loop)
    for (let i0 = 0; i0 < n; i0 += K) { const i1 = Math.min(n, i0 + K); d.set(src.subarray(i0, i1), i0); await themeGate(); }
    for (let i = n; i < src.length; i++) d[i - n] += src[i];
    for (let i0 = 0; i0 < n; i0 += K) { const i1 = Math.min(n, i0 + K); for (let i = i0; i < i1; i++) { const a = Math.abs(d[i]); if (a > m) m = a; } await themeGate(); }
  }
  const k = m > 0 ? C.THEME_PEAK / m : 1;
  for (let c = 0; c < 2; c++) { const d = out.getChannelData(c); for (let i0 = 0; i0 < n; i0 += K) { const i1 = Math.min(n, i0 + K); for (let i = i0; i < i1; i++) d[i] *= k; await maybeYield(); } }
  return out;
}

// ---------- live chain (built once at unlock) ----------
const A = { ctx: null, ready: false, mode: 0, intensity: AUD_CONFIG.INTENSITY, buf: [], theme: null, themeSrc: null, voices: [], vi: 0,
  master: null, sfx: null, music: null, duck: null, lp: null, last: new Int8Array(4), lastMv: new Int8Array(2), lastSt: new Int8Array(2), silent: null, wantTheme: false,
  // A9: previous sim step's crouch / landed / grab flags per fighter (state changes drive the move sounds)
  lastCr: new Int8Array(2), lastLd: new Int8Array(2), lastGr: new Int8Array(2) };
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
  // A12: the keep-alive WAV must hold real samples: a 0-sample WAV with loop = true replayed endlessly (2.8 cores, +115 MB per 10 s on leo's laptop). 100 ms of silence, 8 kHz 8-bit.
  try { const s = new Audio('data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSADAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA=='); s.loop = true; s.volume = 0.01; s.play().catch(() => {}); A.silent = s; } catch (e) { /* no media element: Web Audio only */ }
  A.ctx.resume().catch(() => {});
  buildChain();
  try { A.mode = +(localStorage.getItem('shapeup.sound') || 0) || 0; } catch (e) { A.mode = 0; }
  setMode(A.mode);
  A.bake = bake();
  return A.bake;
}
async function bake() {
  const sr = A.ctx.sampleRate;
  // start in a later task than the tap that called unlock()
  await yieldTask();
  // A17: one offline render at a time again (A16 rendered the theme beside the sets: two render threads starved the main thread on 2-core
  // machines, Q1 trace RunTask 19-32 ms around a 6-9 ms TimerFire). Fight sounds first, so they are ready early; the theme after.
  for (let p = 0; p < PAINTER_IDS.length; p++) {
    const set = AUD_CONFIG.LIVE_SETS.indexOf(PAINTER_IDS[p]) >= 0 ? SETS[PAINTER_IDS[p]] : null; A.buf[p] = [];
    const mv = AUD_CONFIG.MOVE_SETS.indexOf(PAINTER_IDS[p]) >= 0, rs = [], ev = [];
    for (let e = 0; e < EV_N; e++) { const r = e >= EV_MOVES ? (mv && set ? set[e] : null) : (set && set[e]) || UI[e]; A.buf[p][e] = null; if (r) { rs.push(r); ev.push(e); } }
    const bs = await renderSet(rs, sr);
    for (let i = 0; i < ev.length; i++) A.buf[p][ev[i]] = bs[i];
  }
  A.ready = true;
  // A18: no theme bake here; startTheme() begins it from a menu (one offline render at a time: the sets are done)
  if (A.wantTheme) startTheme();
}
let themeP = null;
function bakeTheme() {
  if (!themeP) themeP = renderTheme(A.ctx.sampleRate).then(b => { A.theme = b; if (A.wantTheme) startTheme(); return b; });
  return themeP;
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
  // A17: called before the theme is baked, it starts as soon as the bake finishes it
  if (!A.theme) {
    A.wantTheme = true;
    if (gateOpen) { const r = gateOpen; gateOpen = null; r(); }
    if (A.ready) bakeTheme();
    return;
  }
  if (!A.ready || A.themeSrc) return;
  const s = A.ctx.createBufferSource(); s.buffer = A.theme; s.loop = true; s.connect(A.lp); s.start(A.ctx.currentTime + 0.05); A.themeSrc = s;
}
function stopTheme() { A.wantTheme = false; if (A.themeSrc) { A.themeSrc.stop(A.ctx.currentTime + 0.05); A.themeSrc = null; } }
function panOf(x, camX) { const C = AUD_CONFIG; let p = (x - camX) / C.PAN_SPAN; return p < -C.PAN_MAX ? -C.PAN_MAX : p > C.PAN_MAX ? C.PAN_MAX : p; }
// painter sound-set index, stamped on each sim painter once in attach() so events do no lookup
function painterIndex(a) { return a.p.aud; }

// ---------- game hooks ----------
// attach(g, sim, camRef): chain the sim's onHit. camRef() returns the camera x (view only).
let SIM = null, CAMX = null, MOVES2 = false;
function onHit(g, att, def, mv, dmg, blocked, isProj, start) {
  const p = painterIndex(att), pan = panOf(def.x, CAMX ? CAMX() : def.x);
  if (blocked) play(p, EV.BLOCK, pan);
  else if (mv === SIM.MV.SUPER) play(p, EV.SUPER_HIT, pan);
  else if (mv === SIM.MV.SPECIAL) play(p, EV.SPECIAL_HIT, pan);
  // air hit and toss fall back to the approved light hit while their own sounds are off (CONFIG.MOVE_SETS)
  // A15: A.buf[p] is undefined before the bake reaches painter p (or with sound never unlocked): guard it like play() does
  else if (MOVES2 && mv === SIM.MV.AIR && A.buf[p] && A.buf[p][EV.AIR_HIT]) play(p, EV.AIR_HIT, pan);
  else if (MOVES2 && mv === SIM.MV.THROW && A.buf[p] && A.buf[p][EV.TOSS]) play(p, EV.TOSS, pan);
  else play(p, EV.LIGHT_HIT, pan);
  // A9: accents layered on a landed combo follow-up and on a motion special/super (+15% damage)
  if (MOVES2 && !blocked) {
    if (att.combo) play(p, EV.COMBO, pan);
    if (att.motion && (mv === SIM.MV.SPECIAL || mv === SIM.MV.SUPER)) play(p, EV.MOTION, pan);
  }
  // KO plays from step() on the change to ST.KO: the toss and armour paths call onHit before the damage lands
  if (!MOVES2 && def.hp <= 0) play(p, EV.KO, pan);
}
function attach(g, sim, camRef) {
  SIM = sim; CAMX = camRef || null; MOVES2 = sim.ST.DASH !== undefined && sim.MV.THROW !== undefined;
  A.lastSt[0] = A.lastSt[1] = 0; A.lastMv[0] = A.lastMv[1] = 0; A.lastCr[0] = A.lastCr[1] = 0; A.lastLd[0] = A.lastLd[1] = 0; A.lastGr[0] = A.lastGr[1] = 0;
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
      else if (MOVES2 && a.mv === SIM.MV.AIR) play(p, EV.AIR_START, pan);
      else if (MOVES2 && a.mv === SIM.MV.THROW) play(p, EV.THROW_START, pan);
    }
  }
  if (MOVES2) stepMoves(g);
}
// A9: move sounds from state changes since the last sim step (flags kept in preallocated Int8Arrays)
function stepMoves(g) {
  const ST = SIM.ST, MV = SIM.MV;
  for (let i = 0; i < 2; i++) {
    const a = g.f[i], o = g.f[1 - i], ps = A.lastSt[i], st = a.st, cr = a.crouch ? 1 : 0;
    const p = painterIndex(a), pan = panOf(a.x, CAMX ? CAMX() : a.x);
    if (st === ST.DASH && ps !== ST.DASH) play(p, a.dashDir > 0 ? EV.DASH : EV.BACKDASH, pan);
    if (cr && !A.lastCr[i]) play(p, EV.CROUCH, pan);
    if (a.landed && !A.lastLd[i]) play(p, EV.LAND, pan);
    if (a.grab && !A.lastGr[i]) play(p, EV.GRAB, pan);
    // break: the held fighter escapes (GRABBED -> HITSTUN); tech: both throws were live and both are pushed apart (played once, by side 0)
    if (ps === ST.GRABBED && st === ST.HITSTUN) play(p, EV.BREAK, pan);
    else if (i === 0 && st === ST.HITSTUN && o.st === ST.HITSTUN && A.lastMv[0] === MV.THROW && A.lastMv[1] === MV.THROW && ps === ST.MOVE && A.lastSt[1] === ST.MOVE) play(p, EV.BREAK, pan);
    if (ps === ST.DOWN && st === ST.IDLE) play(p, EV.GETUP, pan);
    if (st === ST.KO && ps !== ST.KO) play(painterIndex(o), EV.KO, pan);
  }
  for (let i = 0; i < 2; i++) { const a = g.f[i]; A.lastSt[i] = a.st; A.lastMv[i] = a.st === ST.MOVE ? a.mv : 0; A.lastCr[i] = a.crouch ? 1 : 0; A.lastLd[i] = a.landed ? 1 : 0; A.lastGr[i] = a.grab ? 1 : 0; }
}
function pause(on) { if (!A.ctx) return; if (on) A.ctx.suspend().catch(() => {}); else A.ctx.resume().catch(() => {}); }
function cycleMode() { setMode((A.mode + 1) % AUD_CONFIG.MODES.length); return AUD_CONFIG.MODES[A.mode]; }

root.ShapeAudio = { CONFIG: AUD_CONFIG, EV, EV_NAMES, PAINTER_IDS, unlock, themeDone: () => themeP, themeHeld: () => !!gateOpen, play, startTheme, stopTheme, setIntensity, attach, step, pause, cycleMode, panOf,
  // read-only test hooks: rendered buffers and the theme (for the audio check)
  get ready() { return A.ready; }, get buffers() { return A.buf; }, get theme() { return A.theme; }, get ctx() { return A.ctx; },
  renderSfx, renderSet, renderTheme, SETS, UI, THEME_CHORDS, THEME_MEL, mtof };
})(typeof window !== 'undefined' ? window : globalThis);
