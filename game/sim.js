// Shape Up: fight simulation. Shared by index.html (play) and tools/botpanel.js (headless bots).
// Fixed 60 Hz logic steps. Units: px and frames. x = centre, y = feet height above ground (up is +).
(function (root) {
'use strict';

// ===================== CONFIG =====================
const CONFIG = {
  // logic steps per second (fixed step; drawing interpolates)
  HZ: 60,
  // arena width in px; fighters stay inside [WALL, ARENA_W - WALL]
  ARENA_W: 960,
  // wall margin in px
  WALL: 40,
  // max distance between fighters, px (the camera edge acts as a wall; 0 = off).
  // leo 2026-12-20: fighters drawn 200 px tall with a following camera; 420 = 960/(200/110) - body - margins
  MAX_SEP: 420,
  // round length in frames (60 s)
  ROUND_FRAMES: 3600,
  // starting hit points
  HP: 100,
  // walk speed px/s forward and back
  WALK: 210,
  // walk speed factor for painters whose special is melee (they must close the gap on zoners)
  MELEE_WALK: 1.2,
  // distance in px at which an incoming attack turns holding back into a standing guard
  GUARD_R: 420,
  // frames of recovery left after a melee special is blocked (safe on block)
  // leo 2026-12-20 (option A): 12 = melee specials are -2 on block, not +2
  SAFE_RECOVER: 12,
  // jump take-off speed px/s and gravity px/s^2 (air time about 0.7 s)
  JUMP_V: 700,
  GRAVITY: 2000,
  // hurtbox size in px (standing)
  BODY_W: 50,
  BODY_H: 110,
  // frames of stun when hit, and when a hit is blocked
  HITSTUN: 18,
  BLOCKSTUN: 10,
  // share of damage taken through a block (chip)
  CHIP: 0.25,
  // push-back speed px/s on hit and on block
  KNOCK: 260,
  // stage tiles for the Shape Up meter, tiles painted per hit and per blocked hit
  TILES: 32,
  PAINT_HIT: 3,
  PAINT_BLOCK: 1,
  // leo 2026-12-23 (card "Yes, fix both"): most tiles one use of any skill (236, 623, 214; light, heavy, Easy, combo) may paint in all, however
  // many times it hits. Before: Dot Rush 6 (18 until that morning), Parasol Rise 12, Dot Field 12, Golden Branch 9, all others 3. Supers are not capped.
  SPECIAL_TILES: 3,
  // share of tiles a painter must own to unlock the super; share wiped back to neutral on use
  SUPER_SHARE: 0.5,
  SUPER_WIPE: 0.5,
  // MORE1 2026-12-26 (leo: "the number of super and special while have same button scheme is not comparable" to Street Fighter):
  // each motion now gives one move on a punch and another on a kick (6 specials), and there are three supers. On/off switch
  MORE_MOVES: true,
  // share of the stage a level 1 / level 3 super needs, and wipes back to neutral (level 2 is SUPER_SHARE / SUPER_WIPE above).
  // 0.25 / 0.5 / 0.75 = one, two and three parts of the bar, as in Street Fighter 6
  SUPER1_SHARE: 0.25,
  SUPER3_SHARE: 0.75,
  // startup floor in frames of a skill that cannot hurt anyone (a step or a paint move): the 0.4 s warning is only for attacks
  STEP_MIN: 10,
  // leo 2026-12-23 (card "Yes, fix both"): a super set on the rival's spot lands there only this many px from its painter, else this far ahead.
  // 320 = about 60% of the 528 px the player sees (960 canvas / zoom 200/110), so no super hits a standing fighter anywhere on screen
  SUPER_RANGE: 320,
  // most tiles one super paints in all, however many of its hits land (Starfall's stars): two supers must not refill the bar
  SUPER_TILES: 3,
  // min frames between specials (cooldown) so zoning is not endless
  SPECIAL_CD: 75,
  // shared light attack (a short poke in the painter's shape): startup, active, recovery frames, damage, reach px
  // owner decision 2026-12-20: light pokes are exempt from TELL_MIN; keep them weak (4 dmg), short (62 px) and always blockable
  LIGHT: { startup: 5, active: 3, recovery: 11, dmg: 3, reach: 62 },
  // tell floor in frames: specials and supers must give at least this long a warning (0.4 s)
  TELL_MIN: 24,
  // reflect: view radius of Nocturne's wash in px (index.html), and the speed factor of a shot her fresh wash sends back (gives the attacker a fair warning)
  REFLECT_R: 140,
  REFLECT_SPEED: 0.5,
  // frames a reflected projectile hangs in place before flying back (its own tell)
  REFLECT_HOLD: 24,
  // B2 Wash Guard on L (plan page 12-22, my pick per leo "just do"): the painter's own paint takes the hit instead of the body.
  // startup/active/recovery frames (the same for all 7); a hit on the wash costs owned stage tiles instead of health:
  // costLight for light/low pokes, costHeavy for heavies, sweeps, air attacks and specials, costSuper for supers. With too few tiles the wash is thin: chip as a block.
  // fresh: a hit in the first `fresh` active frames is soaked: no cost, `steal` of the attacker's tiles turn into the defender's, plus the painter's soak.
  // soak values: stop = attacker frozen this many extra frames (Quadra); push = attacker knockback factor (Vektor glance, Namiko carry x2);
  // wrap = attacker stagger frames (Wail); gild = tiles stolen by Gilda (her wash recovers gildSlow frames later); scatter = extra tiles Pointelle paints
  WASH: { startup: 1, active: 36, recovery: 16, fresh: 6, costLight: 1, costHeavy: 2, costSuper: 3, steal: 2, stop: 8, push: 2.5, wrap: 14, gild: 3, gildSlow: 6, scatter: 3 },
  // leo 2026-12-20 (option A): a lunging special rides through light pokes during its lunge; the poke still deals damage (on/off)
  LUNGE_ARMOR_LIGHT: true,
  // longest forward lunge of any special, px
  LUNGE_MAX: 220,
  // projectile pool size
  POOL: 32,
  // shape counter loop on projectile clash: key beats value
  BEATS: { circle: 'line', line: 'point', point: 'circle' },
  // ---- N1 2026-12-21 (leo: "dash and crouch, an air attack and a throw (to beat blocking), simple combos (light into special)") ----
  // crouch: hurtbox height px while crouching (standing pokes, 56-84 px up, pass over it); crouch guard blocks all but air attacks
  CROUCH_H: 54,
  // FIT1: true = a strike made to pass over a crouch still does: its fitted hit area ends at CROUCH_H even where its paint hangs lower; false = it hits what its paint touches
  DUCK: true,
  // dash: frames allowed between the two taps (press to press). leo 2026-12-21 (fresh-player FP1 M4): 10 (0.17 s) was too tight for new players, 16 = 0.27 s
  DASH_TAP: 16,
  // dash: the first tap must be let go within this many frames (8 = 0.13 s); a longer hold is a walk and never dashes
  DASH_HOLD: 8,
  // dash forward: length in frames and distance px (the ease per painter is in PAINTERS dash)
  DASH_F: 14,
  DASH_PX: 150,
  // back-dash: length in frames and distance px
  BACKDASH_F: 14,
  BACKDASH_PX: 110,
  // air attack (J in the air, once per jump): tell = earliest active frame after take-off (the jump is the 0.4 s warning);
  // startup frames after the press; active frames at most; landing recovery frames; damage. Must be blocked standing (overhead).
  AIR: { tell: 24, startup: 6, active: 12, land: 8, dmg: 7 },
  // throw (U, or J+L together): startup, active, whiff recovery frames; reach px past the body edge;
  // hold = frames the grab is shown before the toss (the 0.4 s break window: press L); after = recovery after a toss;
  // dmg; protect = frames after any stun or knockdown in which a fighter cannot be grabbed
  THROW: { startup: 5, active: 2, recovery: 26, reach: 40, hold: 24, after: 14, dmg: 12, protect: 8 },
  // throw break: both fighters are pushed apart for this many frames
  BREAK_F: 12,
  // knockdown after a throw: frames on the floor (no hit can land), toss speed px/s
  KNOCKDOWN: 40,
  TOSS: 420,
  // combo (genre rule, leo 2026-12-21 "following fighting game"): frames after a poke HITS in which K cancels into the special;
  // the defender's hitstun is held for the special's startup plus COMBO_HOLD frames;
  // COMBO_TOTAL = damage of the whole follow-up special, the same for every painter (fair: style changes the look, not the payout)
  COMBO_WIN: 14,
  COMBO_HOLD: 14,
  COMBO_TOTAL: 6,
  // knock-back factor of a combo follow-up that hits: the combo ends the exchange and gives both fighters space
  COMBO_KNOCK: 2,
  // motion inputs (leo 2026-12-21, buttons leo 2026-12-22): 236 + LP or HP = special, 623 = rising special, 214 = third special,
  // 236236 = super. leo 2026-12-22 15:57 (card "motions only"): no special button; every skill has its own motion, on every device.
  // MOTION_WIN = most frames between two steps of the motion, and between the last step and the button
  MOTION_WIN: 12,
  // EASY1 (leo 2026-12-22 "Do you want Easy controls added ... no need to rebalance", "let them know easy mode dealt less damage"):
  // damage factor of a special or super fired with the one Easy button (input ez) instead of its roll; every text shows this value
  EASY_DMG: 0.8,
  // frames an Easy press is remembered while the fighter is still busy
  EASY_BUF: 6,
  // EASY3 (leo 2026-12-27 "do it", all 9 moves on Easy without rolling): O + light kick = the other special of that direction, O + heavy punch = a super,
  // and the direction picks which (as Street Fighter 6 Modern: none = small, away = middle, down = biggest). Two fingers never land on the same frame:
  // steps the second key may come after O, or before it (50 ms). O alone starts this much later
  EASY_PAIR: 3,
  // steps after its press in which a kick or punch still winding up, its key still down, turns into the Easy move instead
  EASY_LATE: 10,
  // steps the light kick keeps being sent while its key stays down on Easy controls, so holding it for the other specials is one kick, not a flurry
  EASY_HOLD: 12,
  // light and heavy versions (KOF, leo 12-22 "kof dothis?"): a skill ends on either button of its family (LP or HP, LK or HK); the heavy
  // one is slower and goes further and harder: frames added to startup and recovery, factors on reach, lunge, shot speed, set-down distance, damage
  // and a longer cooldown (cd factor). spam-check 12-22: 1.25 reach / speed, +4 recovery, same cooldown let a heavy 236 loop win 45-63%
  // vs the average bot (1.15 / +10: 36-50%); a grab keeps its reach
  HEAVY_V: { startup: 4, recovery: 10, reach: 1.1, lunge: 1.2, speed: 1.15, at: 1.3, dmg: 1.1, cd: 1.4 },
  // bots and the CPU use the heavy version past this distance (px)
  BOT_HEAVY_V_DIST: 220,
  // extra recovery frames after a combo follow-up (the combo hands the turn back)
  COMBO_END: 0,
  // ---- FEEL1 2026-12-21 (leo: "the fight feel lackluster", "it does not feel like a fighting game") ----
  // hitstop on/off: on every hit both fighters and all shots freeze, the round clock stops, presses made in the freeze still count
  HITSTOP_ON: true,
  // hitstop frames per hit kind (genre: light ~8, heavy 12-16); multi = each stab of a multi-hit special; armor = hit taken through armour
  HITSTOP: { light: 8, special: 11, super: 16, air: 9, throw: 14, block: 5, multi: 3, armor: 6, heavy: 11, low: 7, sweep: 12 },
  // KO1 (leo 2026-12-26 "Add a short freeze"): the whole fight freezes on the first frame of a super, then the wind-up runs in full, so the rival gets
  // this much more warning. Inside the sim, so both online players freeze on the same frame. Frames (24 = 0.4 s); 0 = no freeze
  SUPER_FREEZE: 24,
  // SIZE1: the same freeze for a level 1 super (a short stop) and a level 3 super (the longest)
  SUPER1_FREEZE: 14, SUPER3_FREEZE: 38,
  // SIZE1 (leo 2026-12-26 "super should not take up such large space"): the most room any attack takes at one moment, px: width (a quarter of the 528 px
  // screen) and height (1.25 fighters). A strike whose reach or height is larger is a shape of this size that runs through it while it is active
  ATTACK_W: 132, ATTACK_H: 138,
  // per-move knockback on/off (off = KNOCK for every hit)
  KNOCK_MV_ON: true,
  // knockback factor on KNOCK per move kind (a poke nudges, a special shoves)
  // proj = any shot (spam-check run 50855131441: a big shove on shots gave Vektor's back-off K spam 38-41%, so shots keep the old push)
  KNOCK_MV: { light: 0.8, special: 1.7, super: 2.2, air: 1.2, proj: 1, heavy: 1.3, low: 0.6, sweep: 1 },
  // a super that hits clean launches into a knockdown: on/off, upward speed px/s, sideways speed px/s
  SUPER_LAUNCH_ON: true,
  SUPER_LAUNCH_VY: 620,
  SUPER_LAUNCH_VX: 300,
  // ---- B1 2026-12-22 (leo: moves "refer to street fighter and kof"; fix 5 "refer to fighting game") ----
  // four attack buttons LP HP LK HK (leo 12-22, none fires a special; keys are the player's, default U I / J K):
  // standing HP heavy, crouching LK low poke, crouching HK sweep, chain light > heavy > special, SF6-style damage scaling.
  // Until batch 2 paints their own moves: standing LK plays LP, crouching LP plays the low poke, standing HK and crouching HP play HP, every air button plays air LP
  // frames between the two presses of a two-button throw (LP+LK) that still count as together (SF6 is lenient the same way)
  THROW_PAIR_F: 3,
  // a chain cancel takes a press made at most this many frames before (an input buffer, as in SF; our guess); a button held longer does not cancel
  CANCEL_BUF: 8,
  // heavy punch, standing HP (SF6 Ken 5HP: startup 10, 8% of health, -2 on block): startup, active, recovery frames, damage, reach px past the body
  // advHit / advBlock: frames the attacker is ahead after a hit / a block (SF style; 5HP -2 on block is SF6 Ken's, +1 on hit is our guess)
  // boxY / boxH: centre height and half height of the hit box (y 54-90 passes over a crouch; 36-84 made HP mash win 36-41%, local 12-22)
  HEAVY: { startup: 10, active: 4, recovery: 18, dmg: 8, reach: 80, advHit: 1, advBlock: -2, boxY: 72, boxH: 18 },
  // low poke, crouching LK (SF6 Ken 2LK: 2%): hits low, so only a crouch guard blocks it
  // advHit stays under the low poke's own startup (5), so a low poke never links into itself (12-22: a +6 low looped forever, spam 41%)
  LOW: { startup: 5, active: 3, recovery: 10, dmg: 2, reach: 64, advHit: 2, advBlock: -2 },
  // sweep, crouching HK: hits low and knocks down; slow to recover, so punishable when blocked
  // a blocked sweep leaves the sweeper 12 frames short (SF sweeps are about -12): punishable
  SWEEP: { startup: 9, active: 4, recovery: 22, dmg: 7, reach: 84, advHit: 0, advBlock: -12 },
  // factor on every painter's special damage (SF6 light Hadoken 6%; ours were 10-12, so 7.5-9)
  SPECIAL_K: 0.75,
  // combo scaling per hit taken in one combo (SF6, DiamondLobby 2023): after a light first hit / after any other first hit; the last value repeats
  SCALE_LIGHT: [1, 0.9, 0.8, 0.7, 0.6, 0.5],
  SCALE_HEAVY: [1, 0.8, 0.8, 0.6, 0.6, 0.5],
  // a super keeps at least this share of its damage at the end of a long combo (SF6 level 1 minimum 30%)
  SCALE_SUPER_MIN: 0.3,
};

// Painters: original characters inspired by art styles (owner decision 2026-12-20: inspired, not the real artists).
// leo 2026-12-20: roster locked at 7, Monolith (block) removed.
// btn: 'k' = the move ends on a kick (LK or HK); otherwise on a punch (LP or HP). leo 12-22 "all punch???": each move takes the
// button that fits it (low slides and leg strikes kick, thrown shots and grabs punch), so motion and button both differ.
// Move names (special, rise, back, sup .name) are the one list: the command list and the shouted names read them (movelist-check).
// Shape class drives clashes. special: the faction attack; defence: kind = how the view draws the wash, soak = what a fresh wash does (CONFIG.WASH).
// startup/active/recovery in frames; speed px/s; size px; dmg per hit.
// N1 2026-12-21 air: the air attack's hit shape in the painter's style (box centre dx forward, dy above the feet; circle uses w/2), all about 2,800 px2 and reaching 70 px in front;
// dash: the dash ease in the painter's motion style (same length and distance for all)
// optional per special: cd = cooldown frames (default SPECIAL_CD); blockRecover = recovery frames left when a melee special is blocked (default SAFE_RECOVER)
const PAINTERS = [
  // K4 2026-12-20: speed 420 -> 480, dmg 10 -> 11 (39% after every special got the 0.4 s floor)
  // N1 2026-12-21 (new moves, 120-seed fairness 47-52%): dmg 11 -> 10 (59% with combos: its point-blank comet always lands the follow-up)
  // B2 623 Rising Swirl (renamed from Rising Whorl 12-22: clearer when shouted): a yellow spiral stroke climbs in front (2 hits). 214 Night Flame: a dark flame stroke lunges low (crouch to block)
  { id: 'swirl', name: 'Nocturne', cls: 'circle', color: '#386c9f', accent: '#dddc8e',
    special: { name: 'Spiral Comet', kind: 'proj', shape: 'circle', startup: 16, recovery: 18, speed: 480, size: 22, dmg: 9.5, y: 60 },
    rise: { name: 'Rising Swirl', kind: 'melee', shape: 'circle', startup: 24, active: 10, recovery: 26, reach: 60, h: 150, y: 120, dmg: 5, multi: 2, cd: 60 },
    back: { name: 'Night Flame', btn: 'k', kind: 'melee', shape: 'rect', startup: 24, active: 8, recovery: 24, reach: 90, h: 30, y: 15, dmg: 10, lunge: 110, hl: 1, cd: 75, blockRecover: 16 },
    // B4 super Swirling Starfall: five swirling stars gather over the rival's spot, then fall (70 px apart; one lands)
    sup: { name: 'Swirling Starfall', kind: 'proj', shape: 'circle', startup: 34, recovery: 36, onFoe: 1, fall: 1, count: 3, gap: 41, speed: 480, size: 24, y: 300, dmg: 22 },
    // MORE1 236 K: a yellow moon thrown high that drops (over a crouch, onto a shooter). 623 K: a dark cypress flame grows out of the floor ahead. 214 P: she whirls back; shots pass through her
    special2: { name: 'Falling Moon', btn: 'k', kind: 'proj', shape: 'circle', startup: 24, recovery: 24, speed: 230, up: 420, grav: 900, size: 24, dmg: 10, y: 80, cd: 100 },
    rise2: { name: 'Cypress Flame', btn: 'k', kind: 'mine', shape: 'circle', startup: 24, recovery: 26, at: 130, size: 46, dmg: 10, y: 70, fuse: 8, life: 10, cd: 130 },
    back2: { name: 'Whirl Away', kind: 'step', startup: 10, active: 12, recovery: 12, dist: -150, cd: 60 },
    // level 1: a yellow crescent cut all in one stroke. level 3: a vortex opens under the rival and drags them in
    sup1: { name: 'Crescent Stroke', btn: 'k', kind: 'melee', shape: 'circle', startup: 26, active: 8, recovery: 30, reach: 130, h: 130, y: 65, dmg: 15 },
    sup3: { name: 'Endless Night', kind: 'mine', shape: 'circle', startup: 40, recovery: 34, onFoe: 1, size: 65, y: 66, fuse: 24, life: 10, dmg: 38 },
    defence: { kind: 'reflect', soak: 'reflect' },
    air: { shape: 'circle', dx: 40, dy: 14, w: 60, h: 60 }, dash: 'smooth' },
  // leo 2026-12-20 "Quadra spams K and wins": bar reach 380 -> 320 (380 covered the whole camera view), -4 on block (blockRecover 14 vs BLOCKSTUN 10), cooldown 85; dmg stays 10 (12 won 70% once the CPU counters blocked hits)
  // B2 623 Vertical Line: a black bar shoots straight up. 214 Red Panel: a hop, then a red panel stamps down (overhead: stand to block)
  { id: 'grid', name: 'Quadra', cls: 'line', color: '#e03128', accent: '#f5d10e',
    special: { name: 'Ruler Rush', kind: 'melee', shape: 'rect', startup: 24, active: 6, recovery: 24, reach: 320, h: 18, dmg: 10, y: 66, cd: 85, blockRecover: 14 },
    rise: { name: 'Vertical Line', btn: 'k', kind: 'melee', shape: 'rect', startup: 24, active: 8, recovery: 28, reach: 60, h: 220, y: 130, dmg: 11, cd: 60 },
    back: { name: 'Red Panel', kind: 'melee', shape: 'rect', startup: 30, active: 6, recovery: 24, reach: 70, h: 80, y: 60, dmg: 12, lunge: 60, hl: 2, cd: 75, blockRecover: 16 },
    // B4 super Composition: grid lines close on the rival's spot (at most SUPER_RANGE away) for 0.47 s after its 0.57 s wind-up (fuse 40 -> 28 in B4 tuning; a back dash still gets out), then the cells fill red, yellow, blue
    sup: { name: 'Composition', kind: 'mine', shape: 'rect', startup: 34, recovery: 30, onFoe: 1, size: 100, y: 0, fuse: 28, life: 8, dmg: 28 },
    // MORE1 236 K: a black line ruled along the floor (low). 623 P: a yellow square carried up in a short hop. 214 K: a blue block stands in the way for 1.5 s and stops shots
    special2: { name: 'Black Line', btn: 'k', kind: 'melee', shape: 'rect', startup: 24, active: 6, recovery: 20, reach: 190, h: 18, y: 9, dmg: 10, hl: 1, kd: 1, cd: 85, blockRecover: 18 },
    rise2: { name: 'Yellow Square', kind: 'melee', shape: 'rect', startup: 24, active: 8, recovery: 24, reach: 70, h: 70, y: 70, dmg: 10, lunge: 70, hop: 620, cd: 50 },
    back2: { name: 'Blue Block', btn: 'k', kind: 'mine', shape: 'rect', startup: 24, recovery: 18, at: 110, size: 70, dmg: 7, y: 0, fuse: 0, life: 90, cd: 90 },
    // level 1: three flat panels slammed in line. level 3: every cell of the grid in front of her fills at once
    sup1: { name: 'Three Panels', btn: 'k', kind: 'melee', shape: 'rect', startup: 26, active: 8, recovery: 32, reach: 180, h: 70, y: 60, dmg: 15, lunge: 60 },
    sup3: { name: 'Full Grid', kind: 'melee', shape: 'rect', startup: 40, active: 10, recovery: 38, reach: 300, h: 136, y: 68, dmg: 38 },
    defence: { kind: 'wall', soak: 'stop' },
    air: { shape: 'rect', dx: 56, dy: -10, w: 28, h: 100 }, dash: 'step' },
  // leo 2026-12-20 "Vektor spams K and wins": startup 16 -> 20 and speed 560 -> 500 (41% of hits came under 0.4 s warning), cooldown 80; K4: the fan lands once (first triangle), so dmg per volley 12
  // N1 2026-12-21 (new moves, 120-seed fairness 47-52%): dmg 12 -> 11, cooldown 80 -> 85 (54-55% with combos and motion specials)
  // B2 623 Diagonal Snap: one shard flies up at 45 degrees. 214 Orbit Mine: a circle hangs 200 px ahead and bursts after 1 s
  { id: 'constellation', name: 'Vektor', cls: 'point', color: '#a34928', accent: '#bf974d',
    // FIT2: cd 85 -> 82, dmg 10.2 -> 10 (with the hit areas fitted to the paint a mashed heavy punch beat the CPU Vektor in 38% of matches, before 29%)
    special: { name: 'Shard Storm', kind: 'proj', shape: 'tri', startup: 20, recovery: 18, speed: 500, size: 14, dmg: 10, y: 60, count: 3, spread: 120, cd: 82 },
    rise: { name: 'Diagonal Snap', btn: 'k', kind: 'proj', shape: 'tri', startup: 24, recovery: 26, speed: 420, rise: 1, size: 18, dmg: 9, y: 90, cd: 60 },
    back: { name: 'Orbit Mine', kind: 'mine', shape: 'circle', startup: 24, recovery: 24, at: 200, size: 40, dmg: 9, y: 100, fuse: 60, life: 8, cd: 120 },
    // B4 super Convergence: triangles fly in from every edge to the rival's spot, meeting 0.47 s after its 0.57 s wind-up (fuse 40 -> 28)
    sup: { name: 'Convergence', kind: 'mine', shape: 'circle', startup: 34, recovery: 30, onFoe: 1, size: 50, y: 70, fuse: 28, life: 8, dmg: 26 },
    // MORE1 236 K: a circle flies out and comes back. 623 P: a sharp triangle thrust straight up beside him. 214 K: a wedge drops from the sky 200 px ahead
    special2: { name: 'Circle Return', btn: 'k', kind: 'proj', shape: 'circle', startup: 24, recovery: 36, speed: 330, size: 22, dmg: 9, y: 60, turn: 42, cd: 165 },
    rise2: { name: 'Acute Angle', kind: 'melee', shape: 'rect', startup: 24, active: 8, recovery: 28, reach: 70, h: 170, y: 115, dmg: 10, cd: 60 },
    back2: { name: 'Falling Wedge', btn: 'k', kind: 'proj', shape: 'tri', startup: 24, recovery: 26, at: 200, fall: 1, speed: 420, size: 34, dmg: 9, y: 260, cd: 80 },
    // level 1: one long straight line. level 3: the point where every line meets, over the rival
    sup1: { name: 'Tangent Line', btn: 'k', kind: 'melee', shape: 'rect', startup: 26, active: 6, recovery: 32, reach: 240, h: 22, y: 66, dmg: 12 },
    sup3: { name: 'Point Of Origin', kind: 'mine', shape: 'circle', startup: 40, recovery: 34, onFoe: 1, size: 65, y: 66, fuse: 24, life: 10, dmg: 38 },
    defence: { kind: 'reflect', soak: 'glance' },
    air: { shape: 'circle', dx: 40, dy: 0, w: 60, h: 60 }, dash: 'sharp' },
  // K4 2026-12-20: cooldown 110 (hold back + K beat the in-game CPU 38% at 90, 32 seeds)
  // leo 2026-12-21 (F2 card, "go on"): special dmg 13 -> 12 (Gilda 56% overall, 65 vs Namiko; run-F2-fairness-120seeds)
  // B2 623 Golden Branch: spiral branches rise in front (3 hits). 214 Golden Embrace: command grab, tiles close around the foe (no block, no wash)
  { id: 'mosaic', name: 'Gilda', cls: 'block', color: '#c9962b', accent: '#3b6e4a',
    // leo 12-22 motions only: cd 110 -> 122, as a 236 + HP loop won 36% vs the average CPU (spam gate 35%); botpanel mosaic 54 -> 53
    special: { name: 'Golden Tile', kind: 'proj', shape: 'circle', startup: 20, recovery: 24, speed: 260, size: 30, dmg: 11, y: 60, cd: 100 },
    rise: { name: 'Golden Branch', kind: 'melee', shape: 'rect', startup: 24, active: 12, recovery: 26, reach: 90, h: 160, y: 110, dmg: 3.5, multi: 3, cd: 60 },
    back: { name: 'Golden Embrace', kind: 'grab', startup: 24, active: 4, recovery: 34, reach: 70, dmg: 14, cd: 90 },
    // B4 super Tree of Life: a grab super; a gold tree wraps the rival (no block, no wash). dmg 30 -> 26: Gilda 54-55 with 30
    sup: { name: 'Tree of Life', kind: 'grab', startup: 34, active: 6, recovery: 40, reach: 90, dmg: 26 },
    // MORE1 236 K: a wall of gold tiles walked forward; light pokes do not stop it. 623 K: she snatches a jumper out of the air. 214 K: gold leaf laid on the floor, 2 tiles, no hit
    special2: { name: 'Mosaic March', btn: 'k', kind: 'melee', shape: 'rect', startup: 26, active: 8, recovery: 24, reach: 60, h: 90, y: 60, dmg: 11, lunge: 150, armor: 1, cd: 95, blockRecover: 15 },
    rise2: { name: 'Gilded Snatch', btn: 'k', kind: 'grab', air: 1, startup: 24, active: 10, recovery: 30, reach: 80, dmg: 14, cd: 75 },
    back2: { name: 'Gold Leaf', btn: 'k', kind: 'paint', startup: 20, active: 1, recovery: 26, tiles: 2, cd: 200 },
    // level 1: a slab of tiles pushed over. level 3: a grab that covers the rival in gold
    sup1: { name: 'Falling Gold', btn: 'k', kind: 'melee', shape: 'rect', startup: 26, active: 8, recovery: 32, reach: 100, h: 130, y: 65, dmg: 15, lunge: 80 },
    sup3: { name: 'Golden Age', kind: 'grab', startup: 40, active: 8, recovery: 44, reach: 110, dmg: 38 },
    defence: { kind: 'armor', soak: 'gild' },
    air: { shape: 'rect', dx: 43, dy: 10, w: 54, h: 54 }, dash: 'slow' },
  // leo 2026-12-20 (option A follow-up): the armoured lunge is a big commitment, so it is -5 when blocked (blockRecover 15: too short for a poke to punish, but the turn is lost); dmg 11 -> 10
  // leo 2026-12-21 (F2 card, "go on"): special dmg 10 -> 11 (Namiko 44% overall, 35 vs Quadra and Gilda)
  // N1 2026-12-21 (new moves, 120-seed fairness 47-52%): dmg 11 -> 12, cooldown 110 -> 100, curl centre y 120 -> 100 so the crash also hits a crouch (40-42%)
  // B2 623 Rising Crest: a curl rises like a breaking wave. 214 Undertow: a long low sliding wave (crouch to block)
  { id: 'wave', name: 'Namiko', cls: 'circle', color: '#1e2a43', accent: '#d9d4b3',
    // B4 2026-12-23 (leo "do all": even the fighters): Namiko won 43-46; Wave Claw recovery 22 -> 21, dmg 12 -> 13, cd 100 -> 85 (48-53 all, 96 seeds)
    special: { name: 'Wave Claw', kind: 'melee', shape: 'circle', startup: 24, active: 8, recovery: 19, reach: 140, h: 120, dmg: 12, y: 100, lunge: 120, blockRecover: 15, cd: 95 },
    rise: { name: 'Rising Crest', btn: 'k', kind: 'melee', shape: 'circle', startup: 24, active: 8, recovery: 26, reach: 80, h: 170, y: 120, dmg: 10, lunge: 40, cd: 60 },
    back: { name: 'Undertow', btn: 'k', kind: 'melee', shape: 'rect', startup: 24, active: 10, recovery: 24, reach: 80, h: 26, y: 13, dmg: 11, lunge: 150, hl: 1, cd: 75, blockRecover: 16 },
    // B4 super Great Wave: one tall curl crosses the whole screen (too tall to jump: wash or guard it)
    // startup 34 -> 30, recovery 30 -> 26, speed 420 -> 480 (B4 tuning: Namiko 44 with the slower wave)
    sup: { name: 'Great Wave', btn: 'k', kind: 'proj', shape: 'circle', startup: 30, recovery: 26, speed: 480, size: 56, y: 56, dmg: 30 },
    // MORE1 236 K: she rides a breaker over and down (overhead: stand to block). 623 P: foam bursts upward (3 hits). 214 P: a hooked current drags the rival to her
    special2: { name: 'Breaker Kick', btn: 'k', kind: 'melee', shape: 'circle', startup: 26, active: 8, recovery: 18, reach: 76, h: 90, y: 30, dmg: 10, lunge: 140, hop: 560, hl: 2, cd: 50, blockRecover: 13 },
    rise2: { name: 'Water Spout', kind: 'melee', shape: 'circle', startup: 24, active: 10, recovery: 26, reach: 70, h: 150, y: 115, dmg: 3.4, multi: 3, cd: 50 },
    back2: { name: 'Rip Current', kind: 'melee', shape: 'rect', startup: 24, active: 8, recovery: 22, reach: 170, h: 40, y: 50, dmg: 8, pull: 1, cd: 60, blockRecover: 16 },
    // level 1: a double crest she runs in with. level 3: a wall of water falls in front of her
    sup1: { name: 'Twin Crest', kind: 'melee', shape: 'circle', startup: 26, active: 8, recovery: 30, reach: 110, h: 120, y: 62, dmg: 15, lunge: 120 },
    sup3: { name: 'Mountain Of Water', btn: 'k', kind: 'melee', shape: 'rect', startup: 40, active: 12, recovery: 38, reach: 260, h: 136, y: 68, dmg: 38 },
    defence: { kind: 'wall', soak: 'carry' },
    air: { shape: 'circle', dx: 40, dy: 20, w: 60, h: 60 }, dash: 'surge' },
  // K4 2026-12-20: cooldown 90, dmg 12 -> 11 (59% after the K4 fixes)
  // N1 2026-12-21 (new moves, 120-seed fairness 47-52%): cooldown stays 90 (100 tried while tuning)
  // B2 623 Bending Rail: a diagonal rail sweeps up. 214 Scream Counter: a stance that catches a strike and answers with bands (shots and throws are not caught); it catches only after its 0.4 s wind-up, so the stance is the striker's tell
  { id: 'howl', name: 'Wail', cls: 'line', color: '#c3561e', accent: '#2e372e',
    special: { name: 'Howling Ripple', kind: 'proj', shape: 'rect', startup: 18, recovery: 18, speed: 360, size: 34, dmg: 11, y: 0, ground: true, cd: 90 },
    rise: { name: 'Bending Rail', btn: 'k', kind: 'melee', shape: 'rect', startup: 24, active: 8, recovery: 26, reach: 110, h: 120, y: 140, dmg: 10, cd: 60 },
    back: { name: 'Scream Counter', kind: 'counter', startup: 24, active: 24, recovery: 26, dmg: 9, cd: 90 },
    // B4 super The Howl: the sky bands warp and a wide ring of bands bursts round her
    sup: { name: 'The Howl', kind: 'melee', shape: 'rect', startup: 34, active: 12, recovery: 34, reach: 170, h: 136, y: 68, dmg: 24 },
    // MORE1 236 K: a long railing kick that steps in. 623 P: bands burst all round her. 214 K: a stance that swallows a shot and lets it out again along the floor
    special2: { name: 'Bridge Kick', btn: 'k', kind: 'melee', shape: 'rect', startup: 24, active: 6, recovery: 24, reach: 110, h: 30, y: 62, dmg: 10, lunge: 80, cd: 85, blockRecover: 15 },
    rise2: { name: 'Broken Cry', kind: 'melee', shape: 'rect', around: 1, startup: 24, active: 8, recovery: 28, reach: 180, h: 120, y: 62, dmg: 9, cd: 80 },
    back2: { name: 'Swallowed Echo', btn: 'k', kind: 'counter', shots: 1, startup: 10, active: 34, recovery: 20, dmg: 9, cd: 100 },
    // level 1: a counter; the strike that lands on it is answered by a scream. level 3: the whole sky shakes round her
    sup1: { name: 'Silent Scream', btn: 'k', kind: 'counter', startup: 24, active: 36, recovery: 30, dmg: 18 },
    sup3: { name: 'Blood Red Sky', kind: 'melee', shape: 'rect', around: 1, startup: 40, active: 12, recovery: 38, reach: 440, h: 136, y: 68, dmg: 38 },
    defence: { kind: 'wall', soak: 'wrap' },
    air: { shape: 'rect', dx: 30, dy: 10, w: 80, h: 35 }, dash: 'smooth' },
  // leo 2026-12-20 (option A follow-up): dot rush -5 on block (blockRecover 15), cooldown 90
  // N1 2026-12-21 (new moves, 120-seed fairness 47-52%): cooldown 110 -> 90, blockRecover 15 -> 14 (-4 on block; 40-46% once the CPU ducks pokes)
  // B2 623 Parasol Rise: the parasol opens and dots rise (4 hits). 214 Dot Field: a 120 px patch of dots on the floor, 2 s (gone about 1 s before the next can be set), hurts the foe who stands in it (crouch to block)
  { id: 'dot', name: 'Pointelle', cls: 'point', color: '#2d4f8a', accent: '#e8d26a',
    // leo 12-22 motions only: rolled motions cost Pointelle most (botpanel 96 seeds: 41%, combined build 44%); Dot Rush dmg 2 -> 2.4,
    // recovery 20 -> 16, cd 90 -> 80 brought her to 47 with every painter 46-54
    // 2026-12-23 (after the 3 tile cap): Dot Rush cooldown 80 -> 105; with fewer supers she won 58% of expert rounds, 55% at 105 (tiles were 51%)
    // B4 2026-12-23 (leo "do all": even the fighters, 47-53): Pointelle won 55-56 with or without supers; recovery 16 -> 19, lunge 100 -> 70
    special: { name: 'Dot Rush', btn: 'k', kind: 'melee', shape: 'dots', startup: 24, active: 12, recovery: 19, reach: 150, h: 90, dmg: 2.3, y: 55, multi: 6, lunge: 70, cd: 112, blockRecover: 14 },
    rise: { name: 'Parasol Rise', kind: 'melee', shape: 'circle', startup: 24, active: 12, recovery: 26, reach: 70, h: 140, y: 130, dmg: 2.5, multi: 4, cd: 60 },
    back: { name: 'Dot Field', kind: 'field', shape: 'field', startup: 24, recovery: 24, at: 160, size: 120, dmg: 3, y: 0, life: 120, rehit: 30, hl: 1, cd: 210 },
    // B4 super Thousand Dots: a storm of dots bursts in front of her, one box (the old super's first dot launched, so it dealt 4.8). dmg 26 -> 22 (Pointelle 58 at 26)
    sup: { name: 'Thousand Dots', btn: 'k', kind: 'melee', shape: 'rect', startup: 34, active: 10, recovery: 34, reach: 140, h: 136, y: 68, dmg: 22 },
    // MORE1 236 P: she breaks into dots and comes together 170 px on, past the rival. 623 K: she floats up on the parasol and drops (overhead). 214 K: she leaves a cloud of dots behind her that bursts
    special2: { name: 'Scatter Step', kind: 'step', startup: 12, active: 12, recovery: 12, dist: 170, cd: 75 },
    rise2: { name: 'Parasol Drop', btn: 'k', kind: 'melee', shape: 'circle', startup: 28, active: 8, recovery: 24, reach: 70, h: 90, y: 30, dmg: 9, lunge: 90, hop: 600, hl: 2, cd: 85, blockRecover: 16 },
    back2: { name: 'Dot Decoy', btn: 'k', kind: 'mine', shape: 'circle', startup: 24, recovery: 18, at: 120, size: 44, dmg: 8, y: 55, fuse: 14, life: 10, lunge: -100, cd: 130 },
    // level 1: one wide spray of the brush. level 3: the whole picture comes together in front of her
    sup1: { name: 'Colour Spray', kind: 'melee', shape: 'rect', startup: 26, active: 8, recovery: 32, reach: 120, h: 100, y: 60, dmg: 14, lunge: 40 },
    sup3: { name: 'Every Dot At Once', btn: 'k', kind: 'melee', shape: 'circle', startup: 40, active: 12, recovery: 38, reach: 240, h: 136, y: 68, dmg: 36 },
    defence: { kind: 'reflect', soak: 'scatter' },
    air: { shape: 'rect', dx: 43, dy: 6, w: 54, h: 54 }, dash: 'stipple' },
];
// ===================== end CONFIG =====================
// start a skill in its light (hv 0) or heavy (hv 1) version; its cooldown is the version's
function startSpec(g, a, mv, hv) { startMove(g, a, mv); a.hv = hv ? 1 : 0; a.cd = specOf(a, mv).cd || CONFIG.SPECIAL_CD; }
// heavy versions, built once from the light data (specOf picks them when the skill was started with HP or HK)
function heavyOf(s) {
  const H = CONFIG.HEAVY_V, o = Object.assign({}, s);
  o.startup = s.startup + H.startup; o.recovery = s.recovery + H.recovery; o.dmg = s.dmg * H.dmg;
  if (s.reach && s.kind !== 'grab') o.reach = s.reach * H.reach;
  if (s.lunge) o.lunge = s.lunge * H.lunge;
  if (s.dist) o.dist = s.dist * H.lunge;
  if (s.speed) o.speed = s.speed * H.speed;
  if (s.at) o.at = s.at * H.at;
  o.cd = Math.round((s.cd || CONFIG.SPECIAL_CD) * H.cd);
  return o;
}
// p.heavy[slot] = the heavy version of each special
for (const p of PAINTERS) { p.heavy = {}; for (const k of ['special', 'rise', 'back', 'special2', 'rise2', 'back2']) p.heavy[k] = heavyOf(p[k]); }

const DT = 1 / CONFIG.HZ;
const ST = { IDLE: 0, MOVE: 1, HITSTUN: 2, BLOCKSTUN: 3, KO: 4, DASH: 5, GRABBED: 6, DOWN: 7 };
const MV = { NONE: 0, LIGHT: 1, SPECIAL: 2, DEFENCE: 3, SUPER: 4, AIR: 5, THROW: 6, HEAVY: 7, LOW: 8, SWEEP: 9, RISE: 10, BACK: 11, SPECIAL2: 12, RISE2: 13, BACK2: 14, SUPER1: 15, SUPER3: 16 };
// the painter's data slot of each skill, by MV: 236, 623 and 214 on their own button, the same motions on the other family (MORE1), and the supers
// (236236 level 2, 236236 on the other family level 1, 214214 level 3). '' = not a skill
const SLOT = ['', '', 'special', '', 'sup', '', '', '', '', '', 'rise', 'back', 'special2', 'rise2', 'back2', 'sup1', 'sup3'];
// the move data of a skill (a move that is not one reads the 236); a.hv = heavy version
function specOf(a, mv) { const k = SLOT[mv] || 'special'; return a.hv && !isSuper(mv) ? a.p.heavy[k] : a.p[k]; }
function isSuper(mv) { return mv === MV.SUPER || mv === MV.SUPER1 || mv === MV.SUPER3; }
// share of the stage each super needs, and wipes
function superNeed(mv) { return mv === MV.SUPER1 ? CONFIG.SUPER1_SHARE : mv === MV.SUPER3 ? CONFIG.SUPER3_SHARE : CONFIG.SUPER_SHARE; }
// frames the fight stands still when a super starts, by level
function superFreeze(mv) { return mv === MV.SUPER1 ? CONFIG.SUPER1_FREEZE : mv === MV.SUPER3 ? CONFIG.SUPER3_FREEZE : CONFIG.SUPER_FREEZE; }
function superWipe(mv) { return mv === MV.SUPER ? CONFIG.SUPER_WIPE : superNeed(mv); }
// KO1: frames left of the freeze that opens a super (0 = not in it); read from the fighter's own state, so a rolled back frame shows the same
function superStop(a) { return a.st === ST.MOVE && isSuper(a.mv) && a.mf === 1 ? a.hs : 0; }
function isSpec(mv) { return !!SLOT[mv]; }
const MOVE_NAMES = ['none', 'light', 'special', 'defence', 'super', 'air', 'throw', 'heavy', 'low', 'sweep', 'rise', 'back', 'special2', 'rise2', 'back2', 'super1', 'super3'];

// FIT1 (leo 2026-12-27 "redraw everyone hit box"): the hit area of every attack, fitted to its solid paint by game/tools/hitfit.js (do not edit by hand).
// 3 numbers = a circle [middle x, middle y, radius], 4 = a box [middle x, middle y, half width, half height], as shares of the box the painting is drawn over
// FIT-START
const FIT = {
  swirl: { light: [-0.005, 0.214, 1.038, 0.976], heavy: [0.271, -0.611, 0.754, 0.981], rise2: [0.007, -0.228, 1.058, 1.264], super1: [0.087, -0.015, 1.087] },
  grid: { light: [0.086, 0, 0.946, 1.095], heavy: [0.196, -0.333, 0.838, 1.111], low: [0.005, 1, 1.026, 1.111], special2: [0.056, 0, 1.071, 1], rise2: [0.048, -0.038, 1.286, 0.876], back2: [0.005, -0.086, 1.005, 0.952], super1: [0.043, -0.148, 0.982, 0.843], super3: [0.098, -0.02, 1.038, 0.725] },
  constellation: { light: [0.21, 0.56, 0.801, 0.798], special: [-0.071, -0.024, 1.095], heavy: [0.154, -0.685, 0.804, 0.796], low: [-0.104, -0.014, 0.99, 0.792], sweep: [-0.107, -0.014, 0.988, 0.792], rise: [-0.056, -0.019, 1.185], rise2: [0.243, -0.039, 0.786, 0.976], back2: [0, 0.392, 0.912] },
  mosaic: { light: [0.183, 0, 0.839, 1.024], heavy: [0.142, 0, 0.875, 1.037], special2: [0.044, 0.011, 1.144, 1.033], super1: [0.01, -0.013, 1.137, 0.977] },
  wave: { light: [0.269, -0.286, 0.839, 0.976], special: [0.072, 0.05, 1.022], super: [0.042, -0.161, 1.262, 0.929], heavy: [0.238, 0.009, 0.879, 0.972], low: [0.109, 0, 1.016, 0.972], sweep: [0.111, 0, 1.016, 0.972], rise: [0.067, 0.05, 1.017], back: [0.108, 0, 1.017, 0.974], special2: [0.061, 0, 1.079], back2: [0.053, 0.008, 1.003, 0.858], super1: [0.03, -0.055, 1.036], super3: [0.149, -0.272, 0.917, 0.654] },
  howl: { light: [0.151, -0.012, 0.86, 1.083], special: [-0.039, -0.088, 0.941, 0.931], super: [0, -0.005, 1.045], air: [0.075, -0.019, 0.942, 1.086], heavy: [0.138, -0.019, 0.879, 1.093], low: [0.073, -0.014, 0.938, 1.069], sweep: [0.075, -0.028, 0.933, 1.083], rise: [-0.006, -0.006, 1.073], special2: [0.112, 0.056, 1.088, 0.967], rise2: [0.04, 0.008, 1.01, 0.964], super3: [0.172, 0.007, 1.101, 1.027] },
  dot: { light: [0.097, -0.012, 0.914, 0.964], special: [0.045, 0.007, 0.985, 0.963], super: [0.043, 0.01, 0.987, 0.961], heavy: [0.083, -0.009, 0.933, 0.954], rise2: [-0.01, 0.01, 1.095], super1: [0.161, -0.077, 0.989, 0.837] },
};
// FIT-END
for (const p of PAINTERS) { const F = FIT[p.id] || {}; p.fit = MOVE_NAMES.map(n => F[n] || null); }

// dash position tables (share of the distance done after frame i), one per motion style; plain arithmetic only, so every browser gets the same bits (rollback)
function easeAt(name, t) {
  if (name === 'sharp') return 1 - (1 - t) * (1 - t);
  if (name === 'slow') return t * t * t * (t * (t * 6 - 15) + 10);
  if (name === 'surge') { if (t < 0.8) { const u = t / 0.8; return 1.1 * u * u * (3 - 2 * u); } const v = (t - 0.8) / 0.2; return 1.1 - 0.1 * v * v * (3 - 2 * v); }
  return t * t * (3 - 2 * t);
}
function heldSteps(F, n) {
  // n held steps: each step moves on its first 2 frames, then holds (grid: 3 dead stops; dots: 4 dabs)
  const P = new Float64Array(F + 1), L = F / n; let sum = 0;
  for (let i = 1; i <= F; i++) { const k = Math.floor((i - 1) / L), o = (i - 1) - k * L; if (o < 2) sum += 1; P[i] = sum; }
  for (let i = 1; i <= F; i++) P[i] /= sum;
  return P;
}
function dashTable(name, F) {
  if (name === 'step') return heldSteps(F, 3);
  if (name === 'stipple') return heldSteps(F, 4);
  const P = new Float64Array(F + 1);
  for (let i = 1; i <= F; i++) P[i] = easeAt(name, i / F);
  P[F] = 1;
  return P;
}
const DASH_E = {}, BACK_E = {};
for (let i = 0; i < PAINTERS.length; i++) { const n = PAINTERS[i].dash; DASH_E[n] = dashTable(n, CONFIG.DASH_F); BACK_E[n] = dashTable(n, CONFIG.BACKDASH_F); }

function makeFighter(side) {
  return { side, p: null, x: 0, y: 0, vx: 0, vy: 0, face: 1, hp: 0, st: ST.IDLE, stun: 0,
    mv: MV.NONE, mf: 0, hitDone: 0, multiLeft: 0, cd: 0, blocking: false, defOn: false,
    moveStart: 0, wins: 0,
    crouch: false, airT: 0, airUsed: false, airSu: 0, landed: 0, grab: 0, protect: 0, combo: 0, comboUntil: -1,
    dashDir: 0, dashX0: 0, pFwd: false, pBack: false, pDef: false, tapF: -99, tapB: -99, mq: 0, mqF: -99, tback: 0, chain: 0, pAtk: 0, pressH: -99, pressS: -99, hv: 0, hs: 0, hsBuf: 0, cHits: 0, cHeavy: 0, cMs: -1, defSlow: 0, washMs: -1, m6: 0, m6F: -99, m4: 0, m4F: -99, ez: 0, pEz: false, pressE: -99, tk: 0, eQ: 0, eT: -99, eM: 0, eD: 0, eK: 0, eP: 0, lkT: -99, hpT: -99, eNo: -999, eNeed: 0, m8: 0, m8F: -99, painted: 0, supPainted: 0, superMark: 0 };
}

function makeGame() {
  const g = { f: [makeFighter(0), makeFighter(1)], frame: 0, over: false, winner: -1,
    tiles: new Int8Array(CONFIG.TILES), proj: [], log: null, inv: null, onHit: null };
  for (let i = 0; i < CONFIG.POOL; i++) g.proj.push({ on: false, owner: 0, x: 0, y: 0, vx: 0, vy: 0, size: 0, shape: 'circle', cls: 'circle', dmg: 0, born: 0, moveStart: 0, ground: false, mv: 0, hold: 0, fuse: 0, life: -1, rehit: 0, hl: 0, grav: 0, turn: 0, painted: 0 });
  return g;
}

function resetRound(g, p0, p1) {
  const ps = [p0, p1];
  for (let i = 0; i < 2; i++) {
    const a = g.f[i];
    a.p = PAINTERS[ps[i]]; a.x = i ? CONFIG.ARENA_W * 0.7 : CONFIG.ARENA_W * 0.3; a.y = 0; a.vx = 0; a.vy = 0;
    a.face = i ? -1 : 1; a.hp = CONFIG.HP; a.st = ST.IDLE; a.stun = 0; a.mv = MV.NONE; a.mf = 0;
    a.hitDone = 0; a.multiLeft = 0; a.cd = 0; a.blocking = false; a.defOn = false; a.moveStart = 0;
    a.crouch = false; a.airT = 0; a.airUsed = false; a.airSu = 0; a.landed = 0; a.grab = 0; a.protect = 0; a.combo = 0; a.comboUntil = -1;
    a.dashDir = 0; a.dashX0 = 0; a.pFwd = false; a.pBack = false; a.pDef = false; a.tapF = -99; a.tapB = -99; a.mq = 0; a.mqF = -99; a.tback = 0; a.chain = 0; a.pAtk = 0; a.pressH = -99; a.pressS = -99; a.hv = 0; a.hs = 0; a.hsBuf = 0; a.cHits = 0; a.cHeavy = 0; a.cMs = -1; a.defSlow = 0; a.washMs = -1; a.m6 = 0; a.m6F = -99; a.m4 = 0; a.m4F = -99; a.ez = 0; a.pEz = false; a.pressE = -99; a.tk = 0; a.eQ = 0; a.eT = -99; a.eM = 0; a.eD = 0; a.eK = 0; a.eP = 0; a.lkT = -99; a.hpT = -99; a.eNo = -999; a.eNeed = 0; a.m8 = 0; a.m8F = -99; a.painted = 0; a.supPainted = 0; a.superMark = 0;
  }
  for (let i = 0; i < g.proj.length; i++) g.proj[i].on = false;
  g.tiles.fill(-1); g.frame = 0; g.over = false; g.winner = -1;
}

// input object per fighter, reused every frame: {left,right,up,down,light,special,defence,super}; throw = light + defence together
// inputs are actions, never keys (the player rebinds keys in the page): lp, hp, lk, hk = the four attacks,
// df = the painter's own defence (leo 12-22: "L as unique defence different from walking back")
function makeInput() { return { left: false, right: false, up: false, down: false, lp: false, lk: false, hp: false, hk: false, df: false, ez: false }; }

function shareOf(g, side) {
  let n = 0; for (let i = 0; i < CONFIG.TILES; i++) if (g.tiles[i] === side) n++;
  return n / CONFIG.TILES;
}

function paint(g, side, x, n) {
  const tw = CONFIG.ARENA_W / CONFIG.TILES;
  const c = Math.max(0, Math.min(CONFIG.TILES - 1, Math.floor(x / tw)));
  // paint the tile under the hit, then outward, skipping tiles already ours
  let done = 0;
  for (let r = 0; r < CONFIG.TILES && done < n; r++) {
    for (let s = -1; s <= 1 && done < n; s += 2) {
      const t = c + (r === 0 ? 0 : s * r);
      if (t < 0 || t >= CONFIG.TILES) continue;
      if (g.tiles[t] !== side) { g.tiles[t] = side; done++; }
      if (r === 0) break;
    }
  }
}


// a move fired with the Easy button hits for less than the same move rolled
function easyK(a) { return a.ez ? CONFIG.EASY_DMG : 1; }
function startMove(g, a, mv) {
  a.st = ST.MOVE; a.mv = mv; a.mf = 0; a.hitDone = 0; a.moveStart = g.frame; a.defSlow = 0; a.washMs = -1; a.vx = 0; a.crouch = false; a.combo = 0; a.chain = 0; a.grab = 0; a.hv = 0; a.ez = 0; a.painted = 0; a.superMark = 0;
  if (isSuper(mv)) a.supPainted = 0;
  a.multiLeft = isSpec(mv) ? (specOf(a, mv).multi || 1) : 1;
  if (isSpec(mv)) a.cd = specOf(a, mv).cd || CONFIG.SPECIAL_CD;
}

function moveData(a) {
  // returns [startup, active, recovery] for the current move
  const L = CONFIG.LIGHT, s = specOf(a, a.mv);
  if (a.mv === MV.LIGHT) return T3(L.startup, L.active, L.recovery);
  if (a.mv === MV.HEAVY) { const H = CONFIG.HEAVY; return T3(a.chain ? H.startup : Math.max(CONFIG.TELL_MIN, H.startup), H.active, H.recovery); }
  if (a.mv === MV.LOW) { const W = CONFIG.LOW; return T3(W.startup, W.active, W.recovery); }
  if (a.mv === MV.SWEEP) { const W = CONFIG.SWEEP; return T3(a.chain ? W.startup : Math.max(CONFIG.TELL_MIN, W.startup), W.active, W.recovery); }
  if (a.mv === MV.DEFENCE) { const W = CONFIG.WASH; return T3(W.startup, W.active, W.recovery + (a.defSlow || 0)); }
  if (a.mv === MV.AIR) return T3(a.airSu, CONFIG.AIR.active, CONFIG.AIR.land);
  if (a.mv === MV.THROW) { const T = CONFIG.THROW; return T3(T.startup, T.active, a.grab ? T.hold + T.after : T.recovery); }
  // every special obeys the tell floor: a projectile fired point blank has no travel time to add warning (B3: a super's frames are its own data)
  // (a step or a paint move hits nobody, and a stance that only takes shots answers with its own tell, so they need no floor)
  const startup = Math.max(s.kind === 'step' || s.kind === 'paint' || s.shots ? CONFIG.STEP_MIN : CONFIG.TELL_MIN, s.startup);
  const active = s.kind === 'proj' || s.kind === 'mine' || s.kind === 'field' ? 1 : s.active;
  return T3(startup, active, s.recovery + (a.combo ? CONFIG.COMBO_END : 0));
}
const _t3 = [0, 0, 0];
function T3(a, b, c) { _t3[0] = a; _t3[1] = b; _t3[2] = c; return _t3; }

// B4: where a super set on the rival centres: the rival's x, but no shot of it further than SUPER_RANGE from its painter (also read by the view for the tell)
function superSpot(a, foe, s) { const dx = foe.x - a.x, m = Math.min(Math.abs(dx), CONFIG.SUPER_RANGE - ((s.count || 1) - 1) / 2 * (s.gap || 0)); return a.x + (dx < 0 ? -m : m); }
function spawnProj(g, a) {
  const s = specOf(a, a.mv), n = s.count || 1, foe = g.f[1 - a.side];
  // superMark: how many markers this super set on the rival (the sound thread plays the placement tell when it changes from 0)
  if (s.onFoe) a.superMark = n;
  for (let k = 0; k < n; k++) {
    let pr = null;
    for (let i = 0; i < g.proj.length; i++) if (!g.proj[i].on) { pr = g.proj[i]; break; }
    if (!pr) return;
    const ang = n > 1 ? (k - (n - 1) / 2) * (s.spread || 0) / 400 : 0;
    // B2: a mine or a field is set down `at` px ahead and stays put; a rising shot (623) flies up at 45 degrees
    // B4 supers: onFoe = set where the rival stands when it fires (gap px apart per shot); fall = drops from y at speed
    const still = (s.at || s.onFoe) && !s.fall;
    pr.on = true; pr.owner = a.side; pr.x = s.onFoe ? superSpot(a, foe, s) + (k - (n - 1) / 2) * (s.gap || 0) : a.x + a.face * (s.at || 40); pr.y = s.y;
    pr.vx = still || s.fall ? 0 : a.face * s.speed; pr.vy = still ? 0 : s.fall ? -s.speed : s.rise ? s.speed : s.up || ang * s.speed; pr.size = s.size;
    pr.shape = s.shape; pr.cls = a.p.cls; pr.dmg = s.dmg * (isSuper(a.mv) || a.combo ? 1 : CONFIG.SPECIAL_K) * (a.combo ? comboScale(a.p) : 1) * easyK(a); pr.born = g.frame;
    pr.moveStart = a.moveStart; pr.ground = !!s.ground; pr.mv = a.mv; pr.hold = 0;
    pr.fuse = s.fuse || 0; pr.life = still ? (s.life || 1) : -1; pr.rehit = s.rehit || 0; pr.hl = s.hl || 0; pr.grav = s.grav || 0; pr.turn = s.turn || 0; pr.painted = 0;
  }
}

// --- collision (simple shapes only) ---
function bodyH(b) { return b.crouch ? CONFIG.CROUCH_H : CONFIG.BODY_H; }
function hurtOverlap(b, cx, cy, hw, hh) {
  // rect vs fighter hurtbox (lower while crouching)
  const h = bodyH(b);
  return Math.abs(cx - b.x) < hw + CONFIG.BODY_W / 2 && Math.abs(cy - (b.y + h / 2)) < hh + h / 2;
}
function hurtCircle(b, cx, cy, r) {
  const qx = Math.max(b.x - CONFIG.BODY_W / 2, Math.min(cx, b.x + CONFIG.BODY_W / 2));
  const qy = Math.max(b.y, Math.min(cy, b.y + bodyH(b)));
  const dx = cx - qx, dy = cy - qy; return dx * dx + dy * dy < r * r;
}
function projHits(pr, b, fit) {
  // FIT1: the shot's painting (see hitBox); a set-down shot is always painted facing right
  const F = fit && fit[pr.mv];
  if (F) {
    const box = pr.shape === 'rect' || pr.shape === 'field', w = box ? pr.size / 2 : pr.size, h = pr.shape === 'field' ? 8 : w;
    const x = pr.x + (pr.life < 0 && pr.vx < 0 ? -1 : 1) * F[0] * w, y = (pr.shape === 'field' ? 8 : pr.shape === 'rect' ? pr.y + w : pr.y) + F[1] * h;
    return F.length === 3 ? hurtCircle(b, x, y, F[2] * w) : hurtOverlap(b, x, y, F[2] * w, F[3] * h);
  }
  // triangles use their inscribed circle (half the size): the drawn shape is never smaller than the hitbox
  if (pr.shape === 'rect') return hurtOverlap(b, pr.x, pr.y + pr.size / 2, pr.size / 2, pr.size / 2);
  // B2 Dot Field: a flat patch on the floor, size px wide
  if (pr.shape === 'field') return b.y === 0 && Math.abs(pr.x - b.x) < pr.size / 2 + CONFIG.BODY_W / 2;
  return hurtCircle(b, pr.x, pr.y, pr.shape === 'tri' ? pr.size * 0.5 : pr.size);
}

// melee hitbox of the current active move, written into _box: [cx, cy, halfW, halfH, isCircle, both sides]
const _box = [0, 0, 0, 0, 0, 0];
function meleeBox(a) {
  _box[5] = 0;
  if (a.mv === MV.AIR) {
    const A = a.p.air;
    _box[0] = a.x + a.face * A.dx; _box[1] = a.y + A.dy; _box[2] = A.w / 2; _box[3] = A.h / 2; _box[4] = A.shape === 'circle' ? 1 : 0;
    return _box;
  }
  if (a.mv === MV.HEAVY || a.mv === MV.LOW || a.mv === MV.SWEEP) {
    // B1 normals: the same box for every painter (fair); the style draws its own shape over it. heavy from the waist up, low and sweep at the shins
    const N = a.mv === MV.HEAVY ? CONFIG.HEAVY : a.mv === MV.LOW ? CONFIG.LOW : CONFIG.SWEEP, hy = a.mv === MV.HEAVY ? N.boxY : 12;
    _box[0] = a.x + a.face * (CONFIG.BODY_W / 2 + N.reach / 2); _box[1] = a.y + hy; _box[2] = N.reach / 2; _box[3] = a.mv === MV.HEAVY ? N.boxH : 12; _box[4] = 0;
    return _box;
  }
  if (a.mv === MV.LIGHT) {
    const L = CONFIG.LIGHT;
    _box[0] = a.x + a.face * (CONFIG.BODY_W / 2 + L.reach / 2); _box[1] = a.y + 70; _box[2] = L.reach / 2; _box[3] = 14; _box[4] = 0;
    return _box;
  }
  const s = specOf(a, a.mv);
  // SIZE1: a strike longer or taller than ATTACK_W / ATTACK_H is a shape of that size which runs out to its reach (and up to its height) while active
  const md = moveData(a), t = md[1] > 1 ? Math.max(0, Math.min(1, (a.mf - md[0] - 1) / (md[1] - 1))) : 0, h = Math.min(s.h, CONFIG.ATTACK_H);
  _box[1] = a.y + s.y - (s.h - h) / 2 + (s.h - h) * t; _box[3] = h / 2;
  if (s.around && s.reach > CONFIG.ATTACK_W) {
    // around and wide: one half on each side of the painter, both running outwards (_box holds the front one, _box[5] = 1 says there is a mirrored one)
    const w = CONFIG.ATTACK_W / 2; _box[0] = a.x + a.face * (w / 2 + (s.reach / 2 - w) * t); _box[2] = w / 2; _box[5] = 1;
  } else {
    // around: the shape is centred on the painter (reach = its full width)
    const w = Math.min(s.reach, CONFIG.ATTACK_W); _box[0] = s.around ? a.x : a.x + a.face * (CONFIG.BODY_W / 2 + w / 2 + (s.reach - w) * t); _box[2] = w / 2;
  }
  _box[4] = s.shape === 'circle' ? 1 : 0;
  return _box;
}

// FIT1: where a strike really hits: the box above moved and resized onto its painting (FIT, all shares of the box's half sizes)
function hitBox(a) {
  const bx = meleeBox(a), F = a.p.fit[a.mv]; if (!F) return bx;
  const r = Math.min(bx[2], bx[3]), hw = bx[4] ? r : bx[2], hh = bx[4] ? r : bx[3], over = CONFIG.DUCK && bx[1] - hh - a.y >= CONFIG.CROUCH_H;
  bx[0] += a.face * F[0] * hw; bx[1] += F[1] * hh;
  bx[4] = F.length === 3 ? 1 : 0; bx[2] = F[2] * (bx[4] ? Math.min(hw, hh) : hw); bx[3] = bx[4] ? bx[2] : F[3] * hh;
  if (over && !bx[4]) { const low = a.y + CONFIG.CROUCH_H - (bx[1] - bx[3]); if (low > 0) { bx[1] += low / 2; bx[3] -= low / 2; } }
  return bx;
}

// B2 Wash Guard: up to n tiles owned by `from`, nearest x first, turn to `to` (-1 = bare canvas). Returns how many turned.
function washTiles(g, from, x, n, to) {
  const tw = CONFIG.ARENA_W / CONFIG.TILES, c = Math.max(0, Math.min(CONFIG.TILES - 1, Math.floor(x / tw)));
  let done = 0;
  for (let r = 0; r < CONFIG.TILES && done < n; r++) {
    for (let s = -1; s <= 1 && done < n; s += 2) {
      const t = c + (r === 0 ? 0 : s * r);
      if (t >= 0 && t < CONFIG.TILES && g.tiles[t] === from) { g.tiles[t] = to; done++; }
      if (r === 0) break;
    }
  }
  return done;
}
function owned(g, side) { let n = 0; for (let i = 0; i < CONFIG.TILES; i++) if (g.tiles[i] === side) n++; return n; }
// a hit on an active wash: paid in tiles (no health), thin when the tiles run out (chip as a block); fresh = soaked, with the painter's soak
function washHit(g, att, def, dmg, mv, x, isProj, start) {
  const W = CONFIG.WASH, back = att.x < def.x ? 1 : -1, fresh = def.mf <= W.startup + W.fresh;
  const cost = isSuper(mv) ? W.costSuper : mv === MV.LIGHT || mv === MV.LOW ? W.costLight : W.costHeavy;
  let d = 0;
  // the later hits of one multi-hit move or one volley are paid with its first hit
  const again = def.washMs === start; def.washMs = start;
  if (again) d = 0;
  else if (fresh) {
    const soak = def.p.defence.soak;
    washTiles(g, att.side, x, soak === 'gild' ? W.gild : W.steal, def.side);
    if (soak === 'gild') def.defSlow = W.gildSlow;
    if (soak === 'scatter') paint(g, def.side, def.x, W.scatter);
  } else if (owned(g, def.side) >= cost) washTiles(g, def.side, x, cost, -1);
  else d = dmg * CONFIG.CHIP;
  def.hp -= d;
  logHit(g, att, def, mv, d, true, isProj, start);
  // the wash holds (the defender stays in the move) and the attacker is pushed off it as from a block
  if (!isProj) att.vx = -back * CONFIG.KNOCK * 0.6;
  hitstop(att, def, CONFIG.HITSTOP.block);
  if (fresh && !again && !isProj) {
    const soak = def.p.defence.soak;
    if (soak === 'stop') att.hs += W.stop;
    else if (soak === 'glance') att.vx *= W.push;
    else if (soak === 'carry') att.vx *= W.push * 2;
    else if (soak === 'wrap') { att.st = ST.HITSTUN; att.stun = W.wrap; att.mv = MV.NONE; att.vx = 0; }
  }
  if (def.hp <= 0) { def.hp = 0; def.st = ST.KO; g.over = true; g.winner = att.side; }
  return true;
}

// a counter stance in its active frames: Scream Counter and Silent Scream take a strike, Swallowed Echo (shots) takes a shot
function catches(def, isProj) {
  if (def.st !== ST.MOVE || !isSpec(def.mv)) return false;
  const B = specOf(def, def.mv); if (B.kind !== 'counter' || !!B.shots !== !!isProj) return false;
  const md = moveData(def); return def.mf > md[0] && def.mf <= md[0] + md[1];
}
// hl: 0 mid, 1 low (crouch to block), 2 overhead (stand to block); low and sweep are always low, air attacks always overhead
function applyHit(g, att, def, dmg, mv, x, isProj, start, hl, shot) {
  // returns true if the hit connected (blocked or not)
  if (def.st === ST.KO || def.st === ST.GRABBED || def.st === ST.DOWN) return false;
  const back = (att.x < def.x) ? 1 : -1;
  // B2 Scream Counter: a strike (not a shot) landing in the stance's active frames is caught; the bands answer at once
  if (catches(def, isProj)) {
    const B = specOf(def, def.mv), md = moveData(def); def.mf = md[0] + md[1]; def.hitDone = 1;
    return applyHit(g, def, att, B.dmg * easyK(def), def.mv, att.x, false, def.moveStart, 0) || true;
  }
  if (def.mv === MV.DEFENCE && def.st === ST.MOVE && def.defOn) return washHit(g, att, def, dmg, mv, x, isProj, start);
  if (CONFIG.LUNGE_ARMOR_LIGHT && mv === MV.LIGHT && def.st === ST.MOVE && (def.mv === MV.SPECIAL || isSuper(def.mv) || (isSpec(def.mv) && specOf(def, def.mv).armor)) && specOf(def, def.mv).lunge > 0 && def.mf <= moveData(def)[0]) {
    logHit(g, att, def, mv, dmg, false, isProj, start); def.hp -= dmg; paint(g, att.side, x, 1); hitstop(att, def, CONFIG.HITSTOP.armor);
    if (def.hp <= 0) { def.hp = 0; def.st = ST.KO; g.over = true; g.winner = att.side; }
    return true;
  }
  // air attacks are overheads: a crouching guard does not stop them
  const low = mv === MV.LOW || mv === MV.SWEEP || hl === 1, over = mv === MV.AIR || hl === 2;
  const blocked = def.blocking && !(over && def.crouch) && !(low && !def.crouch);
  // B1 combo scaling: count hits taken since the defender was last free; the first hit sets the table
  if (!blocked) {
    if (def.st !== ST.HITSTUN && def.st !== ST.DOWN) { def.cHits = 0; def.cHeavy = mv === MV.LIGHT || mv === MV.LOW ? 0 : 1; def.cMs = -1; }
    // a later hit of the same move (multi-hit special, a volley of shots) is scaled like its first hit (Pointelle's 6 dots fell to 40% overall)
    const same = def.cMs === start && def.cHits > 0;
    if (!att.combo) dmg *= scaleOf(def, mv, same ? def.cHits - 1 : def.cHits);
    if (!same) { def.cHits++; def.cMs = start; }
  }
  const d = blocked ? dmg * CONFIG.CHIP : dmg;
  def.hp -= d;
  logHit(g, att, def, mv, d, blocked, isProj, start);
  def.st = blocked ? ST.BLOCKSTUN : ST.HITSTUN; def.stun = blocked ? CONFIG.BLOCKSTUN : CONFIG.HITSTUN;
  if (!blocked) def.crouch = false;
  // B1 normals: stun from frame advantage (what the attacker has left of the move, plus advHit or advBlock)
  if (!isProj && (mv === MV.HEAVY || mv === MV.LOW || mv === MV.SWEEP) && att.st === ST.MOVE) {
    const md = moveData(att), A = mv === MV.HEAVY ? CONFIG.HEAVY : mv === MV.LOW ? CONFIG.LOW : CONFIG.SWEEP;
    const left = md[0] + md[1] + md[2] - att.mf;
    def.stun = Math.max(1, left + (blocked ? A.advBlock : A.advHit));
  }
  // a poke that hits opens the combo window (light into special)
  if (!blocked && !isProj && (mv === MV.LIGHT || mv === MV.LOW || mv === MV.HEAVY)) att.comboUntil = g.frame + CONFIG.COMBO_WIN;
  def.mv = MV.NONE; def.defOn = false; def.grab = 0;
  def.vx = back * CONFIG.KNOCK * (blocked ? 0.6 : 1) * knockOf(mv, isProj);
  if (!blocked && att.combo) def.vx *= CONFIG.COMBO_KNOCK;
  // Rip Current: a clean hit drags the rival in instead of pushing them off
  if (!blocked && !isProj && isSpec(mv) && specOf(att, mv).pull) def.vx = -def.vx;
  // FEEL1: a clean super launches into a knockdown (same floor time and no-hit rule as a throw)
  if (!blocked && isSuper(mv) && CONFIG.SUPER_LAUNCH_ON) { def.st = ST.DOWN; def.stun = CONFIG.KNOCKDOWN + Math.round(2 * CONFIG.SUPER_LAUNCH_VY / CONFIG.GRAVITY * CONFIG.HZ); def.vy = CONFIG.SUPER_LAUNCH_VY; def.y = def.y > 0.01 ? def.y : 0.01; def.vx = back * CONFIG.SUPER_LAUNCH_VX; }
  // B1: a sweep that hits knocks down (same floor time and no-hit rule as a throw)
  // (Black Line too: kd)
  if (!blocked && (mv === MV.SWEEP || (!isProj && isSpec(mv) && specOf(att, mv).kd))) { def.st = ST.DOWN; def.stun = CONFIG.KNOCKDOWN; }
  hitstop(att, def, blocked ? CONFIG.HITSTOP.block : stopOf(att, mv, isProj));
  if (blocked && !isProj && isSpec(mv) && att.st === ST.MOVE) {
    // melee specials are safe on block: the attacker recovers in SAFE_RECOVER frames
    const md = moveData(att), end = md[0] + md[1] + md[2], keep = specOf(att, mv).blockRecover || CONFIG.SAFE_RECOVER;
    if (end - att.mf > keep) att.mf = end - keep;
  }
  // a multi-stab move paints for a block once (its first stab), so blocked stab strings do not fill the super meter
  const extraStab = !isProj && att.multiLeft > 1 && att.hitDone > 0;
  let n = blocked ? (extraStab ? 0 : CONFIG.PAINT_BLOCK) : CONFIG.PAINT_HIT;
  // one use of a skill paints at most SPECIAL_TILES in all: the count sits on the shot (a field bites several times) or on the fighter (stabs)
  if (isSpec(mv) && !isSuper(mv)) { const u = shot || att; n = Math.min(n, CONFIG.SPECIAL_TILES - u.painted); u.painted += n; }
  // a super's hits share one count on its painter (Starfall's stars land after the move ends, so the per-move count would be reset)
  if (isSuper(mv)) { n = Math.min(n, CONFIG.SUPER_TILES - att.supPainted); att.supPainted += n; }
  paint(g, att.side, x, n);
  if (def.hp <= 0) { def.hp = 0; def.st = ST.KO; g.over = true; g.winner = att.side; }
  return true;
}

// FEEL1: hitstop frames for a clean hit of this move; knockback factor per move kind
function stopOf(att, mv, isProj) {
  const H = CONFIG.HITSTOP;
  if (!isProj && att.multiLeft > 1) return H.multi;
  return mv === MV.LIGHT ? H.light : isSuper(mv) ? H.super : mv === MV.AIR ? H.air : mv === MV.THROW ? H.throw : mv === MV.HEAVY ? H.heavy : mv === MV.LOW ? H.low : mv === MV.SWEEP ? H.sweep : H.special;
}
function knockOf(mv, isProj) {
  if (!CONFIG.KNOCK_MV_ON) return 1;
  const K = CONFIG.KNOCK_MV;
  if (isProj) return K.proj;
  return mv === MV.LIGHT ? K.light : isSuper(mv) ? K.super : mv === MV.AIR ? K.air : mv === MV.HEAVY ? K.heavy : mv === MV.LOW ? K.low : mv === MV.SWEEP ? K.sweep : K.special;
}
// B1: damage of a normal (0 = not a normal); combo scaling for the next hit
function normalDmg(mv) {
  return mv === MV.LIGHT ? CONFIG.LIGHT.dmg : mv === MV.HEAVY ? CONFIG.HEAVY.dmg : mv === MV.LOW ? CONFIG.LOW.dmg : mv === MV.SWEEP ? CONFIG.SWEEP.dmg : 0;
}
// i = how many moves already hit in this combo (the hits of one multi-hit move or one volley count as one move)
function scaleOf(def, mv, i) {
  const T = def.cHeavy ? CONFIG.SCALE_HEAVY : CONFIG.SCALE_LIGHT, k = T[i < T.length ? i : T.length - 1];
  return isSuper(mv) && k < CONFIG.SCALE_SUPER_MIN ? CONFIG.SCALE_SUPER_MIN : k;
}
// both fighters freeze for n frames (the longer freeze wins if two hits land together)
function hitstop(att, def, n) {
  if (!CONFIG.HITSTOP_ON) return;
  if (att.hs < n) att.hs = n;
  if (def.hs < n) def.hs = n;
}
// presses held during a freeze are kept as bits and added to the first step after it (rollback-safe: kept in the fighter)
function packBuf(i) { return (i.lp ? 1 : 0) | (i.lk ? 2 : 0) | (i.hp ? 4 : 0) | (i.hk ? 8 : 0) | (i.df ? 16 : 0); }
const _bi = [makeInput(), makeInput()];
function withBuf(a, inp) {
  if (!a.hsBuf) return inp;
  const o = _bi[a.side], b = a.hsBuf;
  o.left = inp.left; o.right = inp.right; o.up = inp.up; o.down = inp.down;
  o.lp = inp.lp || !!(b & 1); o.lk = inp.lk || !!(b & 2); o.hp = inp.hp || !!(b & 4); o.hk = inp.hk || !!(b & 8); o.df = inp.df || !!(b & 16);
  a.hsBuf = 0;
  return o;
}

// EASY3: the Easy button and its partner key, read from the raw keys once a step, also while the fight is frozen (a.tk counts both, g.frame does not).
// a.eQ: 1 = O is down, waiting EASY_PAIR steps for a partner, 2 = the wish is complete. a.eM: 1 light kick, 2 heavy punch. a.eD: directions seen, 1 down,
// 2 left, 4 right. a.eK: partner keys that belong to the Easy move, hidden from everything else until they are let go (no stray kick, punch or throw)
function readEasy(g, a, inp) {
  const t = ++a.tk, raw = (inp.lk ? 1 : 0) | (inp.hp ? 2 : 0);
  if (raw & ~a.eP & 1) a.lkT = t;
  if (raw & ~a.eP & 2) a.hpT = t;
  a.eP = raw; a.eK &= raw;
  if (inp.ez && !a.pEz && a.eQ !== 1) { a.eQ = 1; a.eT = t; a.eM = 0; a.eD = 0; a.pressE = g.frame; }
  a.pEz = !!inp.ez;
  if (a.eQ !== 1) return;
  // a light kick counts while it is held; a heavy punch only when it was pressed with O (or is still winding up): tiles are never spent by a leftover key
  if (inp.lk || t - a.lkT <= CONFIG.EASY_PAIR) a.eM |= 1;
  if (t - a.hpT <= CONFIG.EASY_PAIR || (inp.hp && (a.eK & 2 || (a.st === ST.MOVE && a.mv === MV.HEAVY && !a.chain && t - a.hpT <= CONFIG.EASY_LATE)))) a.eM |= 2;
  a.eD |= (inp.down ? 1 : 0) | (inp.left ? 2 : 0) | (inp.right ? 4 : 0);
  a.eK |= raw & a.eM;
  if (a.eM & 2) { a.pressH = -99; a.hsBuf &= ~4; }
  if (a.eM & 1) a.hsBuf &= ~2;
  if (t - a.eT >= CONFIG.EASY_PAIR) a.eQ = 2;
}
const _mi = [makeInput(), makeInput()];
// the keys without the partner keys of an Easy move
function unpaired(a, inp) {
  if (!a.eK) return inp;
  const o = _mi[a.side]; o.left = inp.left; o.right = inp.right; o.up = inp.up; o.down = inp.down; o.lp = inp.lp; o.hk = inp.hk; o.df = inp.df;
  o.lk = inp.lk && !(a.eK & 1); o.hp = inp.hp && !(a.eK & 2); return o;
}
// a kick or punch that has not reached its hit yet turns back into the Easy move it was half of
function windingUp(a) {
  if (a.st !== ST.MOVE || a.hitDone || a.mf > moveData(a)[0]) return false;
  return a.eM & 2 ? a.mv === MV.HEAVY : a.eM & 1 ? a.mv === MV.LIGHT || a.mv === MV.LOW : false;
}

function logHit(g, att, def, mv, dmg, blocked, isProj, start) {
  if (g.onHit) g.onHit(g, att, def, mv, dmg, blocked, isProj, start);
}

function stepFighter(g, a, b, inp) {
  if (a.cd > 0) a.cd--;
  if (a.protect > 0) a.protect--;
  // a fighter in blockstun keeps its guard: the rest of a blocked string is blocked too
  a.blocking = a.st === ST.BLOCKSTUN;
  // fresh presses (rollback-safe: kept in the fighter, saved with every snapshot)
  const right = a.face === 1, fwdHeld = right ? inp.right : inp.left, backHeld = right ? inp.left : inp.right;
  // a dash tap is a plain left/right press (with down held it is part of a motion, not a dash)
  const fwdTap = fwdHeld && !a.pFwd && !inp.down, backTap = backHeld && !a.pBack && !inp.down;
  // throw and throw break = LP+LK together (SF6); techTap = the pair is fresh this frame
  const pair = inp.lp && inp.lk, techTap = pair && !a.pDef;
  // a first tap held longer than DASH_HOLD was a walk or a block, not a tap: it cannot start a dash
  if (a.pFwd && !fwdHeld && g.frame - a.tapF > CONFIG.DASH_HOLD) a.tapF = -99;
  if (a.pBack && !backHeld && g.frame - a.tapB > CONFIG.DASH_HOLD) a.tapB = -99;
  a.pFwd = fwdHeld; a.pBack = backHeld; a.pDef = pair;
  readDirs(g, a, inp);
  const punch = inp.lp || inp.hp, kick = inp.lk || inp.hk;
  // attack buttons pressed this frame (not held from before): a chain cancel needs a fresh press, as in SF (holding does not cancel)
  const btn = (inp.lp ? 1 : 0) | (inp.hp ? 2 : 0) | (inp.lk ? 4 : 0) | (inp.hk ? 8 : 0), fresh = btn & ~a.pAtk;
  a.pAtk = btn;
  if (fresh & 10) a.pressH = g.frame;
  if ((fresh & (a.p.special.btn === 'k' ? 12 : 3)) && motionF(g, a, 3)) a.pressS = g.frame;
  if (a.st === ST.KO) return;
  // EASY3: the partner key came first and started its own kick or punch: that one is taken back. Later than that, the wish waits for the end of the move
  if (a.eQ && a.eM && a.st === ST.MOVE) {
    if (windingUp(a)) { if (a.chain && b.stun > CONFIG.HITSTUN) b.stun = CONFIG.HITSTUN; a.st = ST.IDLE; a.mv = MV.NONE; a.chain = 0; a.vx = 0; }
    else if (!isSpec(a.mv)) a.pressE = g.frame;
  }
  // an Easy wish older than its buffer is forgotten
  if (a.eQ === 2 && g.frame - a.pressE > CONFIG.EASY_PAIR + CONFIG.CANCEL_BUF) a.eQ = 0;
  if (a.st === ST.HITSTUN || a.st === ST.BLOCKSTUN) {
    // crouch or stand while guarding
    if (a.st === ST.BLOCKSTUN) a.crouch = !!inp.down;
    a.vx *= 0.85; if (--a.stun <= 0) { a.st = ST.IDLE; a.vx = 0; a.protect = CONFIG.THROW.protect; }
  } else if (a.st === ST.GRABBED) {
    // held by a throw: LP+LK within the hold breaks it (0.4 s window); the thrower's toss ends it otherwise
    if (techTap && b.st === ST.MOVE && b.mv === MV.THROW && b.grab) breakThrow(a, b);
    else if (--a.stun <= 0) { a.st = ST.IDLE; a.protect = CONFIG.THROW.protect; }
  } else if (a.st === ST.DOWN) {
    a.vx *= 0.85; if (--a.stun <= 0) { a.st = ST.IDLE; a.vx = 0; a.protect = CONFIG.THROW.protect; }
  } else if (a.st === ST.DASH) {
    stepDash(a);
  } else if (a.st === ST.MOVE) {
    const md = moveData(a), su = md[0], ac = md[1], re = md[2];
    a.mf++;
    if (isSuper(a.mv) && a.mf === 1) { const n = superFreeze(a.mv); if (a.hs < n) a.hs = n; if (b.hs < n) b.hs = n; }
    const activeNow = a.mf > su && a.mf <= su + ac;
    const sp = isSpec(a.mv) ? specOf(a, a.mv) : null;
    if (sp && sp.hop && a.mf === 1) { a.vy = sp.hop; a.y = 0.01; a.airT = 0; }
    if (sp && sp.lunge && a.mf <= su) a.x += a.face * Math.min(sp.lunge, CONFIG.LUNGE_MAX) / su;
    if (a.mv === MV.DEFENCE) a.defOn = activeNow;
    else if (a.mv === MV.THROW) stepThrow(g, a, b, su, ac);
    else if (a.mv === MV.AIR) stepAir(g, a, b, su, ac);
    else if (activeNow) {
      const s = sp || a.p.special;
      if (sp && (s.kind === 'proj' || s.kind === 'mine' || s.kind === 'field')) {
        if (a.mf === su + 1) spawnProj(g, a);
      } else if (sp && s.kind === 'grab') {
        if (!a.hitDone && (b.x - a.x) * a.face >= 0 && Math.abs(b.x - a.x) <= CONFIG.BODY_W + s.reach && (s.air ? canSnatch(b) : canGrab(b))) commandGrab(g, a, b, s);
      } else if (sp && s.kind === 'step') {
        // Whirl Away, Scatter Step: the body is paint while it moves, so shots pass (stepProj) and it slides past the rival (step)
        a.x += a.face * s.dist / ac;
      } else if (sp && s.kind === 'paint') {
        // Gold Leaf: paints its own stage and touches nobody
        if (!a.hitDone) { a.hitDone = 1; paint(g, a.side, a.x, s.tiles); }
      } else if (sp && s.kind === 'counter') {
        // the stance has no hitbox of its own: applyHit answers a strike that lands on it
      } else if (a.hitDone < a.multiLeft && (a.mv === MV.LIGHT || (a.mv >= MV.HEAVY && a.mv <= MV.SWEEP) || a.mf - su - 1 >= a.hitDone * 2)) {
        const bx = hitBox(a);
        if (a.mv !== MV.LIGHT) cutProj(g, a, bx);
        let hit = bx[4] ? hurtCircle(b, bx[0], bx[1], Math.min(bx[2], bx[3])) : hurtOverlap(b, bx[0], bx[1], bx[2], bx[3]);
        if (bx[5]) { bx[0] = 2 * a.x - bx[0]; cutProj(g, a, bx); hit = hit || hurtOverlap(b, bx[0], bx[1], bx[2], bx[3]); }
        if (hit) {
          const dmg = normalDmg(a.mv) || s.dmg * (isSuper(a.mv) || a.combo ? 1 : CONFIG.SPECIAL_K) * (a.combo ? comboScale(a.p) : 1) * easyK(a);
          if (applyHit(g, a, b, dmg, a.mv, b.x, false, a.moveStart, sp ? s.hl || 0 : 0)) a.hitDone++;
          if (a.mv === MV.LIGHT || a.mv === MV.HEAVY || a.mv === MV.LOW || a.mv === MV.SWEEP) a.hitDone = a.multiLeft;
        }
      }
    }
    // combo: a poke that hit cancels into the special (genre rule); the defender is held in hitstun until the special can land
    const chainFrom = a.mv === MV.LIGHT || a.mv === MV.LOW || a.mv === MV.HEAVY;
    // EASY3: O alone chains too; it waited for a partner key, so the window is that much longer for it
    const ezc = a.eQ === 2 && a.eM === 0, wait = ezc ? CONFIG.EASY_PAIR : 0;
    if (a.st === ST.MOVE && (a.mv === MV.LIGHT || a.mv === MV.LOW) && g.frame - a.pressH <= CONFIG.CANCEL_BUF && g.frame <= a.comboUntil && b.st === ST.HITSTUN) {
      // B1 chain (SF target combo / KOF chain): a light or low poke that hit cancels into the heavy; the defender is held until it can land
      startMove(g, a, MV.HEAVY); a.chain = 1; a.comboUntil = -1; a.crouch = false;
      const hold = CONFIG.HEAVY.startup + CONFIG.COMBO_HOLD; if (b.stun < hold) b.stun = hold;
    } else if (a.st === ST.MOVE && (a.mv === MV.LIGHT || a.mv === MV.LOW) && a.mf <= CONFIG.THROW_PAIR_F && pair && a.hitDone === 0) {
      // LP then LK a frame or two apart still counts as LP+LK: the poke turns into the throw
      startMove(g, a, MV.THROW); a.tback = backHeld ? 1 : 0; a.crouch = false;
    } else if (a.st === ST.MOVE && chainFrom && (ezc || g.frame - a.pressS <= CONFIG.CANCEL_BUF) && a.cd === 0 && g.frame <= a.comboUntil + wait && b.st === ST.HITSTUN) {
      const ez = g.frame - a.pressS > CONFIG.CANCEL_BUF; startSpec(g, a, MV.SPECIAL, !ez && (a.p.special.btn === 'k' ? inp.hk : inp.hp)); a.ez = ez ? 1 : 0; a.eQ = 0; a.combo = 1; a.comboUntil = -1; a.mq = 0;
      const hold = moveData(a)[0] + CONFIG.COMBO_HOLD; if (b.stun < hold) b.stun = hold;
    } else if (a.st === ST.MOVE && a.mf >= su + ac + re && (a.mv !== MV.AIR || a.landed)) { a.st = ST.IDLE; a.mv = MV.NONE; a.defOn = false; a.grab = 0; a.combo = 0; a.landed = 0; }
  } else if (a.y === 0) {
    // grounded and idle: face the opponent, read input
    a.face = b.x >= a.x ? 1 : -1;
    const back = a.face === 1 ? inp.left : inp.right, fwd = a.face === 1 ? inp.right : inp.left;
    a.crouch = false;
    // every skill from its own motion + punch (no special button): 236236 super (full bar), 623, 214, 236
    const P = a.p, mv = motionMove(g, a, P, punch, kick);
    if (mv && isSuper(mv)) { startMove(g, a, mv); wipe(g, a.side, superWipe(mv)); a.mq = 0; a.m8 = 0; a.m4 = 0; }
    else if (mv) { startSpec(g, a, mv, P[SLOT[mv]].btn === 'k' ? inp.hk : inp.hp); a.mq = 0; a.m6 = 0; a.m4 = 0; }
    // EASY3: O is down and its partner key may still come: stand, crouch or guard until then
    else if (a.eQ === 1) { a.vx = 0; a.crouch = !!inp.down; a.blocking = back; }
    else if (a.eQ === 2 && g.frame - a.pressE <= CONFIG.EASY_PAIR + CONFIG.EASY_BUF && easyMove(g, a)) { a.eQ = 0; a.mq = 0; }
    else if (pair) { startMove(g, a, MV.THROW); a.tback = back ? 1 : 0; }
    else if (inp.df) startMove(g, a, MV.DEFENCE);
    else if (inp.hk) { startMove(g, a, inp.down ? MV.SWEEP : MV.HEAVY); if (inp.down) a.crouch = true; }
    else if (inp.hp) startMove(g, a, MV.HEAVY);
    else if ((inp.lk || inp.lp) && inp.down) { startMove(g, a, MV.LOW); a.crouch = true; }
    else if (inp.lp || inp.lk) startMove(g, a, MV.LIGHT);
    else if (inp.up) { a.vy = CONFIG.JUMP_V; a.vx = (fwd ? 1 : back ? -1 : 0) * a.face * CONFIG.WALK; a.y = 0.01; a.airT = 0; a.airUsed = false; }
    else if (fwdTap && g.frame - a.tapF <= CONFIG.DASH_TAP) startDash(a, 1);
    else if (backTap && g.frame - a.tapB <= CONFIG.DASH_TAP) startDash(a, -1);
    else if (inp.down) { a.crouch = true; a.vx = 0; a.blocking = back; }
    else {
      // proximity block (genre convention): holding back while an attack is coming holds ground instead of walking away
      const guard = back && threatNear(g, a, b);
      a.vx = guard ? 0 : (fwd ? 1 : back ? -0.7 : 0) * a.face * CONFIG.WALK * (a.p.special.kind === 'melee' ? CONFIG.MELEE_WALK : 1);
      a.blocking = back;
    }
  } else if ((punch || kick) && !a.airUsed && a.st === ST.IDLE) {
    // air attack: once per jump; it cannot be active before AIR.tell frames after take-off
    a.st = ST.MOVE; a.mv = MV.AIR; a.mf = 0; a.hitDone = 0; a.landed = 0; a.multiLeft = 1; a.moveStart = g.frame - a.airT; a.airUsed = true;
    a.airSu = Math.max(CONFIG.AIR.startup, CONFIG.AIR.tell - a.airT);
  }
  if (fwdTap) a.tapF = g.frame;
  if (backTap) a.tapB = g.frame;
  // physics
  if (a.y > 0 || a.vy > 0) {
    a.airT++;
    a.vy -= CONFIG.GRAVITY * DT; a.y += a.vy * DT;
    if (a.y <= 0) {
      a.y = 0; a.vy = 0; a.vx = 0;
      // landing during an air attack: short landing recovery
      if (a.st === ST.MOVE && a.mv === MV.AIR) { const su = a.airSu + CONFIG.AIR.active; if (a.mf < su) a.mf = su; a.landed = 1; }
    }
  }
  a.x += a.vx * DT;
  clampX(a);
}
// is this skill's own button family down?
function fam(p, mv, punch, kick) { return p[SLOT[mv]].btn === 'k' ? kick : punch; }
// the skill the last motion and this press ask for (0 = none): supers first (the motion twice, then the bar), then 623, 214, 236.
// each motion gives one skill on a punch and the other on a kick (MORE1)
function motionMove(g, a, P, punch, kick) {
  if (!punch && !kick) return 0;
  const share = shareOf(g, a.side), M = CONFIG.MORE_MOVES;
  if (M && a.m8 === 6 && g.frame - a.m8F <= CONFIG.MOTION_WIN && fam(P, MV.SUPER3, punch, kick) && share >= CONFIG.SUPER3_SHARE) return MV.SUPER3;
  if (motionF(g, a, 6)) {
    if (fam(P, MV.SUPER, punch, kick) && share >= CONFIG.SUPER_SHARE) return MV.SUPER;
    if (M && fam(P, MV.SUPER1, punch, kick) && share >= CONFIG.SUPER1_SHARE) return MV.SUPER1;
  }
  if (a.cd > 0) return 0;
  if (a.m6 === 3 && g.frame - a.m6F <= CONFIG.MOTION_WIN) { if (fam(P, MV.RISE, punch, kick)) return MV.RISE; if (M) return MV.RISE2; }
  if (a.m4 === 3 && g.frame - a.m4F <= CONFIG.MOTION_WIN) { if (fam(P, MV.BACK, punch, kick)) return MV.BACK; if (M) return MV.BACK2; }
  if (motionF(g, a, 3)) { if (fam(P, MV.SPECIAL, punch, kick)) return MV.SPECIAL; if (M) return MV.SPECIAL2; }
  return 0;
}
// EASY1 + EASY3: the Easy button. No direction or toward = first special, down = rising, away = third; with the light kick the other one of the pair.
// With the heavy punch a super: down = biggest, away = middle, else small; too few tiles: nothing comes out, and a.eNo / a.eNeed tell the screen why.
// Always the light version. False while the special recharges.
function easyMove(g, a) {
  const down = a.eD & 1, back = a.eD & (a.face === 1 ? 2 : 4), M = CONFIG.MORE_MOVES;
  if (a.eM & 2) {
    const sv = !M ? MV.SUPER : down ? MV.SUPER3 : back ? MV.SUPER : MV.SUPER1;
    if (shareOf(g, a.side) < superNeed(sv)) { a.eNo = g.frame; a.eNeed = Math.ceil(CONFIG.TILES * superNeed(sv)); return true; }
    startMove(g, a, sv); wipe(g, a.side, superWipe(sv)); a.ez = 1; a.m8 = 0; a.m4 = 0;
    return true;
  }
  if (a.cd > 0) return false;
  const two = M && a.eM & 1;
  startSpec(g, a, down ? (two ? MV.RISE2 : MV.RISE) : back ? (two ? MV.BACK2 : MV.BACK) : two ? MV.SPECIAL2 : MV.SPECIAL, 0); a.ez = 1;
  return true;
}
const SEQ623 = [6, 2, 3], SEQ214 = [2, 1, 4], SEQ8 = [2, 1, 4, 2, 1, 4];
// one step of a 3-step motion: the next step advances, holding the current step keeps it, the first step restarts it.
// 623 may roll through 3 on the way down (6, 3, 2, 3), as players do
function seqStep(c, n, seq) {
  // letting go of the stick keeps the steps made (the button often comes a frame after release); MOTION_WIN ends them
  if (n === 5) return c;
  if (c < 3 && n === seq[c]) return c + 1;
  if (c > 0 && n === seq[c - 1]) return c;
  if (c === 1 && seq === SEQ623 && n === 3) return 1;
  if (n === seq[0]) return 1;
  return 0;
}
// motions from this frame's directions (236 family in a.mq, 623 in a.m6, 214 in a.m4). Also run during a hitstop freeze,
// so a motion rolled while frozen counts (the clock is stopped, so its steps keep the freeze's frame)
function readDirs(g, a, inp) {
  const fwdHeld = a.face === 1 ? inp.right : inp.left, backHeld = a.face === 1 ? inp.left : inp.right;
  readMotion(g, a, inp.down ? (fwdHeld ? 2 : backHeld ? 0 : 1) : fwdHeld ? 3 : 0);
  // B2: 623 and 214, read as numpad steps (6 forward, 2 down, 3 down-forward, 1 down-back, 4 back, 5 none)
  const n = inp.down ? (fwdHeld ? 3 : backHeld ? 1 : 2) : fwdHeld ? 6 : backHeld ? 4 : 5;
  if (g.frame - a.m6F > CONFIG.MOTION_WIN) a.m6 = 0;
  const c6 = seqStep(a.m6, n, SEQ623); if (c6 > 0 && n === SEQ623[c6 - 1]) a.m6F = g.frame; a.m6 = c6;
  if (g.frame - a.m4F > CONFIG.MOTION_WIN) a.m4 = 0;
  const c4 = seqStep(a.m4, n, SEQ214); if (c4 > 0 && n === SEQ214[c4 - 1]) a.m4F = g.frame; a.m4 = c4;
  // MORE1 level 3: 214 twice. A wrong step falls back to the first one, so a slow or messy roll starts again
  if (g.frame - a.m8F > CONFIG.MOTION_WIN) a.m8 = 0;
  const k = a.m8;
  if (k < 6 && n === SEQ8[k]) { a.m8 = k + 1; a.m8F = g.frame; } else if (n !== 5 && !(k > 0 && n === SEQ8[k - 1])) { a.m8 = n === 2 ? 1 : 0; a.m8F = g.frame; } else if (k > 0 && n !== 5) a.m8F = g.frame;
}
function readMotion(g, a, d) {
  // quarter-circle forward, read from this fighter's own input steps (rollback-safe, no clock):
  // d = 1 down, 2 down-forward, 3 forward, 0 other/none. a.mq = steps done (3 = one motion, 6 = two), a.mqF = frame of the last step
  if (a.mq > 0 && g.frame - a.mqF > CONFIG.MOTION_WIN) a.mq = 0;
  if (d === 0) return;
  const want = (a.mq % 3) + 1;
  if (a.mq < 6 && d === want) { a.mq++; a.mqF = g.frame; }
  else if (a.mq > 0 && d === ((a.mq - 1) % 3) + 1) a.mqF = g.frame;
  else if (d === 1) { a.mq = 1; a.mqF = g.frame; }
  else a.mq = 0;
}
// a motion counts if its last step is at most MOTION_WIN frames old: n = 3 one quarter circle (236), 6 two (236236)
function motionF(g, a, n) { return a.mq >= n && g.frame - a.mqF <= CONFIG.MOTION_WIN; }
function comboScale(p) {
  // a combo follow-up deals COMBO_TOTAL in all (multi-stab moves split it; a volley lands once)
  return CONFIG.COMBO_TOTAL / (p.special.dmg * (p.special.multi || 1));
}
function startDash(a, dir) {
  a.st = ST.DASH; a.mf = 0; a.dashDir = dir; a.dashX0 = a.x; a.vx = 0; a.crouch = false; a.blocking = false;
}
function stepDash(a) {
  // the dash moves along the painter's style table (held steps, snap, surge...); can be hit and thrown, cannot block
  const fwd = a.dashDir > 0, F = fwd ? CONFIG.DASH_F : CONFIG.BACKDASH_F, E = fwd ? DASH_E[a.p.dash] : BACK_E[a.p.dash];
  a.mf++;
  const prev = E[a.mf - 1], now = E[a.mf];
  a.x += a.dashDir * a.face * (fwd ? CONFIG.DASH_PX : CONFIG.BACKDASH_PX) * (now - prev);
  if (a.mf >= F) { a.st = ST.IDLE; a.dashDir = 0; }
}
// B2 Golden Embrace (214 command grab) and B3 Tree of Life (grab super): no block and no wash stops it; tiles close around the foe, then a knockdown
function commandGrab(g, a, b, s) {
  a.hitDone = 1;
  const dmg = s.dmg * easyK(a);
  logHit(g, a, b, a.mv, dmg, false, false, a.moveStart);
  b.hp -= dmg; paint(g, a.side, b.x, CONFIG.PAINT_HIT);
  b.st = ST.DOWN; b.stun = CONFIG.KNOCKDOWN; b.mv = MV.NONE; b.defOn = false; b.grab = 0; b.crouch = false; b.vx = a.face * CONFIG.TOSS;
  hitstop(a, b, CONFIG.HITSTOP.throw);
  if (b.hp <= 0) { b.hp = 0; b.st = ST.KO; g.over = true; g.winner = a.side; }
}
function canGrab(b) {
  return b.y === 0 && b.protect === 0 && (b.st === ST.IDLE || b.st === ST.MOVE || b.st === ST.DASH) && !(b.st === ST.MOVE && b.mv === MV.AIR);
}
// Gilded Snatch takes a rival out of the air only
function canSnatch(b) { return b.y > 0 && b.protect === 0 && (b.st === ST.IDLE || b.st === ST.MOVE); }
// a painter who is loose paint right now (the moving frames of a step)
function loose(a) {
  if (a.st !== ST.MOVE || !isSpec(a.mv) || specOf(a, a.mv).kind !== 'step') return false;
  const md = moveData(a); return a.mf > md[0] && a.mf <= md[0] + md[1];
}
function stepThrow(g, a, b, su, ac) {
  const T = CONFIG.THROW;
  if (!a.grab && a.mf > su && a.mf <= su + ac) {
    // FIT1: a grab takes only the rival in front of the hands
    if ((b.x - a.x) * a.face >= 0 && Math.abs(b.x - a.x) <= CONFIG.BODY_W + T.reach && canGrab(b)) {
      // throw against a throw: both let go (tech)
      if (b.st === ST.MOVE && b.mv === MV.THROW && !b.grab) { breakThrow(b, a); return; }
      a.grab = 1; a.mf = su + ac;
      b.st = ST.GRABBED; b.stun = T.hold + 2; b.mv = MV.NONE; b.vx = 0; b.crouch = false; b.blocking = false; b.defOn = false; b.grab = 0;
    }
  } else if (a.grab && a.mf === su + ac + T.hold && b.st === ST.GRABBED) {
    // the toss: unblockable, shown for T.hold frames first (0.4 s), then a knockdown
    logHit(g, a, b, MV.THROW, T.dmg, false, false, a.moveStart);
    b.hp -= T.dmg; paint(g, a.side, b.x, CONFIG.PAINT_HIT);
    // back throw (back + LP+LK): the target lands on the thrower's other side
    if (a.tback) { b.x = 2 * a.x - b.x; clampX(b); }
    b.st = ST.DOWN; b.stun = CONFIG.KNOCKDOWN; b.vx = (a.tback ? -a.face : a.face) * CONFIG.TOSS; hitstop(a, b, CONFIG.HITSTOP.throw);
    if (b.hp <= 0) { b.hp = 0; b.st = ST.KO; g.over = true; g.winner = a.side; }
  }
}
function breakThrow(d, a) {
  // d broke a's grab: both pushed apart, nobody hurt
  const s = a.x < d.x ? 1 : -1;
  d.st = ST.HITSTUN; d.stun = CONFIG.BREAK_F; d.vx = s * CONFIG.KNOCK; d.mv = MV.NONE;
  a.st = ST.HITSTUN; a.stun = CONFIG.BREAK_F; a.vx = -s * CONFIG.KNOCK; a.mv = MV.NONE; a.grab = 0;
}
function stepAir(g, a, b, su, ac) {
  if (a.mf > su && a.mf <= su + ac && a.hitDone < 1) {
    const bx = hitBox(a);
    const hit = bx[4] ? hurtCircle(b, bx[0], bx[1], bx[2]) : hurtOverlap(b, bx[0], bx[1], bx[2], bx[3]);
    if (hit && applyHit(g, a, b, CONFIG.AIR.dmg, MV.AIR, b.x, false, a.moveStart)) a.hitDone = 1;
  }
}
function threatNear(g, a, b) {
  if (b.st === ST.MOVE && b.mv !== MV.DEFENCE && Math.abs(b.x - a.x) < CONFIG.GUARD_R) return true;
  for (let i = 0; i < g.proj.length; i++) {
    const p = g.proj[i];
    if (p.on && p.owner !== a.side && Math.abs(p.x - a.x) < CONFIG.GUARD_R && (p.x - a.x) * p.vx < 0) return true;
  }
  return false;
}
function clampX(a) {
  const lo = CONFIG.WALL, hi = CONFIG.ARENA_W - CONFIG.WALL;
  if (a.x < lo) a.x = lo; if (a.x > hi) a.x = hi;
}

function sepClamp(a, b, ax0, bx0) {
  // camera-edge wall: whoever moved outward this step is held back; if both or neither, the excess is split
  if (!CONFIG.MAX_SEP) return;
  const gap = b.x - a.x, ex = Math.abs(gap) - CONFIG.MAX_SEP;
  if (ex <= 0) return;
  const s = gap > 0 ? 1 : -1, aOut = (a.x - ax0) * -s > 0, bOut = (b.x - bx0) * s > 0;
  if (aOut && !bOut) a.x += s * ex;
  else if (bOut && !aOut) b.x -= s * ex;
  else { a.x += s * ex / 2; b.x -= s * ex / 2; }
  clampX(a); clampX(b);
}

function cutProj(g, a, bx) {
  // a melee special's hitbox removes enemy projectiles it overlaps, unless their shape beats this painter's shape
  for (let i = 0; i < g.proj.length; i++) {
    const p = g.proj[i];
    if (!p.on || p.owner === a.side) continue;
    if (Math.abs(p.x - bx[0]) < bx[2] + p.size && Math.abs(p.y - bx[1]) < bx[3] + p.size && CONFIG.BEATS[p.cls] !== a.p.cls) p.on = false;
  }
}

function wipe(g, side, share) {
  let n = Math.round(CONFIG.TILES * share);
  for (let i = 0; i < CONFIG.TILES && n > 0; i++) if (g.tiles[i] === side) { g.tiles[i] = -1; n--; }
}

function stepProj(g) {
  const P = g.proj;
  for (let i = 0; i < P.length; i++) {
    const p = P[i]; if (!p.on) continue;
    if (p.hold > 0) { p.hold--; continue; }
    // B2 set-down shots (Orbit Mine, Dot Field): a fuse with no hitbox (the mine's 1 s tell), then `life` live frames
    if (p.fuse > 0) { p.fuse--; continue; }
    if (p.life >= 0 && --p.life < 0) { p.on = false; continue; }
    if (p.grav) p.vy -= p.grav * DT;
    // Circle Return: at the end of its way out it turns, hangs for its own tell, and comes back
    if (p.turn > 0 && --p.turn === 0) { p.vx = -p.vx; p.hold = CONFIG.REFLECT_HOLD; continue; }
    p.x += p.vx * DT; p.y += p.vy * DT;
    if (p.x < 0 || p.x > CONFIG.ARENA_W || p.y < -20 || p.y > 400) { p.on = false; continue; }
    const def = g.f[1 - p.owner], att = g.f[p.owner];
    // a held or knocked-down fighter cannot be hit: shots pass over
    if (def.st === ST.GRABBED || def.st === ST.DOWN || loose(def)) continue;
    if (projHits(p, def, att.p.fit)) {
      // B2: Nocturne's fresh wash sends a shot back as hers (it hangs REFLECT_HOLD frames first, its own tell); any other wash takes it in washHit
      if (p.life < 0 && def.mv === MV.DEFENCE && def.defOn && def.p.defence.soak === 'reflect' && def.mf <= CONFIG.WASH.startup + CONFIG.WASH.fresh) {
        washTiles(g, p.owner, p.x, CONFIG.WASH.steal, def.side);
        p.owner = def.side; p.vx = -p.vx * CONFIG.REFLECT_SPEED; p.vy = -p.vy; p.moveStart = g.frame; p.hold = CONFIG.REFLECT_HOLD; p.mv = MV.DEFENCE; continue;
      }
      // Wail's Swallowed Echo takes the shot in and lets it out as her own floor ripple (it hangs first, its own tell)
      if (catches(def, true)) {
        const md = moveData(def), R = def.p.special; def.mf = md[0] + md[1]; def.hitDone = 1;
        p.owner = def.side; p.cls = def.p.cls; p.shape = R.shape; p.size = R.size; p.x = def.x + def.face * 50; p.y = R.y; p.vx = def.face * R.speed; p.vy = 0; p.ground = true; p.grav = 0; p.turn = 0; p.life = -1; p.rehit = 0; p.hl = 0;
        p.dmg = specOf(def, def.mv).dmg * CONFIG.SPECIAL_K * easyK(def); p.moveStart = g.frame; p.hold = CONFIG.REFLECT_HOLD; p.mv = MV.DEFENCE; p.painted = 0; continue;
      }
      applyHit(g, att, def, p.dmg, p.mv, p.x, true, p.moveStart, p.hl, p);
      // a field stays and bites again after `rehit` frames; any other shot is spent
      if (p.rehit && p.life > 0) { p.hold = Math.min(p.rehit, p.life); p.life -= p.hold; p.moveStart = g.frame; continue; }
      p.on = false;
      // a volley (several shots from one press) lands once: its other shots fade on the first contact, so a fan is coverage, not a 3-hit combo
      for (let j = 0; j < P.length; j++) { const q = P[j]; if (q.on && q.owner === p.owner && q.moveStart === p.moveStart && q.mv === p.mv) q.on = false; }
      continue;
    }
    // clashes with the other side's projectiles: shape loop decides
    for (let j = i + 1; j < P.length; j++) {
      const q = P[j]; if (!q.on || q.owner === p.owner) continue;
      if (Math.abs(p.x - q.x) < (p.size + q.size) * 0.8 && Math.abs(p.y - q.y) < (p.size + q.size) * 0.8) {
        if (CONFIG.BEATS[p.cls] === q.cls) q.on = false;
        else if (CONFIG.BEATS[q.cls] === p.cls) p.on = false;
        else { p.on = false; q.on = false; }
        if (!p.on) break;
      }
    }
  }
}

function step(g, in0, in1) {
  if (g.over) return;
  // FEEL1 hitstop: while frozen nothing moves and the clock stops; presses are buffered for the step after the freeze
  const f0 = g.f[0], f1 = g.f[1];
  readEasy(g, f0, in0); readEasy(g, f1, in1); in0 = unpaired(f0, in0); in1 = unpaired(f1, in1);
  if (f0.hs > 0 || f1.hs > 0) {
    if (f0.hs > 0) f0.hs--;
    if (f1.hs > 0) f1.hs--;
    f0.hsBuf |= packBuf(in0); f1.hsBuf |= packBuf(in1);
    readDirs(g, f0, in0); readDirs(g, f1, in1);
    return;
  }
  in0 = withBuf(f0, in0); in1 = withBuf(f1, in1);
  g.frame++;
  const ax0 = g.f[0].x, bx0 = g.f[1].x;
  stepFighter(g, g.f[0], g.f[1], in0);
  stepFighter(g, g.f[1], g.f[0], in1);
  stepProj(g);
  // push fighters apart (no body damage: only attacks hurt)
  const a = g.f[0], b = g.f[1], gap = b.x - a.x, minGap = CONFIG.BODY_W;
  if (Math.abs(gap) < minGap && Math.abs(a.y - b.y) < CONFIG.BODY_H && !loose(a) && !loose(b)) {
    const push = (minGap - Math.abs(gap)) / 2 * (gap >= 0 ? 1 : -1);
    a.x -= push; b.x += push;
    clampX(a); clampX(b);
  }
  sepClamp(a, b, ax0, bx0);
  if (g.inv) g.inv(g);
  if (!g.over && g.frame >= CONFIG.ROUND_FRAMES) { g.over = true; g.winner = a.hp > b.hp ? 0 : b.hp > a.hp ? 1 : -1; }
}

const API = { CONFIG, PAINTERS, ST, MV, MOVE_NAMES, specOf, superSpot, superStop, isSpec, isSuper, superNeed, superWipe, superFreeze, SLOT, makeGame, resetRound, makeInput, step, shareOf, meleeBox, hitBox, projHits, moveData, bodyH, DASH_E, BACK_E, DT };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ShapeSim = API;
})(this);
