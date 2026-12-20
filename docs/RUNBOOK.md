# Runbook: from a one-line topic to a finished Short, with no person in the loop

A fresh session (or an automated worker) can follow this top to bottom. Each stage has one command or a
short list, what it produces, and how to know it is done. The only things that need the owner are the
approvals marked **OWNER** — everything else runs unattended.

Read `CLAUDE.md` first (standing rules), then this file.

| Stage | Command | Produces |
|---|---|---|
| 0. Setup | `bash tools/setup.sh && . .venv/bin/activate && python -m pipeline.selftest` | venv, models, node modules; proof that this machine draws the approved look |
| 1. Start the episode | `python -m pipeline.new <slug> "<one-line topic>"` | `episodes/NNN-slug/` from the template |
| 2. Research and script | write `README.md` (sources) and `script.json` | fact-checked script, 88–110 words (aim 90–98) |
| 3. Scene | write `scene.js` | the animation, timed from narration cues |
| 4. Free-voice draft | `python -m pipeline.build <ep> --draft` | `final/<ep>.draft.mp4` + QA report |
| 5. Review and revise | reviewer subagent, fix, rebuild draft | draft with no blockers |
| 6. Post texts | write `post.json`; `python -m pipeline.post <ep>` | `final/<ep>.post.txt` |
| 7. Final render | `python -m pipeline.build <ep>` | `final/<ep>.mp4`, `final/<ep>.thumb.png/.jpg`, QA report |
| 8. Hand over | commit + push `main`; `bash tools/publish_media.sh <ep>`; `python -m pipeline.post <ep> --hub --publish-at "…"` | `video.mp4` on branch `media/<ep>`; `videos/<ep>/post.json` with `approved: false` |
| 9. Paid voice (**OWNER** must say yes) | `python -m pipeline.build <ep> --engine elevenlabs --owner-approved "…"` | same outputs, paid narration |
| 10. Publish (**OWNER** must say yes) | set `"approved": true` in `videos/<ep>/post.json`, push | the hub (`publish/`) uploads and schedules it |

## Stage detail

### 1. Start the episode
`python -m pipeline.new fire-sprinkler "Fire sprinklers do not all go off at once"` picks the next number
and creates the folder. The one-line topic is saved in `TOPIC.txt`.

Before going further, the topic must pass the four-question test in `docs/BRAND.md`. If it fails, stop
and report why; do not bend the topic to fit.

### 2. Research and script
1. Find at least two reliable sources for the mechanism. Write them into the episode `README.md` with
   the exact claims each supports, plus a "Simplifications" list.
2. Write `script.json` following `docs/SCRIPT_GUIDE.md` (hook, part, problem, mechanism, payoff, twist,
   loop; 88–110 words, aim 90–98 for 30–33 s; second person, present tense; voice and speed from `channel/voice.json` → `free`).
3. Run `python -m pipeline.narrate <ep>`. Done when: every line is heard word-for-word (no `CHECK`
   flags), pace is 175–195 wpm, duration 28–36 s. Fix misreadings with a line's `"say"` field.

### 3. Scene
Write `scene.js` following `docs/PIPELINE.md` § "Write the scene" and `docs/STYLE_GUIDE.md`. Copy the
structure of `episodes/001-pin-tumbler-lock/scene.js`: named times from `cue()`, build once, pure
`update(t)`, `sounds` from the same numbers. Check stills as you go:

```bash
node tools/render.mjs <ep> --layer all --scale 0.5 --every 0.5     # a still every half second
```

Done when: frame 0 is striking, every sentence has its own visual event, nothing sits outside the safe
zones, the last second returns to frame 0.

### 4. Free-voice draft
`python -m pipeline.build <ep> --draft` (about 4 minutes). Done when the automated QA passes. The draft
MP4 is what an owner or an idea board approves before the final render.

### 5. Review and revise
Start one reviewer subagent (**Opus 5.5, high effort**; it never calls ElevenLabs) with the prompt in
`docs/REVIEWER_BRIEF.md`. Fix every blocker, rebuild the draft, and look at the contact sheets in
`build/qa/` yourself. On the pilot this step found the three faults that mattered most; none of them
was visible to the automated checks.

### 6. Post texts
Write `post.json` (title ≤ 40 characters and a framed hook, description ≤ 300 characters, 1–3 hashtags,
≥ 2 sources, pinned comment, thumbnail cue). `python -m pipeline.post <ep>` validates it and writes
`final/<ep>.post.txt`, ready to paste.

### 7. Final render
`python -m pipeline.build <ep>` (about 15 minutes). It narrates, mixes, renders, assembles, runs QA, and
then writes the post text and the thumbnail. Done when QA prints `ALL AUTOMATED CHECKS PASSED` and the
contact sheets have been looked at. Record the QA result at the bottom of the episode `README.md`.

