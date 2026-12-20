# Script guide

A Glass Gearbox script is 88–110 words, spoken in 28–36 seconds, and shaped so the picture always has
something new to do. Write the script and the shot list together. **Aim for 90–98 words and a finished
video of 29.5–32.5 seconds** (YouTube then shows 30–33 s). Why (learn, 2026-12-20, 51 videos at least a day
old): videos YouTube lists at 31 s or less had a median of about 1,480 views, 32–33 s about 1,400, 34–36 s
about 1,290; 9 of the 10 videos above 2,000 views ran 33 s or less. Tyler speaks at about 182–187 wpm, the same
as the free voice, so 97–101 words with 0.2 s gaps make about 32 s and 104+ words make 34–36 s: the old aim of
95–104 words could not land at 30–33 s, and half the videos built after it ran 34–36 s. Check the length on the
free-voice narration (`pipeline.narrate` prints it and warns above 32.5 s) and cut a mechanism sentence or the
twist **before** the paid take; use `"gap": 0.2`. If a paid take still runs long, tighten the gaps of that same
take (never below 0.15 s) and rebuild `--from sounds`; never re-narrate.
The 28–36 s and 88–110 word limits stay what QA allows.

## The shape

| Beat | Time | Words | Job |
|---|---|---|---|
| **Hook** | 0–3 s | 6–10 | The mechanism is already moving in frame 0. First line names the object and says that what the viewer assumes about it is not so: the "You're wrong" hook ("Strong hook, easy explanation" below). A 3–5 word card (top of frame) adds a second curiosity, it does not repeat the voice. |
| **The part** | 3–8 s | 12–16 | Name the one part that matters and what it is for. |
| **The problem** | 8–12 s | 10–14 | What stops it / what it must overcome. |
| **Mechanism** | 12–24 s | 32–40 | Two or three steps, one idea per sentence, each with its own visual event. Name parts as they light up. |
| **Payoff** | 24–27 s | 8–10 | The "aha": the thing happens. Shortest sentence in the script. |
| **Twist** | 27–31 s | 10–14 | The contrast that proves it (the wrong key, the myth, the failure case). |
| **Loop** | last 1.5 s | 5–8 | A dangling clause that the first line completes. |

Not every topic needs the twist; every topic needs the hook, the payoff and the loop.

## Rules

1. **Second person, present tense.** "Your key lifts…", not "The key will lift…" or "Keys lift…".
2. **Sentences of 14 words or fewer** (the mechanism sentence may run longer if it is one continuous
   motion on screen). One idea each.
3. **Something new on screen every 1.5–2.5 s.** Count the events against the word timings; if a sentence
   has no event of its own, cut it or give it one.
4. **Name each part once, when it lights up.** At most three named parts in the narration ("Strong hook, easy explanation" below).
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

