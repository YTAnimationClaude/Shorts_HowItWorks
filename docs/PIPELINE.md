# Pipeline: topic → finished vertical MP4

```
episodes/NNN-slug/script.json ──narrate──▶ build/voice.wav, timings.json, captions.json
episodes/NNN-slug/scene.js ────sounds───▶ build/sounds.json          (events timed by the animation)
                               mix ─────▶ build/master.wav           (voice + effects + music, -14 LUFS)
                               render ──▶ build/frames/scene/*.png   (three.js in headless Chromium)
                                          build/frames/captions/*.png (transparent caption layer)
                               assemble ▶ final/NNN-slug.mp4
                               qa ──────▶ build/qa/report.json + contact sheets
episodes/NNN-slug/post.json ───post────▶ final/NNN-slug.post.txt, final/NNN-slug.thumb.png/.jpg
```

One command runs all of it:

```bash
python -m pipeline.build 001-pin-tumbler-lock            # final quality, ~15 min
python -m pipeline.build 001-pin-tumbler-lock --draft    # half-res, no AO, ~5 min
python -m pipeline.build 001-pin-tumbler-lock --from mix # resume at a step
python -m pipeline.build 001-pin-tumbler-lock --only qa
```

`build/` is disposable and not in git. `final/` (MP4, thumbnail, post text) is not on `main` either:
push it to a `media/<episode>` branch with `bash tools/publish_media.sh <ep>` (`video.mp4` at the branch
root, where the publishing hub reads it).

For the stage-by-stage path from a one-line topic, see `docs/RUNBOOK.md`.

## Setup (once per container)

```bash
bash tools/setup.sh
```

Installs three.js and fonts (npm), a Python venv with Kokoro and Whisper, downloads the Kokoro model
(~350 MB, free, Apache-2.0) into `models/`, and checks ffmpeg and Playwright. Activate the venv with
`. .venv/bin/activate` before running `python -m pipeline…`.

## Step by step

### 0. Research and write
1. Pick a topic that passes the four-question test in `docs/BRAND.md`.
2. Find two reliable sources for the mechanism (manufacturer documentation, a textbook, a patent,
   Wikipedia plus one independent source). Write them into the episode `README.md` with the exact claims
   they support.
3. Write `script.json` following `docs/SCRIPT_GUIDE.md`.

### 1. Narrate — `python -m pipeline.narrate <ep>`
Kokoro speaks each line; silence is trimmed so pauses come from the script (`gap`), not the model; a
broadcast-style chain cleans the voice. Whisper then listens to each line and returns word times, which
are matched to the script. Outputs:
- `timings.json` — `duration`, `frames`, `wpm`, per-line and per-word times, and `cues`.
- `captions.json` — caption cards.
- `narration_qa.json` — what the recogniser heard per line. A line that is not heard word-for-word is
  flagged; fix it with a `"say"` respelling. `stray_cut` lists any short sound the step cut after a line's
  last word (owner, 2026-12-08: the voice "says the first letter of the new word, like a stutter"). The
  ElevenLabs request sends only `previous_text`, never `next_text`: with `next_text` the model often began
  the next line at the end of the clip, so that line's first sound was heard twice (26 of 234 paid lines in
  the first 26 videos). `drop_tail_stray()` in `pipeline/narrate.py` cuts any such sound that still appears
  (at most 0.12 s long, after at least 0.1 s of quiet, at least 0.35 s after the last word started). Do not add
  `next_text` back. After assembling the narration, the step runs `pipeline/stray_check.py` (the same check every
  channel runs) and stops if a short piece of a word is still left alone before a pause; fix the cut and rebuild
  from the saved take, never a new take (`STUTTER_OK=1` only to rebuild a video already published).

Re-running narrate deletes rendered frames, because every time in the video depends on it.

### 2. Write the scene — `episodes/<ep>/scene.js`
A scene is one ES module:

```js
export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts, mat, cue, BRAND, duration } = ctx;
    // 1. build meshes once (parts.*, mat.*) and add them to `scene`
    // 2. declare overlay.card(...) and overlay.label(...) with from/to times taken from cue()
    // 3. return { update(t), sounds }
    return {
      update(t) { /* set every position, rotation, colour and the camera as a function of t */ },
      sounds: [ /* { t, sfx, gain, ...params } */ ],
    };
  },
};
```

Rules for `update(t)`:
- **Pure function of `t`.** The renderer calls frames out of order and in parallel. No accumulated state,
  no randomness (use `anim.rand(seed)`), no `Date`.
- **All times from `cue()`.** `cue('lift')` = when line `lift` starts; `cue('lift:shear')` = when the
  word "shear" in that line is spoken. Define a small table of named times at the top of the scene and
  derive everything from it.
- Drive motion with `anim.ramp / tween / kf / pulse / window01` and the easings in `engine/anim.js`.
- Set the camera with `applyShot(camera, shotAt(t, shots))` from `engine/camera.js`. A shot is
  `{ center, width, az, el }`; add `cut: true` to jump instead of glide.
- Compute physical behaviour instead of faking it where it is cheap: in episode 001 the pin heights are
  calculated from the key's real profile, so the pins ride the cuts correctly at any key position — and
  the click sounds are found by scanning that same function.

Engine modules:

