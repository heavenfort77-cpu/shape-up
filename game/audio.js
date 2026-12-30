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
  // COMFORT: length of the music sample when the volume is changed on the pause screen (s)
  PREVIEW_S: 1.2,
  // F2: the packed sample kit (VSCO 2 CE CC0, MuldjordKit CC BY 4.0), fetched from page load; seconds unlock waits for it before giving up
  KIT_URL: 'audio-kit', KIT_WAIT: 8,
  // HITCH2: open the sound device in the background at page load (muted silence), so the first press does not wait for it (false = old behaviour)
  WAKE_DEVICE: true,
  // opening (leo 2026-12-22, "grand and flourish"): the pre-rendered cue (tools/opening_cue.py) and the narrator's lines, fetched from page load
  OPENING_URL: 'audio-opening', NARRATOR_URL: 'audio-narrator',
  // opening cue level, and the music level under a narrator line (the dip), in gain (0.35: speech 10-13 dB over the music, opening-check)
  OPENING_LEVEL: 0.9, OPENING_DIP: 0.35,
  // the dip lifts this many seconds after a line's last loud sample (above OPENING_WORD_FLOOR), not at the end of its tail
  OPENING_WORD_HOLD: 0.15, OPENING_WORD_FLOOR: 0.05,
  // narrator level, and seconds of fade when skip stops the opening
  NARRATOR_GAIN: 1, OPENING_STOP: 0.03,
  // end scenes (leo 2026-12-22: "winning can use their own music"; defeat "simple chiptune sad", one for all): winner's ending level, dip under a line,
  // the lighter dip under the spoken name (the flourish lands on it), and the second narrator file (ending and game-over lines, kit format)
  // end-scene audio on/off (Gemini pack 6 APPROVE 2026-12-22, leo: merge approved): prepare() also renders the defeat chiptune
  END_SCENES: true,
  ENDING_LEVEL: 1, ENDING_DIP: 0.22, ENDING_NAME_DIP: 0.3, NARRATOR2_URL: 'audio-narrator-ending',
  // ending shape in beats (4/4): base layer only until the winner's bloom; each bloom (winner + 6 rivals, every 2 beats) lifts the layers;
  // NAME on a bar line (spoken in a breath), then the full band and the painter's Masterstroke; the final hit comes ENDING_TAIL beats after NAME, then rings out
  ENDING_BLOOM: 2, ENDING_NAME: 36, ENDING_TAIL: 12, ENDING_RING: 3.5, ENDING_I: [0.15, 0.85],
  // level at the start (rises to full by the name), the beats of held breath (base layer only) right before the name, and the ending's peak
  ENDING_START_GAIN: 0.4, ENDING_BREATH: 1, ENDING_PEAK: 0.89,
  // the name is spoken in the breath; the full band and the Masterstroke hit this many beats after the name's downbeat (name speech 0.7-0.85 s)
  ENDING_HIT: 4,
  // defeat chiptune level; the lead is a soft pulse (duty), the bass a triangle, both through a lowpass (Hz) so it stays sober, not shrill
  DEFEAT_LEVEL: 0.4, DEFEAT_DUTY: 0.25, DEFEAT_LP: 2600,
  // sample rate the kit is decoded at (32 kHz keeps cymbal air and halves memory against 48 kHz stereo)
  KIT_SR: 32000,
  // fight music level into the music bus (before the M-key mode and the super/KO duck)
  FIGHT_LEVEL: 0.48,
  // fixed cut on the fight music where the hit layers sit: [Hz, Q, dB]
  // F2 pass 2 (Gemini): the 2.5 kHz cut eased from -4 to -2 dB
  FIGHT_EQ: [2500, 0.8, -2],
  // F2 pass 2 (Gemini): low-mid cut (Hz, Q, dB at full) on the music bus, scaled by layers 2-3 so cellos and piano left hand stop clouding the hits
  FIGHT_LOWMID: [260, 0.9, -2.5],
  // dip of the fight music under a hit (gain): light hits and blocks, heavy hits (special, super, throw), recovery seconds
  // Gemini F1: ducking every hit "sounds timid"; a small 1.5-3 dB dip on heavy hits only
  FIGHT_DUCK: 1, FIGHT_DUCK_HEAVY: 0.71, FIGHT_DUCK_S: 0.25,
  // low-band dip under every hit, blocks too [shelf Hz, dB, hold s]: only the music below the shelf steps back, the melody stays
  // (FB1 2026-12-23, CI runs 51339684314/51344617332: Wail's blocked air hit sat 1.6 dB over a music onset in the 250 Hz octave; the fight-band sweep
  // over 6 seeds x 7 painters found 5 more, all hits of normal level landing on a music onset 12-19 dB over its median in the hit's own octave)
  FIGHT_LOWDIP: [900, -8, 0.08],
  // seconds of notes scheduled ahead on the audio clock (covers a 250 ms main-thread stall)
  FIGHT_LOOKAHEAD: 0.25,
  // seconds from startFight() to the first downbeat
  FIGHT_START: 0.12,
  // intensity at which layers 0-3 are half in, and the width of each crossfade
  FIGHT_LAYER_AT: [0.1, 0.38, 0.6, 0.82], FIGHT_LAYER_W: 0.12,
  // seconds to fade a layer in or out, the fade after a KO, and the fade when the fight music stops
  FIGHT_LAYER_FADE: 1.2, FIGHT_KO_FADE: 0.9, FIGHT_STOP: 0.3,
  // intensity: at the bell, added by lost health of the weaker fighter (0..1), by the fuller super meter, in the last FIGHT_I_CLOCK_F frames
  FIGHT_I0: 0.45, FIGHT_I_HP: 0.35, FIGHT_I_SUPER: 0.15, FIGHT_I_CLOCK: 0.15, FIGHT_I_CLOCK_F: 900,
  // shouted move names (leo 2026-12-22, Street Fighter style): painters who shout, each added after its Gemini APPROVE (12-22: swirl, constellation, mosaic, dot, grid, howl, wave)
  VOICE_SETS: ['swirl', 'constellation', 'mosaic', 'dot', 'grid', 'howl', 'wave'],
  // shout files per painter: VOICE_URL + '-' + id + .mp3/.json, loaded by preparePainters() for the two fighters only
  VOICE_URL: 'audio-voices',
  // the shouts of the second specials and the level 1 and 3 supers: a second file per painter (the first one is unchanged)
  VOICE_MORE: '-2',
  // shout level (the clips are already levelled to sit between the music and the hits)
  VOICE_GAIN: 1,
  // seconds before the same fighter shouts another special; a super always shouts
  VOICE_COOLDOWN: 2.5,
  // fade in seconds when a new shout cuts the old one, and when the fighter is hit out of the move
  VOICE_CUT: 0.02, VOICE_HIT_CUT: 0.06,
  // dip of the fight music under a shout (gain)
  VOICE_DUCK: 0.71,
  // playback rate of side 2 when both fighters are the same painter
  VOICE_MIRROR: 0.96,
  // sim steps between intensity updates (0.25 s)
  FIGHT_INT_EVERY: 15,
  // menu theme tempo (3/4 night waltz) in beats per minute
  THEME_BPM: 96,
  // menu theme level of each layer: music box, pad, upright bass pluck, waltz pluck, star sparkle, B-section swirl counter-line, brushed percussion
  // A2 (Gemini critic 2026-12-21): bass pluck with 2x/3x harmonics, counter-line and brushes added
  THEME_MIX: { box: 0.22, pad: 0.05, bass: 0.2, pluck: 0.06, star: 0.05, counter: 0.07, brush: 0.035, timp: 0.14 },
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
  DASH: 11, BACKDASH: 12, CROUCH: 13, AIR_START: 14, AIR_HIT: 15, LAND: 16, THROW_START: 17, GRAB: 18, BREAK: 19, TOSS: 20, GETUP: 21, COMBO: 22, MOTION: 23,
  HEAVY_START: 24, HEAVY_HIT: 25, LOW_HIT: 26, SWEEP_START: 27, SWEEP_HIT: 28, SUPER_MARK: 29 };
// F2 (fight-feel B1 moves, sim MV.HEAVY 7, LOW 8, SWEEP 9): heavy wind-up and hit, low poke, sweep swipe and hit-plus-fall
// B4 supers (fight-feel a46fe34): SUPER_MARK = the placement tell when a set-down super puts its marker on the rival (Nocturne, Quadra, Vektor)
const EV_N = 30;
const EV_NAMES = ['lightHit', 'specialTell', 'specialHit', 'block', 'defence', 'superTell', 'superHit', 'ko', 'uiMove', 'uiOk', 'round',
  'dash', 'backDash', 'crouch', 'airStart', 'airHit', 'land', 'throwStart', 'grab', 'break', 'toss', 'getUp', 'combo', 'motion',
  'heavyStart', 'heavyHit', 'lowHit', 'sweepStart', 'sweepHit', 'superMark'];

