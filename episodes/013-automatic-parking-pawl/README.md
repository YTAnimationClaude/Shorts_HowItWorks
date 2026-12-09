# 013 — Parking pawl: what Park really does in your car

**Title:** What Park really does in your car  
**Hook card:** WHAT HOLDS YOUR CAR?  
**Description:** Shifting an automatic car into Park does not use the brakes. It pushes a metal finger, the parking pawl,
into a gap between the teeth of a wheel in the gearbox, so the wheels cannot turn. If it lands on a tooth, a spring keeps
pressing until the car rolls a little and it clunks in. #howitworks #engineering #cars

Made by the automatic Idea Board worker (owner's Keep, 2026-12-09): no reviewer, no fact-check, one ElevenLabs take
(see `ideas/AUTOMATION.md`). Hook rewritten to the "You're wrong" style ("In most cars, Park doesn't touch the brakes at
all" → "Your car's Park setting isn't a brake at all": true even for cars whose electric parking brake also comes on in P).

## Script (97 words)

> Your car's Park setting isn't a brake at all.
> Inside the gearbox, a toothed wheel turns every time your wheels turn.
> In Neutral, nothing holds it, so the car rolls freely.
> Shift into Park, and you push a small metal finger: the parking pawl.
> It drops into a gap between two teeth.
> The wheel is trapped. Your car can't roll.
> If the pawl hits a tooth instead, a spring keeps it pressing.
> The car rolls a little, and it snaps into the next gap.
> That's the clunk you sometimes feel.
> So every time you shift into Park, ⟲

Named parts in the narration: toothed wheel, parking pawl, spring (three).

## Shot list

| Line | Set | Picture |
|---|---|---|
| hook | A (front three-quarter, glass cover) | The gear rolls slowly; the cover turns to glass; the shift rod (yellow arrow) drives the wedge in; on "brake" the pawl's tooth drops into a gap and the gear stops (red ring, shake) |
| part | B (from the right, the wheel behind the gearbox) | Whip; rod out, the gear and the wheel turn together; the teeth glow (PARKING GEAR label); yellow curved arrow round the wheel (WHEEL label) |
| problem | A (front) | Whip; the gear spins up on "rolls freely", green curved arrow round the hub |
| pawl | C (close on rod, wedge, pawl) | Whip; yellow arrow on "push": the rod and spring push the wedge, the pawl tips down to just above the teeth; the pawl glows on "finger" (PARKING PAWL label) |
| drop | C, pushing in to the tooth | On "drops" the rod finishes its stroke, the tooth drops into the gap, the gear stops on the tooth's flank (red ring); the teeth glow |
| payoff | B wide | Whip; jolts on "trapped" and "can't roll", red ring; the wheel's arrow tries and turns red |
| twist | C | Whip; reset with a tooth under the pawl; the rod pushes, the pawl lands on the tooth's top (yellow ring); the wedge stops and the spring (teal, SPRING label) is squeezed as the rod goes on |
| snap | C, close on the tooth | The gear rolls a little; the next gap comes round and the spring snaps the pawl in (clunk, shake, red ring) |
| clunk | B wide | Whip; the wheel and gearbox jolt on "clunk", ring pulse |
| loop | A | Whip back; rod out then in to just above the teeth while the gear rolls; the cover turns solid → frame 0 |

## Sources (from what is known; no further research, per the owner's automatic flow)

1. **Wikipedia, "Parking pawl"** — a pawl fitted to an automatic transmission engages a notched wheel on the output shaft
   when the selector is in Park, locking the shaft and so the driven wheels; it is not meant to stop a moving car, and a
   parking brake is recommended as well, especially on slopes.
2. **HowStuffWorks, "How Automatic Transmissions Work"** (the parking pawl) — in Park the pawl is pushed into notches on
   a gear on the output shaft so the car cannot roll; the shift lever drives it through a rod, and a spring lets the pawl
   wait on a tooth until the gear turns a little and it drops in.

## Simplifications (each still true)

- The parking gear is on the gearbox's output shaft and reaches the wheels through the differential and driveshafts; the
  video draws the wheel on the same shaft behind the gearbox. "Turns every time your wheels turn" stays true.
- The pawl's return spring (which lifts it out when you leave Park) is not drawn; the wedge on the rod is drawn as a flat
  wedge (many are a cone). Parts are drawn bigger than life and the gear's tooth count is illustrative.
- "The car rolls a little": with the pawl on a tooth the car can roll until the next gap comes round, usually a few
  centimetres at the wheel.
- "Isn't a brake": in cars with an electric parking brake that also comes on in P, that brake is a separate system; the
  P position itself locks the gearbox.

## QA record
- Automated checks (final build, 2026-12-09, ElevenLabs "Tyler", one take, every line heard word-for-word by the narrate
  step): 29.80 s, 195 wpm (97 words, Tyler's natural pace), -14.4 LUFS / -1.8 dBTP, 40/40 captions in sync, loop, motion,
  captions safe, format all PASS. **speech_in_mix FAIL at 96.9 % (needs 97 %)**, homophones only: the recogniser writes
  "pole" for "pawl" (twice; it does so on the voice track alone too) and, with the music bed under it, "break" for
  "brake" (the voice track alone is heard as "brake", 97.9 %; removing every hook effect did not change it, so it is the
  standard music bed, not this episode's mix). The words are spoken correctly. Kept per `ideas/AUTOMATION.md` step 5
  (one take, never a second), as for episode 005; flagged on the Idea Board card.
- Audio fix (no new take): the take had a sharp "p" burst at the end of "keeps" (21.74 s) that the AAC encode pushed to
  +0.5 dBTP; that 50 ms was lowered 6 dB in `build/voice.wav` (the original take is on branch
  `voice/013-automatic-parking-pawl`). The hook's clunk was moved off the word "brake" onto "all".
- Fact review: none (owner's automatic flow, 2026-12-05)
- Frames looked at: stills while building (one fix round: the pawl's turning direction was reversed, close shots widened,
  the shift arrow moved onto the rod); the draft contact sheets before the paid take; the final contact sheet.
