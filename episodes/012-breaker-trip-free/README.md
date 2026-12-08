# 012 — Circuit breaker: the trip-free knee

**Title:** You can't hold a tripped breaker on  
**Hook card:** WHY YOUR THUMB CAN'T WIN  
**Description:** A circuit breaker's switch never drives the contacts directly: it pushes them through a jointed link
held stiff by a latch. When a fault knocks the latch away, the link folds and a spring snaps the contacts open, even if
you hold the switch on. #howitworks #engineering #electrical

Made by the automatic Idea Board worker (owner's Keep, 2026-12-08): no reviewer, no fact-check, one ElevenLabs take
(see `ideas/AUTOMATION.md`).

## Script (105 words)

> This breaker trips even while you hold its switch on.
> Your switch never touches the contacts. It drives them through a jointed link: the knee.
> A knee folds easily, so a small latch holds it locked stiff.
> Push the switch on, and the stiff knee presses the contacts shut, against a strong spring.
> Now a fault. The trip coil fires a plunger, which knocks the latch away.
> The knee folds, and your switch is pushing on nothing.
> The spring snaps the contacts open.
> Engineers call it trip-free: no thumb, tape, or jammed switch can hold a fault on.
> So push as hard as you like: ⟲

## Shot list

| Line | Picture |
|---|---|
| hook | Wide side section of a miniature breaker; the near half turns to glass; a yellow arrow holds the switch on; the coil fires, the latch flies off, the knee folds, the contacts snap open (red blocked bar in the gap), the switch stays up |
| part | Close-up of the switch and the knee: ring on the switch's hub, ring on the contacts, the links light blue on "jointed link", label KNEE |
| problem | Knee close-up with the latch knocked off: the arrow pushes the switch on and the knee just folds (the arm does not move); the switch backs off, the knee straightens, the latch (orange) swings in and hooks; label LATCH |
| close | Wide: the arrow pushes the switch on, the stiff knee drives the arm down, the contacts touch and green current beads run through the breaker; labels CONTACTS and SPRING |
| trip | Coil close-up: the current races (fault), the coil lights, label TRIP COIL; the plunger fires, meets the latch's tail and knocks it away |
| fold | Switch and knee close-up: the arrow keeps pushing, the knee folds slowly (slow motion), the switch stays up |
| payoff | Contacts close-up: the spring (green arrow) snaps the arm up, the contacts part, the red blocked bar appears |
| twist | Wide low view: the arrow pushes again on "thumb", "tape", "jammed" and nothing happens; on "on" it lets go, the switch drops off and the knee relatches |
| loop | Wide: the arrow pushes the switch on, the contacts shut, the housing turns solid → frame 0 |

The linkage is computed: the switch's crank pin P, the arm's knee pin Q and the knee K. Latched, the knee is one stiff
bar and the arm's angle follows from the switch through the four-bar (switch off = contacts open, switch on = shut;
the geometry was solved so both are exact). Unlatched, the spring drives the arm open and K follows from two circles,
so the knee folds by exactly the right amount whatever the switch does.

## Sources (from what is known; no further research, per the owner's automatic flow)

1. **IEC 60050-441, International Electrotechnical Vocabulary, "trip-free mechanical switching device"** — a switching
   device whose moving contacts return to and remain in the open position when the opening operation is initiated
   after the closing operation has started, even if the closing command is maintained. IEC 60898-1 (household
   circuit-breakers) requires circuit-breakers to be trip-free.
2. **Ruben D. Garzon, "High Voltage Circuit Breakers: Design and Applications"**, operating mechanisms — closing
   force is transmitted through a toggle linkage held by a latch; releasing the latch lets the toggle collapse and the
   opening spring drives the contacts apart independently of the closing mechanism (trip-free).
3. **Wikipedia, "Circuit breaker"** — miniature circuit breakers trip on short circuits by a solenoid (the magnetic
   trip) and on sustained overloads by a bimetallic strip; both release the same latch.

## Simplifications (each still true)

- The linkage is drawn as one knee of two equal links with the latch mounted on it. Real breakers arrange the latch,
  cradle and links differently from maker to maker; all of them use a latched joint that collapses when released.
- Only the magnetic trip is shown (the coil and its plunger). Slow overloads trip the same latch through a bimetal strip.
- The fold is shown in slow motion; in a real breaker the latch release, the fold and the opening take milliseconds.
- The arc chute, the contact pressure spring and the switch's own return spring are left out.
- The links, the latch and the contacts are coloured to tell them apart.

## QA record
- Automated checks (final, ElevenLabs Brian, one take): ALL AUTOMATED CHECKS PASSED: 35.80 s, 105 words, 176 wpm,
  -14.0 LUFS / -2.1 dBTP, speech in mix 99%, loop 0.24, 44/44 captions in sync (free-voice draft also passed)
- Fact review: none (owner's automatic flow, 2026-12-05)
- Frames looked at: half-second stills while building (one fix round: wide shots tightened, fault glow toned down,
  switch glow replaced by a ring, a pulse added on "trip-free", the part close-up widened to keep the contacts in
frame), a draft contact sheet, and a one-per-1.5-second sheet of the final plus the thumbnail
