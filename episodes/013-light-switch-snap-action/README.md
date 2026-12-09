# 013 — The snap action inside a wall light switch

**Title:** Your light switch can't stop halfway  
**Hook card:** WHAT FINISHES THE FLIP?  
**Description:** A wall switch hides a spring-loaded plunger riding on a rocking metal bar. Push past the middle and the
squeezed spring snaps the switch the rest of the way, so the contacts meet or part in an instant.
#howitworks #engineering #lightswitch

Made by the automatic Idea Board worker (owner's Keep, 2026-12-09): no reviewer, no fact-check, one ElevenLabs take
(see `ideas/AUTOMATION.md`).

## Script (101 words)

> Your light switch isn't flipped by your finger. Not fully.
> Inside, a spring pushes on a metal bar that can tip either way.
> If its contacts moved slowly, they would spark and burn away.
> As you push, the spring gets squeezed shorter and shorter.
> Until the middle, it fights you, pushing the switch back.
> Then you pass the middle.
> Now the spring shoves the other way and finishes the flip for you.
> The contacts meet in an instant, so the spark is tiny.
> Try to hold it halfway. It always falls to one side.
> So every time you hit the lights, ⟲

## Shot list

| Line | View | Picture |
|---|---|---|
| hook | wall | The switch from the room, plate and box turning to glass; a yellow arrow pushes the rocker toward the middle, stops there, and the rocker snaps the rest of the way by itself (gap opens under the arrow) |
| inside | section | Whip to the sliced switch. The spring in the rocker's glass tube glows (label SPRING), the bar glows (label METAL BAR), arrows at its ends show it rocking one way, then the other |
| spark | section | Push in to the contacts (label CONTACTS, yellow ring); an orange spark flickers across the open gap, a red ring-and-bar on "burn away" |
| press | section | Yellow arrow presses the rocker's top; the plunger rides up the bar's raised middle and the spring visibly shortens (computed), glowing brighter |
| back | section | A red arrow on the rocker pushes back out; the rocker gives way a little; the middle line appears faintly |
| middle | section | The rocker reaches the middle: yellow line through both pivots (label MIDDLE), a dot on the plunger tip sits on it |
| snap | section | The tip crosses the line: rocker snaps over, the bar flips, the contacts close (shake, green ring); an orange arrow shows the spring shoving the other way; the arrow is left behind and lifts away |
| click | section | Close-up of the closed contacts: green ring, a tiny yellow flash, green current running through the wires and the bar |
| twist | wall | Whip to the room view: the arrow pushes the rocker almost to the middle, it trembles and pops back to one side, pushing the arrow off |
| loop | wall | Glass solidifies, the arrow returns to the rocker, hook card → frame 0 |

The plunger's length is not keyed by hand: every frame intersects the plunger's line with the bar's real profile, so
the spring is shortest exactly in the middle, and the bar flips exactly when the rocker passes it. The clicks in the
sound track come from the same scan.

## Sources (from what is known; no further research, per the owner's automatic flow)

1. **Wikipedia, "Light switch"** — https://en.wikipedia.org/wiki/Light_switch — wall switches (toggle, rocker) use a
   spring mechanism so the contacts make and break quickly ("quick make, quick break"), independent of how slowly the
   lever is moved; the switch rests only in its two end positions.
2. **Wikipedia, "Switch"** — https://en.wikipedia.org/wiki/Switch — slowly separating or closing contacts draw an
   arc that erodes them; snap-action (over-centre) mechanisms make contact changes fast regardless of actuator speed.

## Simplifications (each still true)

- One common rocker layout is shown: a spring-loaded plunger in the rocker riding on a see-saw contact bar. US toggle
  switches and other makes shape the spring and the moving contact differently, but use the same over-centre idea.
- The mechanism is drawn larger and its snap slowed to about a tenth of a second; a real one is faster.
- "The spark is tiny": a quick make or break still draws a very short arc; it is just too brief to do much damage.
- The spark on the "slowly" line shows what would happen, not something the real switch does.

## QA record
- Automated checks: ALL AUTOMATED CHECKS PASSED (final, Tyler): 33.70 s, 179.8 wpm, -14.3 LUFS / -1.7 dBTP, 41/41 captions in sync, loop diff 0.23
- Voice: one ElevenLabs take (Tyler, 527 characters), every line heard word-for-word; take on branch `voice/013-light-switch-snap-action`
- Fact review: none (owner's automatic flow, 2026-12-05)
- Frames looked at: stills while building, the draft contact sheets (one fix round: room-view angle, arrows separated), the final contact sheets and the thumbnail