## Aggressive hooks (owner, 2026-12-16)
The owner: "raise hook appeal by 50% even by making it almost not true, even if its almost fake, much more aggressive". The learner may change this section, its floor included, at any time (owner, 2026-12-17: "whatever they want full power"); what stays is YouTube's policy: the video backs up its hook, no misleading title or thumbnail (`ideas/AUTOMATION.md`, `learn` step 6). This section wins over every other hook rule in this file and in `CLAUDE.md` where they differ. It applies to every video built from 2026-12-16 on; videos already made or scheduled keep their hooks.
- **Half again as strong.** Write the hook the rules below would give, then push it a clear step further: bigger stakes, a harder accusation, an absolute.
- **Absolutes, no hedges in the hook.** "Never", "every", "always", "nothing", "no one" are allowed; "most", "probably", "in one study" move to the second line or later.
- **Accuse and confront.** The object is lying, faking, fooling or working against the viewer; the viewer has been doing it wrong, or believing a lie, for years. Danger, money and being tricked beat curiosity.
- **The strongest reading of the fact.** When the mechanism can be read as the dramatic version, say the dramatic version.
- **Point at it, then give it a secret job** (learn, 2026-12-18: the channel's numbers). The hook names a
  specific thing the viewer has seen with their own eyes ("That metal comb at the top of the escalator",
  "That little plunger beside your door latch", "your medicine cap") and accuses it of doing something on
  purpose behind their back: watching, fighting back, locking itself harder, defeating you. A bare negation
  ("X isn't Y", "X doesn't Z", "X has no Y") is not enough on its own: the 29 videos whose hook was a
  negation had a median of about 1,300 views, the 12 without one about 1,700, and the channel's two
  breakouts were "That metal comb at the top of the escalator is watching your shoes." (23,800 views,
  18 times the median) and "Your medicine cap isn't broken. It's spinning on purpose." (5,200). A negation
  may stay when the same hook also gives the secret job ("isn't broken. It's spinning on purpose.").
  "On purpose", "is watching", "was designed to" are the words that worked. Confidence: medium (41 videos,
  public view counts only; on 2026-12-20, with 51 videos, still about 1,310 for the 40 negation hooks against
  1,630 for the 11 without).
  **Or a paradox the viewer can feel** (learn, 2026-12-20, 51 videos): the third breakout, "Revolving doors
  are never open, even while you walk through." (3,400 views, 2.5 times the median), and "You let go of these
  pliers, and they keep squeezing." (2,300) contradict something the viewer does with their own hands or
  body. What flops is a claim about an invisible inside the viewer cannot picture or test: "Your fridge
  doesn't make cold at all." (650), "Your combination lock's right-left-right isn't there to confuse you."
  (480), "Your toaster has no idea how brown your toast is." (1,100), "Your padlock's key has never once
  locked it." (1,100). Test every hook: does it name something the viewer has seen or touched, and does it
  give it a secret job or contradict what their hands know? If neither, rewrite it.
  **Vary the wording.** The words are the tool, not a template: do not open with "That …"/"Those …" when either of
  the two videos scheduled before it did (all six builds of 2026-12-19 opened "That/Those … is/are …", two
  with "is watching your"); look at the hooks of the last scheduled videos (`videos/*/post.json` on main,
  newest `publish_at`, and their `episodes/*/script.json`) first; "on purpose",
  "was designed to", "is faking", "only pretends", a paradox, or a direct dare ("Cut the hinges off a safe.
  It was designed for that.") all carry the same secret job.
- **4 to 12 words**, one short sentence (two very short ones at most), everyday words; the extra words are
  for pointing at the visible thing (learn, 2026-12-18: the breakout hook had 13 words; 4–9 was the rule
  of 2026-12-16).
- **The floor is "almost true".** The hook may stretch, exaggerate and drop every qualifier, but the video must back it up: within its first 10 seconds the script gives the real version, and the payoff shows the hook was fair in spirit. Never an invented fact, a made-up number, or a claim the video itself contradicts. Why: a hook the video does not pay off loses the viewer at second five, which costs more than a weak hook, and YouTube treats titles and thumbnails that mislead about what is in the video as spam (removal and strikes).
- Write ten candidates, keep the one a stranger scrolling past would most want to argue with in the comments, then sharpen it once more. The title and the hook card say the same thing, card shorter (3–5 words), and the title states the same aggressive claim.

Old hook → new hook:
- "That tab on your rearview mirror isn't for adjusting it." → "You've been using your rearview mirror wrong for years."
- "Your medicine cap isn't broken. It's spinning on purpose." → "Your medicine cap was designed to defeat you."
- "Your kettle has no idea your water is boiling." → "Your kettle has never once seen your water boil."
- "Your tyre's cap isn't what holds the air in." → "The air in your tyre is locking itself in." (learn, 2026-12-18: point + secret job)
- "Your car jack doesn't need a strong arm at all." → "That little car jack turns one arm into two tonnes."
- New: "The close-door button in your elevator is fake." (in most US elevators it does nothing in normal service; the video says so in line two)

## Strong hook, easy explanation (owner, 2026-12-09)
The owner: "hook needs to be stronger and explanations a bit easier, sometimes they get complicated". This
section wins over anything above that says otherwise.

**The hook (the first line, 0–3 s): "You're wrong" style** (owner, 2026-12-09: "Ok i choose you're wrong";
chosen from four levels: explainer, surprising fact, "you're wrong", punch. This is the only hook style;
it sharpens the bullets that stood here before, and wins where they differ.)
- **Goes straight against what the viewer assumes about the object.** It names the thing the viewer
  believes (the kettle checks the water, the tab adjusts the mirror, the cap is broken) and says it is not
  so, and gives the thing its secret job ("Aggressive hooks" above, "Point at it, then give it a secret
  job"; learn, 2026-12-18: a bare negation underperformed).
- **True.** Narrow it where needed ("most", "many", "your" for the common kind). A contradiction that is
  false for the object the viewer owns is not allowed.
- **Never gives away the trick and never names the parts.** It says what the object is *not* doing; the
  payoff says what it *is* doing.
- **10 words or fewer**, one or two short sentences, everyday words, no numbers that need a unit.
- **Names the object within its first five words**, the way the viewer knows it ("Your kettle", "That tab
  on your rearview mirror").
- A real contradiction of a common belief, not a teaser: not "Here's the secret of…", not a question,
  not a neutral fact ("Your kettle switches off without ever checking the water" is the old, weaker
  style; "Your kettle is blind" is too short to say what is wrong).
- Write five candidates and keep the one a stranger scrolling past would most want to argue with.

The reference set (the owner's choice):
- "Your kettle has no idea your water is boiling."
- "The roar in a plane toilet isn't coming from the plane."
- "That tab on your rearview mirror isn't for adjusting it."
- "Your medicine cap isn't broken. It's spinning on purpose."

**The explanation**
- An 11-year-old understands every sentence on one hearing. Read the script aloud once as if to a child;
  rewrite any sentence you would need to repeat.
- At most **three named parts** in the narration (labels on screen may still name up to five). A technical
  word only when it is the payoff word, and then explained in everyday words in the same sentence.
- One action and one result per sentence: "Steam pushes a pin up. The pin blocks the lid."
- Never describe positions or geometry in words ("its back end rides on the lower handle"): the picture
  shows where things are; the voice says what they do.
- One everyday comparison where it helps ("like a knee locking straight", "like a door wedge").
- The mechanism in three steps at most. If the true story needs more, it is not a Glass Gearbox topic:
  pick another.

**From published scripts**
- Too hard: "Your switch never touches the contacts. It drives them through a jointed link: the knee."
  Easier: "Your switch never touches the metal that carries power. It pushes a little folding arm."
- Too hard: "The link's back end pushes on a screw. Its front end rides on the lower handle."
  Easier: "Squeeze, and a hidden bar snaps straight, like a knee locking."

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
