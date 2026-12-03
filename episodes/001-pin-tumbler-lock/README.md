# 001 — Pin-tumbler lock

**Title:** Why the wrong key won't turn  
**Hook card:** WHY THE WRONG KEY WON'T TURN  
**Description:** A pin-tumbler lock only turns when the key lifts every pin stack so the gap between its
two pins sits exactly on the shear line. Sources: Wikipedia "Pin tumbler lock"; MIT Guide to Lock Picking.
#howitworks #engineering #locks

**Final file:** `final/001-pin-tumbler-lock.mp4` (1080×1920, 30 fps, 32.6 s)

## Script (107 words)

> Your key isn't just turning a lock. It's solving a puzzle.
> Inside is a brass cylinder called the plug. Turn it, and the door unlocks.
> But five spring-loaded pin stacks push down into it, and jam it.
> Each stack is two pins: a key pin, with a driver pin on top.
> The right key lifts each stack by a different amount, until every gap lines up with the edge of the
> plug: the shear line.
> Now nothing crosses that line, so the plug turns.
> With the wrong key, even one pin a fraction of a millimeter off keeps it locked.
> So every time you open your door, ⟲

## Shot list

| Time | Set | Voice | Picture |
|---|---|---|---|
| 0.0 | side | Your key isn't just turning a lock. It's solving a puzzle. | Shell turns to glass as the key slides in; pins ride the cuts; gaps confirm one by one; line goes green |
| 3.3 | front | Inside is a brass cylinder called the plug. Turn it, and the door unlocks. | Plug glows, is labelled, turns freely (pins held up in the housing) |
| 8.1 | side | But five spring-loaded pin stacks push down into it, and jam it. | Five stacks counted, released one by one, bounce into the plug; red bars where they cross; shake |
| 12.0 | side, close | Each stack is two pins: a key pin, with a driver pin on top. | Drivers lift off for a moment; labels KEY PIN, DRIVER PIN |
| 16.1 | side | The right key lifts each stack… until every gap lines up… the shear line. | Key in, pins dance; each gap turns green; whole line green; label SHEAR LINE |
| 23.2 | front | Now nothing crosses that line, so the plug turns. | Plug turns, carrying the key pin; driver stays in the housing; glass key shows the turn |
| 26.4 | side → close | With the wrong key, even one pin a fraction of a millimeter off… | Square-headed blue key in; four gaps green, one red; push in; label TOO HIGH |
| 29.9 | front | …keeps it locked. | Pin crosses the ring; plug tries twice and stops; red ring |
| 30.9 | side | So every time you open your door, | Wrong key out; shell solid again; right key arrives; hook card returns → frame 0 |

## Sources and the claims they support

1. **Wikipedia, "Pin tumbler lock"** — https://en.wikipedia.org/wiki/Pin_tumbler_lock  
   Plug rotates inside a fixed housing; spring-loaded stacks of a key pin and a driver pin; without the
   key the driver pins cross the shear line and stop the plug; the correct key raises each stack so the
   gap between key pin and driver pin is at the shear line; the plug then turns, carrying the key pins,
   while the driver pins stay in the housing.
2. **"MIT Guide to Lock Picking" (Ted the Tool, 1991)**, chapters 2–3 — same model, with the terms plug,
   hull, key pins, driver pins, sheer/shear line, and that the plug turns only when no pin crosses the line.
3. **Manufacturer bitting specifications** — Schlage depths step by 0.015 in (0.38 mm), Kwikset by
   0.023 in (0.58 mm). A key one depth off on a single cut does not open the lock: the basis for "even
   one pin a fraction of a millimeter off keeps it locked".
4. Five pins is the common count for residential cylinders (Kwikset KW1 and Schlage SC1 are five-pin
   keys); six-pin cylinders exist. The script says "five" about the lock shown.

The research agents and the reviewer could not load the source pages directly in this environment
(network limits); items 1–4 were checked against search extracts and known specifications. **Open the two
links and confirm before publishing.**

## Simplifications (all still true)

- The keyway is drawn as a plain slot; real keyways have side wards. Not part of the mechanism explained.
- The plug and housing are sliced for the views while pins, springs and key are shown whole — standard
  practice for section drawings.
- In shots 2–3 the pin stacks start held up inside the housing so the plug can be shown turning freely,
  then are released. It is a teaching device for "the pins are what stop it"; a real lock has no such state.
- The pin that is "too high" is drawn about 2× higher than one real depth step so it reads on a phone.
  The narration gives the real scale.
- With no key, key pins are shown resting on a ledge in the plug; where exactly they rest varies by lock.
- The cam/tailpiece and bolt behind the plug are not shown; "Turn it, and the door unlocks" covers it.
- Security pins, master wafers and the tolerances that make picking possible are left out.
- The hook says the *wrong* key will not turn; it does not claim your key is unique (key codes repeat
  across many locks).

## How the picture is built

Two sets (see `scene.js`):
- **Side** — lengthwise section: back half of housing and plug solid with matte cut faces, front half
  glass. Pin heights are computed every frame from the key's actual cut profile and position, so the pins
  ride the key correctly, and the click sounds are found by scanning the same function.
- **Front** — cross-section at one pin, used for the three rotation beats (free, turning, jammed). The
  key in front of the cut is glass so its turn is visible without hiding the pin.

Colour code: key pins blue, driver pins orange, shear line white → green where a gap is on the line →
red bar with a white core where something crosses it.

## QA record

See the end of this file once the final build has run (`build/qa/report.json` is not in git).
