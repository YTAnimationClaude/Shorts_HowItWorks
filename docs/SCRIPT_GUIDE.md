# Script guide

A Glass Gearbox script is 95–110 words, spoken in 28–36 seconds, and shaped so the picture always has
something new to do. Write the script and the shot list together.

## The shape

| Beat | Time | Words | Job |
|---|---|---|---|
| **Hook** | 0–3 s | 8–12 | The mechanism is already moving in frame 0. First line is second person and reframes something familiar. A 3–5 word card (top of frame) adds a second curiosity, it does not repeat the voice. |
| **The part** | 3–8 s | 12–16 | Name the one part that matters and what it is for. |
| **The problem** | 8–12 s | 10–14 | What stops it / what it must overcome. |
| **Mechanism** | 12–24 s | 35–45 | Two or three steps, one idea per sentence, each with its own visual event. Name parts as they light up. |
| **Payoff** | 24–27 s | 8–10 | The "aha": the thing happens. Shortest sentence in the script. |
| **Twist** | 27–31 s | 12–16 | The contrast that proves it (the wrong key, the myth, the failure case). |
| **Loop** | last 1.5 s | 5–8 | A dangling clause that the first line completes. |

Not every topic needs the twist; every topic needs the hook, the payoff and the loop.

## Rules

1. **Second person, present tense.** "Your key lifts…", not "The key will lift…" or "Keys lift…".
2. **Sentences of 14 words or fewer** (the mechanism sentence may run longer if it is one continuous
   motion on screen). One idea each.
3. **Something new on screen every 1.5–2.5 s.** Count the events against the word timings; if a sentence
   has no event of its own, cut it or give it one.
4. **Name each part once, when it lights up.** At most five named parts per episode.
5. **Say the true thing.** Use the real part names. If you simplify, the simplification must still be
   true. Numbers must be defensible ("a fraction of a millimeter", not "0.1 mm" unless sourced).
6. **No filler.** Banned: "did you know", "ever wondered", "in this video", "basically", "actually",
   "let's", "so how does it work", any call to action.
7. **The picture shows what the sentence says, at the moment it says it** — including the state of
   the mechanism (free, blocked, open). If a sentence describes something working, show it working.
8. **The hook card is not the first line.** Voice says one thing, card asks another; both true.
9. **The loop must make sense both ways.** Read last line → first line aloud. On first watch the ending
   should feel like a breath, not a mistake.
10. **Write for the voice.** Avoid heteronyms Kokoro gets wrong (lead, wind, live, close, bass, axes,
   read, tear, minute). Spell out numbers and units ("five", "millimeter"). US spelling.
11. **Pace check.** After `pipeline.narrate`, the log shows words per minute. Target 180–195; outside
    150–200 QA fails.

## `script.json`

```json
{
  "id": "001-pin-tumbler-lock",
  "title": "Why the wrong key won't turn",
  "voice": "am_michael", "speed": 1.0,
  "gap": 0.2,
  "lines": [
    { "id": "hook", "text": "Your key isn't just turning a lock. It's solving a puzzle.",
      "emph": { "puzzle": "accent" } },
    { "id": "loop", "text": "So every time you open your door,", "gap_after": 0.0 }
  ]
}
```

- `id` — short name; becomes the cue the animation uses: `cue('hook')` is the line's start,
  `cue('hook:puzzle')` the moment that word is spoken, `cue('hook.end')` the line's end. A repeated word
  is `cue('lift:the#2')`.
- `text` — what the captions show. `say` (optional) — a respelling for the voice only.
- `emph` — words or phrases to colour in the captions, with a colour name from `engine/brand.js`
  (`accent`, `go`, `stop`, `hot`, `cold`, `air`). Use it for the named parts, in the same colour as the
  part on screen, and for the payoff word.
- `gap` — pause between lines (seconds). `gap_after` overrides it for one line. The last line gets `0.0`
  so the loop is tight.
- One line = one sentence or two short ones that belong together. Kokoro sounds most natural on whole
  sentences of 6–25 words.

## Reference: episode 001 (107 words, 34.8 s)

> Your key isn't just turning a lock. It's solving a puzzle. / Inside is a brass cylinder called the
> plug. Turn it, and the door unlocks. / But five spring-loaded pin stacks push down into it, and jam it.
> / Each stack is two pins: a key pin, with a driver pin on top. / The right key lifts each stack by a
> different amount, until every gap lines up with the edge of the plug: the shear line. / Now nothing
> crosses that line, so the plug turns. / With the wrong key, even one pin a fraction of a millimeter
> off keeps it locked. / So every time you open your door, ⟲

Hook card: **WHY THE WRONG KEY WON'T TURN**. Title: "Why the wrong key won't turn".

Two lessons from this script's review, now rules:
- **Check every claim for the pedantic reading.** The first hook was "Why only YOUR key works" — but
  key codes are shared by thousands of locks, so it was false. The first twist line said the wrong key
  "leaves one pin off" — a wrong key usually leaves several off; "even one pin" is both true and stronger.
- **Never let the picture contradict the sentence being spoken.** The first cut showed a jammed plug
  while the voice said "Turn it, and the door unlocks". Now the plug turns freely on that line, and the
  pins drop in on the next one.
