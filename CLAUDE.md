# Glass Gearbox — channel rules for every session

Glass Gearbox is a YouTube Shorts channel: **the clever trick inside everyday things, shown accurately in
clean 3D cutaways.** One object, one "aha", about 30 seconds, looping. This file is the rulebook; the
detail lives in `docs/`.

**Status (2026-12-05):** the owner approved the pilot, episode 001, as the standard ("this was perfect")
and is starting to post automatically. Every later video is made the same way, to the same standard —
see "The approved standard" below. Your job in this repository is to make the next video exactly as
that one was made.

## Automatic production (owner's standing instruction, 2026-12-05)
This channel is made automatically from its Idea Board: [Idea Board Glass Gearbox](https://claude.ai/artifact/NRoFkSTE7KQf8kAwJ5c7fN). **`ideas/AUTOMATION.md` is the complete instruction for automatic sessions** (since 2026-12-17 started by **the daily round**, one fresh session a day at 05:13 CET, which starts one fresh worker session per job on Opus 5.5 at high effort; it replaced the hourly dispatcher and the daily check, owner 2026-12-17: "remove dispatchers completely ... replace hourly dispatchers with once a day round", "dont make them run every day on the same session otherwise they read too much cache every time"; `ideas/AUTOMATION.md`, job `round`); `ideas/IDEA_BOARD.md` describes the board's data. The owner's decisions:
- **The owner's Keep on the board is the consent for that video's one ElevenLabs take and the yes to publish it.** No free-voice draft is shown to the owner, there is no review, no independent reviewer or checker, and no fact-checking ("no checker"; "no fact checking ... like 0"). For automatic sessions these replace standing rules 1 (free voice first), 2 (the owner's yes in chat for credits) and 4 (publishing only on the owner's yes), the independent reviewer of "The approved standard" step 5 and the accuracy check in "Non-negotiables" below; for everything else (a chat session, any other ElevenLabs use) those rules still hold.
- One take per video, never a second without the owner's Retry. Subagents never call ElevenLabs.
- Production starts with 1 kept idea; at most 8 are made at once; **4 videos a day (owner, 2026-12-09).** Posting slots, Europe/Berlin clock: **until 2026-12-13, 02:00, 06:00, 10:00 and 18:00** (the extra 06:00 slot on December 10, 11, 12 and 13: "from tomorrow until 13 december you should post a new video at 6 every morning"); **from 2026-12-14 on, 02:00, 08:00, 14:00 and 20:00** (every 6 hours; the old 02:00/10:00/18:00 slots are no longer used from that day). Every new video takes the next free slot. Videos already scheduled keep their slots. Full rule: `ideas/AUTOMATION.md`.
- **One video per slot, always (owner, 2026-12-08: "every channel to occupy the slots, always 1 slot per video"):** every slot holds exactly one video and every video takes exactly one slot. The publishing hub refuses to upload a second video on a slot another video holds (`youtube.slot_conflict` in its `published.json`); give that video the next free slot. A video held by YouTube's daily upload limit keeps its slot (the hub tries again every 2 hours, earliest slot first) and is held for the next free slot if its slot passes, never released late in a burst. An empty slot left by a stopped build is filled with the latest-scheduled video not yet on YouTube (`ideas/AUTOMATION.md`, check step 7, run by the daily round).
- The owner keeps ideas by hand for the first week; **from 2026-12-12 the automation keeps ideas itself**, chosen from the channel's performance data, and new ideas are researched from that data too (`ideas/AUTOMATION.md`, jobs `round` and `refill`).
- **Every 2 days a learner (job `learn`) reads all the owner's feedback since the last one and all the channel's metrics, and may change anything for future videos** (hooks, titles, formats, topics, length, thumbnails, slots, the automatic keep) **and the agents' own instructions** (`ideas/AUTOMATION.md`), owner 2026-12-17: "Everyone should have a learner that every 3 days learns from feedback, also for the agents"; it replaced the same day's `optimize` job ("give it full power to edit anything for the future ... to make videos perform better, by using metrics") with the same powers; and since the same day it has **full power** (owner, 2026-12-17: "the learner should change anything at any tume so all the videos ideas also if that is the case that its decided by it whatever they want full power"): at any time it may change anything about future videos and the board, every rule in this file included (the standing rules, "Aggressive hooks" and its floor too), every agent's instructions, the slots and videos per day, the round's numbers, and the ideas themselves (re-rank, rewrite, keep, drop with a written reason, add). Its only limits are the safety floor in `ideas/AUTOMATION.md`, `learn` step 6: no keys or tokens anywhere; never `published.json`, `publish/` or `.github/`; never a video already published or scheduled on YouTube; never more than one ElevenLabs take per video and no other credit use; nothing against YouTube's policies (no hook the video does not back up). The daily round starts it. Every owner note or chat point that is general becomes a rule; its changes are logged in `research/OPTIMIZE_LOG.md` and `ideas/FEEDBACK_LOG.md` and win over older rules; `ideas/AUTOMATION.md`, job `learn`. Since 2026-12-18 it runs **every 2 days** (owner, 2026-12-18: "move the learner to every 2 days not 3").
- A scheduled video is stopped by the owner in YouTube Studio (set it to Private); the board links to it.

## Standing rules from the owner (do not relax these)

1. **Free voice first.** Every draft, and every video until the owner approves its paid narration, is
   made with the local Kokoro voice (`pipeline/narrate.py`, `am_michael`). The narrator is a **man's
   voice** (owner's decision). The channel's paid voice is **ElevenLabs "Tyler – Clear US YouTube Creator
   Voice"** (`rPMkKgdwgIwqv4fXgR6N`, in the account as "Tyler (Glass Gearbox)"), chosen by the owner on
   2026-12-09 ("Ok 8 tyler"), replacing Brian (the voice from 2026-12-03 to 2026-12-09). Every new build
   voices with Tyler; videos already made, scheduled or published keep Brian. `channel/voice.json` is the
   single source for both voices and their settings (`paid` = Tyler, `previous_paid` = Brian).
2. **No ElevenLabs credits without the owner's yes in chat** for that specific use. State what you would
   generate and roughly how many credits first. Free calls (list voices, check balance) are fine.
   Subagents never call ElevenLabs. The owner approved Brian for the pilot's narration (2026-12-03);
   that approval covered that one use. Choosing Tyler (2026-12-09) approved no generation by itself. For each later video, ask before generating — unless the owner has
   since given a standing approval, in which case record it here.
3. **Subagents run on Opus 5.5 at high effort**, always (`model: "opus"`, `effort: "high"`).
4. **Do not publish anything on your own.** Posting is done by the publishing hub (`publish/`, GitHub
   Actions), and it posts a video only when `videos/<episode>/post.json` says `"approved": true`. A
   session here prepares that file with `"approved": false` and stops. `"approved": true` is written
   only after the owner's yes for that video (their "publish" in chat, or the instructions their
   automation gives the session). Never create accounts, never edit `published.json`, never change
   `publish/` or the workflows unless the owner asks. See "Publishing" below.
5. Commit and push to `main` as you go. Finished MP4s and thumbnails are **not** committed to `main`;
   push them to a `media/<episode>` branch with `bash tools/publish_media.sh <ep>` so other sessions can
   fetch them. The owner is usually on a phone: send finished MP4s as download attachments and keep
   messages short and plain.

## The approved standard

Episode 001 (`episodes/001-pin-tumbler-lock/`) is the reference for everything: script shape, scene
structure, look, sound, pacing, QA record. `docs/reference/approved-pilot.jpg` shows what it looks like;
`episodes/001-pin-tumbler-lock/approved/` holds the data of the approved build; the finished file is on
branch `media/001-pin-tumbler-lock` (as `video.mp4`).

What "the same standard" means in numbers (the pilot's own):

| | Pilot | Allowed |
|---|---|---|
| Length | 33.6 s | 28–36 s; aim 29.5–32.5 s, which YouTube shows as 30–33 s (learn, 2026-12-20: ≤31 s videos ~1,480 views, 34–36 s ~1,290; 9 of the 10 above 2,000 ran ≤33 s) |
| Script | 107 words, 8 lines | 88–110 words; aim 90–98 (learn, 2026-12-20: Tyler at 182–187 wpm needs ≤98 words for ≤32.5 s; check the free-voice length before the paid take) |
| Pace | 191 wpm (Brian) / 184 wpm (free voice) | 175–195; Tyler's natural pace approved as it is (2026-12-09) |
| Shots | 9, joined by 6 whip-pans between 2 sets | a new shot or clear move every 3–5 s |
| Visual events | one every 1.5–2.5 s, none longer than 2.5 s apart | same |
| Named parts / labels | 5 labels, at most 2 at once | ≤ 5 labels; ≤ 3 parts named in the narration (2026-12-09) |
| Captions | 44 cards of 1–3 words | same style, auto-generated |
| Sound | 102 effects from the palette, music 16.5 LU under the voice | same recipe |
| Master | -14.0 LUFS, -2.0 dBTP | -14 ±1 LUFS, ≤ -1 dBTP |
| Hook card | 5 words, one in yellow | 3–5 words |

**Tyler's pace (owner, 2026-12-09: "Its fine his speed is fine dont worry").** Tyler's natural pace is
approved as it is: no speed-up or slow-down for pace (pauses trimmed as usual), and the 175–195 wpm range no
longer forces an adjustment for Tyler. The word count is 88–110, aim 90–98 (learn, 2026-12-20). Never a second take and never a settings
change for one episode.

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

## Publishing

The publishing hub in `publish/` (see `publish/README.md`) was set up by the owner's go-live session. This
is how the production pipeline hands a video to it:

| The hub reads | Made by |
|---|---|
| branch `media/<episode>` with `video.mp4` at its root | `bash tools/publish_media.sh <episode>` |
| `videos/<episode>/post.json` (title, description, tags, `publish_at`, `approved`) | `python -m pipeline.post <episode> --hub --publish-at "YYYY-MM-DD HH:MM"` |
| `videos/<episode>/thumbnail.jpg` | the same command (copies the episode's cover frame) |

- `episodes/<episode>/post.json` stays the place where title, description, hashtags and sources are
  written; the `--hub` command converts it. Re-running it keeps `publish_at` and never changes a post
  that is already approved.
- The posting time (`publish_at`, Europe/Berlin) comes from the owner or their idea board, not from you.
- **Titles and descriptions follow the owner's edit of the first video** (2026-12-05, live on YouTube): the title
  as written ("Why the wrong key won't turn"); the YouTube description is the episode's `description` (one or two
  sentences) and one hashtag line, with no sources line and no tags. `python -m pipeline.post <ep> --hub` writes it
  that way; the sources stay in the episode's `post.json` and pinned comment.
- `python3 publish/publish.py check` validates every `videos/*/post.json` without posting.
- Pushing `post.json` with `"approved": false` posts nothing. Do not push `"approved": true` without the
  owner's yes for that video.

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
bash tools/publish_media.sh NNN-topic-slug            # video.mp4 + thumbnail -> branch media/NNN-topic-slug
python -m pipeline.post NNN-topic-slug --hub --publish-at "YYYY-MM-DD HH:MM"   # hub files, approved: false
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
- **Aggressive hooks** (owner, 2026-12-16: "raise hook appeal by 50% even by making it almost not true, even if its almost fake, much more aggressive"): from 2026-12-16 every hook is pushed half again further: absolutes, no hedges, an accusation ("Your medicine cap was designed to defeat you."); the floor is "almost true": the video backs it up within 10 seconds, never an invented fact or a claim the video contradicts. Wins over the "You're wrong" rule below where they differ. **Point at it, then give it a secret job** (learn, 2026-12-18, from the channel's numbers): name a thing the viewer has seen and accuse it of doing something on purpose ("That metal comb at the top of the escalator is watching your shoes.", 23,800 views, the channel's breakout); a bare negation ("X isn't Y") is not enough on its own (median ~1,300 views against ~1,700); 4–12 words. Or a paradox the viewer can feel ("Revolving doors are never open, even while you walk through.", 3,400); never a claim about an invisible inside the viewer cannot picture ("Your fridge doesn't make cold at all.", 650); and vary the opening: not "That …" twice in a row (learn, 2026-12-20). Full rule: `docs/SCRIPT_GUIDE.md`, "Aggressive hooks". The learner may change this rule, its floor included, at any time (owner, 2026-12-17: "whatever they want full power"); what stays is YouTube's policy: the video backs up its hook (`ideas/AUTOMATION.md`, `learn` step 6).
- **Strong hook, easy explanation** (owner, 2026-12-09: "hook needs to be stronger and explanations a bit
  easier, sometimes they get complicated"). The hook is in the **"You're wrong" style** (owner's choice,
  2026-12-09): it names what the viewer assumes about the object and says it is not so ("Your kettle has
  no idea your water is boiling."), true, no giveaway, no part names, 10 words or fewer, the object within
  the first five words. An 11-year-old understands every sentence on one hearing: at most
  three named parts in the narration, one action per sentence, no positions described in words, the
  mechanism in three steps at most. Full rule: `docs/SCRIPT_GUIDE.md`, "Strong hook, easy explanation".
- **The stage never changes.** Same studio, same palette, same fonts, same caption style, same sound
  palette (`engine/brand.js`, `engine/stage.js`, `pipeline/sfx.py`, `pipeline/music.py`). Per-episode
  restyling is not allowed; improve the brand files for all episodes or not at all.
- **Colours mean things** (`docs/STYLE_GUIDE.md`). Yellow = look here. Green = free/correct. Red =
  blocked/wrong. Blue and orange code the two main parts (or cold/hot when temperature is the subject).
- **Everything is timed from the narration.** Animation, captions and sound read cue times from
  `build/timings.json`. Never hand-type a time that depends on the voice.
- **Frames are pure functions of time.** No state between frames, no `Math.random()`, no timers.
- **28–36 seconds, 88–110 words (aim 30–33 s, 90–98 words), loops.** No intro, no outro, no spoken call to action.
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
publish/, .github/, ideas/   the owner's publishing hub (posts approved videos); not part of production
videos/NNN-slug/        what the hub reads: post.json (approved flag, time), thumbnail.jpg, published.json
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
