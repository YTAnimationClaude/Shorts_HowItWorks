# 003 — The tape measure's sliding hook

**Title:** Why your tape measure hook wobbles  
**Hook card:** WHY THE HOOK **WOBBLES**  
**Description:** The hook on a tape measure slides by exactly its own thickness: pulled against an edge it slides out, pushed against a wall it slides in, so the tape's zero is right both ways. #howitworks #engineering #tools

Made by the automatic Idea Board flow (idea `tape-measure-sliding-hook`, kept by the owner on 2026-12-05).
Per the owner's standing instruction for this flow (`ideas/AUTOMATION.md`), there was no independent reviewer
and no web fact-check; the sources below are written from general knowledge.

## Claims and sources
1. Wikipedia, "Tape measure" — https://en.wikipedia.org/wiki/Tape_measure — the end hook is deliberately loose;
   it is riveted through elongated holes so it moves by its own thickness; pulled against an edge (outside
   measurement) its inside face is the zero point, pushed against a surface (inside measurement) its outside face is.
2. Stanley Tools tape measure guidance (the "true zero" end hook) — https://www.stanleytools.com — the same
   explanation from a manufacturer: the movement compensates for the hook's thickness; do not tighten the rivets.

Script claims: loose on purpose (1, 2); riveted through two long slots, slides along the blade (1); the hook has
thickness and you measure from both of its faces (1); pulled: inside face at zero; pushed: outside face at zero
(1, 2); it slides exactly its own thickness; rivets squeezed tight make one of the two readings wrong (1, 2).

## Simplifications (each still true)
- The hook's thickness and slide (about 1 mm / 1/32 in on a real tape) are drawn many times larger.
- The blade is drawn flat; real blades are curved across their width. The case's return spring is left out.
- The section view is cut lengthwise through one rivet; the other rivet sits behind the cut.
- "Rivet it tight" shows the hook stuck in its pulled-out position; stuck anywhere else, a reading is off too.

## Shot list
| Line | Set | What happens |
|---|---|---|
| hook | whole | case turns to glass (coiled blade inside), the hook rattles back and forth; HOOK label |
| part | whole, close | whip-pan; rivets light (RIVET), slots outlined (SLOT), double arrow as the hook slides |
| problem | section | whip-pan; thickness bracket, then the tab's inside and outside faces light |
| edge | section | board slides in, tape lowered over its edge, pulled: tab catches (thunk), hook slides out, zero line meets the edge: green (ZERO) |
| wall | section | whip-pan; wall; pushed: tab meets the wall, hook slides in, zero line on the wall face: green |
| payoff | whole | whip-pan; tape against a wall, green zero line, green measurement arrow |
| twist | section | whip-pan; hook slides its own thickness (two equal brackets); rivet squeezed (red ring); pushed again: zero stops short, red gap (READS SHORT) |
| loop | whole | whip-pan; back to the opening shot, case solid again, hook rattling |

## QA record
- Voice: one ElevenLabs take (Brian, 532 characters), every line heard word-for-word; it came out at 200.2 wpm,
  over QA's 200 limit, so the same take was re-spaced (line gaps 0.20 -> 0.33 s, no new synthesis; `respace.py`
  on branch `voice/003-tape-measure-hook`) to 194.4 wpm, 32.40 s. `script.json` gap set to 0.33 to match.
- Automated checks (final, paid voice): ALL AUTOMATED CHECKS PASSED — 32.40 s, 194.4 wpm, -14.0 LUFS / -2.5 dBTP,
  44/44 captions in sync, captions safe, speech_in_mix 99%, loop 0.21 vs 2.88.
- Frames looked at: stills every 0.5 s while building (two fix rounds: highlights in the "problem" line, wall sliced
  so it never covers the hook, opening framing, label placement); final contact sheet 4 and the thumbnail.
- No independent reviewer and no fact-check (owner's standing instruction for the automatic flow).
