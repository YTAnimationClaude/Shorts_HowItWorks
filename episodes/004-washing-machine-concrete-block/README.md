# 004 — Front-loading washers carry concrete blocks so an off-centre load can't shake the tub much

**Title:** Your washer is hiding a concrete block  
**Hook card:** WHY IS IT SO HEAVY?  
**Description:** A front-loader's tub hangs on springs and carries concrete counterweights. When wet laundry bunches
up in a fast spin, the extra mass keeps the tub's wobble small, so the machine stays put. #howitworks #engineering
#washingmachine

Made by the automatic Idea Board worker (owner's Keep, 2026-12-05): no reviewer, no fact-check, one ElevenLabs take
(see `ideas/AUTOMATION.md`).

## Script (103 words)

> Your washing machine is carrying a block of concrete around.
> The drum spins inside a tub that hangs on springs, free to swing.
> In a fast spin, wet laundry bunches up on one side of the drum.
> That lump whirls round twenty times a second, yanking on the tub.
> But the concrete is bolted to the tub, so the tub is very heavy.
> The same yank has to move all that mass, so the tub barely shifts.
> The weight keeps it steady.
> Without it, the same spin would shake the machine right across the floor.
> So every time your washer hits full spin, ⟲

## Shot list

| Line | View | Picture |
|---|---|---|
| hook | 3/4 front | Solid white washer turns to glass: tub (blue) on springs and dampers, drum spinning, orange lump of laundry, concrete blocks on top and underneath light up yellow on "concrete" |
| part | side | Whip to the side: DRUM label, TUB glows (label), SPRING glows (label), the tub swings on its springs on "swing" |
| problem | front | Whip to the front: laundry spread evenly round the drum wall; on "bunches" it slides into one lump; pulse on "one side" |
| yank | front | Orange force arrow from the axis toward the lump, turning with it; ticks on "twenty"; on "yanking" the tub's small orbit appears (ring + dot) |
| bolt | high 3/4 | Whip above: CONCRETE label, the bolt heads flash one by one, a yellow arrow presses down and the tub dips on its springs on "heavy" |
| mass | front | Force arrow again; the tub's orbit stays small and turns green on "barely shifts" |
| payoff | front | Green pulse, ding on "steady" |
| twist | front, wider | The concrete fades to a ghost outline, the lighter tub rises on its springs; on "shake" the orbit grows and turns red; the machine hops across the floor once per turn |
| loop | 3/4 front | Machine back in place, concrete thunks back, the cabinet turns solid, hook card returns → frame 0 |

## Sources (from what is known; no further research, per the owner's automatic flow)

1. **Wikipedia, "Washing machine"** — https://en.wikipedia.org/wiki/Washing_machine — in a front-loader the drum
   turns inside an outer tub; the tub is suspended on springs and dampers and carries heavy concrete counterweights
   to limit the vibration caused by unbalanced loads during the spin.
2. **Explain That Stuff, "Washing machines"** (https://www.explainthatstuff.com/washingmachines.html) and front-loader
   service manuals — the counterweights are concrete blocks bolted to the outer tub; spin speeds of 1,000–1,400 rpm
   (about 17–23 turns a second) make an off-centre load pull hard on the tub.

## Simplifications (each still true)

- The drum is shown turning about 1.5 times a second; a real spin at 1,200 rpm is 20 turns a second.
- The tub's orbit is drawn many times larger than a real one. Its size is computed: the tub moves opposite the lump
  by (lump mass ÷ tub mass) × lump radius, as a sprung mass does well above its resonance; the concrete is drawn as
  roughly tripling the tub's mass.
- "Without it" is a thought experiment: the blocks fade out and the lighter tub rises on its springs; real machines
  also rely on the friction dampers and, on many models, a spin routine that redistributes the load.
- Two blocks (top and underneath) stand for the counterweights; layouts vary (some machines put a ring around the door).

## QA record
- Automated checks: ALL AUTOMATED CHECKS PASSED on the final build (ElevenLabs Brian, one take: 31.97 s, 103 words, 193 wpm, -14.0 LUFS, -2.4 dBTP, 40/40 caption cards in sync, recogniser match 98.1%)
- Voice: the one take came out at 205 wpm with 0.2 s pauses (above the 175–195 window); it was re-timed without a new generation by cutting the same audio at the line boundaries and joining it with 0.42 s pauses (`gap` in `script.json`). Both the original assembly (`voice_raw_take.wav`) and the re-timed files are on branch `voice/004-washing-machine-concrete-block`.
- Fact review: none (owner's automatic flow, 2026-12-05)
- Frames looked at: stills every second through the whole timeline while building (before and after the re-time), the draft contact sheets before the paid take, a final contact sheet and the thumbnail after it
