# 014 — Shop receipts are printed with no ink: heat-sensitive paper and a row of tiny heaters

**Title:** Your receipt was printed without ink  
**Hook card:** WHAT DRAWS THE LETTERS?  
**Description:** A shop receipt is printed with no ink at all. The paper has a coating that turns black where it gets
hot, and a row of tiny heaters in the printer flicks on for an instant under each dot as a rubber roller pulls the
paper past. #howitworks #engineering #printer

Made by the automatic Idea Board worker (automatic Keep, 2026-12-14): no reviewer, no fact-check, one ElevenLabs take
(see `ideas/AUTOMATION.md`).

## Script (100 words)

> Your shop receipt wasn't printed with any ink.
> The paper has a thin coating that turns black when it gets hot.
> But the rest of the paper has to stay white.
> So the printer has a row of tiny heaters, hundreds of them.
> A rubber roller presses the paper onto them and pulls it along.
> Each heater flicks on for an instant, and one dot turns black.
> Line by line, the dots build your letters.
> No ink. Just heat.
> That's why a scratch or a hot car turns the paper black too.
> So every time you pay at the checkout, ⟲

Named parts in the narration: coating, heaters, roller.

## Shot list

| Line | Set | Picture |
|---|---|---|
| hook | over | A receipt printer; the case turns to glass; the receipt rises out of the slot, printing, the heater line glowing orange behind the glass head |
| part | over | Push in on the strip, now stopped on a blank stretch: the paper's face lights yellow (label COATING); an orange glow on the paper, and the spot turns black |
| problem | over | What-if: the dark spreads over the whole strip, red bar beside it; it clears and a green frame marks the white paper |
| heaters | front | Whip to the head drawn in glass: the row of heaters on its face, flicking on under the paper as it prints (label HEATERS); pull back to the whole row on "hundreds" |
| roller | side | Whip to a cross-section through one column: the case, the roll, the roller, the head; a yellow arrow presses the roller onto the head (shake), a green arrow on "pulls" as the roller turns and the paper runs up |
| flick | front | Whip to a close-up of one heater in a yellow ring: the paper crawls in slow motion, the heaters of a dashed row flick on, and the dot appears just above the ringed heater, then gets its own ring |
| lines | front | Pull back as printing speeds up: letters build line by line; a yellow frame round the newest line on "letters" |
| payoff | over | Whip to the whole printer: the heater line flares on "heat" |
| twist | over | Push in on a blank stretch of the stopped strip: a fingernail arrow scratches a black line; an orange glow (hot car) and the paper there goes grey-black |
| loop | over | The paper runs out fast, the marks go up and over the curl, the camera returns to frame 0 and the case turns solid |

The receipt is a dot bitmap (a 3×5 dot font, 40 columns). Everything is computed from one function, the paper's advance
S(t): a row of dots is printed when it passes the heater line, each heater is lit exactly while its row's dot is under it
and the paper moves, and the roll and roller turn by S. The stops are chosen from the cues so the blank stretch is in view
for the part, problem and twist lines, and S at the end is a whole number of receipts past S at the start, so the loop is
seamless.

## Sources (from what is known; no further research, per the owner's automatic flow)

1. **Wikipedia, "Thermal paper"** — https://en.wikipedia.org/wiki/Thermal_paper — thermal paper is coated with a
   colourless leuco dye and a developer; when the coating is heated above its threshold they melt together and the dye
   turns dark (usually black); heat or friction (a scratch) can darken the paper, and heat (a hot car, sunlight) darkens
   or fades receipts.
2. **Wikipedia, "Thermal printing"** — https://en.wikipedia.org/wiki/Thermal_printing — a direct thermal printer has a
   print head with a line of tiny resistive heating elements across the paper; a rubber platen roller presses the paper
   against the head and feeds it; each element is switched on briefly to heat one dot, building the image line by line.
   Shop receipt printers work this way, with no ink, toner or ribbon.

## Simplifications (each still true)

- A real 80 mm receipt head has about 576 heaters (8 per millimeter); the picture draws 40 large ones. The narration says
  "hundreds", which is true of the real head.
- The paper is drawn far thicker than real, and the coating is shown on its face only.
- Real receipts often curl or hang; here the printed strip rises and curls back over the printer.
- The heaters are drawn as small orange tiles on the face of a ceramic strip; on a real head they are a thin film line
  under a glaze, pressed against the paper by springs. A chip switches them; it is not shown.
- The flick line is shown in slow motion; a real heater is on for about a millisecond.
- The hot-car darkening is shown as one patch; in a hot car the whole receipt greys.

## QA record
- Automated checks: ALL AUTOMATED CHECKS PASSED (final, Tyler): 30.47 s, 196.9 wpm, 100 words, -14.2 LUFS / -1.8 dBTP, 39/39 captions in sync, loop diff 0.94, speech heard 100%
- Voice: one ElevenLabs take (Tyler, 495 characters), every line heard word-for-word; take on branch `voice/014-receipt-thermal-printer`
- Fact review: none (owner's automatic flow, 2026-12-05)
- Frames looked at: stills while building, the draft contact sheets before the paid take (one fix round: hot-car glow lighter, opening shot wider), a final contact sheet (one frame a second) and the thumbnail