### 8. Hand over
```bash
git add -A && git commit -m "Episode NNN: <topic>" && git push origin main
bash tools/publish_media.sh <ep>            # final MP4, thumbnail, post text -> branch media/<ep>
```
Finished videos are never committed to `main` (large binaries); they live on `media/<ep>` branches,
with `video.mp4` at the branch root — the place the publishing hub reads. Then prepare the hub's files:

```bash
python -m pipeline.post <ep> --hub --publish-at "YYYY-MM-DD HH:MM"   # Europe/Berlin; the owner's or the idea board's slot
python3 publish/publish.py check                                     # validates, posts nothing
git add videos/<ep> && git commit -m "Post for <ep> (not approved)" && git push origin main
```

That writes `videos/<ep>/post.json` with `"approved": false` and the thumbnail next to it. Nothing is
posted. If no posting time has been given, skip this command and say so in the hand-over. Then send
the MP4 to the owner as a download attachment with a two-line note.

### 9. Paid voice — only after the owner's yes in chat
State first what will be generated and the cost (about 550 characters; the pilot was billed 238
credits). After the yes: `python -m pipeline.narrate <ep> --engine elevenlabs --owner-approved "<the
owner's words and date>"`, then `python -m pipeline.build <ep> --from sounds`. Voice, model and settings come from `channel/voice.json` → `paid` and are never changed per
episode. The paid voice is Tyler since 2026-12-09 (Brian before). Brian on the pilot (2026-12-03): it worked first time, 191 wpm at speed 1.0, every line heard
word-for-word, 238 credits for 539 characters. Tyler's natural pace is approved by the owner as it is: no speed-up or slow-down
for pace (`CLAUDE.md`, "Tyler's pace"). Generate ONCE with `python -m pipeline.narrate <ep>
--engine elevenlabs --owner-approved "…"`, check the log, then build with `--from sounds` so the paid
narration is not generated a second time. Keep the raw narration (`build/voice_raw.wav`) with the
final files — `tools/publish_media.sh` publishes whatever is in `final/`.

### 10. Publish — only after the owner's yes for that video
The publishing hub (`publish/README.md`) posts a video when `videos/<ep>/post.json` on `main` says
`"approved": true`. Change that one value and push — only when the owner has said yes for this video
(in chat, or through the instructions their automation gave this session). Results appear in
`videos/<ep>/published.json`, written by the hub; never edit it. The pinned comment cannot be set by
the hub: it is in `final/<ep>.post.txt` / `post.txt` on the media branch for the owner to paste.

## Working method (what actually produced the approved pilot)

- **Look at pictures constantly.** After every meaningful change to a scene, render stills
  (`node tools/render.mjs <ep> --layer all --scale 0.5 --stills …`), join them into a sheet with ffmpeg's
  `tile` filter, and look. Most defects (text overflow, a label over a part, a flare, a dull stretch)
  are obvious in a sheet and invisible in code.
- **Check both qualities.** The draft (no ambient occlusion) and the final can differ; a flare on the
  pilot only showed in the draft.
- **Reuse the engine.** Sectioned housings, glass halves, glow lines, whip-pans, shakes, springs, flow
  particles, arrows and labels are in `engine/`. Episode 001 shows each one in use. Add a new helper to
  the engine (for every episode) rather than writing a one-off in a scene.
- **Compute, don't fake.** Where a part's motion follows from geometry (a pin riding a key, a ball in a
  ramp, a float on water), calculate it from the geometry. It looks right at every frame and the sound
  events fall out of the same function.
- **Never hand-time.** Every time is `cue(...)` plus a small offset.
- **Result beats land just after the word**, not on it.
- **One generation of paid narration per episode**, then build from `--from sounds`.
- **Run `python -m pipeline.selftest`** after touching `engine/` or `tools/render.mjs`.

## If something fails

| Symptom | Do |
|---|---|
| `unknown cue` | The word is not in that line; cue words are lower-case, punctuation removed |
| QA `pace` or `length` fails | Change `speed` in `script.json` (and `channel/voice.json` if it is a lasting change) or trim words |
| QA `captions_safe` fails | Shorten the phrase or split the card |
| QA `frames_match_narration` fails | Re-run `--from render`; never assemble stale frames |
| QA `speech_in_mix` fails | An effect is masking a word: lower its gain or move it into the gap after the word |
| A white flare | See `docs/PIPELINE.md` § Troubleshooting |
| Render is slow | It should use four browser processes (~0.5 s per frame final); check `--workers` |
| `pipeline.selftest` fails | The look changed. Undo the engine change, or — only if the owner approved a new look — `python -m pipeline.selftest --update` |
