# 005 — The airliner oxygen mask: your tug fires a chemical oxygen generator

**Title:** Why you must pull the oxygen mask  
**Hook card:** WHERE'S THE OXYGEN FROM?  
**Description:** An airliner's drop-down oxygen mask gives nothing until you pull it. The tug pulls a pin that fires a
chemical oxygen generator, a block of sodium chlorate that releases oxygen as it burns. #howitworks #engineering #aviation

Made by the automatic Idea Board worker (owner's Keep, 2026-12-06): no reviewer, no fact-check, one ElevenLabs take
(see `ideas/AUTOMATION.md`).

## Script (107 words)

> Nothing flows from the mask until you pull it toward you.
> Above you, its hose runs to a steel canister: a chemical oxygen generator.
> There's no tank of gas, just a solid block waiting to be lit.
> At one end, a spring-loaded striker is held back by a pin.
> Your tug pulls a lanyard that yanks the pin out.
> Snap. The striker hits a cap, whose flash lights the block.
> A hot front creeps along the block, breaking down sodium chlorate.
> Pure oxygen streams to your mask.
> The bag may never inflate, but oxygen flows for twelve minutes or more.
> So when the masks drop above you, ⟲

## Shot list

| Line | Set | Picture |
|---|---|---|
| hook | unit | The overhead panel (front turns to glass), the canister inside, the mask still bouncing on its hose under it; on "pull" a yellow arrow shows the tug |
| part | unit | Tilt up the hose; the canister rim lights (label OXYGEN GENERATOR) |
| problem | unit | Push in: a ghost gas tank appears and a red bar strikes it out; the solid core lights; the firing head at the left end pulses |
| striker | head | Whip to the firing head, sliced: the spring and blue striker light (label STRIKER), orange arrows show the spring's push, a red ring where the release pin passes through the striker (label RELEASE PIN) |
| tug | unit → head | Whip to the panel: the mask is pulled toward you, the lanyard goes taut (label LANYARD); whip back: the pin slides down and out, the ring turns green |
| snap | head | The striker snaps onto the cap (shake, sparks); the cap lights; the flash; the core's end starts to glow |
| front | unit | Whip to the canister: the glowing hot front creeps along the core, the burnt part behind it; oxygen beads appear in the gaps (label SODIUM CHLORATE) |
| payoff | unit | Follow the oxygen to the outlet and down the hose to the mask |
| twist | unit | The bag lights, stays limp; a green ring round the mask as oxygen flows; pull back: the front still creeping |
| loop | unit | Flow and glow fade, the mask goes back up into the panel and drops again on "drop", the panel re-solidifies → frame 0 |

## Sources (from what is known; no further research, per the owner's automatic flow)

1. **Wikipedia, "Chemical oxygen generator"** — https://en.wikipedia.org/wiki/Chemical_oxygen_generator — the
   generator holds a solid "candle" of sodium chlorate mixed with a little iron powder (fuel) and a barium/sodium
   peroxide; once lit, the iron burns and its heat decomposes the chlorate into sodium chloride and oxygen, the
   reaction front moving along the candle; it is started by a percussion cap struck by a spring-loaded firing pin when
   the passenger pulls the mask, which pulls out a retaining pin; it cannot be stopped once started and runs for about
   12–22 minutes in aircraft; the canister gets hot.
2. **FAA, Aviation Maintenance Technician Handbook — Airframe (FAA-H-8083-31), chapter 16, oxygen systems** —
   passenger chemical oxygen generators are activated when a mask is pulled down (a lanyard pulls the firing pin's
   release); oxygen flows to the masks even if the reservoir bag does not inflate.

## Simplifications (each still true)

- The firing head is drawn much larger than life and with fewer parts (a real one has a housing, a spring-loaded
  striker or hammer, a release pin and a primer cap).
- The igniter charge between the cap and the core is folded into "the cap's flash lights the block".
- The hot front creeps a visible distance in seconds; a real generator burns for 12 minutes or more.
- One generator is shown feeding one mask; on many aircraft one generator feeds two to four masks and pulling any of
  them starts it.
- The oxygen is drawn reaching the hose through the gap round the core; real generators route it through filters and
  insulation to an outlet manifold.

## QA record
- Automated checks (final build, 2026-12-06, ElevenLabs "Brian", one take): 34.10 s, 188 wpm (107 words), -14.1 LUFS /
  -2.3 dBTP, 45/45 captions in sync, loop, captions safe, motion, format all PASS. **speech_in_mix FAIL at 96.7 %
  (needs 97 %)**: the recogniser hears "sodium chloride" for "sodium chlorate" in the take itself (the voice track alone
  scores the same 96.7 %; small.en and medium.en both hear "chloride"), and runs "flash lights" together. Moving the flash
  whooshes off the words did not change it, so it is not the mix. Kept per `ideas/AUTOMATION.md` step 5 (one take, never a
  second); flagged on the Idea Board card for the owner.
- Fact review: none (owner's automatic flow, 2026-12-05)
- Frames looked at: stills while building (one fix round: core scaling, framing of the twist, stray pin, mask size);
  draft contact sheets before the paid take; final contact sheet of the pin/striker/flash stretch; thumbnail (the
  canister lit with the hook card, no reveal).
