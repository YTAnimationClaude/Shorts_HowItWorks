# Brand

## The channel in one line

**Glass Gearbox — the clever trick inside everyday things.**

You have used the thing your whole life. In thirty seconds the outside turns to glass, you watch the one
clever part do its job, and you never look at the thing the same way again.

## Why this, and why now (from `research/00-summary.md`)

- The biggest "how it works" Shorts channel (Zack D. Films, ~30M subscribers) proved the demand, and its
  look has since been cloned by hundreds of AI-assisted channels. YouTube now demonetises "generic or
  repetitive" content and labels photoreal AI video.
- The engineering animators who are trusted for accuracy (Jared Owen, Animagraffs, Branch Education)
  hardly post Shorts.
- So the open position is: **their accuracy, at Shorts pace, with a look that cannot be mistaken for AI
  video.** That is Glass Gearbox.

## Promise to the viewer

1. **It is true.** No "what if" fantasy, no invented physics. If the popular explanation is wrong, we say
   what really happens.
2. **You will actually see it.** The mechanism is modelled part by part and moves the way the real one
   moves. Nothing is hidden behind a cut.
3. **It is short.** One idea. No intro, no outro, no begging for likes.

## Scope

**In:** everyday objects and machines with a hidden mechanism that can be shown moving — locks, pens,
zips, taps, toilets, sprinklers, seatbelts, lighters, clocks, bikes, cars, trains, lifts, appliances,
tools, household electronics at the level of moving parts and flows.

**Out:** "what happens if" body-horror and disaster scenarios (the saturated Zack D. territory), medical
advice, weapons mechanics, anything we cannot verify from two reliable sources, news, opinion, and topics
whose mechanism is invisible or abstract (software, finance).

**Topic mix from the numbers (learn, 2026-12-20; 51 videos at least a day old, public view counts):**
**household electronics do best** (remote, mouse, laptop keys, receipt printer, phone lens: median about
1,860 views, n=5; put them first); safety devices and tools about 1,430 (n=15) and home appliances about
1,420 (n=10) are middling; the city about 1,320 (n=10, with the two biggest hits: escalator comb 23,800 and
revolving door 3,400); **transport is weakest** (about 1,180, n=11; the oxygen-mask video got 7 views). The
hits share one thing: **a hidden trick in something the viewer touches or walks past every day that works
against them or protects them by itself** (escalator comb, childproof cap, revolving door, safe relocker,
extinguisher, door deadlatch, locking pliers). **Locks only with a thief or a danger in the picture**
(learn, 2026-12-20): the safe relocker (2,800) and the door deadlatch (2,500) beat a burglar; the padlock
(1,100) and the combination dial (480) only explained how a code or key works, and flopped. Two videos got
almost no reach (oxygen mask 7 views, wall plug 82 views; no chemical in the second, so the cause is
unknown): avoid naming chemicals, oxidisers or explosives all the same. So `refill` and the automatic keep
favour electronics and the everyday protective trick, and rank transport ideas last (at most 6 of 50).
(Was, learn 2026-12-18 with 41 videos: tools, locks and safety first at about 2,000; two lock flops since
moved them down.)

**Topic test — all four must be yes:**
1. Has nearly everyone used or seen it?
2. Is there one specific clever part most people have never seen?
3. Can that part be modelled from simple geometry and shown moving?
4. Do two reliable sources agree on exactly how it works?

The evidence-ranked backlog is in `research/04-topics-positioning-naming.md`. Next up after the pilot:
fire sprinkler bulb, train wheels (why they are cones), bicycle freewheel, click-pen cam.

## Voice and tone

