# Shape Up: credits (started 2026-12-21; add each asset, sound, font, library and model when it is added)

| Item | Author | Source | Licence | Used for |
|---|---|---|---|---|
| PeerJS 1.5.4 (lib/peerjs-1.5.4.min.js) | PeerJS contributors | https://github.com/peers/peerjs | MIT (lib/peerjs-LICENSE.txt) | online versus room codes, loaded only when online opens |
| VSCO 2 Community Edition samples (strings, brass, woodwinds, harp, organ, mallets, timpani, gong, percussion) | Versilian Studios; upright piano by Simon Dalzell (Ivy Audio) | https://github.com/sgossner/VSCO-2-CE | CC0 1.0 | fight music and hit sounds (audio-kit*.mp3) |
| MuldjordKit v1.0 drum samples (sfz mapping by kinwie) | Lars Muldjord | https://github.com/sfzinstruments/DrumGizmo.MuldjordKit | CC BY 4.0 | fight music drums and hit sounds (audio-kit.mp3) |
| Salamander Grand Piano V3 (npm @audio-samples/piano-mp3-velocity10); notes trimmed, darkened, reverb added | Alexander Holm | https://www.npmjs.com/package/@audio-samples/piano-mp3-velocity10 | CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/) | Nocturne's fight music (audio-kit-swirl.mp3) |
| Cello samples from tonejs-instruments (npm tonejs-instrument-cello-mp3); trimmed, retuned, reverb added; the library does not name the recordist | nbrosowsky | https://github.com/nbrosowsky/tonejs-instruments | CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/) | Nocturne's fight music (audio-kit-swirl.mp3) |
| Piano Sonata No. 14, Op. 27 No. 2 "Moonlight" (1801) | Ludwig van Beethoven; own arrangement | composition only | public domain | Nocturne's fight music |
| Opening cue (audio-opening.mp3) | Shape Up audio, own composition | rendered by tools/opening_cue.py from the game's sample kits | VSCO 2 CE (CC0) and MuldjordKit (CC BY 4.0, Lars Muldjord), already credited |
| Opening narrator (audio-narrator.mp3) | Shape Up voices | Qwen3-TTS VoiceDesign (Apache-2.0) + Chatterbox (MIT) | see CREDITS-voices.md (narrator rows); the AI watermark is left in |
| Winner's ending music | Shape Up audio | each fighter's own fight track, arranged in code (audio.js prepareEnding) from the game's sample kits | VSCO 2 CE (CC0) and MuldjordKit (CC BY 4.0, Lars Muldjord), already credited |
| Defeat and game-over chiptune | Shape Up audio | generated in code (audio.js renderDefeat), no samples | own work |
| Ending narrator (audio-narrator-ending.mp3) | Shape Up voices | Qwen3-TTS VoiceDesign (Apache-2.0) + Chatterbox (MIT) | see CREDITS-voices.md; the AI watermark is left in |
| Qwen3-TTS-12Hz-1.7B-VoiceDesign (rev 5ecdb673) | Qwen team, Alibaba Cloud | https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign | Apache-2.0 | the seven fighters and the opening narrator, each designed from a written description (no real person's voice) |
| Chatterbox (chatterbox-tts 0.1.7, weights rev 5bb1f6ee) | Resemble AI | https://github.com/resemble-ai/chatterbox | MIT | the shouted move names and the narrator lines, spoken with raised emotion in those voices |

Own work, made for this game: fighter paintings (Pigment Studio recordings + code grading), stage paintings, select cards, opening, hit shapes, menu theme and UI sounds (generated in code); fight music arrangements and hit-sound designs (code, playing the samples above), all code.
Reference only, not shipped: public-domain paintings in art-study/reference/ (Van Gogh, Mondrian, Kandinsky, Hokusai, Munch, Léger) and leo's screen recordings; Muybridge plates (public domain) for pose order.

AI voices: the opening narrator (and the shouted move names, when switched on) are AI-generated voices designed from written descriptions, no real person's voice; Chatterbox's inaudible PerTh watermark is left in every clip. Not shipped: Kokoro-82M (hexgrad, Apache-2.0) for a comparison voice; Whisper small.en (OpenAI, MIT) to check the words.

## Display font (LOOK1, 2026-12-26)
- Dela Gothic One, copyright 2020 The Dela Gothic Project Authors (https://github.com/syakuzen/DelaGothic), SIL Open Font License 1.1 (commercial use allowed). Latin letters only, inlined in index.html under the family name "Shape Display"; licence text in lib/dela-gothic-one-OFL.txt. Used for menu headings and rows, banners, results and super names.

## Repainted fighters and painted attacks (update 7, 2026-12-26)

| Item | Author | Source | Licence | Used for |
|---|---|---|---|---|
| MakeHuman base mesh, body targets and rig, from the MPFB data set | MakeHuman Team | https://github.com/makehumancommunity/mpfb2 (LICENSE.md part C, LICENSE.ASSETS.md), makehumancommunity.org | CC0 1.0, commercial use allowed. Assets only: MPFB's program code (GPL-3.0) is not used or shipped | the bodies under the repainted fighters (frames/*_n*, cards/*_n_*, vs/*_n_*) |

Own work, made for this game: clothes, hair, props, face marks, poses and brush strokes of the repainted fighters; the stroke plans of the painted attacks (fx/).
Tools, not shipped: Pigment Studio 0.5.0 (becool3000, https://github.com/becool3000/PigmentStudio, desktop app GPL-3.0, engine MIT) painted the fighters and the attacks; Blender 5.0.1 (Blender Foundation, GPL) posed them. A picture made with a GPL program is not covered by the program's licence.
Shouts of the 35 new moves (audio-voices-*-2.mp3): the same tools as the first shouts, Qwen3-TTS (Apache-2.0) and Chatterbox (MIT), listed above.