// UI sounds are code-made recipes: a list of tonal voices, then its target peak. Voice: [wave, f0 Hz, f1 Hz, dur s, gain, delay s, attack s, vib Hz, vib depth]
// Tonal only (no noise bursts): filtered noise read as crackle on phone speakers (Briar Prince, 2026-11-09).
// Every gameplay sound has a 1-4 kHz layer so it carries on laptop speakers.
const BELL = [1, 2.76, 5.4];
function bell(f, t, g, dur) { const out = []; for (let i = 0; i < 3; i++) out.push(['sine', f * BELL[i], f * BELL[i], dur / (1 + i), g / (1 + 1.6 * i), t, 0.002, 0, 0]); return out; }
// Voice field 10 (optional) = 1: the voice goes through the saturator (impact bodies). CRACK = a 4 ms 4->1.5 kHz chirp: the hit transient.
function crack(t, g) { return ['sine', 4000, 1500, 0.004, g, t, 0.0005, 0, 0]; }
// shared UI sounds
const UI = [];
UI[EV.UI_MOVE] = { peak: 0.25, v: [['sine', 1320, 1320, 0.05, 0.3, 0, 0.002, 0, 0], ['sine', 2640, 2640, 0.03, 0.08, 0, 0.002, 0, 0]] };
// confirm: two bells with a small impasto thump under them
UI[EV.UI_OK] = { peak: 0.38, v: bell(880, 0, 0.25, 0.35).concat(bell(1320, 0.08, 0.15, 0.45), [['triangle', 160, 90, 0.07, 0.4, 0, 0.002, 0, 0]]) };
// round start: fast brush-swirl up, then a canvas-drum hit with a bell strike
// A4 (Gemini pass 3: 'polite, bell-forward'): a mid-range thwack on the downbeat, chime tucked 40 ms behind and softer
UI[EV.ROUND] = { peak: 0.55, sat: 1, v: [['sine', 400, 1600, 0.1, 0.2, 0, 0.015, 16, 0.04], ['sine', 800, 3200, 0.1, 0.05, 0, 0.015, 16, 0.04], crack(0.1, 0.6), ['triangle', 1300, 650, 0.035, 0.55, 0.1, 0.0005, 0, 0, 1], ['triangle', 200, 80, 0.2, 0.8, 0.1, 0.001, 0, 0, 1], ['triangle', 400, 160, 0.1, 0.35, 0.1, 0.001, 0, 0, 1]].concat(bell(880, 0.14, 0.13, 0.6), bell(1320, 0.17, 0.07, 0.5)) };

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
  {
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
const A = { ctx: null, ready: false, mode: 0, volMus: 1, volFx: 1, pv: null, intensity: AUD_CONFIG.INTENSITY, buf: [], theme: null, themeSrc: null, voices: [], vi: 0,
  master: null, sfx: null, music: null, duck: null, lp: null, last: new Int8Array(4), tellMv: new Int8Array(2).fill(-1), lastMv: new Int8Array(2), lastSt: new Int8Array(2), silent: null, wantTheme: false,
  // A9: previous sim step's crouch / landed / grab flags per fighter (state changes drive the move sounds)
  lastCr: new Int8Array(2), lastLd: new Int8Array(2), lastGr: new Int8Array(2), lastMk: new Int8Array(2) };
function setMode(m) {
  A.mode = m;
  try { localStorage.setItem('shapeup.sound', String(m)); } catch (e) { /* storage blocked: keep the mode for this visit */ }
  if (!A.ctx) return;
  const name = AUD_CONFIG.MODES[m], t = A.ctx.currentTime;
  A.sfx.gain.setTargetAtTime(name === 'ON' || name === 'FX' ? AUD_CONFIG.SFX * A.volFx : 0, t, 0.02);
  A.music.gain.setTargetAtTime(name === 'ON' || name === 'MUSIC' ? AUD_CONFIG.MUSIC * A.volMus : 0, t, 0.02);
  VO.bus.gain.setTargetAtTime(name === 'ON' || name === 'FX' ? AUD_CONFIG.VOICE_GAIN * A.volFx : 0, t, 0.02);
}
// COMFORT (settings.js): slider positions 0..1, squared so half way sounds about half as loud; 1 = the mix as made.
// ch ('mus' or 'fx') = the slider just moved: if the M key had muted that channel, it comes back
function setVolume(mus, fx, ch) {
  A.volMus = mus * mus; A.volFx = fx * fx;
  const m = muted(), both = AUD_CONFIG.MODES[A.mode] === 'OFF';
  if (ch && m[ch]) setMode(AUD_CONFIG.MODES.indexOf(!both ? 'ON' : ch === 'mus' ? 'MUSIC' : 'FX')); else if (A.ctx) setMode(A.mode);
}
function muted() { const n = AUD_CONFIG.MODES[A.mode]; return { mus: n === 'FX' || n === 'OFF', fx: n === 'MUSIC' || n === 'OFF' }; }
// a short sample of the new level. On the menu the music itself plays on and effects click; on the pause screen the game's sound clock is
// stopped (it must be: the fight music is written on it), so the sample plays on a small second context, made once
function preview(ch) {
  if (!A.ready) return;
  const C = AUD_CONFIG, run = A.ctx.state === 'running';
  if (run) { if (ch === 'fx') play(0, EV.UI_OK, 0); return; }
  if (!A.pv) { const AC = root.AudioContext || root.webkitAudioContext; A.pv = { c: new AC(), s: null }; }
  const c = A.pv.c, theme = ch === 'mus' && A.theme, b = theme || A.buf[0][EV.UI_OK], t = c.currentTime;
  if (!b) return;
  if (c.state !== 'running') c.resume().catch(() => {});
  if (A.pv.s) A.pv.s.stop();
  const s = c.createBufferSource(), g = c.createGain(), v = C.MASTER * (ch === 'mus' ? C.MUSIC * A.volMus : C.SFX * A.volFx);
  s.buffer = b; g.gain.value = v; s.connect(g); g.connect(c.destination); s.start(t, 0);
  if (theme) { g.gain.setValueAtTime(v, t + C.PREVIEW_S * 0.7); g.gain.linearRampToValueAtTime(0, t + C.PREVIEW_S); s.stop(t + C.PREVIEW_S); }
  A.pv.s = s;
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
  buildVoiceBus(c);
  setIntensity(A.intensity, true);
}
function setIntensity(v, now) {
  const C = AUD_CONFIG; A.intensity = v < 0 ? 0 : v > 1 ? 1 : v;
  if (!A.ctx) return;
  const t = A.ctx.currentTime, tc = now ? 0.001 : C.INTENSITY_GLIDE / 3, k = A.intensity * A.intensity * (3 - 2 * A.intensity);
  A.lp.frequency.setTargetAtTime(C.LP_LOW * Math.pow(C.LP_HIGH / C.LP_LOW, k), t, tc);
  A.duck.gain.setTargetAtTime(C.MUS_LOW + (C.MUS_HIGH - C.MUS_LOW) * k, t, tc);
}
// The silent keep-alive sound: one element, made once.
// A12: the keep-alive WAV must hold real samples: a 0-sample WAV with loop = true replayed endlessly (2.8 cores, +115 MB per 10 s on leo's laptop). 100 ms of silence, 8 kHz 8-bit.
function keepAlive() {
  if (!A.silent) { const s = new Audio('data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSADAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA=='); s.loop = true; s.volume = 0.01; A.silent = s; }
  return A.silent;
}
// HITCH2: on a machine that has not played a sound yet, new AudioContext() holds the page 165 to 210 ms while the browser opens the sound device,
// even on an empty page (runs 51452952615, 51457945354). Called at page load: the keep-alive plays muted, which browsers allow before any press, so the
// device is opened in the background. unlock() turns the same element's sound on. If the browser refuses, the first press waits as before
function wakeDevice() {
  if (!AUD_CONFIG.WAKE_DEVICE || A.ctx) return;
  try { const s = keepAlive(); s.muted = true; s.play().catch(() => {}); } catch (e) { /* no media element: nothing to wake */ }
}
// One-time unlock: call inside the first tap / key. Creates the context, starts the iOS keep-alive, bakes every buffer.
// useCtx (test hook): an OfflineAudioContext to capture the live mix (tools/fight-capture.js); no keep-alive then
function unlock(useCtx) {
  if (useCtx && !A.ctx) { A.ctx = useCtx; buildChain(); setMode(0); A.bake = bake(); return A.bake; }
  if (A.ctx) { if (A.ctx.state !== 'running') A.ctx.resume().catch(() => {}); return A.bake; }
  const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return null;
  A.ctx = new AC();
  try { if ('audioSession' in navigator) navigator.audioSession.type = 'playback'; } catch (e) { /* older iOS: silent <audio> below */ }
  try { const s = keepAlive(); s.muted = false; s.play().catch(() => {}); } catch (e) { /* no media element: Web Audio only */ }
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
  // the UI sounds (shared by every painter slot); a painter's fight sounds come from preparePainters() on the loading card
  const ue = [EV.UI_MOVE, EV.UI_OK, EV.ROUND], ub = await renderSet(ue.map(e => UI[e]), sr);
  for (let p = 0; p < PAINTER_IDS.length; p++) { A.buf[p] = new Array(EV_N).fill(null); for (let i = 0; i < ue.length; i++) A.buf[p][ue[i]] = ub[i]; }
  // the sample kit (fetched since page load), then the fight-music instruments; both before sounds count as ready, never in a fight
  await Promise.race([preloadKit(), new Promise(r => setTimeout(r, AUD_CONFIG.KIT_WAIT * 1000))]);
  if (KIT.buf) await bakeFight(sr);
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
let SIM = null, CAMX = null;
// the rising (RISE) and third (BACK) specials sound like the special; a heavy-version special (a.hv, ended on HP or HK) adds the motion accent
// MORE1: the second special of each motion too
function isSpecial(mv) { return SIM.isSpec(mv) && !SIM.isSuper(mv); }
function onHit(g, att, def, mv, dmg, blocked, isProj, start) {
  const p = painterIndex(att), pan = panOf(def.x, CAMX ? CAMX() : def.x), MV = SIM.MV;
  if (blocked) play(p, EV.BLOCK, pan);
  else if (SIM.isSuper(mv)) play(p, EV.SUPER_HIT, pan);
  else if (isSpecial(mv)) play(p, EV.SPECIAL_HIT, pan);
  else if (mv === MV.AIR) play(p, EV.AIR_HIT, pan);
  else if (mv === MV.THROW) play(p, EV.TOSS, pan);
  else if (mv === MV.HEAVY) play(p, EV.HEAVY_HIT, pan);
  else if (mv === MV.LOW) play(p, EV.LOW_HIT, pan);
  else if (mv === MV.SWEEP) play(p, EV.SWEEP_HIT, pan);
  else play(p, EV.LIGHT_HIT, pan);
  // accents layered on a landed combo follow-up and on a heavy-version special (sims before a.hv: the motion special or super)
  if (!blocked) {
    if (att.combo) play(p, EV.COMBO, pan);
    if (att.hv !== undefined ? att.hv && isSpecial(mv) : att.motion && (isSpecial(mv) || SIM.isSuper(mv))) play(p, EV.MOTION, pan);
  }
  // KO plays from stepMoves() on the change to ST.KO: the toss and armour paths call onHit before the damage lands
  // the music dips under every big hit, blocked too (B2 sim: a blocked super sat 0.5 dB over Pointelle's music); light hits dip only where a track sets duck;
  // every hit and block also dips the music's low band (FIGHT_LOWDIP)
  const big = isSpecial(mv) || SIM.isSuper(mv) || mv === MV.THROW || mv === MV.HEAVY || mv === MV.SWEEP;
  if (FM.on) fightDuck(big, big || !blocked);
}
function attach(g, sim, camRef) {
  SIM = sim; CAMX = camRef || null;
  A.lastSt[0] = A.lastSt[1] = 0; A.lastMv[0] = A.lastMv[1] = 0; A.lastCr[0] = A.lastCr[1] = 0; A.lastLd[0] = A.lastLd[1] = 0; A.lastGr[0] = A.lastGr[1] = 0;
  for (const p of sim.PAINTERS) { const i = PAINTER_IDS.indexOf(p.id); p.aud = i < 0 ? 0 : i; }
  resetShouts(); mapShouts();
  const prev = g.onHit;
  g.onHit = prev ? function (a, b, c, d, e, f, h, i) { prev(a, b, c, d, e, f, h, i); onHit(a, b, c, d, e, f, h, i); } : onHit;
}
// ---------- shouted move names: one shout per fighter at a time, on its own bus. Two strips per fighter, so a cut shout can fade while the next one starts.
const VO = { bus: null, strip: [], pan: [], src: [null, null, null, null], cur: [0, 0], cool: new Float64Array(2), done: new Int8Array(2), held: new Int8Array(2), buf: [], slots: ['sp1', 'sp2', 'sp3', 'sup', 'sp4', 'sp5', 'sp6', 'su1', 'su3'], at: new Int8Array(32).fill(-1) };
function buildVoiceBus(c) {
  VO.bus = c.createGain(); VO.bus.gain.value = AUD_CONFIG.VOICE_GAIN; VO.bus.connect(A.master);
  for (let i = 0; i < 4; i++) { const g = c.createGain(), p = c.createStereoPanner(); g.connect(p); p.connect(VO.bus); VO.strip.push(g); VO.pan.push(p); }
}
// a failed load leaves that painter without shouts; nothing else changes
async function loadVoices(id) {
  const p = PAINTER_IDS.indexOf(id), u = AUD_CONFIG.VOICE_URL + '-' + id;
  if (VO.buf[p] || AUD_CONFIG.VOICE_SETS.indexOf(id) < 0) return;
  const get = async f => {
    for (let k = 0; k < 2; k++) try { const [map, ab] = await Promise.all([fetch(f + '.json').then(r => r.json()), fetch(f + '.mp3').then(r => r.arrayBuffer())]); return await decodeKit(map, ab); } catch (e) { KIT.err = String(e); }
    return null;
  };
  const [one, two] = await Promise.all([get(u), get(u + AUD_CONFIG.VOICE_MORE)]);
  if (one || two) VO.buf[p] = VO.slots.map(s => (one && one[id + '_' + s]) || (two && two[id + '_' + s]) || null);
}
function stopShout(i, fade) {
  const k = i * 2 + VO.cur[i], s = VO.src[k]; if (!s) return;
  const t = A.ctx.currentTime, g = VO.strip[k].gain;
  g.cancelScheduledValues(t); g.setValueAtTime(1, t); g.linearRampToValueAtTime(0, t + fade); s.stop(t + fade + 0.01); VO.src[k] = null;
}
// i: fighter side, slot: index in VO.slots (0 special, 1 rising, 2 third, 3 super, 4 to 6 the second specials, 7 and 8 the level 1 and 3 supers)
function shout(i, slot, p, pan, mirror) {
  const set = VO.buf[p], C = AUD_CONFIG, t = A.ctx.currentTime; if (!set || !set[slot]) return;
  if (slot !== 3 && slot < 7 && t < VO.cool[i]) return;
  stopShout(i, C.VOICE_CUT); VO.cur[i] = 1 - VO.cur[i]; VO.cool[i] = t + C.VOICE_COOLDOWN;
  const k = i * 2 + VO.cur[i], g = VO.strip[k].gain, s = A.ctx.createBufferSource();
  if (VO.src[k]) { VO.src[k].stop(t); VO.src[k] = null; }
  g.cancelScheduledValues(t); g.setValueAtTime(1, t); VO.pan[k].pan.setValueAtTime(pan, t);
  s.buffer = set[slot]; s.playbackRate.value = mirror && i === 1 ? C.VOICE_MIRROR : 1; s.connect(VO.strip[k]); s.start(t + C.LEAD); VO.src[k] = s;
  if (FM.on) { const d = FM.fduck.gain; d.cancelScheduledValues(t); d.setTargetAtTime(C.VOICE_DUCK, t, 0.02); d.setTargetAtTime(1, t + s.buffer.duration * 0.7, C.FIGHT_DUCK_S / 3); }
}
function resetShouts() { if (!A.ready) return; for (let i = 0; i < 2; i++) { stopShout(i, AUD_CONFIG.VOICE_CUT); VO.cool[i] = 0; VO.done[i] = 0; } }
// shout slot of each move number, set once per match from the sim (a sim without the new moves leaves them at -1)
function mapShouts() {
  const M = SIM.MV, n = [M.SPECIAL, M.RISE, M.BACK, M.SUPER, M.SPECIAL2, M.RISE2, M.BACK2, M.SUPER1, M.SUPER3];
  VO.at.fill(-1); for (let k = 0; k < n.length; k++) if (n[k] !== undefined) VO.at[n[k]] = k;
}
// once per sim step. The name starts on the move's first frame; a counter (Wail's Scream Counter, Swallowed Echo and Silent Scream) shouts when it catches a strike
function stepShouts(g) {
  if (g.over) { stopShout(0, AUD_CONFIG.VOICE_HIT_CUT); stopShout(1, AUD_CONFIG.VOICE_HIT_CUT); return; }
  const ST = SIM.ST, p0 = painterIndex(g.f[0]), p1 = painterIndex(g.f[1]);
  for (let i = 0; i < 2; i++) {
    const a = g.f[i], p = i ? p1 : p0, slot = a.st === ST.MOVE ? VO.at[a.mv] : -1, counter = slot >= 0 && SIM.specOf(a, a.mv).kind === 'counter';
    if (a.st === ST.MOVE && a.mf === 1 && !counter) {
      if (slot >= 0 && !VO.held[i]) shout(i, slot, p, panOf(a.x, CAMX ? CAMX() : a.x), p0 === p1);
      VO.held[i] = 1;
    } else if (a.st !== ST.MOVE || a.mf !== 1) VO.held[i] = 0;
    const caught = counter && a.hitDone ? 1 : 0;
    if (caught && !VO.done[i]) shout(i, slot, p, panOf(a.x, CAMX ? CAMX() : a.x), p0 === p1);
    VO.done[i] = caught;
    if (a.st === ST.KO) { stopShout(0, AUD_CONFIG.VOICE_HIT_CUT); stopShout(1, AUD_CONFIG.VOICE_HIT_CUT); }
    else if (a.st === ST.HITSTUN || a.st === ST.GRABBED) stopShout(i, AUD_CONFIG.VOICE_HIT_CUT);
  }
}
// step(g): call once per sim step; plays the audible tell at the first frame of a special, super or defence.
function step(g) {
  if (!A.ready || !SIM) return;
  const MV = SIM.MV;
  // KO1: a super freezes on its first frame, so that frame is seen many times: its tell plays on the first sight only
  for (let i = 0; i < 2; i++) {
    const a = g.f[i], first = a.st === SIM.ST.MOVE && a.mf === 1, again = first && A.tellMv[i] === a.mv;
    A.tellMv[i] = first ? a.mv : -1;
    if (first && !again) {
      const p = painterIndex(a), pan = panOf(a.x, CAMX ? CAMX() : a.x);
      // a counter stance (Wail's Scream Counter) is a guard: it sounds like defence, and its catch plays the special hit
      // a step (Whirl Away, Scatter Step) sounds like a dash
      const kind = isSpecial(a.mv) ? SIM.specOf(a, a.mv).kind : '';
      if (kind === 'counter') play(p, EV.DEFENCE, pan);
      else if (kind === 'step') play(p, EV.DASH, pan);
      else if (kind) play(p, EV.SPECIAL_TELL, pan);
      else if (SIM.isSuper(a.mv)) play(p, EV.SUPER_TELL, pan);
      else if (a.mv === MV.DEFENCE) play(p, EV.DEFENCE, pan);
      else if (a.mv === MV.AIR) play(p, EV.AIR_START, pan);
      else if (a.mv === MV.THROW) play(p, EV.THROW_START, pan);
      // heavy and sweep wind-ups (24-frame tells); one chained from a combo has a 10-frame start and no swell
      else if (a.mv === MV.HEAVY && !a.chain) play(p, EV.HEAVY_START, pan);
      else if (a.mv === MV.SWEEP && !a.chain) play(p, EV.SWEEP_START, pan);
    }
  }
  stepMoves(g);
  if (VO.buf.length) stepShouts(g);
  if (FM.on) fightTick(g);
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
    // a grab super (Gilda's Tree of Life) is carried by SUPER_HIT alone, not the normal grab sound
    if (a.grab && !A.lastGr[i] && !SIM.isSuper(a.mv)) play(p, EV.GRAB, pan);
    // the placement tell sounds where the marker lands: on the rival
    if (a.superMark > 0 && !A.lastMk[i]) play(p, EV.SUPER_MARK, panOf(o.x, CAMX ? CAMX() : o.x));
    // break: the held fighter escapes (GRABBED -> HITSTUN); tech: both throws were live and both are pushed apart (played once, by side 0)
    if (ps === ST.GRABBED && st === ST.HITSTUN) play(p, EV.BREAK, pan);
    else if (i === 0 && st === ST.HITSTUN && o.st === ST.HITSTUN && A.lastMv[0] === MV.THROW && A.lastMv[1] === MV.THROW && ps === ST.MOVE && A.lastSt[1] === ST.MOVE) play(p, EV.BREAK, pan);
    if (ps === ST.DOWN && st === ST.IDLE) play(p, EV.GETUP, pan);
    if (st === ST.KO && ps !== ST.KO) play(painterIndex(o), EV.KO, pan);
  }
  for (let i = 0; i < 2; i++) { const a = g.f[i]; A.lastSt[i] = a.st; A.lastMv[i] = a.st === ST.MOVE ? a.mv : 0; A.lastCr[i] = a.crouch ? 1 : 0; A.lastLd[i] = a.landed ? 1 : 0; A.lastGr[i] = a.grab ? 1 : 0; A.lastMk[i] = a.superMark > 0 ? 1 : 0; }
}
function pause(on) { if (!A.ctx) return; if (on) A.ctx.suspend().catch(() => {}); else A.ctx.resume().catch(() => {}); }
// ---------- opening: one pre-rendered cue (stereo MP3) plus four narrator lines (audio-narrator.mp3/.json in the kit format).
// preloadOpening() at page load; startOpening() on the first press (right after unlock()); openingCue(name) on each cue (OP_FRAME, OP_SEVEN,
// OP_TAKE, OP_LAST start a line and dip the music; CUT brings it back to full; others are ignored); skipOpening() on skip.
// The cue plays on the music bus (M-key MUSIC/OFF mute it), the narrator on the effects bus (FX/OFF); the music dips under each line.
const OP = { p: null, buf: null, voice: null, words: {}, src: null, vsrc: null, gain: null, vgain: null, t0: -1 };
const OP_LINES = { OP_FRAME: 'op_frame', OP_SEVEN: 'op_seven', OP_TAKE: 'op_take', OP_LAST: 'op_last' };
function preloadOpening() {
  if (OP.p) return OP.p;
  const C = AUD_CONFIG, dec = ab => new OfflineAudioContext(2, 1, 48000).decodeAudioData(ab);
  OP.p = (async () => {
    for (let k = 0; k < 2 && !OP.buf; k++) { try { OP.buf = await dec(await (await fetch(C.OPENING_URL + '.mp3')).arrayBuffer()); } catch (e) { KIT.err = String(e); } }
    for (let k = 0; k < 2 && !OP.voice; k++) {
      try { const map = await (await fetch(C.NARRATOR_URL + '.json')).json(), ab = await (await fetch(C.NARRATOR_URL + '.mp3')).arrayBuffer(); OP.voice = await decodeKit(map, ab); } catch (e) { KIT.err = String(e); }
    }
    // once at load: where each line's words end, so the music comes back up right after them
    if (OP.voice) for (const key in OP.voice) { const d = OP.voice[key].getChannelData(0); let i = d.length - 1; while (i > 0 && Math.abs(d[i]) < C.OPENING_WORD_FLOOR) i--; OP.words[key] = Math.min(OP.voice[key].duration, i / OP.voice[key].sampleRate + C.OPENING_WORD_HOLD); }
    if (OP.t0 >= 0 && !OP.src && A.ctx) playOpeningFrom(A.ctx.currentTime - OP.t0);
    return !!OP.buf;
  })();
  return OP.p;
}
function playOpeningFrom(off) {
  if (!OP.buf || off >= OP.buf.duration) return;
  const c = A.ctx, s = c.createBufferSource(); s.buffer = OP.buf; s.connect(OP.gain); s.start(c.currentTime + AUD_CONFIG.LEAD, Math.max(0, off)); OP.src = s;
}
// first press: the clock starts here (the opening's MUSIC cue is at 0). A cue still loading starts at the right offset when it arrives.
function startOpening() {
  if (!A.ctx) return false;
  const c = A.ctx, C = AUD_CONFIG;
  if (!OP.gain) { OP.gain = c.createGain(); OP.gain.connect(A.music); OP.vgain = c.createGain(); OP.vgain.gain.value = C.NARRATOR_GAIN; OP.vgain.connect(A.sfx); }
  skipOpening(); OP.gain.gain.cancelScheduledValues(c.currentTime); OP.gain.gain.setValueAtTime(C.OPENING_LEVEL, c.currentTime);
  OP.t0 = c.currentTime; preloadOpening(); playOpeningFrom(0);
  return true;
}
function openingCue(name) {
  if (OP.t0 < 0 || !A.ctx) return;
  const c = A.ctx, C = AUD_CONFIG, t = c.currentTime + C.LEAD, g = OP.gain.gain;
  // CUT: the flourish lands at full level even while the last word still rings
  if (name === 'CUT') { g.cancelScheduledValues(t - 0.03); g.setTargetAtTime(C.OPENING_LEVEL, t - 0.03, 0.01); return; }
  const key = OP_LINES[name], b = key && OP.voice && OP.voice[key]; if (!b) return;
  if (OP.vsrc) OP.vsrc.stop(t);
  OP.vgain.gain.cancelScheduledValues(t); OP.vgain.gain.setValueAtTime(C.NARRATOR_GAIN, t);
  const s = c.createBufferSource(); s.buffer = b; s.connect(OP.vgain); s.start(t); OP.vsrc = s;
  g.cancelScheduledValues(t); g.setTargetAtTime(C.OPENING_LEVEL * C.OPENING_DIP, t - 0.05, 0.04); g.setTargetAtTime(C.OPENING_LEVEL, t + (OP.words[key] || b.duration), 0.15);
}
// skip (or a new start): cue and narrator stop at once with a short fade
function skipOpening() {
  if (!A.ctx || !OP.gain) return;
  const t = A.ctx.currentTime, f = AUD_CONFIG.OPENING_STOP;
  OP.gain.gain.cancelScheduledValues(t); OP.gain.gain.setValueAtTime(OP.gain.gain.value, t); OP.gain.gain.linearRampToValueAtTime(0, t + f);
  OP.vgain.gain.cancelScheduledValues(t); OP.vgain.gain.setValueAtTime(OP.vgain.gain.value, t); OP.vgain.gain.linearRampToValueAtTime(0, t + f);
  if (OP.src) { OP.src.stop(t + f + 0.01); OP.src = null; } if (OP.vsrc) { OP.vsrc.stop(t + f + 0.01); OP.vsrc = null; }
  OP.t0 = -1;
}
// ---------- end scenes. Winner's ending: the winner's own fight track, arranged once offline into one buffer (prepareEnding under a card),
// then played like the opening: startEnding() at ENDING, endingCue(name) for the narrator lines, skipEnding() on skip or leaving.
// Defeat and game over: one code-made chiptune for every fighter, startDefeat(over), skipDefeat(). Both scenes: music bus + narrator on the effects bus.
const EN = { buf: null, id: '', src: null, vsrc: null, gain: null, vgain: null, t0: -1, voice: null, words: {}, vp: null, lose: null, over: null, dsrc: null, name: 0 };
// cue names -> narrator-2 keys (NAME plays n_<winner id>)
const EN_LINES = { E1: 'e_over', E2: 'e_hand', E3: 'e_left', D1: 'd_lose' };
function enBus() {
  if (EN.gain) return; const c = A.ctx;
  EN.gain = c.createGain(); EN.gain.connect(A.music); EN.vgain = c.createGain(); EN.vgain.gain.value = AUD_CONFIG.NARRATOR_GAIN; EN.vgain.connect(A.sfx);
}
function preloadNarrator2() {
  if (EN.vp) return EN.vp;
  const C = AUD_CONFIG;
  EN.vp = (async () => {
    for (let k = 0; k < 2 && !EN.voice; k++) {
      try { const map = await (await fetch(C.NARRATOR2_URL + '.json')).json(), ab = await (await fetch(C.NARRATOR2_URL + '.mp3')).arrayBuffer(); EN.voice = await decodeKit(map, ab); } catch (e) { KIT.err = String(e); }
    }
    if (EN.voice) for (const key in EN.voice) { const d = EN.voice[key].getChannelData(0); let i = d.length - 1; while (i > 0 && Math.abs(d[i]) < C.OPENING_WORD_FLOOR) i--; EN.words[key] = Math.min(EN.voice[key].duration, i / EN.voice[key].sampleRate + C.OPENING_WORD_HOLD); }
    return !!EN.voice;
  })();
  return EN.vp;
}
// arrange the winner's track: layers build bloom by bloom, the Masterstroke on the name, a final hit that rings out. nameBeat on a bar line.
async function prepareEnding(id, nameBeat) {
  const C = AUD_CONFIG, p = PAINTER_IDS.indexOf(id); if (p < 0 || !A.ctx) return false;
  preloadNarrator2();
  if (!FM.tr[p]) await preparePainters([id]);
  const tr = FM.tr[p]; if (!tr) return false;
  const T = tr.score, bs = T.beatS, nb = Math.round((nameBeat || C.ENDING_NAME) / 4) * 4, endB = nb + C.ENDING_TAIL, nameT = nb * bs, endT = endB * bs;
  const sr = A.ctx.sampleRate, len = endT + C.ENDING_RING, oc = new OfflineAudioContext(2, Math.ceil(len * sr), sr);
  const bus = oc.createGain(); bus.gain.value = C.FIGHT_LEVEL;
  const eq = oc.createBiquadFilter(); eq.type = 'peaking'; eq.frequency.value = C.FIGHT_EQ[0]; eq.Q.value = C.FIGHT_EQ[1]; eq.gain.value = C.FIGHT_EQ[2];
  const out = oc.createGain(); bus.connect(eq); eq.connect(out); out.connect(oc.destination);
  out.gain.setValueAtTime(C.ENDING_START_GAIN, 0); out.gain.linearRampToValueAtTime(1, nameT - C.ENDING_BREATH * bs); out.gain.setValueAtTime(1, endT + 0.6); out.gain.linearRampToValueAtTime(0, len);
  // layer gains: intensity steps up at each bloom (1 beat ramp), full at the name
  const lay = [], blooms = []; for (let k = 0; k < 7; k++) blooms.push(C.ENDING_BLOOM + 2 * k);
  for (let l = 0; l < 4; l++) { const g = oc.createGain(); g.connect(bus); lay.push(g); }
  const cur = [0, 0, 0, 0], setI = (I, t, ramp) => { fightLayers(I); for (let l = 0; l < 4; l++) { cur[l] = FM.lv[l]; if (ramp) lay[l].gain.linearRampToValueAtTime(cur[l], t); else lay[l].gain.setValueAtTime(cur[l], t); } };
  setI(C.ENDING_I[0], 0, false);
  blooms.forEach((b, k) => { for (let l = 0; l < 4; l++) lay[l].gain.setValueAtTime(cur[l], b * bs); setI(C.ENDING_I[0] + (C.ENDING_I[1] - C.ENDING_I[0]) * (k + 1) / 7, (b + 1) * bs, true); });
  const hitT = nameT + C.ENDING_HIT * bs; setI(C.ENDING_I[0], (nb - C.ENDING_BREATH) * bs, false); setI(1, hitT, false);
  const strips = {}, strip = key => { if (!strips[key]) { const [l, pan] = key.split('|'), pn = oc.createStereoPanner(); pn.pan.value = +pan; pn.connect(lay[+l]); strips[key] = pn; } return strips[key]; };
  const one = (S, i, t, dest, ring) => {
    const s = oc.createBufferSource(), g = oc.createGain(); s.buffer = S.buf[i]; s.playbackRate.value = S.rate[i]; g.gain.value = S.gain[i]; s.connect(g); g.connect(dest); s.start(t);
    const L = S.len[i]; if (L > 0 && !ring) { const e = t + L * S.beatS; g.gain.setValueAtTime(S.gain[i], e); g.gain.setTargetAtTime(0, e, 0.06); s.stop(e + 0.4); }
  };
  // the score from beat 0 up to the final hit
  // node setup in slices (yields to the page every AUDIO_BUDGET ms), so the card keeps drawing
  for (let loop = 0; loop * T.loopS < endT; loop++) for (let i = 0; i < T.n; i++) { const t = loop * T.loopS + T.beat[i] * bs; if (t >= endT) break; if (t >= 0) one(T, i, t, strip(T.strip[i]), false); if ((i & 31) === 0) await maybeYield(); }
  // the Masterstroke right after the name, at full level whatever the layers
  const rp = tr.rip, rb = oc.createGain(); rb.connect(bus); for (let i = 0; i < rp.n; i++) { const t = hitT + rp.beat[i] * rp.beatS; if (t < endT) one(rp, i, t, rb, false); }
  // the final hit: every note on the score's first downbeat, all layers, left to ring
  const fin = oc.createGain(); fin.connect(bus); for (let i = 0; i < T.n && T.beat[i] < 0.01; i++) one(T, i, endT, fin, true);
  EN.buf = await oc.startRendering(); let pk = 0; for (let ch = 0; ch < 2; ch++) { const d = EN.buf.getChannelData(ch); for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > pk) pk = Math.abs(d[i]); }
  if (pk > C.ENDING_PEAK) normalise(EN.buf, C.ENDING_PEAK); EN.id = id; EN.name = nameT;
  // the ending already started while this was rendering: join at the elapsed offset
  if (EN.t0 >= 0 && !EN.src) playEndingFrom(A.ctx.currentTime - EN.t0);
  return true;
}
function playEndingFrom(off) {
  if (!EN.buf || off >= EN.buf.duration) return;
  const c = A.ctx, s = c.createBufferSource(); s.buffer = EN.buf; s.connect(EN.gain); s.start(c.currentTime + AUD_CONFIG.LEAD, Math.max(0, off)); EN.src = s;
}
// the ending's first frame: the clock starts here; an ending still rendering joins at the right offset when it is done
function startEnding() {
  if (!A.ctx) return false;
  const c = A.ctx; enBus(); skipEnding();
  EN.gain.gain.cancelScheduledValues(c.currentTime); EN.gain.gain.setValueAtTime(AUD_CONFIG.ENDING_LEVEL, c.currentTime);
  EN.t0 = c.currentTime; playEndingFrom(0); return true;
}
// a narrator line over the ending or the game over: E1 E2 E3 D1, NAME (the winner's name, lighter dip). Other names (ENDING, HOLD) are ignored.
function endingCue(name) {
  if (!A.ctx || !EN.gain || !EN.voice) return;
  const C = AUD_CONFIG, key = name === 'NAME' ? 'n_' + EN.id : EN_LINES[name], b = key && EN.voice[key]; if (!b) return;
  const c = A.ctx, t = c.currentTime + C.LEAD, g = EN.gain.gain, lv = EN.dsrc ? C.DEFEAT_LEVEL : C.ENDING_LEVEL;
  if (EN.vsrc) EN.vsrc.stop(t);
  EN.vgain.gain.cancelScheduledValues(t); EN.vgain.gain.setValueAtTime(C.NARRATOR_GAIN, t);
  const s = c.createBufferSource(); s.buffer = b; s.connect(EN.vgain); s.start(t); EN.vsrc = s;
  g.cancelScheduledValues(t); g.setTargetAtTime(lv * (name === 'NAME' ? C.ENDING_NAME_DIP : C.ENDING_DIP), t - 0.05, 0.04); g.setTargetAtTime(lv, t + (EN.words[key] || b.duration), 0.15);
}
function enStop(t, f) {
  EN.gain.gain.cancelScheduledValues(t); EN.gain.gain.setValueAtTime(EN.gain.gain.value, t); EN.gain.gain.linearRampToValueAtTime(0, t + f);
  EN.vgain.gain.cancelScheduledValues(t); EN.vgain.gain.setValueAtTime(EN.vgain.gain.value, t); EN.vgain.gain.linearRampToValueAtTime(0, t + f);
  for (const k of ['src', 'vsrc', 'dsrc']) if (EN[k]) { EN[k].stop(t + f + 0.01); EN[k] = null; }
  EN.t0 = -1;
}
// skip or leave the ending: music and narrator stop at once; the arranged buffer is let go (memory)
function skipEnding() { if (A.ctx && EN.gain) enStop(A.ctx.currentTime, AUD_CONFIG.OPENING_STOP); }
// leaving the ending for the menu: stop, and let the arranged buffer go (memory)
function stopEnding() { skipEnding(); EN.buf = null; EN.id = ''; }
// ---- defeat: a short, sad, sober chiptune, one for all. D minor, slow, few notes, no arpeggio. Lead: F4 E4 D4 (defeat ends on the tonic);
// game over: A4 G4 F4 E4 over a held A (the dominant): it stays open, the frame still waits. Rendered once (renderDefeat) on a loading card.
const DEFEAT_NOTES = {
  lose: { len: 2.4, lead: [[0.0, 65, 0.42], [0.42, 64, 0.42], [0.84, 62, 1.3]], bass: [[0.0, 38, 2.1]] },
  over: { len: 3.8, lead: [[0.0, 69, 0.5], [0.5, 67, 0.5], [1.0, 65, 0.6], [1.6, 64, 1.9]], bass: [[0.0, 46, 1.0], [1.0, 45, 2.5]] } };
