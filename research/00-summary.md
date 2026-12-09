# Research summary and the decisions it led to

Research date: 2026-12-03. Four Opus 5.5 research agents (high effort) each wrote one report:

| Report | Question |
|---|---|
| [01-landscape-and-leaders.md](01-landscape-and-leaders.md) | Who leads the niche and why |
| [02-hooks-structure-retention.md](02-hooks-structure-retention.md) | Hooks, structure, length, pacing, loops, how the Shorts feed ranks |
| [03-visual-and-audio-style.md](03-visual-and-audio-style.md) | Visual style, captions, sound, what is reproducible in code |
| [04-topics-positioning-naming.md](04-topics-positioning-naming.md) | Topics with proven demand, positioning gaps, names, pilot candidates |

**How far to trust it.** The session's network blocked direct page loads from most analytics and news
sites, and each agent ran out of search budget before the end. Most numbers therefore come from
search-result extracts of tracker pages (vidIQ, Social Blade, ViewStats), not from the pages themselves.
Each report marks every claim as verified, secondary or inference, and lists gaps. Treat single numbers as
approximate; the patterns below are supported by several independent sources each.

## What the evidence says

### 1. One format dominates, and it has been cloned to death
- Zack D. Films: ~29.9M subscribers, ~84B lifetime views, ~2.7B views a month, 4–5 uploads a day; top
  Short "How Stitches Work" ~250M views at 31 s. Formula: one question per video, photoreal-ish 3D, about
  21 cuts a minute, deadpan narration at ~168 wpm, 22–28 s.
- The look is now sold as a product (AI "Zack D style" generators, Fiverr gigs). Clones spike and fade:
  Low Poly Shorts went from 0 to ~1.2M subscribers and now does ~11M views a month.
- The accuracy-grade engineering animators (Jared Owen ~4.4M, Animagraffs ~1.9M, Branch Education ~2.8M,
  Lesics) set the quality bar but barely use Shorts (Jared Owen: ~5% of views from Shorts).
- **Gap:** accuracy-grade cutaway animation at Shorts pace. Nobody owns it.

### 2. YouTube is punishing mass production, not animation
- July 2025 "inauthentic content" policy; January 2026 removals (16 channels, 35M subscribers); since July
  2026 "generic or repetitive" content cannot be monetised. Photoreal AI video is auto-labelled in Shorts
  since May 2026. Kapwing found 21% of the first 500 Shorts shown to a new account were AI slop.
- Consequence for us: hand-built, accurate, obviously-not-AI-video animation is an asset. Mass output with
  a template look is the risk. Volume is not the strategy; a recognisable, careful series is.

### 3. How the feed decides
- Since 31 March 2025 a Short's public view count counts every start and replay; "engaged views" is the old
  stricter number and still drives payment. Public views are inflated by loops, so steer by
  viewed-vs-swiped-away, average percentage viewed and the retention curve.
