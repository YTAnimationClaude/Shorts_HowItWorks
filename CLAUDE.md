# Glass Gearbox — channel rules for every session

Glass Gearbox is a YouTube Shorts channel: **the clever trick inside everyday things, shown accurately in
clean 3D cutaways.** One object, one "aha", about 30 seconds, looping. This file is the rulebook; the
detail lives in `docs/`.

**Status (2026-12-05):** the owner approved the pilot, episode 001, as the standard ("this was perfect")
and is starting to post automatically. Every later video is made the same way, to the same standard —
see "The approved standard" below. Your job in this repository is to make the next video exactly as
that one was made.

## Standing rules from the owner (do not relax these)

1. **Free voice first.** Every draft, and every video until the owner approves its paid narration, is
   made with the local Kokoro voice (`pipeline/narrate.py`, `am_michael`). The narrator is a **man's
   voice** (owner's decision). The channel's paid voice is **ElevenLabs "Brian"**, chosen by the owner on
   2026-12-03. `channel/voice.json` is the single source for both voices and their settings.
2. **No ElevenLabs credits without the owner's yes in chat** for that specific use. State what you would
   generate and roughly how many credits first. Free calls (list voices, check balance) are fine.
   Subagents never call ElevenLabs. The owner approved Brian for the pilot's narration (2026-12-03);
   that approval covered that one use. For each later video, ask before generating — unless the owner has
   since given a standing approval, in which case record it here.
3. **Subagents run on Opus 5.5 at high effort**, always (`model: "opus"`, `effort: "high"`).
4. **Do not launch or publish anything** unless your own instructions from the owner say so: no
   accounts, no uploads, no scheduling, no automation set up from here. The owner runs the posting
   automation; a session in this repository makes the video, checks it, publishes the files to the
   `media/<episode>` branch and reports. It uploads only when the owner's instructions for that session
   tell it to.
5. Commit and push to `main` as you go. Finished MP4s and thumbnails are **not** committed to `main`;
   push them to a `media/<episode>` branch with `bash tools/publish_media.sh <ep>` so other sessions can
   fetch them. The owner is usually on a phone: send finished MP4s as download attachments and keep
   messages short and plain.

## The approved standard

Episode 001 (`episodes/001-pin-tumbler-lock/`) is the reference for everything: script shape, scene
structure, look, sound, pacing, QA record. `docs/reference/approved-pilot.jpg` shows what it looks like;
`episodes/001-pin-tumbler-lock/approved/` holds the data of the approved build; the finished file is on
branch `media/pilot`.

What "the same standard" means in numbers (the pilot's own):

| | Pilot | Allowed |
|---|---|---|
| Length | 33.6 s | 28–36 s |
| Script | 107 words, 8 lines | 95–110 words |
| Pace | 191 wpm (Brian) / 184 wpm (free voice) | 175–195 |
| Shots | 9, joined by 6 whip-pans between 2 sets | a new shot or clear move every 3–5 s |
| Visual events | one every 1.5–2.5 s, none longer than 2.5 s apart | same |
| Named parts / labels | 5 labels, at most 2 at once | ≤ 5 |
| Captions | 44 cards of 1–3 words | same style, auto-generated |
| Sound | 102 effects from the palette, music 16.5 LU under the voice | same recipe |
| Master | -14.0 LUFS, -2.0 dBTP | -14 ±1 LUFS, ≤ -1 dBTP |
| Hook card | 5 words, one in yellow | 3–5 words |

How it was made, and how every video is made (`docs/RUNBOOK.md` has the commands):

1. Topic passes the four-question test; two sources found; claims written down before the script.
2. Script written to the shape in `docs/SCRIPT_GUIDE.md`; narrated with the free voice; every line
   heard word-for-word.
3. Scene built from engine parts, timed only from narration cues, checked with stills every half second
   until every sentence has its own visual event.
4. Free-voice draft built; automated QA passed.
5. **Independent reviewer** (`docs/REVIEWER_BRIEF.md`) — its blockers fixed, draft rebuilt. On the pilot
   this step caught everything that mattered. It is never skipped.
6. Final render; QA passed; **every contact sheet looked at**.
7. Paid narration generated once (after the owner's yes), then rebuilt from `--from sounds`; QA again.
8. Thumbnail and post text made by the build; files published to the media branch; owner told.

Do not change the look, the caption style, the sound palette, the voice or the structure because a new
topic seems to want it. If a topic does not fit the format, pick another topic.

After setup on a new machine, and after any change to `engine/` or `tools/render.mjs`, run
`python -m pipeline.selftest`. It re-renders frames of the pilot and compares them with the approved
ones. If it fails and you did not mean to change the look, undo your change.

## Make the next video

**`docs/RUNBOOK.md` is the step-by-step path from a one-line topic to a finished video, with one
command per stage and no step that needs a person.** In short:

```bash
bash tools/setup.sh && . .venv/bin/activate           # once per fresh container
python -m pipeline.selftest                           # this checkout still draws the approved look
python -m pipeline.new topic-slug "one-line topic"    # creates episodes/NNN-topic-slug/
# write README.md (sources), script.json, scene.js, post.json
python -m pipeline.build NNN-topic-slug --draft       # free-voice draft, ~4 min
python -m pipeline.build NNN-topic-slug               # final + thumbnail + post text, ~15 min
bash tools/publish_media.sh NNN-topic-slug            # MP4 + thumbnail -> branch media/NNN-topic-slug
```

Read in this order before starting an episode (after `docs/RUNBOOK.md`):

1. `docs/BRAND.md` — what the channel is and is not; topic rules
2. `docs/SCRIPT_GUIDE.md` — hook, structure, word budget, loop ending
3. `docs/STYLE_GUIDE.md` — the look, colour meanings, captions, labels, camera, sound
4. `docs/PIPELINE.md` — how the build works, how to write a `scene.js`
5. `docs/QA_CHECKLIST.md` — what must be true before a video is called finished

`episodes/001-pin-tumbler-lock/` is the reference episode. Copy its patterns.

## Non-negotiables for every episode

- **Accuracy first.** Every mechanism claim is checked against two reliable sources, listed in the
  episode's `README.md`. If the common explanation is a simplification, say the true thing. Never show a
  part doing something it does not do. A reviewer subagent (`docs/REVIEWER_BRIEF.md`) fact-checks the
  draft before the final render.
- **One idea.** One object, one mechanism, one payoff. If the script needs "also", cut it.
- **The stage never changes.** Same studio, same palette, same fonts, same caption style, same sound
  palette (`engine/brand.js`, `engine/stage.js`, `pipeline/sfx.py`, `pipeline/music.py`). Per-episode
  restyling is not allowed; improve the brand files for all episodes or not at all.
- **Colours mean things** (`docs/STYLE_GUIDE.md`). Yellow = look here. Green = free/correct. Red =
  blocked/wrong. Blue and orange code the two main parts (or cold/hot when temperature is the subject).
- **Everything is timed from the narration.** Animation, captions and sound read cue times from
  `build/timings.json`. Never hand-type a time that depends on the voice.
- **Frames are pure functions of time.** No state between frames, no `Math.random()`, no timers.
- **28–36 seconds, 95–110 words, loops.** No intro, no outro, no spoken call to action.
- **Nothing important outside the safe zones** (`engine/brand.js` → `safe`).
- **QA is not optional.** `python -m pipeline.qa` must pass and the contact sheets must be looked at,
  every frame region, before the MP4 goes to the owner.

## Repository map

```
CLAUDE.md               this file
docs/                   RUNBOOK (start here), brand, script, style, pipeline, QA rules, REVIEWER_BRIEF
docs/reference/         what the approved pilot looks like + exact frames for the self-test
research/               the evidence the rules are based on (start with 00-summary.md)
engine/                 browser-side render engine (three.js): stage, materials, parts, camera, overlay
pipeline/               python build steps: new, narrate, sfx, music, mix, assemble, qa, post, build,
                        selftest
tools/                  render.mjs (frame renderer), setup.sh, publish_media.sh, make_channel_assets.mjs
channel/                YouTube channel kit: profile picture, banner, watermark, thumbnail template,
                        description, keywords, name and handle options, voice.json
episodes/NNN-slug/      script.json, scene.js, post.json, README.md (sources, shot list, QA record)
episodes/001-…/approved/  timings, captions, sounds and QA of the owner-approved build (do not edit)
episodes/_template/     starting point for a new episode
models/, .venv/, node_modules/, episodes/*/build/, episodes/*/final/   not on main; recreated by setup
                        and build. Finished media is on the media/* branches.
```

## Environment notes (cloud container)

- No GPU. three.js runs on Chromium's software renderer; that is expected and fast enough.
- Playwright and Chromium are pre-installed; do not reinstall them.
- Network is allow-listed. GitHub, npm, PyPI and Hugging Face work (set `HF_HUB_DISABLE_XET=1`, done in
  `pipeline/common.py`). Asset sites (Poly Haven, Freesound, CDNs) are blocked, which is one reason all
  sound and all geometry are made in code.
- Kokoro mis-reads some heteronyms ("lead", "wind", "live", "close", "bass", "axes"). Avoid them or
  respell with a line's `"say"` field; the narrate step prints what a speech recogniser heard.