async function renderDefeat() {
  if (EN.lose || !A.ctx) return;
  const C = AUD_CONFIG, sr = A.ctx.sampleRate;
  for (const k of ['lose', 'over']) {
    const D = DEFEAT_NOTES[k], oc = new OfflineAudioContext(1, Math.ceil(D.len * sr), sr), lp = oc.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = C.DEFEAT_LP; lp.connect(oc.destination);
    // pulse wave with the given duty, built once per render from its Fourier series
    const N = 24, re = new Float32Array(N), im = new Float32Array(N); for (let h = 1; h < N; h++) im[h] = (2 / (h * Math.PI)) * Math.sin(h * Math.PI * C.DEFEAT_DUTY);
    const pulse = oc.createPeriodicWave(re, im);
    const voice = (t, m, d, wave, g0) => { const o = oc.createOscillator(), g = oc.createGain(); if (wave === 'pulse') o.setPeriodicWave(pulse); else o.type = wave; o.frequency.value = mtof(m);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(g0, t + 0.02); g.gain.setTargetAtTime(g0 * 0.7, t + 0.05, 0.2); g.gain.setTargetAtTime(0, t + d - 0.05, 0.12); o.connect(g); g.connect(lp); o.start(t); o.stop(t + d + 0.6); };
    for (const [t, m, d] of D.lead) voice(t, m, d, 'pulse', 0.22);
    for (const [t, m, d] of D.bass) voice(t, m, d, 'triangle', 0.3);
    EN[k] = normalise(await oc.startRendering(), 0.85); await maybeYield();
  }
}
function startDefeat(over) {
  if (!A.ctx) return false;
  const c = A.ctx, b = over ? EN.over : EN.lose; enBus(); skipEnding(); if (!b) return false;
  EN.gain.gain.cancelScheduledValues(c.currentTime); EN.gain.gain.setValueAtTime(AUD_CONFIG.DEFEAT_LEVEL, c.currentTime);
  const s = c.createBufferSource(); s.buffer = b; s.connect(EN.gain); s.start(c.currentTime + AUD_CONFIG.LEAD); EN.dsrc = s; return true;
}
const skipDefeat = skipEnding;
function cycleMode() { setMode((A.mode + 1) % AUD_CONFIG.MODES.length); return AUD_CONFIG.MODES[A.mode]; }


// ---------- F2 fight music + sampled hits (2026-12-22). leo on F1: "kiddish"; "serious but match the theme of this game"; "no need for vocal".
// Gemini (music director, laptop shape-audio-f1\gemini-direction.md): real recorded instruments with code-made bass and processing,
// noir harmony, a hard 4/4 with 3-against-4 cross-rhythms for the swirl, a Masterstroke string rip; instrumental only.
// Samples: VSCO 2 CE (CC0) strings, piano, timpani, gong; MuldjordKit (CC BY 4.0, Lars Muldjord) drums. See CREDITS.
// ---- sample kit: one MP3 holding every one-shot with gaps (audio-kit.mp3) and its map (audio-kit.json: [key, channels, start, frames]
// at 48 kHz). A one-sample marker click at map.mark finds the decoder's priming offset, which differs between browsers.
const KIT = { buf: null, p: null, err: null, shift: 0, pk: {} };
async function decodeKit(map, ab) {
  const sr = AUD_CONFIG.KIT_SR, k = sr / map.sr, all = await new OfflineAudioContext(2, 1, sr).decodeAudioData(ab), L = all.getChannelData(0), R = all.getChannelData(1);
  const m0 = Math.round(map.mark * k), w = Math.round(0.08 * sr); let best = 0, at = m0;
  for (let i = Math.max(0, m0 - w); i < Math.min(L.length, m0 + w); i++) { const a = Math.abs(L[i]); if (a > best) { best = a; at = i; } }
  const sh = at - m0, out = {}; KIT.shift = sh;
  for (const [key, ch, t, n] of map.s) {
    const i0 = Math.round(t * k) + sh, fr = Math.min(Math.round(n * k), L.length - i0), b = new AudioBuffer({ length: fr, numberOfChannels: ch, sampleRate: sr });
    b.copyToChannel(L.subarray(i0, i0 + fr), 0); if (ch > 1) b.copyToChannel(R.subarray(i0, i0 + fr), 1);
    out[key] = b; await maybeYield();
  }
  return out;
}
// start fetching the kit early (no gesture needed: decoding uses an OfflineAudioContext); unlock() waits for it (capped by KIT_WAIT).
// A core kit that fails twice leaves the menu and UI sounds only: fights are silent (no hit sounds, no music).
function preloadKit(base) {
  if (KIT.p) return KIT.p;
  const u = base || AUD_CONFIG.KIT_URL;
  KIT.p = (async () => {
    for (let k = 0; k < 2; k++) {
      try { const map = await (await fetch(u + '.json')).json(), ab = await (await fetch(u + '.mp3')).arrayBuffer(); KIT.buf = await decodeKit(map, ab); return KIT.buf; }
      catch (e) { KIT.err = String(e); }
    }
    return null;
  })();
  return KIT.p;
}
// a painter's own instruments (audio-kit-<id>): two tries; a failed painter kit leaves that painter core-kit sounds and no fight music
// its two files can be fetched ahead (index.html does it for the painter the select screen opens on), so the VS card only has to decode them
const AHEAD = {};
function getPainterKit(id) {
  const u = AUD_CONFIG.KIT_URL + '-' + id;
  return AHEAD[id] || (AHEAD[id] = Promise.all([fetch(u + '.json').then(r => r.json()), fetch(u + '.mp3').then(r => r.arrayBuffer())]));
}
// quiet: a failed fetch is tried again under the VS card
function fetchAhead(id) { return KIT.pk[id] ? Promise.resolve() : getPainterKit(id).then(() => {}, () => { delete AHEAD[id]; }); }
async function loadPainterKit(id) {
  if (KIT.pk[id]) return KIT.pk[id];
  for (let k = 0; k < 2; k++) {
    try { const [map, ab] = await getPainterKit(id); delete AHEAD[id]; KIT.pk[id] = await decodeKit(map, ab); return KIT.pk[id]; }
    catch (e) { delete AHEAD[id]; KIT.err = String(e); }
  }
  return null;
}
// multisample instruments from kit keys '<inst>_<midi>' (pitched) or '<inst>_<n>' (round robin); built once after the kit loads
const INST = {};
function buildInstruments() {
  for (const n in INST) delete INST[n];
  const add = B => { for (const k in B) { const i = k.lastIndexOf('_'), name = k.slice(0, i), m = +k.slice(i + 1); (INST[name] = INST[name] || []).push([m, B[k]]); } };
  add(KIT.buf); for (const id in KIT.pk) if (KIT.pk[id]) add(KIT.pk[id]);
  for (const n in INST) INST[n].sort((a, b) => a[0] - b[0]);
}
// nearest sample to a midi note -> [buffer, playbackRate]; drums: rr picks the round-robin hit
function pick(name, midi, rr) {
  const L = INST[name]; if (!L) return null;
  if (midi < 0) return [L[rr % L.length][1], 1];
  let best = L[0]; for (const s of L) if (Math.abs(s[0] - midi) < Math.abs(best[0] - midi)) best = s;
  return [best[1], Math.pow(2, (midi - best[0]) / 12)];
}
// ---- Nocturne: "Starry Night Noir". D minor at 144, 32 bars (A, B, A', B'). Lament bass D-C#-C-B-Bb-A, Phrygian bII (Eb),
// tresillo 3-3-2 kick and bass under a hard backbeat, spiccato strings cycling three notes against four (the swirl),
// solo violin melody (the café-town night), percussive upright piano, timpani and gong at the phrase heads.
// chords: [bass midi, voicing midi...]
// Nocturne: Beethoven, Piano Sonata No. 14 "Moonlight" (1801, public domain), own arrangement for the sample kit. Set a half step up in D minor, so
// it stays in tune with Nocturne's hit sounds. 144 BPM, locked. 48 bars:
//   0-15 the first movement: rolling triplets and melody on a concert grand (one bar of Beethoven = two bars here), with a solo cello, over a driving pulse
//  16-27 the storm of the last movement: arpeggios in overlapping fours over the falling bass, two chord blows ending every second bar
//  28-43 the melody again, in octaves, over triplets and storm together; 44-47 the storm on the dominant, back to the start
// first movement, 8 beats each: [bass, bass of the second half, triplet, triplet of the second half]
const ML_T = [[38, 38, [57, 62, 65], [57, 62, 65]], [37, 37, [57, 64, 67], [57, 64, 67]], [38, 38, [57, 62, 65], [57, 62, 65]], [31, 36, [58, 62, 67], [57, 60, 65]],
  [36, 36, [58, 60, 64], [58, 60, 64]], [41, 41, [57, 60, 65], [57, 60, 65]], [41, 41, [56, 60, 65], [56, 60, 65]], [33, 33, [57, 61, 67], [57, 61, 64]]];
// its melody: [beat, midi, length in beats]
const ML_MEL = [[[6, 69, 1.5], [7.5, 69, 0.5]], [[0, 69, 6], [6, 69, 1.5], [7.5, 69, 0.5]], [[0, 69, 7.5]], [[0, 70, 4], [4, 69, 4]], [[0, 67, 4], [4, 72, 4]], [[0, 65, 6], [6, 68, 1.5], [7.5, 68, 0.5]], [[0, 68, 7.5]], [[0, 67, 4], [4, 64, 3.8]]];
// last movement, two bars each: [bass, chord tones as pitch classes]; the last pair is the dominant close
const ML_S = [[38, [2, 5, 9]], [37, [1, 4, 9]], [36, [2, 6, 9]], [34, [2, 7, 10]], [34, [2, 5, 10]], [33, [1, 4, 9]], [33, [2, 5, 9]], [33, [1, 4, 9]]];
// the k-th chord tone counted up from midi lo
function mlTone(pc, lo, k) { let m = lo; for (let n = -1; ; m++) if (pc.indexOf(m % 12) >= 0 && ++n === k) return m; }
function composeNocturne(add) {
  const R = rng32(1801), hum = s => (R() * 2 - 1) * s, vel = v => v * (0.85 + 0.3 * R());
  for (let b = 0; b < 48; b++) {
    const B = b * 4, s16 = s => B + s / 4, T1 = b < 16, T2 = b >= 28 && b < 44, storm = !T1 && !T2, half = b % 2, fill = b % 4 === 3;
    const u = T1 ? b >> 1 : T2 ? (b - 28) >> 1 : 0, tt = ML_T[u], sp = storm ? ML_S[b < 28 ? (b - 16) >> 1 : 6 + ((b - 44) >> 1)] : null, blow = storm && half;
    const bass = storm ? sp[0] : tt[half], tri = storm ? null : tt[2 + half], tb = bass > 39 ? bass - 5 : bass;
    // drums: a fight pulse from the first bar (deep kick on every beat, taiko and timpani 3-3-2 under the piano), backbeat snare; full kit from the storm on
    if (T1) {
      for (const s of [0, 4, 8, 12]) add(s16(s) + hum(0.006), 'KdrumN', -1, s % 8 ? vel(0.72) : 1, 0, 0, 0);
      for (const s of b < 8 ? [8] : [4, 12]) add(s16(s) + hum(0.006), 'SnareN', -1, vel(b < 8 ? 1 : 0.85), 0, 0, 0);
      for (const s of [0, 3, 6, 8, 11, 14]) { add(s16(s) + hum(0.014), 'Tom4', -1, vel(s % 8 ? 0.5 : 0.8), 0, -0.1, 0); if (s === 3 || s === 11 || s === 14) add(s16(s) + hum(0.014), 'timp', tb, vel(0.42), 0, 0.1, 0); }
      for (let s = 2; s < 16; s += 4) add(s16(s) + hum(0.014), 'HihatClosed', -1, vel(b < 8 ? 0.45 : 0.6), b < 8 ? 1 : 0, 0.25, 0);
    } else {
      for (const s of half ? [0, 3, 8, 11] : [0, 6, 8]) add(s16(s) + hum(0.006), 'KdrumN', -1, s ? vel(0.8) : 1, 0, 0, 0);
      for (const s of [4, 12]) if (!(blow && s === 12)) add(s16(s) + hum(0.006), 'SnareN', -1, vel(0.95), 0, 0, 0);
      for (let s = 0; s < 16; s += 2) add(s16(s) + hum(0.014), 'HihatClosed', -1, vel(s % 4 ? 0.36 : 0.6) * (storm ? 0.65 : 1), s % 4 ? 1 : 0, 0.25, 0);
    }
    if (fill && !blow) for (const [s, d, v] of b % 8 === 7 ? [[10, 'Tom1', 0.6], [12, 'Tom1', 0.75], [13, 'Tom4', 0.7], [14, 'Tom4', 0.9], [15, 'Tom4', 1]] : [[12, 'Tom4', 0.6], [14, 'Snare', 0.45], [15, 'Snare', 0.65]]) add(s16(s) + hum(0.012), d, -1, vel(v), 0, 0.1, 0);
    // bass: Beethoven's held octave under an 8th-note pulse from bar 1; his root-and-fifth 8ths in the storm
    add(B, 'gp', bass, 1, 0, -0.1, 3.9); add(B, 'gp', bass + 12, 0.6, 0, -0.1, 3.9);
    for (let s = 0; s < 16; s += 2) {
      const m = storm && s % 4 ? (bass + 7 > 44 ? bass - 5 : bass + 7) : bass, v = s % 8 ? s % 4 ? 0.5 : 0.65 : 1;
      add(s16(s) + hum(0.006), 'grit', m, vel(v * (T1 ? 0.85 : 0.95)), 0, 0, 0.35); add(s16(s) + hum(0.012), 'cbspic', m, vel(v), 0, 0, 0);
      if (T1) add(s16(s) + hum(0.014), 'celspic', bass + 12, vel(v * (0.55 + 0.03 * (b % 8))), 0, -0.2, 0);
    }
    // the rolling triplets: concert grand alone, pedalled; each group leans on its first note, each two bars swell and fall; softer under the full kit
    if (tri) for (let k = 0; k < 6; k++) { const m = tri[k % 3], arc = 1 + 0.16 * Math.sin(Math.PI * (half * 6 + k) / 11); add(B + k * 2 / 3 + (k ? hum(0.024) : hum(0.008)), 'gp', m, vel([0.68, 0.44, 0.52][k % 3]) * arc * (T2 ? 0.78 : 1), 0, 0.12, 2.1); }
    // the melody: the grand in octaves, as written, sung by a solo cello; on the repeat the cello, a violin section an octave up and the horn all carry it
    if (tri) for (const n of ML_MEL[u]) {
      if ((n[0] >= 4) !== !!half) continue; const t = B + n[0] - half * 4, v = n[2] < 1 ? 0.8 : 1;
      add(t, 'gp', n[1], v * (T2 ? 2.5 : 2.3), 0, 0, Math.max(n[2], 1)); add(t, 'gp', n[1] + 12, v * (T2 ? 1.6 : 1.1), 0, 0, Math.max(n[2], 1));
      add(t - 0.05, 'celS', n[1], v * (T2 ? 1.25 : 1), 0, 0.12, n[2]); add(t - 0.05, 'celS', n[1] - 12, v * (T2 ? 0.55 : 0.45), 0, -0.12, n[2]);
      if (T2) { add(t - 0.05, 'strL', n[1] + 12, v, 0, -0.25, n[2]); add(t, 'hrnL', n[1] - 12, 0.45 * v, 1, -0.2, n[2]); }
    }
    // the storm on the grand, as written: groups of four chord tones, every group one tone higher. A dark, soft-edged grand that starts low and grows steeply
    // over two bars into two blows on the full grand. From the third run on the left hand joins an octave lower, then the strings run with it
    if (storm) {
      const p = b < 28 ? (b - 16) >> 1 : 6 + ((b - 44) >> 1);
      for (let s = 0; s < (blow ? 12 : 16); s++) {
        const q = s >> 2, m = mlTone(sp[1], 57, (half ? 4 + q : q) + (s & 3)), x = (half * 16 + s) / 27, sw = 0.34 + 0.86 * x * x, ac = s & 3 ? 0.72 + 0.06 * (s & 3) : 1.15, t = s16(s) + (s & 3 ? hum(0.018) : hum(0.006));
        add(t, 'gpd', m, vel(ac) * sw, 0, 0.12, 0.9); if (m > 69 || p >= 2) add(t, 'gpd', m - 12, vel(0.6 * ac) * sw, 0, -0.12, 0.7);
        if (p >= 4 && half || p >= 6) add(t, 'celspic', m > 76 ? m - 24 : m - 12, vel(0.55 * ac) * sw, 0, -0.2, 0);
        if (!(s & 3)) { add(t, 'vlaspic', m > 76 ? m - 12 : m, 0.85 * sw, 0, 0.3, 0); add(t, 'celspic', m > 76 ? m - 24 : m - 12, sw, 0, -0.2, 0); add(t, 'vlnspic', m, 0.7 * sw, 1, -0.3, 0); }
      }
      // timpani: a pickup into every blow; from the fourth run a roll under the whole climb
      if (half) for (const [s, v] of p >= 3 ? [[4, 0.3], [6, 0.38], [8, 0.46], [9, 0.5], [10, 0.6], [11, 0.75]] : [[10, 0.45], [11, 0.6]]) add(s16(s) + hum(0.01), 'timp', tb, vel(v), 0, 0, 0);
    }
    // two blows ending every run; the even runs answer with a third one on the last 16th
    if (blow) for (const s of (b >> 1) % 2 ? [12, 14, 15] : [12, 14]) {
      const w = s === 12 ? 1.15 : s === 14 ? 1 : 0.7;
      for (let k = 0; k < 4; k++) { const m = mlTone(sp[1], 57, k); add(s16(s), 'gp', m, 0.85 * w, 0, 0.1, 0.45); add(s16(s), 'gp', m + 12, 0.5 * w, 0, 0.1, 0.45); add(s16(s), 'vlaspic', m, w, 0, 0.3, 0); add(s16(s), 'vlnspic', m + 12, 0.8 * w, 1, -0.3, 0); }
      add(s16(s), 'celspic', bass + 12, w, 0, 0.1, 0); add(s16(s), 'gp', bass, w, 0, -0.1, 0.45); add(s16(s), 'timp', tb, 0.9 * w, 0, 0, 0); add(s16(s), 'KdrumN', -1, w, 0, 0, 0);
      if (s === 12) { add(s16(s), 'SnareN', -1, 1, 0, 0, 0); add(s16(s), 'CrashL', -1, 0.6, 2, -0.3, 0.9); }
    }
    // the storm's long line: cello and horn move down with the bass
    if (storm && !half) { add(B, 'hrnL', bass + 24 > 60 ? bass + 12 : bass + 24, 0.5, 1, -0.15, 6.5); add(B - 0.05, 'celS', mlTone(sp[1], 57, 0), 0.6, 0, 0.2, 6.5); }
    // layers 1-3: timpani, cello tremolo, crashes, ride, gong
    add(B, 'timp', tb, 0.85, 1, 0, 0); if (!T1) for (const s of [7, 15]) add(s16(s) + hum(0.004), 'Snare', -1, vel(0.24), 1, 0.05, 0);
    add(B, 'celtrem', bass + 12, T2 ? 0.45 : 0.6, 2, -0.2, 3.6);
    if (b === 0 || b === 8 || b === 16 || b === 28 || b === 36 || b === 44) add(B, 'CrashL', -1, 0.85, 2, -0.3, 0);
    if (T2) for (let s = 0; s < 16; s += 4) add(s16(s), 'RideL', -1, vel(0.5), 2, 0.35, 0);
    add(B, 'celtrem', bass + 19 > 53 ? bass + 7 : bass + 19, T2 ? 0.35 : 0.55, 3, 0.25, 3.6);
    if (b === 16 || b === 28) { add(B, 'China', -1, 0.6, 3, 0.3, 0); add(B, 'gong', -1, 0.45, 3, 0, 0); }
    add(s16(8), 'timp', tb, 0.6, 3, 0, 0);
  }
}
// Masterstroke rip: a timpani and side-drum roll growing under a rising chord on the low grand, then one blow, short, so the melody comes back through
function composeNocRip(add) {
  for (let i = 0; i < 16; i++) { add(i / 8, 'timp', 33, 0.25 + 0.04 * i, 0, 0, 0); add(i / 8 + 0.06, 'Snare', -1, 0.1 + 0.025 * i, 0, 0.05, 0); }
  const pc = [1, 4, 7, 9]; for (let i = 0; i < 8; i++) { const m = mlTone(pc, 45, i); add(i / 4, 'gp', m, 0.6 + 0.07 * i, 0, 0.1, 0.6); add(i / 4, 'celspic', m > 66 ? m - 12 : m, 0.5 + 0.06 * i, 0, 0.2, 0); }
  const t = 2; for (const m of [50, 57, 62, 65]) { add(t, 'gp', m, 1, 0, 0, 1.6); add(t, 'vlaspic', m, 1, 0, 0.2, 0); } add(t, 'gp', 38, 1, 0, 0, 1.6);
  add(t, 'CrashL', -1, 0.9, 0, -0.3, 0); add(t, 'timp', 38, 1, 0, 0, 0); add(t, 'gong', -1, 0.4, 0, 0, 0); add(t, 'KdrumL', -1, 1, 0, 0, 0);
}
const FIGHT = { swirl: { gain: 0.9, duck: 0.78, bpm: 144, beats: 192, compose: composeNocturne, rip: composeNocRip,
  // soft attack in seconds per instrument (F2 pass 2: violin attacks softened 5-15 ms)
  att: { strL: 0.03, hrnL: 0.02, celS: 0.02 },
  // instrument levels (linear) before the layer gains
  mix: { KdrumL: 0.9, KdrumC: 0.9, Snare: 0.55, SnareC: 0.6, HihatClosed: 0.22, HihatOpen: 0.2, RideL: 0.18, CrashL: 0.3, China: 0.22, Tom1: 0.45, Tom4: 0.5, cbspic: 0.5, grit: 0.32, piano: 0.3,
    celspic: 0.32, vlnspic: 0.22, vlaspic: 0.2, timp: 0.6, gp: 0.62, gpd: 0.7, celS: 0.56, strL: 0.26, hrnL: 0.22, KdrumN: 0.8, SnareN: 1.4, celtrem: 0.17, gong: 0.4 } } };
