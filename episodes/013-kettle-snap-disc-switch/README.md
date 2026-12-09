# 013 — The kettle's steam switch (bimetal snap disk)

**Title:** Your kettle never checks the water  
**Hook card:** WHAT FLIPS THE SWITCH?  
**Description:** Most electric kettles never measure the water. At the boil, steam is led down a little tube onto a
two-metal disk; the heat makes it snap inside out, and that flips the switch off. #howitworks #engineering #kitchen

Made by the automatic Idea Board worker (owner's Keep, 2026-12-09): no reviewer, no fact-check, one ElevenLabs take
(Tyler; see `ideas/AUTOMATION.md`).

## Script (101 words)

> Your kettle has no idea your water is boiling.
> All it has is a small metal disk, made of two metals stuck together.
> While the water heats up, the disk stays cool, and the switch stays on.
> At the boil, a little tube carries the steam straight onto the disk.
> One metal stretches more than the other, so the hot disk wants to bend.
> Then, all at once, it pops inside out, like a jar lid.
> Click. The switch flips off.
> Leave the lid open, and the steam escapes. Many kettles then keep boiling.
> So until the steam finds that disk, ⟲

## Shot list

| Line | Set | Picture |
|---|---|---|
| hook | kettle | Whole kettle, shell turning to glass; the element glows, bubbles rise and grow |
| part | kettle → control | Push in to the control at the foot of the handle (yellow ring); whip to the sliced control: the disk (label METAL DISK); its two layers lift apart on "two" (label TWO METALS) and press back together on "stuck" |
| problem | kettle | Water heating, element glowing; a blue ring at the control ("stays cool"); the switch lights (label SWITCH) |
| steam | kettle | Rolling boil; the steam tube lights (label STEAM TUBE); teal steam beads run up, into the tube and down to the disk; the camera follows them down |
| bend | control | Steam pours onto the disk, which turns from blue to orange; long arrows on the lower layer, short on the upper ("stretches more"); the dome strains flatter |
| snap | control | The dome pops inside out (shake, click); the rod drives the rocker over, the contacts spring apart, the green "power" ring goes out; a yellow ring round the disk on "jar lid" |
| payoff | kettle | Whip to the kettle: the switch is up (yellow flash), the element fades, the bubbles stop |
| twist | kettle | A new boil with the lid open: steam pours out of the top, the tube gets none, the disk stays blue; red ring at the control on "keep boiling" |
| loop | kettle | The lid closes, the steam fades, back to the opening view; shell solid again, hook card → frame 0 |

## Sources (from what is known; no further research, per the owner's automatic flow)

1. **Wikipedia, "Electric kettle"** — https://en.wikipedia.org/wiki/Electric_kettle — most kettles switch off at the
   boil with a bimetallic control: steam from the boiling water is channelled to the bimetal element, which heats,
   changes shape and opens the switch; John C. Taylor's snap-acting bimetal controls (Otter Controls, Strix) made
   it standard; with the lid open the steam escapes and the kettle may not switch off.
2. **Explain That Stuff (Chris Woodford), "Electric kettles"** — https://www.explainthatstuff.com/electrickettles.html
   — a steam tube carries steam from the top of the kettle to the thermostat near the base; the thermostat is a
   bimetal of two metals that expand by different amounts, so it bends when heated and snaps over, pushing the
   switch off.

## Simplifications (each still true)

- The steam channel is drawn inside the handle; in real kettles it runs down the back of the body or the handle
  mount to the control at the base.
- The disk pushes a rod that trips the spring-loaded (over-centre) switch; the switch and its contacts are drawn
  as one rocker. The snap is slowed to about a tenth of a second.
- The heating element is drawn as an open coil; many kettles hide it under a flat floor. The separate boil-dry
  cut-out under the element is not shown.
- "Many kettles then keep boiling": not every model; some have a second sensor or a lid switch.

## QA record
- Automated checks (final, ElevenLabs Tyler, one take, every line heard word-for-word): ALL AUTOMATED CHECKS PASSED —
  32.53 s, 101 words, 186 wpm, -14.3 LUFS / -1.7 dBTP, 44/44 caption cards in sync, speech in mix 100 %.
  The recogniser spells the word "disk" for one voice and "disc" for the other; `pipeline/qa.py` now counts the two
  spellings as one word (the text uses the US "disk").
- Frames looked at: stills every 0.5 s while building; draft and final contact sheets and the thumbnail (no reviewer:
  automatic flow).
