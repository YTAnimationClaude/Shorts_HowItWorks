# 001 — Pin-tumbler lock

**Title:** Why the wrong key won't turn  
**Hook card:** WHY THE WRONG KEY WON'T TURN  
**Description:** A pin-tumbler lock only turns when the key lifts every pin stack so the gap between its
two pins sits exactly on the shear line. Sources: Wikipedia "Pin tumbler lock"; MIT Guide to Lock Picking.
#howitworks #engineering #locks

**Final file:** `final/001-pin-tumbler-lock.mp4` (1080×1920, 30 fps, 34.8 s, Kokoro `am_michael`) — on branch `media/pilot`, with `…thumb.jpg` and `…post.txt`

## Script (107 words)

> Your key isn't just turning a lock. It's solving a puzzle.
> Inside is a brass cylinder called the plug. Turn it, and the door unlocks.
> But five spring-loaded pin stacks push down into it, and jam it.
> Each stack is two pins: a key pin, with a driver pin on top.
> The right key lifts each stack by a different amount, until every gap lines up with the edge of the
> plug: the shear line.
> Now nothing crosses that line, so the plug turns.
> With the wrong key, even one pin a fraction of a millimeter off keeps it locked.
> So every time you open your door, ⟲

## Shot list

| Time | Set | Voice | Picture |
|---|---|---|---|
| 0.0 | side | Your key isn't just turning a lock. It's solving a puzzle. | Shell turns to glass as the key slides in; pins ride the cuts; gaps confirm one by one; line goes green |
| 3.6 | front | Inside is a brass cylinder called the plug. Turn it, and the door unlocks. | Plug glows, is labelled, turns freely (pins held up in the housing) |
| 8.6 | side | But five spring-loaded pin stacks push down into it, and jam it. | Five stacks counted, released one by one, bounce into the plug; red bars where they cross; shake |
| 12.7 | side, close | Each stack is two pins: a key pin, with a driver pin on top. | Drivers lift off for a moment; labels KEY PIN, DRIVER PIN |
| 17.0 | side | The right key lifts each stack… until every gap lines up… the shear line. | Key in, pins dance; each gap turns green; whole line green; label SHEAR LINE |
| 24.4 | front | Now nothing crosses that line, so the plug turns. | Plug turns, carrying the key pin; driver stays in the housing; glass key shows the turn |
| 27.6 | side → close | With the wrong key, even one pin a fraction of a millimeter off… | Square-headed blue key in; four gaps green, one red; push in; label TOO HIGH |
| 31.4 | front | …keeps it locked. | Pin crosses the ring; plug tries twice and stops; red ring |
| 32.8 | side | So every time you open your door, | Wrong key out; shell solid again; right key arrives; hook card returns → frame 0 |

## Sources and the claims they support

1. **Wikipedia, "Pin tumbler lock"** — https://en.wikipedia.org/wiki/Pin_tumbler_lock  
   Plug rotates inside a fixed housing; spring-loaded stacks of a key pin and a driver pin; without the
   key the driver pins cross the shear line and stop the plug; the correct key raises each stack so the
   gap between key pin and driver pin is at the shear line; the plug then turns, carrying the key pins,
   while the driver pins stay in the housing.
2. **"MIT Guide to Lock Picking" (Ted the Tool, 1991)**, chapters 2–3 — same model, with the terms plug,
   hull, key pins, driver pins, sheer/shear line, and that the plug turns only when no pin crosses the line.
3. **Manufacturer bitting specifications** — Schlage depths step by 0.015 in (0.38 mm), Kwikset by
   0.023 in (0.58 mm). A key one depth off on a single cut does not open the lock: the basis for "even
   one pin a fraction of a millimeter off keeps it locked".
4. Five pins is the common count for residential cylinders (Kwikset KW1 and Schlage SC1 are five-pin
   keys); six-pin cylinders exist. The script says "five" about the lock shown.

The research agents and the reviewer could not load the source pages directly in this environment
(network limits); items 1–4 were checked against search extracts and known specifications. **Open the two
links and confirm before publishing.**

## Simplifications (all still true)

- The keyway is drawn as a plain slot; real keyways have side wards. Not part of the mechanism explained.
- The plug and housing are sliced for the views while pins, springs and key are shown whole — standard
  practice for section drawings.
- In shots 2–3 the pin stacks start held up inside the housing so the plug can be shown turning freely,
  then are released. It is a teaching device for "the pins are what stop it"; a real lock has no such state.
- The pin that is "too high" is drawn about 2× higher than one real depth step so it reads on a phone.
  The narration gives the real scale.
- With no key, key pins are shown resting on a ledge in the plug; where exactly they rest varies by lock.
- The cam/tailpiece and bolt behind the plug are not shown; "Turn it, and the door unlocks" covers it.
- Security pins, master wafers and the tolerances that make picking possible are left out.
- The hook says the *wrong* key will not turn; it does not claim your key is unique (key codes repeat
  across many locks).

## How the picture is built

Two sets (see `scene.js`):
- **Side** — lengthwise section: back half of housing and plug solid with matte cut faces, front half
  glass. Pin heights are computed every frame from the key's actual cut profile and position, so the pins
  ride the key correctly, and the click sounds are found by scanning the same function.
- **Front** — cross-section at one pin, used for the three rotation beats (free, turning, jammed). The
  key in front of the cut is glass so its turn is visible without hiding the pin.

Colour code: key pins blue, driver pins orange, shear line white → green where a gap is on the line →
red bar with a white core where something crosses it.

## QA record (final build, 2026-12-03, free voice `am_michael`)

Automated (`python -m pipeline.qa`): **all passed**.

| Check | Result |
|---|---|
| format | PASS — 1080x1920 30.00fps h264/yuv420p + aac 48000Hz, 34.83s, 26.6 MB |
| length | PASS — 34.83s (channel window 25–40 s) |
| pace | PASS — 184.3 wpm, 107 words |
| loudness | PASS — -14.0 LUFS integrated, -1.8 dBTP, LRA 1.5 LU |
| motion | PASS — longest still stretch 0.00s (ends at 0.0s); median frame change 0.56 |
| loop | PASS — last->first frame difference 0.81 vs normal step p90 3.89 |
| frames_match_narration | PASS — scene and caption frames were rendered from the current timings.json |
| sync | PASS — 44/44 caption cards appear within 1 frame of their word |
| no_black_frames | PASS — 0.0% of frames are near-black |
| captions_safe | PASS — caption pixels span x 164–914, y 1291–1383 (allowed x 60–940, y 1180–1440) |
| speech_in_mix | PASS — recogniser match 99.1% |

Mix: voice -16.6 LUFS, music -33.1 LUFS before ducking, 102 effects
(6 impacts lowered because they overlap a word), master -14.0 LUFS / -1.8 dBTP,
music 82.68 bpm over 12 bars (loops with the picture).

The one word the recogniser heard differently in the final mix is "sheer" for "shear" (same sound).

Facts and picture: an independent reviewer (Opus 5.5, high effort) checked the first draft; its blockers
(picture out of step with the voice from a stale frame cache, a jammed plug shown while the voice said
"the door unlocks", a white flare on the turn) and its other findings (red-on-red markers, hard cuts,
effects on key words, two over-claims in the script) were all fixed before this render. The reviewer
could not load the source pages (network limits) — see the note under Sources.

Frames: every contact sheet of the final file (3–4 frames per second) was looked at, plus full-size
frames at the start, each label, each set change and the loop point. No flares, flicker or clipped text.

Ears: not checked by a person yet. **The owner listens on a phone before anything is published.**