| Module | What it gives you |
|---|---|
| `engine/brand.js` | Palette, fonts, safe zones — the only place these numbers live |
| `engine/stage.js` | The studio: renderer, lights, background, floor shadow, post-processing. `stage.aimKey()` re-aims the key light and its shadow box |
| `engine/materials.js` | `mat.metal/steel/brass/copper/plastic/rubber/cut/signal/emissive/glow/glass/liquid/ghost`, `setOpacity`, `setColorMix`, `sectionPlanes`, `withClip` |
| `engine/parts.js` | `box, cylinder, sphere, pin, latheCut, extrude, roundRect, circlePts, spring, gearPts, tube, flow, arrow, group`, and the section helpers `cutFace, axisCylinder, smoothExtrusion` |
| `engine/camera.js` | `applyShot`, `shotAt`, `whipOut`, `whipIn`, `shake`, `assertShotOrder` |
| `engine/overlay.js` | `overlay.card()`, `overlay.label()`, captions, wordmark |
| `engine/anim.js` | `ramp, tween, kf, pulse, window01, wobble, rand, ease.*` |

Modelling conventions:
- Scene units are arbitrary; keep the hero object about 2.5–3 units tall and centred near the origin.
- `ctx` also carries `sectionPlanes`, `withClip` and `cameraRig` (everything exported by `engine/camera.js`).
- Build sectioned housings as: clipped solid skin (back half) + flat cut-face shapes + inner walls of the
  cavities + the same skin again in `mat.ghost` for the front half. See the "SIDE SET" block of episode
  001. For end-on sections, extrude the 2D profile (holes included) and give the cap the cut material.
- Clipping planes are in world space: do not move or rotate a group that uses them. Shake the camera
  instead.
- Pass extrusions of curves through `parts.smoothExtrusion`, or they look faceted.

Preview while you work — stills are fast (about 2 s each):

```bash
node tools/render.mjs <ep> --layer all --stills 0,1.5,6.2,12 --scale 0.5
node tools/render.mjs <ep> --layer all --every 0.5 --scale 0.5      # a still every half second
```

Stills land in `build/stills/`. Join them into a sheet with ffmpeg's `tile` filter and look at them.

### 3. Sounds and mix — `--only sounds`, `python -m pipeline.mix <ep>`
`tools/render.mjs <ep> --sounds` writes the scene's `sounds` array to `build/sounds.json`. The mixer
renders each event from the palette, generates the music bed for exactly the episode length, ducks it
under the voice and masters to -14 LUFS / -1 dBTP. `mix_report.json` records the levels.

### 4. Render — `tools/render.mjs`
Headless Chromium loads `engine/player.html?ep=<ep>&layer=…`, and for each frame calls
`window.__renderFrame(n)` then screenshots the page. Four workers — each its own browser process, because software GL is single-threaded per browser —
render interleaved frames; finished frames are kept, so an interrupted render resumes. The cache is stamped with a hash of the engine, the
scene, `timings.json` and `captions.json`: if any of them changes, cached frames are discarded, so a video
can never mix frames from two versions. Final quality averages about 0.7 s per frame across the four workers (ambient
occlusion is the expensive part); the caption layer is about 10 ms per frame.

Captions are their own transparent layer so wording or caption styling can change without re-rendering
the 3D.

### 5. Assemble — `python -m pipeline.assemble <ep>`
ffmpeg overlays captions on the scene frames, converts to BT.709 yuv420p, encodes H.264 High (CRF 15,
2-second GOP) with AAC 256 kb/s 48 kHz and `+faststart`. Output: `final/<ep>.mp4`.

### 6. QA — `python -m pipeline.qa <ep>`
See `docs/QA_CHECKLIST.md`. The build fails if an automated check fails. The contact sheets still have
to be looked at by eye.

### 7. Post texts and thumbnail — `python -m pipeline.post <ep> --thumb`
Validates `post.json` (title, description, hashtags, sources) and writes `final/<ep>.post.txt`. With
`--thumb` it renders the cover frame: the moment named by `thumbnail.cue` in `post.json`, hook card on,
labels and captions off. A final `pipeline.build` runs this automatically as its last step.

### 8. Hand over
Commit and push `main` (scripts, scene, README, post.json), then `bash tools/publish_media.sh <ep>` to
put the MP4, thumbnail and post text on a `media/<ep>` branch. Send the MP4 to the owner as a download
attachment with a two-line note. Do not publish.

## Timing guide (4 CPU cores, no GPU)

| Step | Draft | Final |
|---|---|---|
| narrate | 40 s | 40 s |
| mix | 15 s | 15 s |
| render scene (≈ 970 frames) | 1.5–3 min | 11–13 min |
| render captions | 10 s | 15 s |
| assemble + qa | 40 s | 1.5 min |

## Troubleshooting

- **`player failed: unknown cue "x:y"`** — the word is not in that line (cue words are lower-case with
  punctuation removed; "spring-loaded" is `springloaded`).
- **A caption or label is cut off / fails `captions_safe`** — shorten the phrase or split the card;
  captions auto-shrink but stop at 52 px.
- **Something flares white** — a material is missing `noFlare`, an emissive colour is multiplied too
  high (annotations should sit around 1.5–2.3× their colour), or a custom shader produced a NaN (clamp
  the argument of every `pow`, `sqrt` and `normalize`): one NaN pixel makes the bloom pass wash out the
  frame. Check both draft and final quality — the ambient-occlusion pass can hide it.
- **Hugging Face download fails** — the Xet backend is blocked here; `HF_HUB_DISABLE_XET=1` (set in
  `pipeline/common.py` and `tools/setup.sh`).
- **Chromium has no WebGL** — launch flags `--ignore-gpu-blocklist --enable-unsafe-swiftshader` are set
  in `tools/render.mjs`; do not reinstall Playwright.
