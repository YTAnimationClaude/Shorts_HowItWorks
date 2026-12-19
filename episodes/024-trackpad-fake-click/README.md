# 024 — The MacBook trackpad that fakes its click

**Title:** Your MacBook trackpad fakes every click  
**Hook card:** EVERY CLICK IS FAKE  
**Hook (first line):** "That glass trackpad on your MacBook is faking every single click." (aggressive hook, point at it + secret job)  
**Description:** A MacBook's Force Touch trackpad has no button: force sensors measure the press, and an electromagnet jolts the pad sideways; the fingertip reads it as a click. #howitworks #engineering #macbook

Made by the automatic flow of the Idea Board (idea `trackpad-fake-click`, kept automatically 2026-12-19). No
fact review and no source verification (owner's rule for automatic sessions, 2026-12-05); sources written from what is
known.

## Sources (two or more, each with the claim it supports)
1. Apple Support, "About the Force Touch trackpad" — the trackpad has force sensors that detect how much pressure
   you apply, and a Taptic Engine that gives haptic feedback; the click is felt, not a mechanical button.
2. iFixit teardown, MacBook Pro 13" Retina Early 2015 — four strain-gauge force sensors under the corners, and an
   electromagnetic Taptic Engine (coil on the chassis, steel armature on the pad) that moves the trackpad sideways;
   with the computer off the trackpad does not click.

## Simplifications (each must still be true)
- The sideways jolt is drawn hundreds of times larger and slowed down; the real one is a tiny fraction of a millimeter.
- The electromagnet is drawn as one coil on a steel bar with a plate on the pad; real Taptic Engines differ in shape.
- The force sensors are drawn as blue blocks; real ones are strain gauges on flexing mounts.
- The force meter on screen is an illustration of the measured force and the threshold.
- Force click (a second, deeper click) and the click sound are not covered.

## Shot list
| Line | Set | What happens |
|---|---|---|
| hook | top (laptop) | The pad turns to glass; a press, the pad jolts, a green "felt click" ring |
| part | top | Red ring where a button would be; the pad outline glows and barely sinks |
| problem | top, closer | Press; the felt click |
| sensors | side (whip) | Four sensors light in turn, force meter rises with the press |
| magnet | side | Meter crosses the yellow threshold; the coil fires (orange), field lines |
| jolt | side | Slow replay: the pad slides sideways (yellow arrow), then a fast jolt |
| payoff | top close (whip) | Sideways arrow beside a green down arrow; the click ring |
| twist | side (whip) | Power off: parts go grey; press; nothing; red ring and red line |
| loop | top (whip) | Back to frame 0; the glass turns solid |

## QA record
- Automated checks (final, Tyler, one ElevenLabs take, 553 characters, every line heard word-for-word): the take came
  out at 36.93 s with 0.35 s line gaps, over the 36 s limit, so the same take was re-spaced (line gaps 0.35 -> 0.20 s,
  no new synthesis; the raw take is on branch `voice/024-trackpad-fake-click`). 35.73 s, 164.6 wpm (98 words),
  -14.2 LUFS / -1.8 dBTP, 47/47 caption cards in sync, loop difference 0.25 (normal step p90 1.86), speech in mix 99 %:
  ALL AUTOMATED CHECKS PASSED.
- Fact review: none (owner's automatic flow, 2026-12-05).
- Frames looked at: stills of the free-voice timings (one fix round: the electromagnet turned so its orange coil reads
  from the front and from above, a larger sideways jolt), the QA contact sheets of the draft and of the final, and the
  thumbnail (2026-12-19). Known: at 35.7 s it is longer than the 30-33 s aim (Tyler read this script slowly).