- **Narrator:** one clear, even, confident American male voice — a young creator explaining something
  straight to camera (the owner's choice of Tyler, 2026-12-09, over the deeper "documentary" voices), at
  the pace the research found in the niche's leaders (about 170–200 words a minute, mostly level, emphasis
  on verbs and numbers). Never hyped. He explains to a smart friend. The owner chose a man's voice on 2026-12-03.
  The single source of truth is `channel/voice.json`.
  - **Now (free, local):** Kokoro `am_michael`, speed 1.0 — the male Kokoro voice the research
    recommends; measured 184 wpm and heard word-for-word on the pilot.
  - **The channel's paid voice (chosen by the owner 2026-12-09, replacing Brian):** ElevenLabs
    **"Tyler – Clear US YouTube Creator Voice"** (`rPMkKgdwgIwqv4fXgR6N`; a shared library voice, added
    to the account as "Tyler (Glass Gearbox)"), model `eleven_multilingual_v2`, the same settings Brian
    used: stability 0.5, similarity 0.75, style 0, speaker boost on, speed 1.0. Young, American, clear,
    matter-of-fact: a guy explaining something to camera. The owner's words: "Ok 8 tyler" (row 8 of
    branch `voice-samples-2`).
    - Pace: Tyler's natural pace is approved by the owner as it is (2026-12-09, "Its fine his speed is
      fine dont worry"): no speed-up or slow-down for pace (pauses trimmed as usual); the 175–195 wpm range
      no longer forces an adjustment for Tyler. The word count is 88–110, aim 90–98 for a 30–33 s video
      (learn, 2026-12-20: Tyler runs at the free voice's pace; `docs/SCRIPT_GUIDE.md`).
    - A library voice can be withdrawn by its owner. If a call fails with voice-not-found, stop and tell
      the owner; do not substitute another voice.
    - Cost: Brian's pilot (539 characters) was billed 238 credits; expect about the same.
    - Each generation needs the owner's yes in chat (CLAUDE.md rule 2), or in automatic sessions the
      owner's Keep on the Idea Board (one take per video).
    - To use it: `python -m pipeline.build <ep> --engine elevenlabs --owner-approved
      "<the owner's words and date>"`.
  - **Previous paid voice (2026-12-03 to 2026-12-09):** ElevenLabs "Brian — Deep, Resonant and Comforting"
    (`nPczCjzI2devNBz1zQrb`), same model and settings, 191 wpm on the pilot. Every video made before
    2026-12-09 keeps Brian; it is not used for new builds (`channel/voice.json` → `previous_paid`).
- **Writing:** second person, present tense, concrete nouns, short sentences. Real part names, each
  introduced once and shown on screen at the moment it is said.
- **Never:** "Did you know", "In this video", "Let's dive in", "Subscribe", exclamation marks, jokes that
  cost a second.

## Signature elements (what makes a Short recognisably ours)

| Element | Rule |
|---|---|
| The glass move | In the first second the object's shell turns to glass and the inside is already moving. Every episode. |
| The studio | Midnight-navy studio, soft pool of light, object floating above its shadow. Never an environment. |
| The glowing line | One glowing line or flow carries the key idea (a shear line, a water path, a pressure front). |
| Colour meanings | Yellow look-here, green free, red blocked, blue/orange the two key parts. |
| The wordmark | "GLASS GEARBOX", small, top centre, always. |
| The sound | The same small palette of mechanical clicks, a glass shimmer at the start, the same music bed recipe. |
| The loop | The last clause hands back to the first line; the picture returns to frame 0. |

## Titles and descriptions

- Title: a framed hook, 40 characters or fewer. Never plain "How X works".
  - Good: "Why the wrong key won't turn" · "Sprinklers don't work like in movies" · "Train wheels
    aren't flat. Here's why"
- Description: one sentence stating the principle, one line of sources, up to three hashtags
  (`#howitworks #engineering` plus one topic tag).
- Pinned comment (when the channel launches): the sources, with links.

## Name status

"Glass Gearbox": on 2026-12-03 no YouTube channel used the name and the handle appeared free. **A
trademark search (USPTO, EUIPO) has not been done** — do it before launch. Runners-up: Cog & Cutaway,
Unseen Parts.