- Each Short is tested on a seed audience of hundreds to thousands; it expands only if they watch
  (YouTube's Rene Ritchie). Benchmarks people cite: viewed-vs-swiped 70–90% for winners, under 60% rarely
  works (Paddy Galloway, 5,400 Shorts, 2023 — dated).
- New channels: a vidIQ study of ~448k channels puts early Shorts around 1.3k views at 30 days with no
  ramp over the first ten uploads. Expect a slow start; do not read the first weeks as a verdict.

### 4. What the winning Shorts have in common
- **Length:** the top how-it-works Shorts run 22–35 s. Longer education Shorts exist but belong to
  established audiences.
- **Hook:** the mechanism is already moving in the first frame; the first line puts the viewer in the
  action, second person, present tense. Framed hooks ("you've used this forever", a false belief) beat
  plain "How X works" — an accurate cutaway channel with plain titles sits at ~1K views a Short, while
  framed-hook channels with a dozen videos reach tens of millions. **Channel decision (owner, 2026-12-09):**
  every hook, now and for all future ideas, is the "You're wrong" type: it names what the viewer assumes
  about the object and says it is not so ("Your kettle has no idea your water is boiling."). Details:
  `02-hooks-structure-retention.md` §3 and `docs/SCRIPT_GUIDE.md`, "Strong hook, easy explanation".
- **Pace:** a new visual event every 1.5–2.5 s; narration 160–215 wpm.
- **Ending:** no outro, no spoken call to action; the last line flows back into the first (loop).
- **Captions:** burned-in, 1–3 words at a time, active word highlighted, heavy sans (Montserrat Black
  class). Universal in the niche, though no study isolates the lift.
- **Look:** 3D cutaways win on Shorts; flat 2D does not lead this niche. Colour-coded parts, glowing
  flows/lines, never-static camera, dark or neutral studio.
- **Sound:** master at -14 LUFS / -1 dBTP (YouTube turns loud uploads down, never quiet ones up); music
  ~20 dB under the voice; mechanical effects synced to the motion.

### 5. Topics
- Proven demand sits in everyday objects with a hidden mechanism: locks (Zack D. 16.5M), fire sprinklers
  (5.1M / 7.4M), train wheels (68M and 51M Shorts), bicycle freewheels (26M / 20M), click pens.
- Myth-busts (sprinklers do not all go off; flanges do not steer trains) are the strongest framing.

### 6. Money (so expectations are right)
- Shorts RPM is roughly $0.02–$1.50, STEM education around $0.10–$0.15; creators keep 45%.
- Monetisation needs 1,000 subscribers + 10M Shorts views in 90 days today; a rise to 20M has been
  reported (unconfirmed — check YouTube Help).

## Decisions

| Decision | Choice | Because |
|---|---|---|
| Name | **Glass Gearbox** | Free handle on the day checked; says "see inside the machine"; matches the visual signature (the shell turns to glass). Trademark search still to do before launch. |
| Positioning | The clever trick inside everyday things, shown accurately | The open gap (§1), and the safest side of YouTube's policy (§2). |
| Format | One object, one "aha", 28–36 s, loops | §4. |
| Look | "Midnight studio cutaway": dark navy studio, real 3D, sectioned parts, glass shells, colour-coded parts, one glowing line/flow per idea | 3D cutaways win (§4); a fixed studio makes every video recognisable; clearly not AI video. |
| How it is made | three.js scenes rendered frame by frame in headless Chromium, assembled with ffmpeg | Measured in this container: 0.4–2 s per frame at 1080x1920. Blender Cycles on 4 CPU cores would take hours per Short. Fully deterministic and scriptable. |
| Voice | A calm, even American male narrator: Kokoro `am_michael` (free, local) for drafts; ElevenLabs "Tyler – Clear US YouTube Creator Voice" for final narration (owner's choice 2026-12-09, replacing "Brian", used 2026-12-03 to 2026-12-09) | Owner's rule (free voice first) and the owner's choice of a man's voice. The research: the performing read is confident, even, "documentary-curious" at 170–200 wpm; `am_michael` is the recommended male Kokoro voice; "Adam" is overused and "Brian" is the named alternative. (Kokoro's top-graded voices are female — `af_heart` A vs C+ for the best male voices — so the free voice is a compromise until the paid one is approved.) |
| Pace | ~185–195 wpm, 95–110 words | Inside the 160–215 range of the leaders, slightly brisk so 30 s carries a full explanation. |
| Hook | Mechanism moving in frame 0 + a 3–5 word card + a "You're wrong" first line (owner, 2026-12-09: "Your kettle has no idea your water is boiling.") | §4; owner's choice of hook level. |
| Ending | No outro; last clause feeds the first line; picture returns to frame 0 | §4. |
| Captions | Montserrat Black, 1–3 words, active word highlighted, concept words colour-matched to the parts | §4 plus our own colour system. |
| Sound | All effects and music synthesised in code | No licences, no Content-ID risk (Pixabay tracks can trigger claims), and a consistent sonic identity. |
| Titles | Framed, never plain "How X works" | §4. |
| First topics | Pin-tumbler lock (pilot), then fire sprinkler, train wheels, bicycle freewheel, click pen | §5; all can be modelled from simple geometry. |

Open items for the owner are listed at the end of the repository README.
