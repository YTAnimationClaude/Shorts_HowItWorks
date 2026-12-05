# Approved build record — episode 001

The owner approved this build on 2026-12-05 ("this video was great … this was perfect"). It is the
channel's reference standard. These files are the exact data that build was made from:

| File | What it is |
|---|---|
| `timings.json` | Word-by-word timing of the approved narration (ElevenLabs "Brian", generated 2026-12-03) |
| `captions.json` | The caption cards as shown |
| `sounds.json` | Every sound effect and when it plays |
| `mix_report.json` | Loudness of voice, music and master |
| `narration_qa.json` | What the speech recogniser heard, line by line |
| `qa_report.json` | The automated QA result |

The finished MP4 (`video.mp4`), thumbnail, post text and the raw narration WAV are on branch
`media/001-pin-tumbler-lock` (an earlier copy is on `media/pilot`).

`python -m pipeline.selftest` renders frames of this episode from `timings.json` + `captions.json` here
and compares them with `docs/reference/frames/`. Do not edit these files; a rebuild with the free voice
writes its own timings into `build/`, which is not in git.
