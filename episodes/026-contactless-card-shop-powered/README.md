# 026 — The contactless bank card that runs on the shop's power

**Title:** Your bank card steals the shop's power  
**Hook card:** IT RUNS ON STOLEN POWER  
**Hook (first line):** "Your bank card has no battery. It steals power from the shop." (aggressive hook: points at the card the viewer
taps every day and gives it a secret job; the card's "Your bank card is secretly stealing power from the shop." without
"secretly", used by the video scheduled two before it; not "That ...", used by the video before that)  
**Description:** A contactless card has no battery; the reader's flipping magnetic field pushes electricity around a coil in
the card, wakes the chip, and the chip answers by flickering the same field. #howitworks #engineering #contactless

Made by the automatic flow of the Idea Board (idea `contactless-card-shop-powered`, kept automatically 2026-12-21). No
fact review and no source verification (owner's rule for automatic sessions, 2026-12-05); sources written from what is
known. Not a repeat: no earlier video, branch or upload is about bank cards, NFC or contactless payment.

## Sources (two or more, each with the claim it supports)
1. ISO/IEC 14443 (contactless proximity cards) and the EMV Contactless specifications — the card takes its power from the
   reader's 13.56 MHz alternating magnetic field through its antenna coil, answers by load modulation of that field, and
   works only within a few centimeters (EMV: about 4 cm).
2. Wikipedia, "Near-field communication" — passive cards have no battery; inductive coupling between the reader's loop
   antenna and the card's loop antenna powers the card; the card answers by modulating the field.

## Simplifications (each must still be true)
- The field flips 13.56 million times a second; it is drawn flipping about twice a second, and the current in the coil
  shuttles back and forth with it (alternating, not one-way).
- The field lines, the current and the answer's ripples are drawn; all are invisible.
- The coil is drawn with four turns round the card's edge; real card antennas have a few turns (often 3–6) and their
  exact path varies; the chip is drawn under the gold contact pad (true for dual-interface cards).
- "A hand's width away": the card is drawn lifted about 8–9 cm; the real reach is about 4 cm, so the card is dead there.
- "Steals" is the hook's word: the reader powers the card on purpose; the video shows exactly how.

## Shot list
| Line | Set | What happens |
|---|---|---|
| hook | A (card over the reader, front-left) | Card and terminal turn to glass; the field's beads flip; a red battery outline is struck through; the coil flares as it "steals power" |
| part | A from above | The card lifts out of the field; a bright head traces the coil from the outside turn to the inside; Coil label |
| problem | A close on the chip | Chip label, the pad glows teal; a red ring on "nothing powers it" |
| field | B (front, low; whip) | Reader label; the field lines grow out of the reader; the flipping arrow up the middle; the field flashes on "millions" |
| tap | B | The card drops into the field with a click; the coil lights and its current shuttles with the field |
| answer | B closer | The chip's frame lights (wakes up, label); the field flickers in bits, rings drop from card to reader |
| payoff | C (above-front; whip) | The reader coil flashes with the flicker; the screen turns green with a tick on "paid" |
| twist | C wider | The card lifts a hand's width (yellow double arrow); coil and chip go dark; red ring on "dead" |
| loop | A (whip) | The card drops back over the reader; card and terminal turn solid again |

## QA record
- Free voice: 31.47 s, 94 words, 179 wpm, every line heard word-for-word. Draft (free voice): ALL AUTOMATED CHECKS PASSED
  (31.47 s, -14.0 LUFS / -2.3 dBTP, 41/41 caption cards in sync, speech in mix 98.9 %).
- Paid take: Tyler, one ElevenLabs take, 504 characters, every line heard word-for-word; saved on branch
  `voice/026-contactless-card-shop-powered` as generated (gap 0.2 s, 32.87 s). It ran over the 32.5 s target, so the
  gaps of this same take were tightened to 0.15 s (script `gap` 0.15) by re-assembling the saved lines: 32.47 s, 174 wpm.
- Final (Tyler): 32.47 s, 174 wpm (94 words), -14.3 LUFS / -1.4 dBTP, 41/41 caption cards in sync, loop difference 2.23
  (normal step p90 4.99), speech in mix 100 %: ALL AUTOMATED CHECKS PASSED. Final contact sheet 4 and the thumbnail looked at.
- Fact review: none (owner's automatic flow, 2026-12-05).
- Frames looked at: stills every half second of the free-voice timings (one fix round: frame-0 beads hidden under the
  solid card, a teal frame round the chip pad so "wakes up" shows from above, a larger red ring on "dead"), the draft's
  QA contact sheet 2.