// ---- F2 six-painter tracks (Gemini direction 2026-12-22, f2-six-direction-answer.md). Same engine as Nocturne: add(beat, instrument, midi, velocity,
// layer 0-3, pan, held length in beats). Each painter's own instruments come from its kit file (audio-kit-<id>; Nocturne uses the core kit only).
// Quadra: Mondrian's grid boogie hardened. C minor blues at 152, zero swing (strict straight 8ths on the grid), hard 2 and 4, stop-time blocks.
const QD_BLUES = [0, 0, 0, 0, 5, 5, 0, 0, 8, 7, 0, 7];
function composeQuadra(add) {
  const R = rng32(1872), hum = s => (R() * 2 - 1) * s, C = 36;
  // dominant bars (Ab7, G7#9) get a major third and the sharp 9 / flat 9 bite; minor bars a minor third and the flat 5 in the stabs
  for (let b = 0; b < 24; b++) {
    const B = b * 4, s8 = s => B + s / 2, ch = QD_BLUES[b % 12], dom = ch === 8 || ch === 7, root = C + ch, stop = b >= 12 && b < 16, fill = b % 4 === 3;
    // layer 0: kit (stop-time in bars 13-16: kick + snare on 1 and the and-of-2 only), boogie left hand on piano, pizz walking bass + grit
    if (stop) { add(B, 'KdrumC', -1, 1, 0, 0, 0); add(B, 'SnareC', -1, 0.9, 0, 0, 0); add(s8(3), 'KdrumC', -1, 0.9, 0, 0, 0); add(s8(3), 'SnareC', -1, 1, 0, 0, 0); }
    else {
      for (const s of [0, 3, 4]) add(s8(s) + hum(0.003), 'KdrumC', -1, s ? 0.8 : 1, 0, 0, 0);
      add(s8(2), 'SnareC', -1, 1, 0, 0, 0); add(s8(6), 'SnareC', -1, 1, 0, 0, 0);
      for (let s = 0; s < 8; s++) add(s8(s) + hum(0.003), 'HihatClosed', -1, s % 2 ? 0.35 : 0.6, 0, 0.25, 0);
    }
    // pack-1 review (Gemini): darker and lower boogie, minor third and flat five instead of bright turns, heavier left hand
    const lh = [0, 7, 10, 7, 0, 3, 6, 7];
    if (!stop) for (let s = 0; s < 8; s++) add(s8(s), 'piano', root + lh[s], s % 2 ? 0.7 : 0.95, 0, -0.15, 0);
    const walk = dom ? [0, 6, 7, 10] : [0, 3, 5, 6];
    for (let q = 0; q < 4; q++) { add(B + q, 'cbpizz', root + walk[q], q ? 0.8 : 1, 0, 0, 0); add(B + q, 'grit', root + walk[q], 0.6, 0, 0, 0.45); }
    // layer 1: clave grid clicks (3-2 son clave, straight), open trumpet + trombone unison square stabs on the and-of-2 and on 4 (pack-1 review: the muted trumpet read comic)
    for (const s of [0, 3, 6, 10, 12]) add(B + s / 4, 'claves', -1, 0.8, 1, 0.35, 0);
    const vo = dom ? [4, 10, 15] : [3, 10, 6 + (b % 4 === 1 ? 0 : 8)];
    for (const s of [3, 6]) for (const v of vo) { const m = root + 36 + v - 12 + (v > 12 ? -12 : 0) + 12; add(s8(s), 'trp', m, 0.42, 1, -0.3, 0.4); add(s8(s), 'tbn', m - 12, 0.42, 1, -0.3, 0.4); }
    // layer 2: open trumpet + trombone block melody (a square 2-bar riff on the blue notes), ride 8ths
    const RIFF = [[0, 72, 1], [1, 75, 1], [2, 77, 0.5], [2.5, 78, 0.5], [3, 79, 1]], RIFF2 = [[0, 79, 0.5], [0.5, 77, 0.5], [1, 75, 1], [2, 72, 2]];
    for (const n of (b % 2 ? RIFF2 : RIFF)) { const m = n[1] + (ch === 5 ? 5 : ch === 8 ? 8 : ch === 7 ? 7 : 0) - (ch >= 7 ? 12 : 0); add(B + n[0], 'trp', m, 0.8, 2, 0.1, n[2]); add(B + n[0], 'tbn', m - 12, 0.7, 2, -0.1, n[2]); }
    for (let s = 0; s < 8; s++) add(s8(s), 'RideL', -1, s % 2 ? 0.3 : 0.5, 2, 0.35, 0);
    // layer 3: hammered octave piano blocks on 1 and 3, full brass punches on the and-of-4, crash on 4-bar heads, tom fills
    for (const q of [0, 2]) for (const v of [0, 12, dom ? 16 : 15, 22]) add(B + q, 'piano', root + 24 + v, 0.6, 3, 0.15, 0);
    for (const v of vo) { add(s8(7), 'trp', root + 24 + v, 0.75, 3, 0.2, 0); add(s8(7), 'tbn', root + 12 + v, 0.75, 3, -0.2, 0); }
    if (b % 4 === 0) add(B, 'CrashL', -1, 0.8, 3, -0.3, 0);
    if (fill) for (const [s, t] of [[4, 'Tom1'], [5, 'Tom1'], [6, 'Tom4'], [7, 'Tom4']]) add(s8(s), t, -1, 0.8, 3, t === 'Tom1' ? 0.3 : -0.3, 0);
    if (b % 6 === 5) add(B + 3.5, 'loglo', -1, 0.7, 1, -0.35, 0);
  }
}
// rip: stacked piano block chords climbing in straight 16ths, into a unison brass stab, a snare crack and a choked crash
function composeQuadraRip(add) {
  const st = [36, 39, 41, 42, 43, 46, 48, 51, 53, 54, 55, 58, 60, 63];
  for (let i = 0; i < st.length; i++) for (const v of [0, 7, 12]) add(i / 4, 'piano', st[i] + 12 + v, 0.5 + 0.4 * i / st.length, 0, 0.1, 0);
  const t = st.length / 4; add(t, 'trp', 72, 1, 0, 0.2, 0.5); add(t, 'tbn', 60, 1, 0, -0.2, 0.5); add(t, 'SnareC', -1, 1, 0, 0, 0); add(t, 'KdrumC', -1, 1, 0, 0, 0); add(t, 'CrashL', -1, 1, 0, -0.3, 0.6);
}
// Vektor: Kandinsky's colours as instruments (trumpet yellow, cello blue, horn and trombone red). E octatonic at 150: a 7/8 cello and
// xylophone ostinato cuts across a locked 4/4 backbeat (they meet again every 7 bars). Bass moves on the minor-third axis E, G, A#, C#.
const VK_OCT = [0, 1, 3, 4, 6, 7, 9, 10], VK_AX = [0, 0, 3, 3, 6, 6, 9, 9];
const vkN = (deg, base) => base + 12 * Math.floor(deg / 8) + VK_OCT[((deg % 8) + 8) % 8];
function composeVektor(add) {
  const R = rng32(1866), hum = s => (R() * 2 - 1) * s, E = 40;
  const SEVEN = [0, 3, 1, 4, 2, 5, 7];
  let k7 = 0;
  for (let b = 0; b < 28; b++) {
    const B = b * 4, s8 = s => B + s / 2, ax = VK_AX[b % 8], root = E + ax, fill = b % 4 === 3, sec = b < 14 ? 0 : 1;
    // layer 0: the locked 4/4 (kick 1 and 3 with a push on the and-of-3, snare 2 and 4 always), gritty bass, the 7/8 cello spiccato ostinato
    for (const s of [0, 4, 5]) add(s8(s) + hum(0.003), 'KdrumC', -1, s ? 0.8 : 1, 0, 0, 0);
    add(s8(2), 'SnareC', -1, 1, 0, 0, 0); add(s8(6), 'SnareC', -1, 1, 0, 0, 0);
    for (let s = 0; s < 8; s++) add(s8(s) + hum(0.003), 'HihatClosed', -1, s % 2 ? 0.3 : 0.55, 0, 0.25, 0);
    for (const s of [0, 3, 4, 7]) add(s8(s), 'grit', root - 12 + (s === 7 ? 6 : 0), 0.75, 0, 0, 0.4);
    for (let s = 0; s < 8; s++, k7++) { const d = SEVEN[k7 % 7]; add(s8(s), 'celspic', vkN(d, root + 12), k7 % 7 ? 0.6 : 0.9, 0, -0.3, 0); }
    // layer 1: xylophone shards (3-note triangles: the cello's 7/8 cell up two octaves, every other note), brake drum on the offbeats
    for (let s = 1; s < 8; s += 2) { const d = SEVEN[(k7 + s) % 7] + 2; add(s8(s), 'xyl', vkN(d, root + 36), 0.6, 1, 0.3, 0); }
    for (const s of [1, 5]) add(s8(s), 'brake', -1, 0.55, 1, -0.35, 0);
    if (b % 2 === 0) add(B, 'timp', root < 44 ? root + 12 : root, 0.8, 1, 0, 0);
    // layer 2: the trumpet and horn fanfare, geometric: lines and leaps in the octatonic, 4-bar phrases
    const F = sec ? [[0, 8, 1], [1, 10, 0.5], [1.5, 11, 0.5], [2, 13, 2]] : [[0, 5, 1.5], [1.5, 8, 0.5], [2, 7, 1], [3, 4, 1]];
    if (b % 2 === 0) for (const n of F) { add(B + n[0], 'trp', vkN(n[1], root + 24), 0.8, 2, 0.15, n[2]); add(B + n[0], 'hrnstac', vkN(n[1] - 3, root + 12), 0.7, 2, -0.15, 0); }
    else add(B, 'hrn', vkN(4, root + 12), 0.6, 2, -0.15, 3.5);
    // layer 3: red brass counter-line (trombone), xylophone doubled an octave down, anvil on the 4-bar heads, fills
    for (const s of [0, 3, 6]) add(s8(s), 'tbn', vkN(s === 3 ? 2 : s === 6 ? 5 : 0, root), 0.7, 3, -0.2, 0.4);
    for (let s = 1; s < 8; s += 2) { const d = SEVEN[(k7 + s) % 7] + 2; add(s8(s), 'xyl', vkN(d, root + 24), 0.45, 3, -0.3, 0); }
    if (b % 4 === 0) { add(B, 'anvil', -1, 0.6, 3, 0.3, 0); add(B, 'CrashL', -1, 0.75, 3, -0.3, 0); }
    if (fill) for (const [s, t] of [[4, 'Tom1'], [5, 'Tom1'], [6, 'Tom4'], [7, 'Tom4']]) add(s8(s), t, -1, 0.8, 3, 0, 0);
  }
}
function composeVektorRip(add) {
  for (let i = 0; i < 16; i++) { add(i / 4, 'trp', vkN(i, 64), 0.6 + 0.4 * i / 16, 0, 0.2, 0); add(i / 4, 'xyl', vkN(i, 76), 0.6, 0, -0.2, 0); if (i % 2 === 0) add(i / 4, 'hrnstac', vkN(i, 52), 0.7, 0, 0, 0); }
  add(4, 'timp', 40, 1, 0, 0, 0); add(4, 'brake', -1, 1, 0, 0.3, 0); add(4, 'CrashL', -1, 1, 0, -0.3, 0); add(4, 'KdrumC', -1, 1, 0, 0, 0); add(4, 'anvil', -1, 0.8, 0, 0.3, 0);
}
// Gilda: Vienna 1900 gold. G harmonic minor at 134 (dotted beat), a driving, galloping 6/8, heavy backbeat on the second dotted beat.
// Chromatic mediants Gm - Ebm - B - D7b9, then Gm - Cm - Eb - D7b9. One beat here = one dotted quarter (3 eighths).
const GD_CH = [[43, 0], [39, 0], [47, 1], [38, 2], [43, 0], [36, 0], [39, 1], [38, 2]];
const gdV = (r, q) => q === 2 ? [r + 4, r + 7, r + 10, r + 13] : q === 1 ? [r + 4, r + 7, r + 11] : [r + 3, r + 7, r + 12];
function composeGilda(add) {
  const R = rng32(1907), hum = s => (R() * 2 - 1) * s;
  for (let b = 0; b < 32; b++) {
    const B = b * 2, e = s => B + s / 3, [rt, q] = GD_CH[(b >> 1) % 8], v = gdV(rt, q), sec = b < 16 ? 0 : 1, fill = b % 4 === 3;
    // layer 0: 6/8 kit (kick on 1, gallop on 3 and 6, snare on 4), gritty bass, low organ chords held over the bar
    add(e(0) + hum(0.003), 'KdrumC', -1, 1, 0, 0, 0); add(e(2), 'KdrumC', -1, 0.7, 0, 0, 0); add(e(5), 'KdrumC', -1, 0.75, 0, 0, 0);
    add(e(3), 'SnareC', -1, 1, 0, 0, 0);
    for (let s = 0; s < 6; s++) add(e(s) + hum(0.004), 'HihatClosed', -1, s % 3 === 0 ? 0.6 : 0.3, 0, 0.25, 0);
    for (const s of [0, 2, 3, 5]) add(e(s), 'grit', rt - 12 + (s === 5 ? 7 : 0), s ? 0.65 : 0.85, 0, 0, 0.3);
    if (b % 2 === 0) for (const m of v.slice(0, 3)) add(B, 'organ', m + 12, 0.45, 0, -0.1, 3.8);
    // layer 1: harp filigree (arpeggio up and back in 8ths), horn pulses on the dotted beats
    const arp = [v[0] + 12, v[1] + 12, v[2] + 12, v[0] + 24, v[2] + 12, v[1] + 12];
    for (let s = 0; s < 6; s++) add(e(s) + hum(0.004), 'harp', arp[s], s ? 0.6 : 0.8, 1, 0.3, 0);
    for (const s of [0, 3]) add(e(s), 'hrnstac', v[1] + 12, 0.6, 1, -0.25, 0);
    if (b % 4 === 0) add(B, 'timp', rt < 40 ? rt + 12 : rt, 0.8, 1, 0, 0);
    // layer 2: the soaring theme (solo violin with the horn an octave down), string sustain under it
    const TH = sec ? [[0, 12, 1], [1, 10, 0.67], [1.67, 9, 0.33]] : [[0, 7, 1.67], [1.67, 8, 0.33]];
    for (const n of TH) { const m = rt + 24 + n[1] + (q === 2 ? -5 : 0); add(B + n[0], 'vlnlead', m, 0.85, 2, 0.1, n[2]); if (n[2] >= 1) add(B + n[0], 'hrn', m - 12, 0.55, 2, -0.1, n[2]); }
    if (b % 2 === 0) add(B, 'vlnsus', v[2] + 12, 0.45, 2, 0.25, 3.8);
    // layer 3: full organ high, cello tremolo, sparse gold (anvil on 8-bar heads, the bowed cymbal on 16-bar heads), heavy timpani pair
    if (b % 2 === 0) for (const m of v) add(B, 'organ', m + 24, 0.35, 3, 0.15, 3.8);
    add(B, 'celtrem', rt + 12, 0.6, 3, -0.2, 2);
    if (b % 8 === 0) add(B, 'anvil', -1, 0.45, 3, 0.3, 0);
    if (b % 16 === 0) add(B, 'cymbow', -1, 0.6, 3, -0.3, 0);
    if (fill) { add(e(4), 'timp', rt < 40 ? rt + 12 : rt, 0.9, 3, 0, 0); add(e(5), 'timp', (rt < 40 ? rt + 12 : rt) - 5, 0.9, 3, 0, 0); add(e(5), 'Tom4', -1, 0.8, 3, -0.3, 0); }
  }
}
function composeGildaRip(add) {
  const sc = [55, 57, 58, 60, 62, 63, 66, 67, 69, 70, 72, 74, 75, 78, 79, 81];
  add(0, 'cymswell', -1, 0.7, 0, 0, 0);
  for (let i = 0; i < sc.length; i++) add(i / 8, 'harp', sc[i], 0.6 + 0.3 * i / sc.length, 0, i % 2 ? 0.3 : -0.3, 0);
  const t = 2; for (const m of [55, 58, 62, 67, 70]) add(t, 'organ', m, 0.6, 0, 0, 2);
  add(t, 'hrn', 55, 0.9, 0, -0.2, 1.5); add(t, 'anvil', -1, 0.8, 0, 0.3, 0); add(t, 'gong', -1, 0.6, 0, 0, 0); add(t, 'KdrumC', -1, 1, 0, 0, 0); add(t, 'timp', 43, 1, 0, 0, 0);
}
// Namiko: the great wave. F in-scale (Miyako-bushi F Gb Bb C Db) at 142, taiko floor rhythms locked to a hard snare backbeat.
const NM_SC = [0, 1, 5, 7, 8];
const nmN = (deg, base) => base + 12 * Math.floor(deg / 5) + NM_SC[((deg % 5) + 5) % 5];
const NM_B = [41, 41, 37, 37, 46, 46, 48, 42];
function composeNamiko(add) {
  const R = rng32(1831), hum = s => (R() * 2 - 1) * s;
  const MEL = [[[0, 7, 1.5], [1.5, 6, 0.5], [2, 5, 2]], [[0, 6, 0.5], [0.5, 7, 0.5], [1, 8, 1], [2, 7, 1], [3, 5, 1]], [[0, 5, 1], [1, 3, 1], [2, 4, 1.5], [3.5, 3, 0.5]], [[0, 2, 3], [3, 3, 1]]];
  for (let b = 0; b < 32; b++) {
    const B = b * 4, s16 = s => B + s / 4, bass = NM_B[b % 8], fill = b % 4 === 3, sec = b < 16 ? 0 : 1;
    // layer 0: kit backbeat + taiko floor (bass drum, low tom, low log drum) in a syncopated 3-3-2-3-3-2, gritty bass
    add(s16(0), 'KdrumC', -1, 1, 0, 0, 0); add(s16(10), 'KdrumC', -1, 0.8, 0, 0, 0);
    add(s16(4), 'SnareC', -1, 1, 0, 0, 0); add(s16(12), 'SnareC', -1, 1, 0, 0, 0);
    for (const s of [0, 3, 6, 8, 11, 14]) add(s16(s), s % 8 ? 'Tom4' : 'bassdrum', -1, s % 8 ? 0.6 : 0.8, 0, s % 8 ? -0.2 : 0, 0);
    for (const s of [6, 14]) add(s16(s), 'loglo', -1, 0.7, 0, 0.3, 0);
    for (let s = 0; s < 16; s += 2) add(s16(s) + hum(0.004), 'HihatClosed', -1, s % 4 ? 0.3 : 0.5, 0, 0.25, 0);
    for (const s of [0, 6, 8, 14]) add(s16(s), 'grit', bass - 12, 0.75, 0, 0, 0.3);
    // layer 1: dry koto-style harp octaves (attack hard, 8ths), conga accents
    for (let s = 0; s < 16; s += 2) { const d = [0, 2, 3, 2, 4, 3, 2, 1][s / 2]; const m = nmN(d, bass + 24 - (bass > 44 ? 12 : 0)); add(s16(s), 'harp', m, 0.7, 1, 0.3, 0); if (s % 4 === 0) add(s16(s), 'harp', m + 12, 0.45, 1, 0.3, 0); }
    for (const s of [3, 7, 11, 15]) add(s16(s), s % 8 === 7 ? 'tumba' : 'conga', -1, 0.6, 1, -0.3, 0);
    // layer 2: cutting flute melody (hard-tongued staccato and held notes), string swells surging over 2 bars like a cresting wave
    for (const n of MEL[b % 4]) { const m = nmN(n[1], 65 + (sec ? 12 : 0)); add(B + n[0], n[2] >= 1.5 ? 'fltsus' : 'flt', m, 0.8, 2, 0.1, n[2] >= 1.5 ? n[2] : 0); }
    if (b % 2 === 0) add(B, 'vlnsus', nmN(3, bass + 24 - (bass > 44 ? 12 : 0)), 0.5, 2, -0.2, 7.5);
    // layer 3: cello tremolo waves, pounding tom and log fills, gong on 8-bar heads, the flute doubled an octave up
    add(B, 'celtrem', bass, 0.6, 3, -0.25, 4);
    for (const n of MEL[b % 4]) add(B + n[0], 'flt', nmN(n[1], 77 + (sec ? 12 : 0)), 0.45, 3, 0.2, 0);
    if (b % 8 === 0) add(B, 'gong', -1, 0.5, 3, 0, 0);
    if (fill) for (const [s, t] of [[8, 'loghi'], [10, 'loghi'], [12, 'Tom4'], [13, 'Tom4'], [14, 'bassdrum'], [15, 'Tom4']]) add(s16(s), t, -1, 0.85, 3, 0, 0);
  }
}
function composeNamikoRip(add) {
  add(0, 'cymswell', -1, 0.8, 0, 0, 0); add(0, 'vlnsus', 65, 0.6, 0, -0.2, 2.5); add(0.5, 'vlnsus', 72, 0.6, 0, 0.2, 2); add(1, 'vlnsus', 77, 0.6, 0, 0, 1.5);
  const t = 2.5; add(t, 'bassdrum', -1, 1, 0, 0, 0); add(t, 'gong', -1, 0.8, 0, 0, 0); add(t, 'KdrumC', -1, 1, 0, 0, 0);
  for (let i = 0; i < 12; i++) add(t + i / 8, 'harp', nmN(14 - i, 53), 0.7, 0, i % 2 ? 0.3 : -0.3, 0);
}
// Wail: expressionist dread on a stomping 4/4 at 136, E flat minor. Minor-2nd clusters and tritones; low swells that start mid-bar and
// cross the bar line like the wavy dusk bands. Trombone falls short and gritty, always layered, never a solo slide.
function composeWail(add) {
  const R = rng32(1893), hum = s => (R() * 2 - 1) * s, Eb = 39;
  const RIFF = [0, 0, 6, 7, 0, 3, 6, 1];
  for (let b = 0; b < 24; b++) {
    const B = b * 4, s8 = s => B + s / 2, up = b % 8 >= 4 ? 5 : 0, rt = Eb + up, fill = b % 4 === 3;
    // layer 0: stomp (kick on every beat, snare 2 and 4 with a flam), gritty bass + tuba riff with the tritone, contrabass pizz doubling
    for (let q = 0; q < 4; q++) add(B + q + hum(0.003), 'KdrumC', -1, q % 2 ? 0.85 : 1, 0, 0, 0);
    for (const q of [1, 3]) { add(B + q - 0.03, 'Snare', -1, 0.35, 0, 0.05, 0); add(B + q, 'SnareC', -1, 1, 0, 0, 0); }
    for (let s = 0; s < 8; s++) add(s8(s) + hum(0.004), 'HihatClosed', -1, s % 2 ? 0.25 : 0.45, 0, 0.25, 0);
    for (let s = 0; s < 8; s++) { const m = rt - 12 + RIFF[s]; add(s8(s), 'grit', m, s % 4 ? 0.6 : 0.85, 0, 0, 0.35); if (s % 2 === 0) add(s8(s), 'tuba', m + 12, s ? 0.6 : 0.8, 0, -0.1, 0); }
    // layer 1: snaky bassoon ostinato (chromatic 8ths), low string swells starting on beat 3 and crossing the bar line
    const SN = [12, 13, 12, 11, 12, 18, 17, 13];
    for (let s = 0; s < 8; s++) add(s8(s), 'bsn', rt + SN[s], 0.6, 1, 0.25, 0);
    add(B + 2, 'celtrem', rt + 12, 0.7, 1, -0.25, 3.5);
    // layer 2: agonised unison lead (trombone stabs with bassoon), dissonant cluster tremolo (minor 2nds)
    const LD = b % 2 ? [[0, 15], [1.5, 14], [2, 18], [3, 13]] : [[0, 12], [1, 13], [2, 18], [3.5, 17]];
    for (const n of LD) { add(B + n[0], 'tbn', rt + n[1], 0.85, 2, 0.1, 0); add(B + n[0], 'bsn', rt + n[1], 0.5, 2, -0.1, 0); }
    if (b % 2 === 0) for (const m of [rt + 24, rt + 25, rt + 30]) add(B, 'vlntrem', m, 0.4, 2, 0.3, 7.5);
    // layer 3: short layered falls (trombone over low strings and the bowed cymbal) on the 2-bar heads, timpani, more cymbal shriek
    if (b % 2 === 1) { add(B + 2, 'tbnfall', rt + 12, 0.8, 3, -0.2, 0.9); add(B + 2, 'celspic', rt + 12, 0.8, 3, 0, 0); }
    if (b % 4 === 0) add(B, 'cymbow', -1, 0.55, 3, 0.3, 0);
    for (const q of [0, 2]) add(B + q, 'timp', rt < 40 ? rt + 12 : rt, q ? 0.7 : 0.9, 3, 0, 0);
    if (fill) for (const [s, t] of [[4, 'Tom1'], [5, 'Tom4'], [6, 'Tom4'], [7, 'Tom4']]) add(s8(s), t, -1, 0.85, 3, 0, 0);
  }
}
function composeWailRip(add) {
  add(0, 'cymbow', -1, 0.9, 0, 0, 0);
  for (let i = 0; i < 6; i++) for (const d of [0, 1, 6]) add(i / 3, 'vlntrem', 63 + i * 2 + d, 0.3 + 0.1 * i, 0, 0.2, 0.4);
  const t = 2; add(t, 'tbnfall', 63, 1, 0, -0.2, 1); add(t, 'tbnfall', 51, 1, 0, 0.2, 1); add(t, 'timp', 39, 1, 0, 0, 0); add(t, 'gong', -1, 0.8, 0, 0, 0); add(t, 'KdrumC', -1, 1, 0, 0, 0); add(t, 'celspic', 39, 1, 0, 0, 0);
}
// Pointelle: every note a dot. A minor / Dorian at 148, relentless 4/4 with interlocking 16th hockets, no sustained pads.
// Chords: Am9 - D9 - Fmaj7#11 - E7#5 (the whole-tone point-cloud), then Am9 - G6/9 - Fmaj7#11 - E7#5.
const PT_CH = [[45, [0, 3, 7, 10, 14]], [38, [0, 4, 7, 10, 14]], [41, [0, 4, 7, 11, 18]], [40, [0, 4, 8, 10, 14]], [45, [0, 3, 7, 10, 14]], [43, [0, 4, 7, 9, 14]], [41, [0, 4, 7, 11, 18]], [40, [0, 4, 8, 10, 14]]];
function composePointelle(add) {
  const R = rng32(1884), hum = s => (R() * 2 - 1) * s;
  for (let b = 0; b < 32; b++) {
    const B = b * 4, s16 = s => B + s / 4, [rt, iv] = PT_CH[b % 8], tone = k => rt + iv[k % 5] + 12 * Math.floor(k / 5), fill = b % 4 === 3, sec = b < 16 ? 0 : 1;
    // layer 0: marching breakbeat (kick 1, the and-of-2 and 3; a dry snare on 2 and 4 with rim ghosts), staccato gritty bass, pizz cello + bass pulse
    for (const s of [0, 6, 8]) add(s16(s), 'KdrumC', -1, s ? 0.8 : 1, 0, 0, 0);
    for (const s of [4, 12]) add(s16(s), 'SnareC', -1, 1, 0, 0, 0);
    for (const s of [7, 15]) add(s16(s), 'claves', -1, 0.35, 0, 0.3, 0);
    for (let s = 0; s < 16; s++) add(s16(s) + hum(0.003), 'HihatClosed', -1, s % 4 === 0 ? 0.5 : 0.25, 0, 0.25, 0);
    for (let s = 0; s < 16; s += 2) { add(s16(s), 'grit', rt - 12 + (s % 8 === 6 ? 7 : 0), 0.6, 0, 0, 0.12); if (s % 4 === 0) { add(s16(s), 'celpizz', rt, 0.7, 0, -0.2, 0); add(s16(s), 'cbpizz', rt - 12, 0.7, 0, 0, 0); } }
    // layer 1: interlocking low 16th point-clouds (marimba on the even 16ths, viola pizz on the odd ones, chord tones only; pack-2 review: no bright xylophone)
    for (let s = 0; s < 16; s++) { const k = 5 + ((s * 3 + b) % 7); add(s16(s) + hum(0.003), s % 2 ? 'vlapizz' : 'mar', tone(k), s % 4 === 0 ? 0.6 : 0.4, 1, s % 2 ? 0.35 : -0.35, 0); }
    // layer 2: staccato mosaic melody shared between growling bassoon, low clarinet and cello pizz (each note a different colour dot; pack-2 review: out of the caper register)
    const MEL = sec ? [[0, 9], [3, 8], [6, 7], [8, 9], [10, 11], [14, 10]] : [[0, 7], [2, 8], [6, 9], [8, 8], [11, 7], [14, 6]];
    MEL.forEach((n, i) => { const ins = ['bsn', 'cla', 'celpizz'][i % 3], m = tone(n[1]) - (i % 3 === 1 ? 0 : 12); add(s16(n[0]), ins, m, 0.75, 2, [0.2, -0.2, 0][i % 3], 0); });
    // layer 3: dense stipple over every register, bassoon bite, snare roll in 16ths at the phrase ends, crash chokes
    for (let s = 0; s < 16; s += 1) if (R() < 0.45) add(s16(s), R() < 0.5 ? 'vlapizz' : 'celpizz', tone(3 + Math.floor(R() * 8)), 0.35, 3, R() * 0.8 - 0.4, 0);
    for (const s of [0, 3, 10]) add(s16(s), 'bsn', tone(s === 10 ? 2 : 0), 0.6, 3, -0.15, 0);
    if (fill) for (let s = 8; s < 16; s++) add(s16(s), 'Snare', -1, 0.25 + s * 0.03, 3, 0.05, 0);
    // phrase turnarounds: b2 and b5 stabs (B flat, E flat) in bassoon and cello pizz
    if (fill) for (const [s, m] of [[13, 46], [14, 51], [15, 46]]) { add(s16(s), 'bsn', m, 0.6, 3, -0.15, 0); add(s16(s), 'celpizz', m, 0.6, 3, 0.15, 0); }
    if (b % 4 === 0) add(B, 'CrashL', -1, 0.75, 3, -0.3, 0.25);
  }
}
function composePointelleRip(add) {
  for (let i = 0; i < 24; i++) { const d = i / 8 * (1 - i / 60); const reg = [57, 69, 81, 64, 76][i % 5]; add(d, ['vlnpizz', 'mar', 'cla'][i % 3], reg + (i % 4) * 2, 0.5 + 0.4 * i / 24, 0, [-0.4, 0, 0.4][i % 3], 0); }
  const t = 2.6; for (const m of [57, 64, 69, 72, 76]) { add(t, 'mar', m, 0.9, 0, -0.2, 0); add(t, 'vlnpizz', m + 12, 0.9, 0, 0.2, 0); add(t, 'cla', m, 0.8, 0, 0, 0); }
  add(t, 'SnareC', -1, 1, 0, 0, 0); add(t, 'KdrumC', -1, 1, 0, 0, 0); add(t, 'CrashL', -1, 0.9, 0, 0, 0.3);
}
// gain: each track's level matched to Nocturne's music RMS (-30.7 dBFS on a 40 s mirror fight, measured per track)
FIGHT.grid = { gain: 1.2, bpm: 152, beats: 96, compose: composeQuadra, rip: composeQuadraRip,
  // pack-1 review: kick and snare +2.5 dB, gritty bass +3 dB, clave -3.5 dB
  mix: { KdrumC: 1.2, SnareC: 0.8, HihatClosed: 0.22, RideL: 0.18, CrashL: 0.3, Tom1: 0.45, Tom4: 0.5, piano: 0.28, cbpizz: 0.4, grit: 0.28, claves: 0.17, trp: 0.3, tbn: 0.3, loglo: 0.35 } };
