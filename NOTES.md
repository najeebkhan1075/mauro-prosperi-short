# Mauro Prosperi — build notes
- Queue 6 final #20 LAST (101-120 completion order). Slug mauro-prosperi-short,
  repo najeebkhan1075/mauro-prosperi-short. Facts verified 2026-12-10
  (Wikipedia, OffGridWeb, RuntimeRacing): Italian pentathlete/police
  officer, 1994 Marathon des Sables 251 km Morocco, trained 40 km/day,
  day four 14 Apr 46 C eight-hour sandstorm, kept running fearing burial,
  markers vanished, urine in spare bottle (grandfather's wartime advice),
  helicopter flare unseen, abandoned marabout shrine + Italian flag,
  bats/blood, lizards, beetles, eggs, second 12-hour storm missed smoke,
  despair/suicide attempt survived through dehydration (NOT depicted),
  dawn/evening walking, roots, snakes/lizards, day-eight oasis puddle
  sipped for hours, Tuareg girl + grandmother, mint tea/goat milk, camel,
  291 km into Algeria, 15 kg lost, 16 L IV, ~2 years recovery, returned
  six more times.
- Script 231 words, leaking-water-tank analogy. Voice avocado_v2:vdc_3756
  speed 135, atempo 1.08, 67.382 s, 2021 frames @30fps, words.json
  scale 0.8520 hand-checked anchors. No captions, English.
- Scaffold: tanganyika-laughter-short copied excluding
  node_modules/out/frames/stills/audio cache+wavs; node_modules symlinked
  (gitignored). Same bridge look/post: day az75/el48, golden az6/el7,
  ink #030303, plum #241726, grain OFF. Sahara dunes/track, race arch +
  tents + checkpoint bottles, sandstorm streaks, bottle props,
  grandfather memory, helicopter + flare, marabout shrine + Italian flag
  + circling bats + lizards/beetles, aircraft + smoke, leaking tank +
  drips, shade tree + snake, oasis palms/puddle, Tuareg camp + camel +
  goats + mint tea, Morocco/Algeria border flags, golden return.
  RESPECTFUL: no self-harm depiction/description, no gore.
- Audio: lean render (render_cache.py + lean_mix.py + ffmpeg
  volume/alimiter): mix.wav -14.1 LUFS / TP -1.3 dBFS (ebur128
  verified), music +3 standard section targets ducked under speech,
  SFX -6, cues.md, music dead stop 16.138 s (sandstorm).
  Exact 67.382 s, 48 kHz stereo 24-bit.
- tsc clean. Stills inspected all 14 shots (x_ sheet) + fix rounds
  y_/z_: bottle shrunk, checkpoint table in frame, storm streaks
  stronger, helicopter/plane farther, smoke smaller, tank/Mauro in
  frame, shade tree/snake repositioned, oasis grass smaller, camp
  teapot/goats/camel back, cast inward.
- Workflow ~/workspace/mauro-prosperi-workflow-render.yml: cher-ami
  pattern, env-mode CHUNK_START/CHUNK_END/SCALE=1.3333, 20 chunks
  0-101 … 1938-2020 (2021 frames), %05d.jpeg, ffmpeg in BOTH render
  and stitch steps, image2 -framerate 30 before -i, explicit
  -map 0:v:0 -map 1:a:0, no -shortest, frame backup artifacts
  before encode, exact frame-count verify, stitch+QA, Release v1.0
  asset video.mp4. GitHub is render platform. Repo pushed WITHOUT
  workflow files (parent adds workflow via GitHub web UI, triggers,
  watches). NOT triggered by builder.
- On finish verify exactly 2021 frames, 1440x2560, 30fps, ending,
  blackdetect; Release v1.0 video.mp4; numbered delivery + Drive
  "3D 2k shorts" + title/hashtags (parent assigns number).
- 5-frame env-mode 2K test: frames 0-4 at 1440x2560 in
  remotion/out/frames/%05d.jpeg (swiftshader wrapper, netns).
