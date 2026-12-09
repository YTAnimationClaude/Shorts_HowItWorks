# 013 — Fire extinguisher dip tube: why it only sprays upright

**Title:** Why extinguishers fail upside down  
**Hook card:** THERE'S NO PUMP INSIDE  
**Description:** A stored-pressure extinguisher has no pump: gas squeezed in above the powder presses down on it, and
when the valve opens the only way out is up a dip tube that reaches to the bottom. Upside down, the tube's end sits in the
gas, so only gas comes out. #howitworks #engineering #safety

Made by the automatic Idea Board worker (owner's Keep, 2026-12-09): no reviewer, no fact-check, one ElevenLabs take
(see `ideas/AUTOMATION.md`).

## Script (98 words)

> Your fire extinguisher doesn't work upside down. It just hisses.
> Inside is just powder, with gas squeezed in on top, pushing down hard.
> Until you squeeze the handle, the top stays sealed, so nothing moves.
> But a long tube reaches all the way down into the powder.
> Squeeze, and the top opens.
> The gas presses down, and the powder's only way out is up the tube.
> Powder blasts out.
> Flip it over, and the powder falls away from the tube's end.
> Now the tube's end sits in gas, so only gas comes out.
> So keep it upright, because ⟲

## Shot list (one set, whip-pans between its regions)

| Line | Picture |
|---|---|
| hook | Wide, the extinguisher spraying powder (lever squeezed, orange stream up the tube, out the hose); the shell turns to glass; on "upside down" it turns over, the powder slides to the head end, teal gas runs down the tube and hisses out of the nozzle |
| part | Whip; upright, lever released; POWDER label (orange, glows), GAS label (teal dots and tint above it); on "pushing down hard" teal arrows press on the powder (small shake) |
| sealed | Whip to the valve head; the lever glows on "handle"; on "sealed" a red bar with white core at the valve seat (VALVE label), buzz on "nothing moves" |
| tube | Whip; a blue glow runs down the dip tube from the valve to its end (DIP TUBE label), the camera follows it down; yellow ring at its mouth on "powder" |
| open | Whip to the head; yellow arrow, the lever goes down, the stem pushes the poppet off its seat: the bar turns green on "opens" |
| push | Pull back; teal arrows press on the powder on "presses down"; the orange stream climbs the tube on "up the tube" |
| payoff | Wide; the stream reaches the nozzle and the powder sprays out (shake, ding) |
| flip | Whip; the extinguisher turns over on "flip it over"; on "falls away" the powder slides to the head end (thunk); yellow ring at the tube's mouth, now in the gas |
| gas | Lever squeezed again: teal gas runs into the tube's mouth, down the tube and out of the nozzle (hiss), buzz after "comes out" |
| loop | Whip back to the frame-0 view: upright, spraying powder; the shell turns solid → frame 0 |

## Sources (from what is known; no further research, per the owner's automatic flow)

1. **Wikipedia, "Fire extinguisher"** — stored-pressure extinguishers keep the agent in the same chamber as the expellant
   gas (usually dry nitrogen); cartridge-operated ones release gas from a separate cartridge. The agent leaves through a
   siphon (dip) tube that reaches to the bottom of the cylinder.
2. **US NFPA 10, "Standard for Portable Fire Extinguishers"** (and manufacturers' manuals, e.g. Amerex / Kidde) —
   extinguishers are operated upright (pull the pin, aim, squeeze, sweep); held inverted, a dip-tube extinguisher
   discharges only its expellant gas.

## Simplifications (each still true)

- One kind is shown: the common stored-pressure dry-powder extinguisher with a dip tube. Some types (for example some
  cartridge-operated or inverting models) are built differently; the hook says "your", meaning the common household kind.
- The valve is drawn as a poppet held up against its seat (by the pressure and a spring, not shown); the lever pushes its
  stem down. The pressure gauge, safety pin, spring and O-rings are left out; the head, tube and hose are drawn bigger than
  life so the stream can be seen.
- The powder is shown as one block that slides when the extinguisher turns over; real powder pours and partly stays
  behind, but the tube's mouth ends up in the gas either way.

## QA record
- Automated checks (final build, 2026-12-10, ElevenLabs "Tyler", one take, every line heard word-for-word): 30.37 s,
  193.6 wpm (98 words), -14.8 LUFS / -2.8 dBTP, 44/44 captions in sync, loop, motion, captions safe, speech in mix 100 %:
  ALL AUTOMATED CHECKS PASSED. The first final failed loudness only: the master was -2.0 dBTP but the AAC encode
  overshot a voice transient ("gas", 17.5 s) to -0.4 dBTP. Fixed for every episode in `pipeline/mix.py` (test-encode
  the master to AAC and, only if it overshoots, lower the limiter ceiling and master again); rebuilt from the saved take.
- Fact review: none (owner's automatic flow, 2026-12-05)
- Frames looked at: stills while building (one fix round: part shot widened clear of the wordmark, gas volume lifted off
  the powder surface, the stream drawn over the tube's tint, the squeeze arrow kept out of the bottom keep-clear zone when upside down); the
  draft contact sheets before the paid take; the final contact sheet of the hook and part; the thumbnail (upside down,
  gas hissing out, hook card on)