// duck: Vektor's music 1 dB down under light hits (B2 sim: an air hit sat 2.8 dB over it in the 250 Hz octave)
FIGHT.constellation = { gain: 1.55, duck: 0.89, bpm: 150, beats: 112, compose: composeVektor, rip: composeVektorRip,
  mix: { KdrumC: 0.9, SnareC: 0.6, HihatClosed: 0.22, CrashL: 0.3, Tom1: 0.45, Tom4: 0.5, grit: 0.32, celspic: 0.34, xyl: 0.2, brake: 0.25, timp: 0.55, trp: 0.3, hrnstac: 0.3, hrn: 0.25, tbn: 0.3, anvil: 0.25 } };
// duck: Gilda's music 3 dB down under light hits (B2 sim: her quiet harp-scrape light hits sat 1.5 dB over the organ and strings at 500 Hz)
FIGHT.mosaic = { gain: 1.17, duck: 0.71, bpm: 134, beats: 64, compose: composeGilda, rip: composeGildaRip, att: { vlnlead: 0.01, organ: 0.02, vlnsus: 0.04, hrn: 0.02 },
  // pack-1 review: drums and bass forward from bar 1 (snare +3.5 dB, kick and bass +2.5 dB)
  mix: { KdrumC: 1.2, SnareC: 0.9, HihatClosed: 0.2, Tom4: 0.5, grit: 0.4, organ: 0.16, harp: 0.3, hrnstac: 0.28, hrn: 0.24, timp: 0.55, vlnlead: 0.4, vlnsus: 0.2, celtrem: 0.2, anvil: 0.2, cymbow: 0.25, cymswell: 0.3, gong: 0.4 } };
// duck: Namiko's music 1 dB down under light hits (R2 2026-12-22, run 51063964538: a light hit sat 2.9 dB over the music at 500 Hz, gate 3 dB)
FIGHT.wave = { gain: 1.23, duck: 0.89, bpm: 142, beats: 128, compose: composeNamiko, rip: composeNamikoRip, att: { fltsus: 0.02, vlnsus: 0.3 },
  mix: { KdrumC: 0.9, SnareC: 0.6, HihatClosed: 0.2, Tom4: 0.55, bassdrum: 0.6, loglo: 0.4, loghi: 0.4, grit: 0.3, harp: 0.34, conga: 0.3, tumba: 0.3, flt: 0.34, fltsus: 0.3, vlnsus: 0.22, celtrem: 0.2, gong: 0.4, cymswell: 0.3 } };
// fight-band (2026-12-22): a light hit sat 2.3 dB over Wail's music in the 500 Hz octave; tuba, bassoon, cello tremolo and trombone came down 1-2.5 dB
FIGHT.howl = { gain: 1.38, bpm: 136, beats: 96, compose: composeWail, rip: composeWailRip, att: { vlntrem: 0.25, celtrem: 0.3 },
  mix: { KdrumC: 0.9, Snare: 0.5, SnareC: 0.6, HihatClosed: 0.2, Tom1: 0.45, Tom4: 0.5, grit: 0.32, tuba: 0.26, bsn: 0.2, celtrem: 0.21, tbn: 0.25, vlntrem: 0.16, tbnfall: 0.26, celspic: 0.3, cymbow: 0.25, timp: 0.55, gong: 0.4 } };
// duck: music gain under every light hit (Pointelle only, pack-2 review: louder bass and quieter dot hits left the worst hit under the 3 dB gate)
FIGHT.dot = { gain: 1.1, duck: 0.79, bpm: 148, beats: 128, compose: composePointelle, rip: composePointelleRip,
  mix: { KdrumC: 1.27, SnareC: 0.85, Snare: 0.5, HihatClosed: 0.2, claves: 0.22, CrashL: 0.28, grit: 0.4, celpizz: 0.32, cbpizz: 0.4, mar: 0.24, cla: 0.3, vlapizz: 0.22, bsn: 0.28 } };

