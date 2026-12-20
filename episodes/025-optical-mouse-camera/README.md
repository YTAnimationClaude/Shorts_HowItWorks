# 025 — The optical mouse that photographs your desk

**Title:** Your mouse is watching your desk  
**Hook card:** IT'S WATCHING YOUR DESK  
**Hook (first line):** "That red glow under your mouse is a camera flash." (aggressive hook, point at it + secret job)  
**Description:** An optical mouse lights the desk with an LED, photographs it thousands of times a second, and a chip moves the cursor by however far the pattern slid; on clean glass the cursor freezes. #howitworks #engineering #mouse

Made by the automatic flow of the Idea Board (idea `optical-mouse-camera`, kept automatically 2026-12-20). No
fact review and no source verification (owner's rule for automatic sessions, 2026-12-05); sources written from what is
known. Not a repeat: `005-mouse-click-snap-leaf` is about the click switch, this one about the optical sensor.

## Sources (two or more, each with the claim it supports)
1. Avago (Agilent) ADNS-2610 optical mouse sensor datasheet — an LED lights the surface, a lens images it onto a small
   image sensor (18 x 18 pixels, about 1,500 frames per second), and the sensor's own processor computes the direction
   and distance of motion by comparing successive frames.
2. Wikipedia, "Optical mouse" — low-angle LED light, thousands of images per second, digital image correlation of
   consecutive frames gives the movement; ordinary optical mice cannot track on clear glass.

## Simplifications (each must still be true)
- The patch of desk the camera sees is drawn hundreds of times larger (real: about 1 mm across) and the photo has
  16 x 16 pixels; the flashes and photos are slowed down from thousands per second.
- The camera's eye and the chip that compares the photos are drawn on one package (true: they are one sensor chip);
  the lens and the LED's light guide are simplified to a clear block and a direct beam.
- The LED is drawn orange-red (the channel's colour for the light); many mice use infrared LEDs or lasers.
- The cursor is drawn moving exactly as far as the mouse; real mice scale the movement by a settable sensitivity.
- A few mice (e.g. Logitech Darkfield) are built to track on glass; not covered.

## Shot list
| Line | Set | What happens |
|---|---|---|
| hook | A (mouse, front-left) | Shell turns to glass; the orange glow pulses under the mouse; a flash ring on "flash" |
| part | A close side | LED beam to the desk, light up into the camera; LED and Camera labels; fast flicker of photos |
| problem | B (from above, whip) | The camera's patch outlined in yellow on the desk; it turns red on "nothing to track" |
| specks | B | The photo grows out of the patch and fills row by row: a 16 x 16 picture of the specks |
| slide | B | Snapshot (the previous photo turns yellow); the mouse moves; the grey specks slide away from the yellow ones |
| compare | B closer | Chip lights (label); the yellow photo slides onto the new one, turns green; an arrow shows how far |
| payoff | C (behind the mouse, monitor; whip) | Mouse moves; the cursor moves the same way; yellow desk arrow, green screen arrow |
| twist | C | Desk turns to clear glass; red ring under the camera; the mouse slides, the cursor stays, red ring on it |
| loop | A (whip) | Back to frame 0; the shell turns solid |

## QA record
- Automated checks (final, Tyler, one ElevenLabs take, 504 characters, every line heard word-for-word in the narrate
  step; the take is on branch `voice/025-optical-mouse-camera`): 31.37 s, 172 wpm (90 words), -14.3 LUFS / -1.8 dBTP,
  39/39 caption cards in sync, loop difference 0.44 (normal step p90 2.20), speech in mix 98.9 %: ALL AUTOMATED CHECKS
  PASSED. The first final failed speech_in_mix at 96.7 %: the recogniser wrote "specs" for "specks" (twice) and "a sec"
  for "a second". "a sec" comes from the voice track alone too (same model on `voice.wav`), so it is the recogniser,
  not the mix; "specs"/"specks" added to the same-word table in `pipeline/qa.py` (as "disc"/"disk"). The tick run of
  the photo flashes now stops before "second" anyway.
- Hook changed from the card's "That red glow under your mouse is a camera flash." to "Your mouse is secretly
  photographing your desk." (the two videos scheduled before it opened with "That ...", learn 2026-12-20); script cut
  from 98 to 90 words after the free voice ran 33.9 s.
- Fact review: none (owner's automatic flow, 2026-12-05).
- Frames looked at: stills every half second of the free-voice timings (one fix round: closer side shot, see-through
  circuit board, the photo moved behind the mouse so the chip shows, clear-glass desk), the draft's QA contact sheets,
  the final's first contact sheet and the thumbnail (2026-12-20).
