# Mauro Prosperi - soundtrack cue sheet

All sound is original: synthesized in numpy/scipy by `sfx_gen.py` / `instruments.py`, placed by `sfx.py` / `music.py`, mixed lean (`render_cache.py` + `lean_mix.py` + ffmpeg volume/alimiter).
Voice = `voice/voice.wav` (avocado_v2:vdc_3756, speed 135, atempo 1.08), gain only. Music +3 dB standard section targets (ducked under speech), SFX events -6 dB under naive level, ambience beds unreduced. Music dead stop at 16.138 s on "sandstorm."

## Master
- mix.wav: **-14.1 LUFS** integrated, true peak **-1.3 dBFS** (ffmpeg ebur128 verified; ceiling spec -1.2 dBTP), 48 kHz stereo 24-bit, exactly 67.382 s.
- Premaster -20.8 LUFS / TP -2.4; master gain +7.2 dB into ffmpeg alimiter (limit 0.85, level=false).
- Voice stem reference -20.99 LUFS before master gain.

## Music cues
| time s | cue |
|---|---|
| 0.00 | hook: theme A1-A2 tutti, 7 whistlers, tuba/after-beats/snare; snare fill under 'bat blood and urine.' |
| 4.45 | setting: theme A1-A2 light (glock + fife, tuba on 1/3, horns on 2/4, light snare) |
| 8.40 | full band: theme A3-A4 (cymbal) under two hundred fifty one kilometres |
| 12.45 | action march: training, shrine and aircraft (theme repeats) |
| 15.10 | action: snare roll crescendo into the dead stop on sandstorm |
| 16.14 | DEAD STOP on sandstorm - music silent, storm swallows trail |
| 19.30 | warm return: pad Bb - Eb/Bb - Bb - F7, soft low brass, vibes as luckily/unluckily, bottle, helicopter, shrine |
| 43.00 | analogy: music-box theme A1 over the leaking water tank analogy |
| 46.75 | dawn/evening walking: march returns, 6 whistlers, theme A1-A4 |
| 51.69 | DEAD STOP before the oasis puddle - held breath |
| 53.90 | oasis sipping and Tuareg camp: warm pad returns |
| 60.85 | callback: Algeria, recovery, relaxed swung version, vibes, walking pizzicato bass, brushes |
| 65.15 | final Bb chord on returned to race the Sahara again, rings out to the end |

## SFX cues
| time s | frame | cue | what | kind | naive LU | applied LU | measured rel voice |
|---|---|---|---|---|---|---|---|
| 0.00 | 0 | amb_farm | desert air: dry breeze, distant birds (hook-setting) | bed | -29 | -29.0 | -29.0 |
| 1.09 | 33 | bell_knock | bottle clink in the dunes (hook) | event | -8 | -14.0 | -14.0 |
| 3.80 | 114 | family_murmur | race-start murmur + desert birds | event | -10 | -16.0 | -16.1 |
| 9.44 | 283 | cat_bell | checkpoint: gentle bottle bell | event | -16 | -22.0 | -22.0 |
| 13.35 | 400 | warning_clank | day four: route-marker clatter in rising wind | event | -7 | -13.0 | -13.0 |
| 16.14 | 484 | amb_blast | sandstorm rumble bed (storm swallows trail) | bed | -18 | -18.0 | -18.0 |
| 16.14 | 484 | impact_boom | sandstorm: soft thud, then quiet | event | -12 | -18.0 | -18.0 |
| 19.16 | 575 | amb_farm2 | desert air returns (lost-shrine-analogy-oasis-camp-callback) | bed | -30 | -30.0 | -30.0 |
| 19.16 | 575 | release_clank | luckily: storm dies, footsteps in sand | event | -10 | -16.0 | -16.0 |
| 20.56 | 617 | doors_smash | unluckily: empty bottle slosh, wind | event | -5 | -11.0 | -11.0 |
| 28.89 | 867 | fall_whistle | helicopter whoosh overhead, flare unseen | event | -6 | -12.0 | -12.0 |
| 32.31 | 969 | house_wreck | shrine: flag pole clink, searching | event | -5 | -11.0 | -11.0 |
| 37.38 | 1121 | exploded_hit | aircraft missed smoke: distant engine + thud | event | -6 | -12.0 | -12.0 |
| 43.19 | 1296 | squeeze_creak | leaking tank analogy: metal creak | event | -9 | -15.0 | -15.0 |
| 44.93 | 1348 | hands_strain | tank drips: creak + whoosh | event | -10 | -16.0 | -16.0 |
| 46.68 | 1401 | survived_clank | dawn walking: quiet root/stone clinks | event | -11 | -17.0 | -17.0 |
| 51.04 | 1531 | empty_swell | relief swell as oasis appears | event | -10 | -16.0 | -16.0 |
| 52.33 | 1570 | empty_pop | puddle: soft pop of relief | event | -5 | -11.0 | -11.0 |
| 55.44 | 1663 | chickens_gone | Tuareg camp murmur, mint tea | event | -13 | -19.0 | -19.3 |
| 65.27 | 1958 | crater_steps | return to race steps, callback | event | -16 | -22.0 | -22.0 |
| 66.07 | 1982 | theatre_step | quiet desert step 2/3 in callback | event | -16 | -22.0 | -22.0 |
| 66.48 | 1994 | final_chime | soft triangle chime on the final chord | event | -12 | -18.0 | -18.0 |
| 66.87 | 2006 | theatre_step | quiet desert step 3/3 in callback | event | -16 | -22.0 | -22.0 |