// F2 pass 2 (Gemini: more snare crack and kick click): high-shelved copies of a kit instrument, rendered once at bake
async function bakeClick(sr, from, to, hz, db) {
  for (const k in KIT.buf) {
    if (k.slice(0, k.lastIndexOf('_')) !== from) continue;
    const b = KIT.buf[k], oc = new OfflineAudioContext(b.numberOfChannels, b.length, sr), s = oc.createBufferSource(), f = oc.createBiquadFilter();
    f.type = 'highshelf'; f.frequency.value = hz; f.gain.value = db; s.buffer = b; s.connect(f); f.connect(oc.destination); s.start(0);
    KIT.buf[to + k.slice(k.lastIndexOf('_'))] = await oc.startRendering(); await maybeYield();
  }
}
// code-made instruments added to the kit at bake: the gritty electric bass (saw + square through a drive and a lowpass), D2
async function bakeGrit(sr) {
  const oc = new OfflineAudioContext(1, Math.ceil(0.6 * sr), sr), f = mtof(38);
  const sh = oc.createWaveShaper(); sh.curve = satCurve(3); sh.oversample = '4x';
  const lp = oc.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.4; lp.frequency.setValueAtTime(1800, 0); lp.frequency.exponentialRampToValueAtTime(420, 0.3);
  const e = oc.createGain(); e.gain.setValueAtTime(0.0001, 0); e.gain.linearRampToValueAtTime(1, 0.004); e.gain.setTargetAtTime(0.5, 0.05, 0.1); e.gain.setTargetAtTime(0.0001, 0.35, 0.06);
  sh.connect(lp); lp.connect(e); e.connect(oc.destination);
  for (const [t, m, g, dt] of [['sawtooth', 1, 0.5, -7], ['sawtooth', 1, 0.5, 7], ['square', 0.5, 0.45, 0]]) { const o = oc.createOscillator(), og = oc.createGain(); o.type = t; o.frequency.value = f * m; o.detune.value = dt; og.gain.value = g; o.connect(og); og.connect(sh); o.start(0); o.stop(0.6); }
  return normalise(await oc.startRendering(), 0.9);
}
// fight-music state; strips (panner -> layer gain) built once at bake; per note: one buffer source and one gain (velocity, length)
const FM = { on: false, ready: false, bus: null, eq: null, lm: null, fduck: null, ldip: null, lay: [], lv: new Float32Array(4), tr: {}, cur: null, strip: {}, keys: {}, want: -1,
  t0: 0, loop: 0, i: 0, k: 0, over: false, ripArm: true, ripAt: -1, ri: 0 };
function compileScore(T, compose, strips) {
  const ev = [], rr = {};
  compose((beat, inst, midi, vel, layer, pan, len) => {
    const r = (rr[inst] = (rr[inst] || 0) + 1), p = pick(inst, midi, r); if (!p) return;
    const key = layer + '|' + pan; if (!(key in strips)) strips[key] = null;
    ev.push([beat, p[0], p[1], vel * (T.mix[inst] || 0.3) * (T.gain || 1), layer, key, len, (T.att && T.att[inst]) || 0]);
  });
  ev.sort((a, b) => a[0] - b[0]);
  const n = ev.length, o = { n, beat: new Float32Array(n), buf: [], rate: new Float32Array(n), gain: new Float32Array(n), layer: new Uint8Array(n), strip: [], len: new Float32Array(n), att: new Float32Array(n), beatS: 60 / T.bpm };
  for (let i = 0; i < n; i++) { const e = ev[i]; o.beat[i] = e[0]; o.buf.push(e[1]); o.rate[i] = e[2]; o.gain[i] = e[3]; o.layer[i] = e[4]; o.strip.push(e[5]); o.len[i] = e[6]; o.att[i] = e[7]; }
  o.loopS = T.beats * o.beatS;
  return o;
}
async function bakeFight(sr) {
  if (!KIT.buf) return;
  KIT.buf.grit_38 = await bakeGrit(sr); await bakeClick(sr, 'KdrumL', 'KdrumC', 3500, 6); await bakeClick(sr, 'Snare', 'SnareC', 2500, 3.5); buildInstruments();
  const c = A.ctx, C = AUD_CONFIG;
  FM.bus = c.createGain(); FM.bus.gain.value = C.FIGHT_LEVEL;
  FM.eq = c.createBiquadFilter(); FM.eq.type = 'peaking'; FM.eq.frequency.value = C.FIGHT_EQ[0]; FM.eq.Q.value = C.FIGHT_EQ[1]; FM.eq.gain.value = C.FIGHT_EQ[2];
  FM.lm = c.createBiquadFilter(); FM.lm.type = 'peaking'; FM.lm.frequency.value = C.FIGHT_LOWMID[0]; FM.lm.Q.value = C.FIGHT_LOWMID[1]; FM.lm.gain.value = 0;
  FM.ldip = c.createBiquadFilter(); FM.ldip.type = 'lowshelf'; FM.ldip.frequency.value = C.FIGHT_LOWDIP[0]; FM.ldip.gain.value = 0;
  FM.fduck = c.createGain(); FM.bus.connect(FM.lm); FM.lm.connect(FM.eq); FM.eq.connect(FM.ldip); FM.ldip.connect(FM.fduck); FM.fduck.connect(A.duck);
    for (let l = 0; l < 4; l++) { const g = c.createGain(); g.gain.value = 0; g.connect(FM.bus); FM.lay.push(g); }
  // the rip plays at full level whatever the layers: its strip keys are routed to the bus directly
  FM.ripBus = c.createGain(); FM.ripBus.connect(FM.bus);
  FM.ready = true;
}
// ---- per-fight preparation: the two fighters' kits, scores and sampled sounds, made on the loading card (the integrator calls
// preparePainters([p1, p2]) there and waits, capped). Other painters are let go, so memory holds the core kit plus two painters at most.
const PREP = {}; let PREPQ = Promise.resolve();
// every painter has its own kit file on top of the core kit (Nocturne's holds the concert grand, solo cello, heavy drums and long horn and string leads)
const OWN_KIT = id => true;
function preparePainters(ids) { PREPQ = PREPQ.then(() => prepare(ids)).catch(e => { KIT.err = String(e); return false; }); return PREPQ; }
async function prepare(ids) {
  // sound unlocked but the core sounds still on their way (a fast player, a slow line): wait for them, or this fight would stay without music
  if (A.bake) await A.bake;
  if (A.ready) {
    for (let p = 0; p < VO.buf.length; p++) if (VO.buf[p] && ids.indexOf(PAINTER_IDS[p]) < 0) VO.buf[p] = null;
    for (const id of ids) if (PAINTER_IDS.indexOf(id) >= 0) await loadVoices(id);
  }
  if (!A.ready || !KIT.buf || !FM.ready) return false;
  const want = ids.filter(id => PAINTER_IDS.indexOf(id) >= 0);
  for (const id in PREP) if (want.indexOf(id) < 0 && !(FM.on && FM.cur === FM.tr[PAINTER_IDS.indexOf(id)])) release(id);
  for (const id of want) if (!PREP[id] && OWN_KIT(id)) await loadPainterKit(id);
  buildInstruments();
  const sr = A.ctx.sampleRate;
  for (const id of want) {
    if (PREP[id]) continue;
    // a painter whose own kit failed gets no fight music, and its sounds render from the core kit's layers alone (its tint layers drop out)
    const p = PAINTER_IDS.indexOf(id), kitOk = !OWN_KIT(id) || !!KIT.pk[id];
    if (kitOk) { const T = FIGHT[id]; FM.tr[p] = { score: compileScore(T, T.compose, FM.keys), rip: compileScore(T, T.rip, FM.keys), duck: T.duck || 0 }; await maybeYield(); }
    for (const e in HIT2[id]) { A.buf[p][EV[e]] = await renderHit2(HIT2[id][e], sr); await maybeYield(); }
    PREP[id] = 1;
  }
  // the defeat chiptune, once, on the first fight's loading card
  if (AUD_CONFIG.END_SCENES && !EN.lose) await renderDefeat();
  for (const key in FM.keys) if (!FM.strip[key]) { const [l, pan] = key.split('|'), pn = A.ctx.createStereoPanner(); pn.pan.value = +pan; pn.connect(FM.lay[+l]); FM.strip[key] = pn; }
  if (FM.want >= 0 && !FM.on && FM.tr[FM.want]) startFight(PAINTER_IDS[FM.want]);
  return true;
}
// let a painter go: its score, its kit and its sampled sounds
function release(id) {
  const p = PAINTER_IDS.indexOf(id);
  FM.tr[p] = null; for (const e in HIT2[id]) A.buf[p][EV[e]] = null;
  delete KIT.pk[id]; delete PREP[id];
}
function fightLayers(I) {
  const at = AUD_CONFIG.FIGHT_LAYER_AT, w = AUD_CONFIG.FIGHT_LAYER_W;
  for (let l = 0; l < 4; l++) { const x = (I - at[l]) / w + 0.5; FM.lv[l] = x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x); }
}
function startFight(id) {
  const p = PAINTER_IDS.indexOf(id);
  if (!A.ctx || !FM.ready) return false;
  // not prepared yet: the music starts when preparePainters() finishes for this painter
  if (!FM.tr[p]) { stopFight(); FM.want = p; return false; }
  stopFight();
  const C = AUD_CONFIG, t = A.ctx.currentTime;
  FM.cur = FM.tr[p]; FM.on = true; FM.t0 = t + C.FIGHT_START; FM.loop = 0; FM.i = 0; FM.k = 0; FM.over = false; FM.ripArm = true; FM.ripAt = -1; FM.ri = 0;
  fightLayers(C.FIGHT_I0);
  for (let l = 0; l < 4; l++) { FM.lay[l].gain.cancelScheduledValues(t); FM.lay[l].gain.setValueAtTime(0, t); FM.lay[l].gain.linearRampToValueAtTime(FM.lv[l], FM.t0 + 0.05); }
  return true;
}
function stopFight() {
  FM.want = -1; resetShouts();
  if (!FM.on) return; FM.on = false;
  const t = A.ctx.currentTime; for (let l = 0; l < 4; l++) { FM.lay[l].gain.cancelScheduledValues(t); FM.lay[l].gain.setTargetAtTime(0, t, AUD_CONFIG.FIGHT_STOP / 3); }
}
function fightIntensity(g) {
  const C = AUD_CONFIG, a = g.f[0], b = g.f[1], hp = (a.hp < b.hp ? a.hp : b.hp) / SIM.CONFIG.HP;
  const s0 = SIM.shareOf(g, 0), s1 = SIM.shareOf(g, 1), sm = (s0 > s1 ? s0 : s1) / SIM.CONFIG.SUPER_SHARE;
  // Masterstroke: arm the rip when the fuller meter is below full, fire it once when it fills
  if (sm < 0.95) FM.ripArm = true; else if (FM.ripArm && !g.over) { FM.ripArm = false; FM.ripAt = 0; }
  let I = C.FIGHT_I0 + C.FIGHT_I_HP * (1 - hp) + C.FIGHT_I_SUPER * (sm > 1 ? 1 : sm);
  if (SIM.CONFIG.ROUND_FRAMES - g.frame < C.FIGHT_I_CLOCK_F) I += C.FIGHT_I_CLOCK;
  if ((a.st === SIM.ST.MOVE && SIM.isSuper(a.mv)) || (b.st === SIM.ST.MOVE && SIM.isSuper(b.mv))) I = 1;
  if (g.over) I = 0;
  return I;
}
// one note: a buffer source into a gain (velocity; a held note gets its release) into its pan strip
function note(tr, i, t, dest) {
  const c = A.ctx, s = c.createBufferSource(), g = c.createGain(), L = tr.len[i];
  s.buffer = tr.buf[i]; s.playbackRate.value = tr.rate[i];
  // F2 pass 2: a soft bow attack (s) for the solo violin
  if (tr.att[i] > 0) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(tr.gain[i], t + tr.att[i]); } else g.gain.value = tr.gain[i];
  s.connect(g); g.connect(dest); s.start(t);
  if (L > 0) { const e = t + L * tr.beatS; g.gain.setValueAtTime(tr.gain[i], e); g.gain.setTargetAtTime(0, e, 0.06); s.stop(e + 0.4); }
}
function fightTick(g) {
  const C = AUD_CONFIG, T = FM.cur, now = A.ctx.currentTime;
  if (++FM.k >= C.FIGHT_INT_EVERY || g.over !== FM.over) {
    FM.k = 0; FM.over = g.over; fightLayers(fightIntensity(g));
    const tc = g.over ? C.FIGHT_KO_FADE / 3 : C.FIGHT_LAYER_FADE / 3;
    for (let l = 0; l < 4; l++) FM.lay[l].gain.setTargetAtTime(FM.lv[l], now, tc);
    FM.lm.gain.setTargetAtTime(C.FIGHT_LOWMID[2] * (FM.lv[2] > FM.lv[3] ? FM.lv[2] : FM.lv[3]), now, tc);
  }
  const tr = T.score, end = now + C.FIGHT_LOOKAHEAD;
  // the rip starts on the next beat after the Masterstroke fills
  if (FM.ripAt === 0) { const b = (now + 0.05 - FM.t0) / tr.beatS; FM.ripAt = FM.t0 + Math.ceil(b) * tr.beatS; FM.ri = 0; }
  if (FM.ripAt > 0) {
    const rp = T.rip;
    for (let guard = 0; guard < 16 && FM.ri < rp.n; guard++) { const t = FM.ripAt + rp.beat[FM.ri] * rp.beatS; if (t > end) break; if (t >= now) note(rp, FM.ri, t, FM.ripBus); FM.ri++; }
    if (FM.ri >= rp.n) FM.ripAt = -1;
  }
  for (let guard = 0; guard < 96; guard++) {
    const t = FM.t0 + FM.loop * tr.loopS + tr.beat[FM.i] * tr.beatS;
    if (t > end) break;
    if (t >= now && FM.lv[tr.layer[FM.i]] > 0.01) note(tr, FM.i, t, FM.strip[tr.strip[FM.i]]);
    if (++FM.i >= tr.n) { FM.i = 0; FM.loop++; }
  }
}
function fightDuck(heavy, whole) {
  const C = AUD_CONFIG, t = A.ctx.currentTime, g = FM.fduck.gain, l = FM.ldip.gain, D = C.FIGHT_LOWDIP;
  l.cancelScheduledValues(t); l.setTargetAtTime(D[1], t, 0.004); l.setTargetAtTime(0, t + D[2], C.FIGHT_DUCK_S / 3);
  if (!whole) return;
  g.cancelScheduledValues(t); g.setTargetAtTime(heavy ? C.FIGHT_DUCK_HEAVY : FM.cur.duck || C.FIGHT_DUCK, t, 0.005); g.setTargetAtTime(1, t + 0.05, C.FIGHT_DUCK_S / 3);
}
// ---- F2 sampled hits and move sounds: one buffer per event, rendered once at bake.
// s: kit layers [instrument, midi or -1, gain, delay s, lowpass Hz, highpass Hz, round robin, fade-in s, rate x, cut s] (trailing fields optional)
// n: noise layers [delay s, length s, band from Hz, band to Hz, Q, gain, attack s]: dry air whooshes, cloth and brush (one shared noise buffer)
// fade: end fade in s. Nocturne v2 pass 2 (Gemini pass 1): no code tones left; bow-bite / canvas-slap on light and air, a 3-note string
// swirl-whip on the special and super tells, wood-on-string and a circular brush sweep on block. Serious, painterly, instrumental only.
const WHIP = (m, d, g) => [['vlnspic', m, g, d, 0, 0, 0, 0, 0, 0.1], ['vlnspic', m + 3, g, d + 0.02, 0, 0, 0, 0, 0, 0.1], ['vlnspic', m + 7, g * 1.1, d + 0.04, 0, 0, 0, 0, 0, 0.14]];
const HIT2 = { swirl: {
  // light: kick and snare crack, closed-hat tick, a 30 ms bow-bite and a canvas slap on top (the 1-4 kHz layer)
  LIGHT_HIT: { max: 0.35, peak: 0.62, s: [['KdrumL', -1, 0.4, 0, 3000, 0], ['Snare', -1, 1, 0, 0, 450], ['HihatClosed', -1, 0.4, 0, 0, 0], ['vlnspic', 86, 0.35, 0, 0, 1500, 0, 0, 0, 0.03]], n: [[0, 0.03, 2600, 1800, 1, 0.5, 0.001]] },
  // special: kick, low tom and a D timpani under a snare crack, cellos and basses digging in on D (thick paint landing)
  SPECIAL_HIT: { max: 0.9, peak: 0.86, s: [['KdrumL', -1, 1, 0, 0, 0], ['Tom4', -1, 0.8, 0, 0, 0], ['timp', 38, 0.8, 0, 0, 0], ['Snare', -1, 0.55, 0, 0, 300], ['celspic', 50, 0.45, 0, 0, 0], ['cbspic', 38, 0.55, 0, 0, 0], ['China', -1, 0.22, 0.01, 7000, 0]] },
  // super: sharper crack (snare, high-passed china, closed hat), orchestral bass drum, two timpani, low strings; 1.2 s tail
  // super hit and KO normalised to 0.88 (was 0.9: over the 0.89 clip ceiling the audio check holds every buffer to)
  SUPER_HIT: { max: 1.2, fade: 0.35, peak: 0.88, s: [['bassdrum', -1, 1, 0, 0, 0], ['KdrumL', -1, 0.9, 0, 0, 0], ['timp', 38, 1, 0, 0, 0], ['timp', 34, 0.7, 0.14, 0, 0], ['gong', -1, 0.3, 0, 0, 0], ['CrashL', -1, 0.45, 0, 0, 0], ['China', -1, 0.45, 0, 0, 1500], ['Snare', -1, 0.9, 0, 0, 300], ['HihatClosed', -1, 0.4, 0, 0, 0], ['celspic', 50, 0.5, 0, 0, 0], ['cbspic', 38, 0.6, 0, 0, 0], ['vlaspic', 62, 0.3, 0, 0, 0]] },
  // block: bright 2-4 kHz clack, wood-on-string (a struck cello note cut short), a circular brush sweep up and back
  BLOCK: { max: 0.25, peak: 0.6, s: [['Snare', -1, 0.8, 0, 0, 1800], ['HihatClosed', -1, 0.8, 0, 0, 0], ['Tom1', -1, 0.35, 0, 1800, 0], ['celspic', 62, 0.4, 0, 0, 400, 0, 0, 0, 0.05]], n: [[0.02, 0.08, 1500, 3500, 1.2, 0.45, 0.03], [0.1, 0.1, 3500, 1500, 1.2, 0.35, 0.02]] },
  // KO: deeper, a 2.5 s gong (one at pitch, one a fifth down), bass drum, timpani falling a fourth, low piano and basses on D
  KO: { max: 2.5, fade: 0.6, peak: 0.88, pre: 0.06, s: [['bassdrum', -1, 1, 0, 0, 0], ['timp', 38, 1, 0, 0, 0], ['timp', 34, 0.85, 0.28, 0, 0], ['gong', -1, 0.8, 0, 0, 0], ['gong', -1, 0.6, 0, 0, 0, 0, 0, 0.67], ['China', -1, 0.4, 0, 0, 0], ['CrashL', -1, 0.4, 0, 0, 0], ['piano', 38, 0.6, 0, 0, 0], ['piano', 26, 0.7, 0, 0, 0], ['cbspic', 38, 0.6, 0, 0, 0]] },
  // air hit: the light hit with more snare and a tom (a strike from above), bow-bite and slap a step lower
  AIR_HIT: { max: 0.4, peak: 0.66, s: [['KdrumL', -1, 0.7, 0, 4500, 0], ['Snare', -1, 1, 0, 0, 250], ['Tom1', -1, 0.5, 0, 0, 0], ['HihatClosed', -1, 0.3, 0, 0, 0], ['vlnspic', 81, 0.35, 0, 0, 1200, 0, 0, 0, 0.035]], n: [[0, 0.035, 2200, 1500, 1, 0.5, 0.001]] },
  // toss: a knockdown slam on the floor boards plus a 600 Hz-1.5 kHz wooden knock, under the super
  TOSS: { max: 0.9, peak: 0.8, s: [['bassdrum', -1, 0.9, 0, 0, 0], ['KdrumL', -1, 0.9, 0, 0, 0], ['Tom4', -1, 0.8, 0.01, 0, 0], ['Snare', -1, 0.6, 0.01, 0, 400], ['Tom1', -1, 0.8, 0.01, 1500, 600], ['Snare', -1, 0.45, 0.01, 1500, 600]] },
  // levels (A-weighted energy, pass 2 render): tells about 6 dB under their hit, accents about 6 dB under the light hit, grab about the light hit
  // tells: the 3-note swirl-whip (D F A) over a cello tremolo swell and a rising air sweep; the super adds a cymbal swell and timpani
  SPECIAL_TELL: { max: 0.5, fade: 0.08, peak: 0.15, s: WHIP(74, 0, 0.6).concat([['celtrem', 50, 0.5, 0, 1600, 0, 0, 0.3]]), n: [[0, 0.4, 600, 2500, 0.9, 0.35, 0.3]] },
  SUPER_TELL: { max: 0.7, fade: 0.1, peak: 0.26, s: WHIP(62, 0, 0.6).concat(WHIP(74, 0.06, 0.6), [['celtrem', 38, 0.7, 0, 1600, 0, 0, 0.5], ['CrashL', -1, 0.45, 0, 6000, 0, 0, 0.5], ['timp', 38, 0.5, 0, 0, 0]]), n: [[0, 0.6, 400, 2500, 0.9, 0.4, 0.5]] },
  // defence: wood on string (struck cello, cut short), a muted tom and a short brush
  DEFENCE: { max: 0.25, peak: 0.35, s: [['celspic', 62, 0.6, 0, 0, 300, 0, 0, 0, 0.05], ['Tom1', -1, 0.3, 0, 3000, 0]], n: [[0, 0.12, 2000, 3500, 1.2, 0.2, 0.02]] },
  // moves: dry air whooshes and cloth (filtered noise), no tones
  DASH: { max: 0.25, peak: 0.17, s: [], n: [[0, 0.2, 500, 1800, 0.8, 1, 0.08]] },
  BACKDASH: { max: 0.25, peak: 0.15, s: [], n: [[0, 0.2, 1800, 500, 0.8, 1, 0.06]] },
  CROUCH: { max: 0.08, peak: 0.1, s: [], n: [[0, 0.06, 900, 600, 0.7, 1, 0.01]] },
  AIR_START: { max: 0.25, peak: 0.24, s: [['vlnspic', 81, 0.15, 0.12, 0, 1200, 0, 0, 0, 0.05]], n: [[0, 0.18, 400, 2200, 0.8, 1, 0.12]] },
  LAND: { max: 0.3, peak: 0.26, s: [['KdrumL', -1, 0.6, 0, 1500, 0], ['Tom4', -1, 0.3, 0, 0, 0]], n: [[0, 0.08, 700, 400, 0.8, 0.5, 0.005]] },
  THROW_START: { max: 0.15, peak: 0.22, s: [['Snare', -1, 0.2, 0.07, 0, 2000, 0, 0, 0, 0.04]], n: [[0, 0.1, 1500, 700, 0.8, 1, 0.04]] },
  // grab: a clasp, then a cello swell and the strings climbing for the 0.4 s warning (ends by 0.46 s, before the toss or the break)
  GRAB: { max: 0.46, fade: 0.04, peak: 0.28, s: [['Snare', -1, 0.5, 0, 0, 800, 0, 0, 0, 0.06], ['Tom1', -1, 0.4, 0, 0, 0, 0, 0, 0, 0.08], ['celtrem', 50, 0.8, 0, 1600, 0, 0, 0.35], ['vlnspic', 69, 0.3, 0.08, 0, 0, 0, 0, 0, 0.07], ['vlnspic', 74, 0.33, 0.16, 0, 0, 0, 0, 0, 0.07], ['vlnspic', 77, 0.36, 0.24, 0, 0, 0, 0, 0, 0.07], ['vlnspic', 81, 0.4, 0.32, 0, 0, 0, 0, 0, 0.1]] },
  // break: two wooden knocks pushed apart
  BREAK: { max: 0.2, peak: 0.42, s: [['Snare', -1, 0.6, 0, 5000, 1500, 0, 0, 0, 0.05], ['Tom1', -1, 0.5, 0.07, 0, 0, 0, 0, 0, 0.06], ['celspic', 57, 0.3, 0.07, 0, 300, 0, 0, 0, 0.05]] },
  GETUP: { max: 0.25, peak: 0.2, s: [['KdrumL', -1, 0.3, 0.1, 1200, 0]], n: [[0, 0.15, 600, 1400, 0.8, 0.6, 0.06]] },
  // accents on top of the hit, 40 ms late: the swirl-whip for a combo, a string shimmer for a motion special/super
  // F2 pass 3 (Gemini pass 2, required): the accents were pitched string whips that fired fast in busy exchanges and clashed with the chords.
  // Now pitch-neutral and dry: a brush flick (combo) and a bow scrape (motion), low-passed at 3.8 kHz, about 7 dB under pass 2
  COMBO: { max: 0.12, peak: 0.2, lp: 3800, s: [['Snare', -1, 0.25, 0.04, 3800, 2000, 0, 0, 0, 0.025]], n: [[0.04, 0.07, 2600, 1400, 1, 1, 0.004]] },
  MOTION: { max: 0.25, peak: 0.092, lp: 3800, s: [], n: [[0.045, 0.18, 900, 2200, 2.5, 1, 0.03], [0.05, 0.16, 1400, 3000, 3, 0.6, 0.05]] },
  // B1 moves. heavy wind-up (24-frame tell, 0.4 s): cello tremolo swelling with a rising air sweep and an open hat (the 1-4 kHz layer)
  HEAVY_START: { max: 0.4, peak: 0.3, s: [['celtrem', 38, 0.8, 0, 1600, 0, 0, 0.32], ['HihatOpen', -1, 1.2, 0, 0, 1800, 0, 0.3], ['vlaspic', 62, 0.25, 0.3, 0, 0]], n: [[0, 0.38, 300, 1500, 0.8, 0.5, 0.3]] },
  // heavy hit: weightier than light, lighter than special
  HEAVY_HIT: { max: 0.55, peak: 0.74, s: [['KdrumL', -1, 1, 0, 0, 0], ['Tom4', -1, 0.6, 0, 0, 0], ['Snare', -1, 0.9, 0, 0, 300], ['celspic', 50, 0.35, 0, 0, 0], ['HihatClosed', -1, 0.35, 0, 0, 0]] },
  // low poke: short and dry
  LOW_HIT: { max: 0.18, peak: 0.52, s: [['Tom1', -1, 0.6, 0, 2500, 0], ['Snare', -1, 0.55, 0, 0, 700], ['KdrumL', -1, 0.35, 0, 2000, 0]] },
  // sweep wind-up: a low floor swipe (air sweep near the floor), open hat and cello tremolo rising in
  SWEEP_START: { max: 0.4, peak: 0.24, s: [['HihatOpen', -1, 1.2, 0, 6000, 1200, 0, 0.26], ['celtrem', 33, 0.5, 0, 1200, 0, 0, 0.26]], n: [[0, 0.32, 400, 900, 0.8, 0.6, 0.22]] },
  // sweep hit then the fall: contact, then a body landing on the boards 0.17 s later
  SWEEP_HIT: { max: 0.85, peak: 0.76, s: [['Snare', -1, 0.8, 0, 0, 400], ['KdrumL', -1, 0.6, 0, 0, 0], ['bassdrum', -1, 0.8, 0.17, 0, 0], ['Tom4', -1, 0.7, 0.17, 0, 0], ['timp', 33, 0.5, 0.17, 0, 0], ['HihatClosed', -1, 0.65, 0, 0, 0]] }
} };
// ---- F2 six-painter sound sets: one template (Nocturne's approved weights, peaks and pass-3 accents), each painter tints it with its
// own instruments (Gemini direction). Combo and motion stay the quiet, pitch-neutral brush flick and bow scrape for every painter
// (pass-2 lesson: pitched accents fired fast in busy exchanges and clashed with the chords).
function hit2Set(o) {
  const r = o.root;
  const N = HIT2.swirl, k = (a, b) => a.concat(b || []);
  return {
    LIGHT_HIT: { max: 0.35, peak: 0.62, s: k([['KdrumL', -1, 0.4, 0, 3000, 0], ['Snare', -1, 1, 0, 0, 450], ['HihatClosed', -1, 0.4, 0, 0, 0]], o.light), n: o.lightN || [[0, 0.03, 2600, 1800, 1, 0.5, 0.001]] },
    SPECIAL_HIT: { max: 0.9, peak: 0.86, s: k([['KdrumL', -1, 1, 0, 0, 0], ['Tom4', -1, 0.8, 0, 0, 0], ['timp', r, 0.8, 0, 0, 0], ['Snare', -1, 0.55, 0, 0, 300]], o.special), n: o.specialN },
    SUPER_HIT: { max: 1.2, fade: 0.35, peak: 0.88, s: k([['bassdrum', -1, 1, 0, 0, 0], ['KdrumL', -1, 0.9, 0, 0, 0], ['timp', r, 1, 0, 0, 0], ['timp', r - 4, 0.7, 0.14, 0, 0], ['CrashL', -1, 0.45, 0, 0, 0], ['China', -1, 0.45, 0, 0, 1500], ['Snare', -1, 0.9, 0, 0, 300], ['HihatClosed', -1, 0.4, 0, 0, 0]], o.super), n: o.superN },
    BLOCK: { max: 0.25, peak: 0.6, s: k([['Snare', -1, 0.6, 0, 0, 1800], ['HihatClosed', -1, 0.6, 0, 0, 0], ['Tom1', -1, 0.3, 0, 1800, 0]], o.block), n: o.blockN || [[0.02, 0.08, 1500, 3500, 1.2, 0.45, 0.03], [0.1, 0.1, 3500, 1500, 1.2, 0.35, 0.02]] },
    KO: { max: 2.5, fade: 0.6, peak: 0.88, pre: 0.06, s: k([['bassdrum', -1, 1, 0, 0, 0], ['timp', r, 1, 0, 0, 0], ['timp', r - 4, 0.85, 0.28, 0, 0], ['gong', -1, 0.8, 0, 0, 0], ['gong', -1, 0.6, 0, 0, 0, 0, 0, 0.67], ['China', -1, 0.4, 0, 0, 0], ['CrashL', -1, 0.4, 0, 0, 0]], o.ko) },
    AIR_HIT: { max: 0.4, peak: 0.66, s: k([['KdrumL', -1, 0.7, 0, 4500, 0], ['Snare', -1, 1, 0, 0, 250], ['Tom1', -1, 0.5, 0, 0, 0], ['HihatClosed', -1, 0.3, 0, 0, 0]], o.air), n: o.lightN || [[0, 0.035, 2200, 1500, 1, 0.5, 0.001]] },
    TOSS: { max: 0.9, peak: 0.8, s: k([['bassdrum', -1, 0.9, 0, 0, 0], ['KdrumL', -1, 0.9, 0, 0, 0], ['Tom4', -1, 0.8, 0.01, 0, 0], ['Snare', -1, 0.6, 0.01, 0, 400], ['Tom1', -1, 0.8, 0.01, 1500, 600], ['Snare', -1, 0.45, 0.01, 1500, 600]], o.toss), n: o.tossN },
    SPECIAL_TELL: { max: 0.5, fade: 0.08, peak: 0.15, s: o.tellS, n: o.tellSN || [[0, 0.4, 600, 2500, 0.9, 0.35, 0.3]] },
    SUPER_TELL: { max: 0.7, fade: 0.1, peak: 0.26, s: k([['CrashL', -1, 0.45, 0, 6000, 0, 0, 0.5], ['timp', r, 0.5, 0, 0, 0]], o.tellU), n: o.tellUN || [[0, 0.6, 400, 2500, 0.9, 0.4, 0.5]] },
    DEFENCE: { max: 0.25, peak: 0.35, s: o.def, n: [[0, 0.12, 2000, 3500, 1.2, 0.2, 0.02]] },
    DASH: N.DASH, BACKDASH: N.BACKDASH, CROUCH: N.CROUCH, LAND: N.LAND, THROW_START: N.THROW_START, GETUP: N.GETUP, COMBO: N.COMBO, MOTION: N.MOTION,
    AIR_START: { max: 0.25, peak: 0.24, s: o.airStart || [], n: [[0, 0.18, 400, 2200, 0.8, 1, 0.12]] },
    GRAB: { max: 0.46, fade: 0.04, peak: 0.28, s: k([['Snare', -1, 0.5, 0, 0, 800, 0, 0, 0, 0.06], ['Tom1', -1, 0.4, 0, 0, 0, 0, 0, 0, 0.08]], o.grab) },
    BREAK: { max: 0.2, peak: 0.42, s: o.brk },
    HEAVY_START: { max: 0.4, peak: 0.3, s: k([['HihatOpen', -1, 1.2, 0, 0, 1800, 0, 0.3]], o.heavyStart), n: [[0, 0.38, 300, 1500, 0.8, 0.5, 0.3]] },
    HEAVY_HIT: { max: 0.55, peak: 0.74, s: k([['KdrumL', -1, 1, 0, 0, 0], ['Tom4', -1, 0.6, 0, 0, 0], ['Snare', -1, 0.9, 0, 0, 300], ['HihatClosed', -1, 0.35, 0, 0, 0]], o.heavy) },
    LOW_HIT: { max: 0.18, peak: 0.52, s: k([['Tom1', -1, 0.6, 0, 2500, 0], ['Snare', -1, 0.55, 0, 0, 700], ['KdrumL', -1, 0.35, 0, 2000, 0]], o.low) },
    SWEEP_START: { max: 0.4, peak: 0.24, s: k([['HihatOpen', -1, 1.2, 0, 6000, 1200, 0, 0.26]], o.sweepStart), n: [[0, 0.32, 400, 900, 0.8, 0.6, 0.22]] },
    SWEEP_HIT: { max: 0.85, peak: 0.76, s: k([['Snare', -1, 0.8, 0, 0, 400], ['KdrumL', -1, 0.6, 0, 0, 0], ['bassdrum', -1, 0.8, 0.17, 0, 0], ['Tom4', -1, 0.7, 0.17, 0, 0], ['timp', r - 5, 0.5, 0.17, 0, 0], ['HihatClosed', -1, 0.65, 0, 0, 0]], o.sweep), n: o.sweepN }
  };
}
// a short figure: notes [inst, midi] spaced dt apart from t0, each cut to len s
const FIG = (inst, notes, t0, dt, g, len, hp) => notes.map((m, i) => [inst, m, g, t0 + i * dt, 0, hp || 0, 0, 0, 0, len]);
// Quadra: claves and dry log drums over the kit (never bare wood blocks), square 2-beat brass bursts, C
HIT2.grid = hit2Set({ root: 36,
  light: [['claves', -1, 0.45, 0, 0, 0, 0, 0, 0, 0.05], ['loghi', -1, 0.35, 0, 0, 0, 0, 0, 0, 0.05]],
  special: [['loglo', -1, 0.7, 0, 0, 0], ['claves', -1, 0.4, 0, 0, 0], ['cbpizz', 36, 0.5, 0, 0, 0], ['piano', 36, 0.5, 0, 0, 0], ['piano', 48, 0.4, 0, 0, 0], ['China', -1, 0.22, 0.01, 7000, 0]],
  super: [['loglo', -1, 0.7, 0, 0, 0], ['trp', 60, 0.5, 0, 0, 0, 0, 0, 0, 0.3], ['tbn', 48, 0.5, 0, 0, 0, 0, 0, 0, 0.3], ['piano', 36, 0.5, 0, 0, 0], ['piano', 48, 0.4, 0, 0, 0]],
  block: [['claves', -1, 0.7, 0, 0, 0], ['Snare', -1, 0.4, 0, 0, 3000, 0, 0, 0, 0.03]],
  ko: [['trp', 60, 0.4, 0, 0, 0], ['tbn', 48, 0.45, 0, 0, 0], ['piano', 24, 0.6, 0, 0, 0], ['piano', 36, 0.5, 0, 0, 0]],
  air: [['claves', -1, 0.4, 0, 0, 0, 0, 0, 0, 0.05]], toss: [['loglo', -1, 0.6, 0.01, 0, 0]],
  tellS: FIG('piano', [36, 36], 0, 0.12, 0.7, 0.1).concat(FIG('piano', [48, 48], 0, 0.12, 0.5, 0.1), FIG('tbn', [48, 48], 0, 0.12, 0.6, 0.09), [['claves', -1, 0.3, 0, 0, 0], ['claves', -1, 0.3, 0.12, 0, 0]]),
  tellU: FIG('piano', [24, 36], 0, 0.14, 0.7, 0.2).concat(FIG('tbn', [43, 43], 0, 0.14, 0.7, 0.1), FIG('piano', [42, 42], 0, 0.14, 0.4, 0.1), [['loglo', -1, 0.5, 0, 0, 0], ['loglo', -1, 0.5, 0.14, 0, 0]]),
  def: [['claves', -1, 0.6, 0, 0, 0], ['loglo', -1, 0.4, 0, 0, 0, 0, 0, 0, 0.06]],
  grab: FIG('piano', [36, 39, 42, 43], 0.08, 0.08, 0.45, 0.08).concat(FIG('tbn', [48, 51, 54, 55], 0.08, 0.08, 0.4, 0.07)),
  brk: [['claves', -1, 0.6, 0, 0, 0], ['loghi', -1, 0.5, 0.07, 0, 0, 0, 0, 0, 0.06]],
  heavyStart: [['cbpizz', 36, 0.5, 0.3, 0, 0]], heavy: [['loglo', -1, 0.5, 0, 0, 0], ['claves', -1, 0.35, 0, 0, 0]],
  low: [['claves', -1, 0.3, 0, 0, 0, 0, 0, 0, 0.04]], sweepStart: [['loglo', -1, 0.3, 0.28, 0, 0]], sweep: [['loglo', -1, 0.6, 0.17, 0, 0]] });
