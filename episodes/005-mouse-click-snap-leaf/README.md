# 005 — The snap-action switch under a mouse button

**Title:** Why your mouse clicks twice  
**Hook card:** WHAT MAKES THE SNAP?  
**Description:** Under each mouse button is a snap-action microswitch. Its curved, squeezed metal strip lets the contact
leaf snap over a tipping point, down when you press and back up, a little higher, when you let go: two clicks every
time. #howitworks #engineering #mouse

Made by the automatic Idea Board worker (owner's Keep, 2026-12-06): no reviewer, no fact-check, one ElevenLabs take
(see `ideas/AUTOMATION.md`).

## Script (101 words)

> Your mouse doesn't click once. It clicks twice.
> Under each button sits a tiny switch, and inside it, a thin leaf of springy metal.
> A curved strip in its middle is squeezed tight, holding the leaf up against the top contact.
> Press the button, and the plunger bends the leaf down, slowly building tension.
> Then it passes its tipping point, and the whole leaf snaps down.
> Click. The circuit closes.
> Let go, and it flips back up with a second, softer snap.
> Press as slowly as you like. It still jumps in a flash.
> So every time you press that button, ⟲

## Shot list

| Line | Set | Picture |
|---|---|---|
| hook | mouse | Whole mouse, shell turning to glass; a yellow arrow presses the left button; a yellow ring flashes at the switch on the press click ("once") and on the release click ("twice") |
| switch | mouse → switch | Push in to the switch under the button (label SWITCH); whip to the sliced microswitch: the leaf glows (label LEAF) |
| curve | switch | The curved strip glows (label CURVED STRIP); arrows push outward at both its ends ("squeezed"), an arrow pushes the leaf end up; a yellow ring on the top contact |
| press | switch | Yellow arrow on the plunger (label PLUNGER); the plunger slowly bends the leaf down while its end stays on the top contact; the leaf glows brighter (tension) |
| snap | switch | The tipping line (strip's fulcrum to leaf end) appears (label TIPPING POINT) with a dot where the plunger presses; the dot crosses it, the leaf snaps onto the bottom contact (shake, green ring) |
| click | mouse | Whip to the mouse: button held down, green ring at the switch, green beads run along the board trace to the chip |
| release | switch | The arrow lets go, the plunger rises, the leaf flips back up (a little higher than where it went down: computed), yellow flash at the top contact |
| slow | switch | The plunger creeps down very slowly; the tipping line returns; on "flash" the leaf jumps down at once |
| loop | mouse | Whip to the mouse: the button is let go (release click), shell solid again, the arrow returns to the button, hook card → frame 0 |

The leaf's up/down state is not keyed by hand: the scene computes the torque of the squeezed strip about the plunger
point and finds the snaps from the plunger's travel, so the press snap and the (higher) release snap fall out of the
geometry, and the clicks in the sound track come from the same scan.

## Sources (from what is known; no further research, per the owner's automatic flow)

1. **Wikipedia, "Miniature snap-action switch"** — https://en.wikipedia.org/wiki/Miniature_snap-action_switch — a
   small actuator force moves the contacts with a snap through a tipping point (an over-centre spring), independent of
   how fast the actuator moves; the release happens at a different actuator position from the operation
   (differential travel / hysteresis); such switches are used for computer mouse buttons.
2. **Omron, "Basic Switches: Technical Explanation"** — https://components.omron.com/us-en/products/switches/basic-switches
   — a basic (micro) switch has a movable spring with a curved (or bowed) compression spring that gives snap action;
   operating position (OP) and release position (RP) differ (movement differential); common, normally-closed and
   normally-open contacts; the plunger is returned by the spring.

## Simplifications (each still true)

- The switch is drawn much larger than in a real mouse and its snap is slowed to a tenth of a second; a real contact
  transfer takes a few milliseconds.
- Leaf shapes differ between makers (some have the curved spring as a separate part, some cut from the leaf). The
  model shows the common layout: two flat arms with a bowed strip between them, bearing on a fixed notch.
- "Top contact": the normally-closed contact; mice wire the bottom (normally-open) contact, so the circuit closes when
  the leaf lands on it, as shown.
- Contact bounce (the few-millisecond chatter the mouse's chip filters out) is not shown.

## QA record
- Automated checks: ALL AUTOMATED CHECKS PASSED (final, Brian): 34.60 s, 175.1 wpm, -14.0 LUFS / -2.1 dBTP, 42/42 captions in sync, loop diff 0.21
- Voice: one ElevenLabs take (Brian, 537 characters), every line heard word-for-word; take on branch `voice/005-mouse-click-snap-leaf`
- Fact review: none (owner's automatic flow, 2026-12-05)
- Frames looked at: stills every 0.5 s while building, the draft contact sheet before the paid take, the final contact sheets and the thumbnail
