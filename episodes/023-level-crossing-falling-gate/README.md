# 023 — A railroad crossing gate's motor only lifts the arm; the arm's own weight closes it

**Title:** No motor ever closes a crossing gate  
**Hook card:** NO MOTOR CLOSES IT  
**Description:** A railroad crossing gate's motor only lifts the arm, and an electric magnet holds it up. The arm is left a
little heavier than its counterweight, so when the power to the magnet is cut, its own weight brings it down, with the
motor working as a brake. #howitworks #engineering #railroad

Made by the automatic Idea Board worker (automatic keep of 2026-12-17): no reviewer, no fact-check, one ElevenLabs take
(see `ideas/AUTOMATION.md`). Hook rewritten in the "Aggressive hooks" style (the board's hook was "Most railway crossing
barriers aren't pushed down by their motor.").

## Script (96 words)

> A crossing gate's motor never closes it.
> The motor only lifts the arm. Then an electric magnet holds it up.
> A heavy counterweight almost balances the arm, but not quite.
> The arm is left a little heavier, on purpose.
> When a train comes, the power to the magnet is cut.
> The magnet lets go, and the arm's own weight swings it down.
> The motor now works as a brake, so it lands gently.
> Gravity closes the gate.
> And if all the power ever fails, the gate still comes down.
> So the moment the lights start flashing, ⟲

Named parts in the narration: motor, electric magnet, counterweight. Labels: MOTOR, ELECTRIC MAGNET, COUNTERWEIGHT.

## Sources (from what the worker knows; not re-checked, owner's automatic flow)
1. Federal Railroad Administration / AREMA Communications & Signals Manual (highway-rail grade crossing warning systems):
   gate arms are raised by the gate mechanism's motor and held in the clear (up) position by an energized hold-clear
   device; on loss of power (the crossing's control relay drops when a train occupies the approach circuit, or a power
   failure) the arm descends by gravity — the fail-safe principle; gate arms must reach horizontal within a set time.
2. Gate mechanism manuals (e.g. Siemens/Safetran S-60, WRSI Model 2000 crossing gate mechanisms): DC motor drives the arm
   up through a gear train; an electromagnetic hold-clear brake holds it up; counterweights on the arm support are set so
   the arm is slightly arm-heavy ("gate arm torque"), so it always falls when released; during the fall the motor's
   windings are shorted (dynamic braking, "snubbing") so the arm slows and lands gently.

## Simplifications (each still true)
- The hold-clear device in real mechanisms is usually an electromagnetic brake or latch in the gear train; it is drawn as
  a magnet holding an iron bar on the main shaft. It is the same idea: power on holds the arm up, power off lets it go.
- "The motor now works as a brake": the motor is turned backwards by the falling arm and its windings are shorted, so it
  resists like a generator under load (dynamic braking). Real mechanisms also slow the arm in the last few degrees.
- The arm is drawn far shorter than a real one (real arms are several meters long); the counterweights are drawn as three
  plates on the short end of the arm support.
- The lift and the fall are sped up (a real gate takes several seconds to lower).
- "When a train comes": the train is detected by the track circuit, which drops the crossing's control relay; that is
  what cuts the power to the hold-clear device. The lights start flashing a few seconds before the gate starts down.
- "If all the power ever fails": crossings run on batteries backed by mains power; only if both fail does everything go
  dark — and the gate still comes down.
- The arm is white with dark stripes (real arms have red or reflective stripes; on this channel red means "blocked").

## Shot list

| Line | View | Picture |
|---|---|---|
| hook | whole gate | Glass move; the arm is falling (continued from the loop), lights flashing; red stop bar across the motor on "never"; lands; hook card |
| part | lift (whip) | The motor lights up (label MOTOR), the pinion turns the big gear, the arm swings up on "lifts the arm"; push in to the magnet (label ELECTRIC MAGNET), blue ring on "holds" |
| problem | balance (whip) | Counterweight glows orange (label COUNTERWEIGHT); a yellow turning arrow (the arm, toward down) and an orange one (the counterweight) on "balances"; the yellow one grows and the arm strains on "not quite" |
| heavy | pull out | Yellow line along the arm on "heavier", the yellow arrow grows; the magnet's ring pulses on "purpose" |
| cut | lights and cable (whip) | The lights start flashing on "train"; blue current in the magnet's cable; red cut bar on "cut", current stops, magnet goes dark |
| fall | the gate (whip) | Green ring as the armature leaves the magnet on "lets go"; the arm swings down; yellow weight arrow on "own weight"; pull out wide |
| brake | mechanism (whip) | The gear turns the pinion backwards; the motor glows teal with a ring on "brake"; the arm settles level on "gently" |
| payoff | whole gate, down (whip) | Yellow arrow down on "gravity"; green line along the arm on "closes" |
| twist | gate up, powered (whip) | Everything goes dark on "fails" (red cut bar on the cable); the magnet lets go and the arm still comes down; green line |
| loop | opening view (whip) | Gate up; the lights start flashing on "lights"; the magnet lets go and the arm starts down; the housing turns solid -> frame 0 |

## QA record
- Automated checks (final, Tyler, one take): ALL AUTOMATED CHECKS PASSED — 29.30 s, 196.6 wpm (96 words; Tyler's natural
  pace, approved as it is), -14.2 LUFS / -1.7 dBTP, 41/41 captions in sync, loop, motion, captions safe, speech in mix 100 %.
- Fact review: none (owner's automatic flow, "no checker").
- Frames looked at: stills every 0.5 s of the free-voice timing; the draft's contact sheet; the final's sheet 3 and the
  thumbnail (frame at 'fall:weight').
- Voice take saved on branch `voice/023-level-crossing-falling-gate`.