// Vektor: metallic-geometric edge (brake drum and anvil pings on the heavy drums), angular 3-note xylophone/horn intervals, E
HIT2.constellation = hit2Set({ root: 40,
  light: [['brake', -1, 0.35, 0, 0, 1500, 0, 0, 0, 0.05]],
  special: [['anvil', -1, 0.45, 0, 0, 0, 0, 0, 0, 0.3], ['brake', -1, 0.4, 0, 0, 0], ['celspic', 52, 0.4, 0, 0, 0]],
  super: [['anvil', -1, 0.5, 0, 0, 0], ['brake', -1, 0.5, 0, 0, 0], ['hrnstac', 52, 0.5, 0, 0, 0], ['trp', 64, 0.4, 0, 0, 0, 0, 0, 0, 0.3]],
  block: [['brake', -1, 0.6, 0, 0, 0, 0, 0, 0, 0.06]],
  ko: [['anvil', -1, 0.5, 0, 0, 0], ['hrn', 40, 0.5, 0, 0, 0], ['celspic', 40, 0.5, 0, 0, 0]],
  air: [['brake', -1, 0.35, 0, 0, 1500, 0, 0, 0, 0.05]], toss: [['brake', -1, 0.5, 0.01, 0, 0]],
  tellS: FIG('xyl', [76, 82, 88], 0, 0.03, 0.6, 0.12).concat(FIG('hrnstac', [52, 58], 0, 0.06, 0.5, 0.15)),
  tellU: FIG('xyl', [76, 82, 88, 94], 0, 0.03, 0.6, 0.12).concat(FIG('hrnstac', [52, 58, 64], 0.04, 0.05, 0.6, 0.2), FIG('trp', [64, 70, 76], 0.06, 0.05, 0.5, 0.15)),
  def: [['brake', -1, 0.6, 0, 0, 0, 0, 0, 0, 0.05], ['Tom1', -1, 0.3, 0, 3000, 0]],
  grab: [['brake', -1, 0.5, 0.0, 0, 0, 0, 0, 0, 0.05]].concat(FIG('hrnstac', [40, 43, 46, 49], 0.08, 0.08, 0.45, 0.08), FIG('celspic', [40, 43, 46, 49], 0.08, 0.08, 0.4, 0.08)),
  brk: [['brake', -1, 0.6, 0, 0, 0, 0, 0, 0, 0.05], ['Tom1', -1, 0.5, 0.07, 0, 0, 0, 0, 0, 0.06]],
  heavyStart: [['hrnstac', 46, 0.4, 0.3, 0, 0]], heavy: [['brake', -1, 0.45, 0, 0, 0], ['anvil', -1, 0.25, 0, 0, 0, 0, 0, 0, 0.15]],
  low: [['brake', -1, 0.3, 0, 0, 0, 0, 0, 0, 0.04]], sweepStart: [['celspic', 40, 0.3, 0.28, 0, 0]], sweep: [['brake', -1, 0.5, 0, 0, 0]] });
// Gilda: heavy drum and timpani bodies gilded with a subtle metallic sheen (damped anvil, triangle), a dry harp-string scrape on lights, G
HIT2.mosaic = hit2Set({ root: 43,
  light: [['harp', 79, 0.4, 0, 0, 1500, 0, 0, 0, 0.03]],
  special: [['anvil', -1, 0.3, 0, 0, 0, 0, 0, 0, 0.25], ['celspic', 55, 0.4, 0, 0, 0], ['harp', 43, 0.4, 0, 0, 0]],
  super: [['anvil', -1, 0.45, 0, 0, 0], ['tri', -1, 0.25, 0, 0, 0], ['organ', 55, 0.3, 0, 0, 0, 0, 0, 0, 0.8], ['hrnstac', 55, 0.5, 0, 0, 0]],
  block: [['anvil', -1, 0.45, 0, 0, 0, 0, 0, 0, 0.08], ['tri', -1, 0.2, 0, 0, 0, 0, 0, 0, 0.05]],
  ko: [['anvil', -1, 0.4, 0, 0, 0], ['organ', 55, 0.4, 0, 0, 0], ['organ', 62, 0.3, 0, 0, 0], ['hrn', 43, 0.5, 0, 0, 0]],
  air: [['harp', 74, 0.4, 0, 0, 1500, 0, 0, 0, 0.035]], toss: [['anvil', -1, 0.25, 0.01, 0, 0, 0, 0, 0, 0.2]],
  tellS: FIG('harp', [67, 70, 74, 79], 0, 0.025, 0.6, 0.15).concat([['cymswell', -1, 0.4, 0, 0, 0, 0, 0.3]]),
  tellU: FIG('harp', [55, 58, 62, 67, 70, 74, 79, 82], 0, 0.025, 0.6, 0.2).concat([['cymswell', -1, 0.5, 0, 0, 0, 0, 0.45]]),
  def: [['anvil', -1, 0.4, 0, 0, 0, 0, 0, 0, 0.05], ['harp', 55, 0.3, 0, 0, 0, 0, 0, 0, 0.05]],
  grab: FIG('harp', [50, 55, 58, 62], 0.08, 0.08, 0.4, 0.07).concat([['hrn', 43, 0.45, 0.06, 0, 0, 0, 0.3, 0, 0.38], ['organ', 55, 0.3, 0.06, 0, 0, 0, 0.3, 0, 0.38]]),
  brk: [['anvil', -1, 0.5, 0, 0, 0, 0, 0, 0, 0.04], ['Tom1', -1, 0.5, 0.07, 0, 0, 0, 0, 0, 0.06]],
  heavyStart: [['organ', 55, 0.35, 0, 0, 0, 0, 0.3]], heavy: [['anvil', -1, 0.25, 0, 0, 0, 0, 0, 0, 0.12], ['celspic', 55, 0.35, 0, 0, 0]],
  low: [['harp', 55, 0.3, 0, 0, 0, 0, 0, 0, 0.04]], sweepStart: [['celtrem', 43, 0.4, 0, 1200, 0, 0, 0.26]], sweep: [['anvil', -1, 0.2, 0.17, 0, 0, 0, 0, 0, 0.15]] });
