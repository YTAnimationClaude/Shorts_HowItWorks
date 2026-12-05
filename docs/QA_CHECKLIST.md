# QA checklist

A video is finished when the automated checks pass **and** a person (or a Claude session) has looked at
the frames and worked through the list below. Record the result in the episode `README.md`.

## 1. Automated — `python -m pipeline.qa <ep>`

| Check | Passes when |
|---|---|
| format | 1080×1920, 30 fps, H.264 yuv420p, AAC 48 kHz |
| length | 25–40 s (aim 28–36) |
| pace | 150–200 words per minute (aim 180–195) |
| loudness | -14 LUFS ±1 integrated, true peak ≤ -1 dBTP (+0.3 tolerance) |
| motion | no stretch over 2.5 s where the picture does not change |
| loop | last frame → first frame differs no more than 1.6× a normal frame step |
| frames_match_narration | both frame layers were rendered from the current `timings.json` and are complete |
| sync | every caption card appears within one frame of its first word |
| no_black_frames | no near-black frames |
| captions_safe | every caption pixel inside x 60–940, y 1180–1440 |
| speech_in_mix | a speech recogniser hears ≥ 97% of the script in the final mix, music and effects on |

Also read `build/narration_qa.json`: every line should be heard word-for-word.

Also: `python -m pipeline.selftest` must pass whenever `engine/` or `tools/render.mjs` was touched
while making the episode (the look of the channel did not change).

## 2. Facts (before the final render)

- [ ] Every sentence of the script is supported by a source listed in the episode README.
- [ ] Every motion on screen is what the real part does (direction, order, what moves with what).
- [ ] Simplifications are listed in the README under "Simplifications" and none of them is false.
- [ ] A reviewer subagent (Opus 5.5, high effort, prompt in `docs/REVIEWER_BRIEF.md`) has checked the
      draft and its blockers are fixed.
- [ ] At every sentence the picture shows the state the sentence describes.

## 3. Frames — look at every contact sheet in `build/qa/` (one frame per 0.5 s), then single frames
      around each cut and each label

- [ ] The episode looks like it belongs next to `docs/reference/approved-pilot.jpg`.
- [ ] **Frame 0** is striking on its own: object recognisable, something visibly mid-motion, hook card
      readable.
- [ ] By 1.0 s the inside is visible and moving.
- [ ] Every shot: it is obvious what to look at. The thing being talked about is lit, coloured or
      labelled at the moment the word is spoken.
- [ ] Nothing important above y = 200, below y = 1440, or right of x = 930 in the lower half.
- [ ] The object never runs under the captions in a way that hurts reading.
- [ ] Labels point at the right part, leader lines do not cross the action, pills do not cover moving
      parts, at most two at once.
- [ ] Colours follow the meanings in the style guide; a coded part never changes colour.
- [ ] No flares, no banding, no flicker, no z-fighting, no parts passing through each other, no pops at
      shot changes other than intended cuts.
- [ ] Captions: spelling, no orphaned single letters, phrases not split oddly, highlight on the right word.
- [ ] Last second: picture is heading back to frame 0 (shell solid again, key/part approaching).

Useful commands:

```bash
node tools/render.mjs <ep> --layer all --stills 0,0.5,1 --out /some/dir      # exact frames, full quality
ffmpeg -i final/<ep>.mp4 -vf "fps=6,scale=360:640,tile=6x2" sheet_%02d.jpg   # denser sheets
```

## 4. Ears (a session cannot hear, so check by measurement)

- [ ] `speech_in_mix` passes (intelligibility with music and effects).
- [ ] `mix_report.json`: voice ≈ -16 LUFS before mix, music ≈ 16.5 LU below, master -14 LUFS.
- [ ] `sounds.json`: every event sits on a visible event; no loud effect (gain above -6) lands on a
      stressed word; the glass shimmer is at 0.0 s.
- [ ] Spectrogram of the final audio shows no gaps, clipping or DC thumps:
      `ffmpeg -i final/<ep>.mp4 -lavfi showspectrumpic=s=1600x600 spec.png`
- [ ] The last narration line ends on a rising or level tone (it hands over to the first line).
- [ ] The owner listens on a phone before anything is published. Their ear is the final check.

## 5. Loop

- [ ] Read the last line into the first line: it is one sentence.
- [ ] Play the file on repeat (or compare last and first frames): camera, shell, key/part positions match.
- [ ] Music bar count is a multiple of four (`mix_report.json`).
