# 023 — Flat-pack furniture cam locks: a spiral inside the cam reels the bolt in

**Title:** Your wardrobe's screws aren't screws  
**Hook card:** THEY'RE NOT SCREWS  
**Description:** The round metal heads in flat-pack furniture are cams, not screws. A bolt in the other panel pokes its
head inside, and the cam's inner wall is a spiral: turning it half a turn slides that wall behind the head and reels the
bolt in, pulling the two panels tight. #howitworks #engineering #furniture

Made by the automatic Idea Board worker (automatic keep of 2026-12-17): no reviewer, no fact-check, one ElevenLabs take
(see `ideas/AUTOMATION.md`). Hook written in the "Aggressive hooks" style (owner, 2026-12-16): the card's hook was "Your
wardrobe's little metal circles aren't screw heads."; the one used is "The screws in your wardrobe were never screws.",
backed up by the next line ("Each one is a cam, a tiny winch hidden in the board.").

## Script (99 words)

> The screws in your wardrobe were never screws.
> Each one is a cam, a tiny winch hidden in the board.
> A bolt in the other panel pokes its head inside.
> Until you turn it, nothing pulls the panels together.
> Look inside the cam. Its wall is a spiral.
> Turn it, and the spiral slides behind the bolt's head.
> Every degree drags the head further in, like a fishing reel.
> Half a turn, and the gap slams shut.
> Turn it back, and the bolt slides out again, ready for your next move.
> So the next time you build a wardrobe, ⟲

Named parts in the narration: cam, bolt (its head), spiral (the cam's wall). Labels: CAM, BOLT, SPIRAL.

## Sources (from what the worker knows; not re-checked, owner's automatic flow)
1. Wikipedia, "Knock-down fastener" — cam lock fittings: a cam set in one panel engages the head of a bolt (dowel)
   screwed into the other panel; turning the cam draws the bolt in and pulls the panels together; used in flat-pack
   furniture because the joint can be taken apart and put back together.
2. Häfele, Minifix connecting fitting documentation — a zinc cam housing in a hole bored in one panel's face, a
   connecting bolt screwed into the other panel and passing through a hole drilled in the first panel's edge; turning the
   cam (with a screwdriver, within about half a turn) catches the bolt's head on the cam's eccentric inner profile and
   pulls the joint tight.

## Simplifications (each still true)
- The cam is about 15 mm across; it is drawn much larger next to the boards, and the gap between the panels is
  exaggerated so it can be seen.
- The cam's inner wall is drawn as an even (Archimedean) spiral running half a turn; real profiles vary by maker.
- The bolt's neck passes through a slot in the side of the cam (drawn), and the head bears on the edges of that slot; in
  the plan view the cam's cap is glass and the slot is hidden under the wall's upper half.
- The gap is COMPUTED: the head can be no further out than the spiral wall behind it, so gap = rho(pi + phi) - rho_end
  for cam angle phi; the side panel, the gap marker and the tick sounds all follow that function.
- "Every degree": the pull grows steadily with the turn (an even spiral), shown with a tick every eighth of a turn.
- The side panel moves to the shelf in the picture; in real life both panels move toward each other.

## Shot list

| Line | View | Picture |
|---|---|---|
| hook | the corner, sliced (A) | Glass move; the side panel slides in, its bolt entering the cam's mouth (the loop's end); hook card |
| part | push in to the cam | The cam glows (label CAM); a turn arrow on "winch"; the bore outline on the cut face on "hidden in the board" |
| bolt | plan view (whip) | The bolt glows (label BOLT); a ring on "head"; the cap turns to glass on "inside": the head sits in the cam's mouth |
| problem | plan view, orbit | A turn arrow hint on "turn"; the gap goes red with a white core on "nothing"; the loose panel nudges in and out |
| spiral | push in to the cam | The cam glows on "cam", the wall on "wall"; the spiral is drawn on (label SPIRAL) |
| turn | close-up | The cam turns clockwise; its spiral tip slides behind the head (contact dot, click, small shake); the head ring |
| reel | pull out | Ticks every eighth of a turn; the panel slides in; an arrow "further in" along the bolt |
| payoff | the corner (whip) | The last of the half turn: the gap slams shut (thunk, shake), the seam turns green |
| twist | plan view (whip) | The cam turns back (reverse arrow); the head slides out through the mouth; the panel moves away |
| loop | the corner (whip) | The front turns solid; the panel starts sliding in again -> frame 0 |

## QA record
- Automated checks (final build, 2026-12-17, ElevenLabs "Tyler", one take, every line heard word-for-word): 30.93 s,
  192.0 wpm (99 words), -14.3 LUFS / -1.7 dBTP, 41/41 captions in sync, loop, motion, captions safe, speech in mix 99.0 %
  (in the mix the recogniser heard "fishing reef" for "fishing reel"; the voice alone was heard word-for-word):
  ALL AUTOMATED CHECKS PASSED. The free-voice draft (30.97 s) passed the same checks first.
- Fact review: none (owner's automatic flow, 2026-12-05)
- Frames looked at: stills of the free-voice timings, QA contact sheets of the draft and the final, thumbnail (2026-12-17).
  One fix round: the cap's opacity fade did not render, so the cap now swaps to glass on "inside"; the green "shut" seam
  was made thicker.