// Namiko: deep taiko and log-drum thuds with water-spray noise whips; tells are a surging wave swell and a sharp harp pluck, F
const SPRAY = (t, g) => [t, 0.06, 6000, 2500, 0.8, g, 0.002];
HIT2.wave = hit2Set({ root: 41,
  light: [['loghi', -1, 0.4, 0, 0, 0, 0, 0, 0, 0.05]], lightN: [SPRAY(0, 0.6)],
  special: [['loglo', -1, 0.8, 0, 0, 0], ['bassdrum', -1, 0.6, 0, 0, 0]], specialN: [SPRAY(0.01, 0.7), [0.06, 0.36, 3000, 900, 0.7, 0.6, 0.04]],
  super: [['loglo', -1, 0.8, 0, 0, 0], ['gong', -1, 0.35, 0, 0, 0]], superN: [SPRAY(0, 0.8), [0.02, 0.5, 4000, 800, 0.7, 0.6, 0.02]],
  block: [['loghi', -1, 0.8, 0, 0, 0, 0, 0, 0, 0.08]],
  ko: [['loglo', -1, 0.8, 0, 0, 0], ['harp', 41, 0.4, 0, 0, 0], ['harp', 29, 0.4, 0, 0, 0]],
  air: [['loghi', -1, 0.4, 0, 0, 0, 0, 0, 0, 0.05]], toss: [['loglo', -1, 0.8, 0.01, 0, 0]], tossN: [[0.02, 0.3, 3500, 800, 0.7, 0.6, 0.01]],
  tellS: [['harp', 77, 0.7, 0.3, 0, 0, 0, 0, 0, 0.15]], tellSN: [[0, 0.35, 400, 3000, 0.8, 0.6, 0.3]],
  tellU: [['harp', 77, 0.6, 0.45, 0, 0, 0, 0, 0, 0.2], ['harp', 89, 0.5, 0.45, 0, 0, 0, 0, 0, 0.2], ['cymswell', -1, 0.5, 0, 0, 0, 0, 0.45]], tellUN: [[0, 0.5, 300, 3500, 0.8, 0.7, 0.45]],
  def: [['loghi', -1, 0.6, 0, 0, 0, 0, 0, 0, 0.06], ['harp', 53, 0.3, 0, 0, 0, 0, 0, 0, 0.05]],
  grab: [['loglo', -1, 0.5, 0, 0, 0, 0, 0, 0, 0.06]].concat(FIG('harp', [41, 42, 46, 48], 0.08, 0.08, 0.45, 0.07), [['celtrem', 41, 0.4, 0.06, 1200, 0, 0, 0.3, 0, 0.38]]),
  brk: [['loghi', -1, 0.6, 0, 0, 0, 0, 0, 0, 0.06], ['loglo', -1, 0.5, 0.07, 0, 0, 0, 0, 0, 0.06]],
  heavyStart: [['loglo', -1, 0.3, 0.3, 0, 0]], heavy: [['loglo', -1, 0.6, 0, 0, 0]],
  low: [['loghi', -1, 0.35, 0, 0, 0, 0, 0, 0, 0.04]], sweepStart: [['loglo', -1, 0.25, 0.28, 0, 0]], sweep: [['loglo', -1, 0.7, 0.17, 0, 0]], sweepN: [[0.18, 0.3, 3500, 700, 0.7, 0.5, 0.01]] });
// Wail: thick low-mid impacts (drum, tuba, timpani) with bowed-cymbal grit; dark brass stab + slam; falls ultra-short, always layered, E flat
HIT2.howl = hit2Set({ root: 39,
  light: [['cymbow', -1, 0.3, 0, 0, 2000, 0, 0, 0, 0.06]],
  special: [['tuba', 39, 0.5, 0, 0, 0, 0, 0, 0, 0.25], ['tbn', 51, 0.45, 0, 0, 0, 0, 0, 0, 0.2], ['cymbow', -1, 0.25, 0, 0, 0, 0, 0, 0, 0.2]],
  super: [['tuba', 39, 0.6, 0, 0, 0], ['tbnfall', 51, 0.4, 0.02, 0, 0, 0, 0, 0, 0.35], ['celspic', 51, 0.4, 0, 0, 0], ['cymbow', -1, 0.35, 0, 0, 0]],
  block: [['cymbow', -1, 0.3, 0, 0, 1500, 0, 0, 0, 0.05], ['tuba', 39, 0.25, 0, 0, 0, 0, 0, 0, 0.06]],
  ko: [['tuba', 27, 0.5, 0, 0, 0], ['tbnfall', 51, 0.4, 0.05, 0, 0, 0, 0, 0, 0.6], ['cymbow', -1, 0.4, 0, 0, 0]],
  air: [['cymbow', -1, 0.3, 0, 0, 2000, 0, 0, 0, 0.06]], toss: [['tuba', 39, 0.5, 0.01, 0, 0, 0, 0, 0, 0.25]],
  tellS: [['celtrem', 51, 0.5, 0, 0, 0, 0, 0.12, 0, 0.3], ['celtrem', 52, 0.5, 0, 0, 0, 0, 0.12, 0, 0.3], ['tuba', 39, 0.35, 0.05, 0, 0, 0, 0.1, 0, 0.3]], tellSN: [[0, 0.2, 300, 1400, 0.9, 0.4, 0.15], [0.2, 0.2, 1400, 400, 0.9, 0.35, 0.01]],
  tellU: [['vlntrem', 75, 0.5, 0, 0, 0, 0, 0.3, 0, 0.5], ['vlntrem', 76, 0.5, 0, 0, 0, 0, 0.3, 0, 0.5], ['vlntrem', 81, 0.4, 0, 0, 0, 0, 0.3, 0, 0.5], ['cymbow', -1, 0.5, 0, 0, 0, 0, 0.4]],
  def: [['tuba', 39, 0.4, 0, 0, 0, 0, 0, 0, 0.06], ['Tom1', -1, 0.3, 0, 3000, 0]],
  grab: [['tuba', 39, 0.4, 0, 0, 0, 0, 0, 0, 0.08], ['celtrem', 39, 0.45, 0.06, 1200, 0, 0, 0.3, 0, 0.38], ['celtrem', 40, 0.4, 0.06, 1200, 0, 0, 0.3, 0, 0.38], ['bsn', 45, 0.3, 0.2, 0, 0, 0, 0, 0, 0.2]],
  brk: [['Tom1', -1, 0.6, 0, 0, 0, 0, 0, 0, 0.05], ['tuba', 39, 0.4, 0.07, 0, 0, 0, 0, 0, 0.06]],
  heavyStart: [['tuba', 39, 0.35, 0.28, 0, 0]], heavy: [['tuba', 39, 0.45, 0, 0, 0, 0, 0, 0, 0.2], ['tbn', 51, 0.35, 0, 0, 0, 0, 0, 0, 0.15]],
  low: [['tuba', 39, 0.25, 0, 0, 0, 0, 0, 0, 0.05]], sweepStart: [['cymbow', -1, 0.3, 0, 0, 0, 0, 0.25]], sweep: [['tuba', 27, 0.5, 0.17, 0, 0, 0, 0, 0, 0.3]] });
// Pointelle: ultra-short layered transient dots (dry snare/rim, pizz snap, marimba mallet); tells a rapid 3-4 dot cluster, A
HIT2.dot = hit2Set({ root: 45,
  light: [['vlnpizz', 81, 0.4, 0, 0, 0, 0, 0, 0, 0.05], ['mar', 69, 0.35, 0, 0, 0, 0, 0, 0, 0.04], ['claves', -1, 0.25, 0, 0, 0]],
  special: FIG('mar', [57, 64, 69], 0, 0.02, 0.4, 0.08).concat([['celpizz', 45, 0.5, 0, 0, 0], ['xyl', 81, 0.3, 0.04, 0, 0, 0, 0, 0, 0.06]]),
  super: FIG('vlnpizz', [69, 72, 76, 81, 84], 0.02, 0.022, 0.35, 0.06).concat(FIG('mar', [57, 60, 64, 69], 0.03, 0.025, 0.35, 0.08), [['cbpizz', 33, 0.5, 0, 0, 0], ['cla', 57, 0.35, 0.13, 0, 0]]),
  block: [['claves', -1, 0.6, 0, 0, 0], ['mar', 76, 0.35, 0, 0, 0, 0, 0, 0, 0.04]],
  ko: [['cbpizz', 33, 0.6, 0, 0, 0], ['celpizz', 45, 0.5, 0, 0, 0]].concat(FIG('mar', [57, 64, 69, 72], 0.02, 0.03, 0.4, 0.3)),
  air: [['vlnpizz', 76, 0.4, 0, 0, 0, 0, 0, 0, 0.05], ['mar', 64, 0.3, 0, 0, 0, 0, 0, 0, 0.04]], toss: [['celpizz', 45, 0.5, 0.01, 0, 0]],
  tellS: FIG('celpizz', [45, 46, 52], 0, 0.035, 0.6, 0.08).concat(FIG('bsn', [33, 34, 40], 0, 0.035, 0.4, 0.07), FIG('claves', [-1, -1, -1], 0, 0.035, 0.3, 0.03)),
  tellU: FIG('celpizz', [45, 46, 48, 52, 57, 58], 0, 0.03, 0.6, 0.08).concat(FIG('bsn', [33, 34, 36, 40], 0, 0.045, 0.4, 0.07), FIG('vlnpizz', [64, 69, 72], 0.2, 0.03, 0.45, 0.06), FIG('cla', [57, 64], 0.27, 0.04, 0.5, 0.06)),
  def: [['claves', -1, 0.5, 0, 0, 0], ['celpizz', 57, 0.35, 0, 0, 0, 0, 0, 0, 0.05]],
  grab: FIG('celpizz', [45, 48, 52, 57], 0.08, 0.08, 0.45, 0.07).concat(FIG('bsn', [33, 36, 40, 45], 0.08, 0.08, 0.35, 0.06)),
  brk: [['claves', -1, 0.6, 0, 0, 0, 0, 0, 0, 0.05], ['mar', 57, 0.5, 0.07, 0, 0, 0, 0, 0, 0.06]],
  heavyStart: [['celpizz', 45, 0.4, 0.3, 0, 0]], heavy: FIG('mar', [57, 64], 0, 0.02, 0.35, 0.06).concat([['celpizz', 45, 0.4, 0, 0, 0]]),
  low: [['vlnpizz', 69, 0.3, 0, 0, 0, 0, 0, 0, 0.04]], sweepStart: [['celpizz', 45, 0.3, 0.28, 0, 0]], sweep: FIG('mar', [57, 52, 45], 0.17, 0.02, 0.2, 0.06) });
// levels measured on the rendered sets (A-weighted energy against Nocturne's approved set): grabs whose figure rings longer are trimmed
// to Nocturne's grab level, and Namiko's defence is raised 3 dB (its log drum carries little 1-4 kHz)
// grabs matched to Nocturne's approved grab level (A-weighted energy, pack-1 renders)
HIT2.grid.GRAB.peak = 0.17; HIT2.constellation.GRAB.peak = 0.23; HIT2.mosaic.GRAB.peak = 0.2; HIT2.wave.GRAB.peak = 0.36; HIT2.howl.GRAB.peak = 0.23;
// B4 placement tells (0.4 s before the burst, on the rival's spot), 1-4 kHz layer each. Quadra (Gemini pack 8 APPROVE): two dry claves, a log knock, a muted trumpet dot.
// Nocturne (pack 9 APPROVE): a dry viola/cello spiccato double-stop snap, a damped piano minor-second knock and a swirling air tick, no bell.
// Vektor (pack 9 APPROVE): a damped brake-drum and anvil clank with a low staccato horn, no xylophone.
HIT2.swirl.SUPER_MARK = { max: 0.4, fade: 0.06, peak: 0.22, lp: 3800, s: [['vlaspic', 57, 0.6, 0, 0, 0, 0, 0, 1, 0.09], ['celspic', 50, 0.55, 0, 0, 0, 0, 0, 1, 0.09], ['piano', 57, 0.25, 0.01, 0, 0, 0, 0, 1, 0.1], ['piano', 58, 0.22, 0.01, 0, 0, 0, 0, 1, 0.1]], n: [[0.02, 0.16, 1200, 3500, 1.4, 0.45, 0.03]] };
HIT2.grid.SUPER_MARK = { max: 0.4, fade: 0.06, peak: 0.22, s: [['claves', -1, 0.7, 0, 0, 0, 0], ['claves', -1, 0.6, 0.075, 0, 0, 1], ['loghi', -1, 0.5, 0.15, 0, 0, 0], ['trp', 81, 0.35, 0.15, 4000, 600, 0, 0, 1, 0.1]] };
HIT2.constellation.SUPER_MARK = { max: 0.4, fade: 0.06, peak: 0.22, lp: 3800, s: [['brake', -1, 0.8, 0, 3600, 0, 0, 0, 1, 0.14], ['anvil', -1, 0.65, 0.01, 3600, 0, 0, 0, 1, 0.1], ['hrnstac', 62, 0.2, 0.02, 2500, 0, 0]] };
// pack-1 review: Quadra's special tell about 4 dB quieter than pack 1 (measured 49.3 -> 45.3)
HIT2.grid.SPECIAL_TELL.peak = 0.125;
// pack-1 review (optional items): Quadra's hottest wood hits 2 dB down; Vektor's and Gilda's special tells 3 and 2.5 dB down with highs softened; Gilda's defence ring 35 ms shorter
HIT2.grid.LIGHT_HIT.peak *= 0.79; HIT2.grid.AIR_HIT.peak *= 0.79; HIT2.grid.LOW_HIT.peak *= 0.79;
HIT2.constellation.SPECIAL_TELL.peak *= 0.71; HIT2.constellation.SPECIAL_TELL.lp = 4000;
HIT2.mosaic.SPECIAL_TELL.peak *= 0.75; HIT2.mosaic.SPECIAL_TELL.lp = 4500; HIT2.mosaic.DEFENCE.max -= 0.035;
// pack-2 review: Wail's special tell and defence dark (no high squeak: 2.2 kHz lowpass, low defence air), its block tail lowpassed at 3 kHz, a midrange knock under its low hit
HIT2.howl.SPECIAL_TELL.lp = 2200; HIT2.howl.DEFENCE.lp = 2200; HIT2.howl.DEFENCE.n = [[0, 0.12, 600, 1400, 1.2, 0.2, 0.02]]; HIT2.howl.BLOCK.lp = 3000;
HIT2.howl.LOW_HIT.n = [[0, 0.04, 600, 1400, 1.2, 0.25, 0.003]];
// pack-2 review: Pointelle's tells low and dry, 2.5 dB down; its dot normals 2.5 dB down with highs softened above 4 kHz
for (const e of ['SPECIAL_TELL', 'SUPER_TELL']) { HIT2.dot[e].peak *= 0.75; HIT2.dot[e].lp = 3500; }
for (const e of ['LIGHT_HIT', 'AIR_HIT', 'LOW_HIT', 'HEAVY_HIT']) { HIT2.dot[e].peak *= 0.75; HIT2.dot[e].lp = 4000; }
// audio-band gate (toss at least 2 dB under the super hit, loudest 50 ms, above 500 Hz and A-weighted): toss trimmed per painter by the measured excess + 0.3 dB
HIT2.swirl.TOSS.peak *= 0.617; HIT2.grid.TOSS.peak *= 0.794; HIT2.constellation.TOSS.peak *= 0.692; HIT2.mosaic.TOSS.peak *= 0.716; HIT2.wave.TOSS.peak *= 0.881; HIT2.howl.TOSS.peak *= 0.767; HIT2.dot.TOSS.peak *= 0.871;
// audio-band gate (1-4 kHz layer at or above -20 dB): Namiko's break gets a short 2.5 kHz wood-spray tick; Wail's block tail 2.6 kHz (light hit vs block contrast)
HIT2.wave.BREAK.n = [[0, 0.04, 2000, 3200, 1.2, 0.9, 0.002]]; HIT2.howl.BLOCK.lp = 2600; HIT2.wave.DEFENCE.peak = 0.5;
// fight-band: Namiko's special with a combo accent 40 ms later peaked the mix at 0.890 (gate 0.89): its spray tail now swells in after the accent
HIT2.wave.SPECIAL_HIT.peak = 0.82; HIT2.dot.BREAK.peak = 0.3;
let NOISE = null;
function noiseBuf(sr) {
  if (NOISE && NOISE.sampleRate === sr) return NOISE;
  const R = rng32(4242), n = Math.ceil(sr * 1.2); NOISE = new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: sr });
  const d = NOISE.getChannelData(0); for (let i = 0; i < n; i++) d[i] = R() * 2 - 1;
  return NOISE;
}
async function renderHit2(r, sr) {
  let len = 0.05;
  for (const l of r.s) { const p = pick(l[0], l[1], l[6] || 0); if (p) len = Math.max(len, l[3] + (l[9] ? l[9] + 0.012 : p[0].duration / (p[1] * (l[8] || 1)))); }
  if (r.n) for (const z of r.n) len = Math.max(len, z[0] + z[1]);
  len = Math.min(len, r.max || 2.5);
  // pre: silence before the sound, s (the KO lands just after the finishing hit instead of on top of it: they summed past the clip ceiling)
  const P = r.pre || 0; len += P;
  const oc = new OfflineAudioContext(1, Math.ceil(len * sr), sr);
  // optional low-pass on the whole sound (Hz)
  let out = oc.destination; if (r.lp) { const f = oc.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = r.lp; f.connect(oc.destination); out = f; }
  for (const l of r.s) {
    const p = pick(l[0], l[1], l[6] || 0); if (!p) continue;
    const s = oc.createBufferSource(), g = oc.createGain(), t0 = l[3] + P; s.buffer = p[0]; s.playbackRate.value = p[1] * (l[8] || 1);
    if (l[7]) { g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(l[2], t0 + l[7]); } else g.gain.setValueAtTime(l[2], 0);
    if (l[9]) { g.gain.setValueAtTime(l[2], t0 + l[9]); g.gain.linearRampToValueAtTime(0, t0 + l[9] + 0.01); }
    let n = s; if (l[4]) { const f = oc.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = l[4]; n.connect(f); n = f; }
    if (l[5]) { const f = oc.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = l[5]; n.connect(f); n = f; }
    n.connect(g); g.connect(out); s.start(t0); if (l[9]) s.stop(t0 + l[9] + 0.012);
  }
  if (r.n) for (const [t00, d, f0, f1, q, gn, at] of r.n) {
    const t0 = t00 + P;
    const s = oc.createBufferSource(), f = oc.createBiquadFilter(), g = oc.createGain(); s.buffer = noiseBuf(sr);
    f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(f1, t0 + d);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gn, t0 + Math.max(0.001, at)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    s.connect(f); f.connect(g); g.connect(out); s.start(t0); s.stop(t0 + d + 0.01);
  }
  const b = await oc.startRendering(), dd = b.getChannelData(0), fl = Math.min(dd.length >> 1, Math.ceil((r.fade || 0.03) * sr));
  for (let i = 0; i < fl; i++) dd[dd.length - 1 - i] *= i / fl;
  return normalise(b, r.peak || 0.85);
}

root.ShapeAudio = { get voices() { return VO; }, wakeDevice, preloadOpening, fetchAhead, startOpening, openingCue, skipOpening, get opening() { return OP; }, prepareEnding, startEnding, endingCue, skipEnding, stopEnding, preloadNarrator2, renderDefeat, startDefeat, skipDefeat, get ending() { return EN; }, startFight, stopFight, preloadKit, preparePainters, prepared: () => Object.keys(PREP), FIGHT, HIT2, renderHit2, get kit() { return KIT; }, get fightMusic() { return FM.on ? PAINTER_IDS.find((id, p) => FM.tr[p] === FM.cur) : ''; }, get fightOn() { return FM.on; }, get fightLayers() { return FM.lv; }, CONFIG: AUD_CONFIG, EV, EV_NAMES, PAINTER_IDS, unlock, themeDone: () => themeP, themeHeld: () => !!gateOpen, play, startTheme, stopTheme, setIntensity, attach, step, pause, cycleMode, setVolume, muted, preview, panOf,
  // read-only test hooks: rendered buffers and the theme (for the audio check)
  get ready() { return A.ready; }, get buffers() { return A.buf; }, get theme() { return A.theme; }, get ctx() { return A.ctx; },
  renderSfx, renderSet, renderTheme, UI, THEME_CHORDS, THEME_MEL, mtof };
})(typeof window !== 'undefined' ? window : globalThis);
