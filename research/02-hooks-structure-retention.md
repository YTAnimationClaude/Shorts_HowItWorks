# 02 — Hooks, Structure, Length & Retention for "How It Works" Shorts

*Research date: 2026-12-03. Scope: YouTube Shorts ranking signals and retention evidence (2023–2026, weighted to 2025–2026) applied to mechanism/engineering explainers.*

> **Method and limits.** Direct page fetching was blocked in this research session (network allowlist), and the web-search budget ran out before the end. Almost every figure below therefore comes from search-engine extracts of the cited pages, not from reading the full pages. Each claim is labelled:
> **[Official]** = YouTube / YouTube staff · **[Study]** = dataset with a stated sample size · **[Vendor/blog]** = tool-vendor or "tips" content, weighted low · **[Inference]** = my reasoning.
> Before putting any single number in front of a client or sponsor, check it against the primary page.

---

## 1. How the Shorts feed ranks videos now

### 1.1 The core loop: a small test audience, then expansion
- **[Official]** Rene Ritchie (YouTube Creator Liaison, *Rene's Top Five*, 4 Apr 2024): for Shorts, "those initial hundreds or thousands of views are more like what long-form gets with those initial thumbnail impressions." A Short that does well with that first group goes on to "tens or hundreds of thousands, millions or more." One that does badly stalls, "though it may blow up another day."
- **[Official, secondary wording]** Todd Sherman (then Shorts product lead), in interviews from 2023 to Jan 2025:
  - The *viewed vs swiped away* metric is "a great metric".
  - "There is no ideal length." The system "normalizes for duration" and tries "to figure out if someone really enjoyed the video."
  - Retention is weighted above likes and shares.
  - The first second is critical.
  - These come via the YouTube Blog deep dive with Jenny Hoyos, MediaPost and PPC Land.
- **[Official]** YouTube says it measures "valued watch time" with 1–5-star viewer surveys. Only watch time rated 4–5 stars counts as *valued*, and shares from viewers who rate a video 1–2 stars carry less weight ("On YouTube's recommendation system", YouTube Blog). Several 2025 write-ups say Todd Beaupré (Director, Growth & Discovery) repeated in 2025 that YouTube "does not want to assume all time is valuable", which is why it uses surveys. Those quotes are secondary and I could not check them against a primary source.

### 1.2 The metrics you will see in Studio
| Metric | What it is | Status |
|---|---|---|
| **Shown in feed** | Number of times the Short appeared in the Shorts feed | [Official] YouTube Help |
| **Viewed (vs. swiped away)** / "Stayed to watch" | % of feed impressions where the viewer watched instead of swiping past | [Official] YouTube Help. YouTube has **not** said this exact number is a ranking input, and it publishes no threshold |
| **Average percentage viewed (APV)** | Average share of the runtime watched. It can go **above 100%** because replays count | [Official] definition. Benchmarks below are [Vendor/blog] |
| **Engaged views** | The old, stricter view count (see 1.3). Used for YPP and for "the vast majority of analytics" | [Official] |

### 1.3 How views are counted: two changes
1. **31 March 2025 (Shorts only)** [Official, via TechCrunch, SEJ, Digiday, YouTube Help]:
   - A Shorts "view" now counts **every time a Short starts or replays**, with no minimum watch time. YouTube's statement: "Views may be higher moving forward."
   - The old method was renamed **engaged views** and moved to Advanced Mode.
   - YPP eligibility and revenue still use engaged views. Creators expected RPM per public view to fall.
2. **24 August 2026 (all formats)** [Official per YouTube Blog "engaged views explained", but corroborated mainly by third-party blogs; announcement date given as 17 or 19 Aug 2026]:
   - Views on long-form, Shorts, podcasts and live are now all counted from the first frame.
   - "Engaged view" (clicked to watch, or watched past the first seconds) is the stricter metric, and most analytics remain "anchored on engaged views."

**What this means [Inference]:**
- Public Shorts view counts are now a **reach metric that loops inflate**. Use them neither as a quality signal nor for comparing against pre-2025 benchmarks.
- Any "views by length" study run after March 2025 is **biased toward very short Shorts**, because a 12-second Short that loops three times records three views.
- For your own decisions, track **engaged views, viewed-vs-swiped, APV and the retention curve**.
- This also helps explain Buffer's report that median Shorts views roughly tripled (~86 to ~268) from 2024 to 2025, and Metricool's report of rising Shorts views alongside a 67% fall in Shorts average view duration (Feb 2025 vs Feb 2026; 799,718 videos, 71,177 accounts). More low-intent starts are now being counted as views.

### 1.4 Benchmarks people cite (and how much to trust them)
- **Viewed vs swiped away [Study, 2023]:** Paddy Galloway / Chris Gileta studied 5,400 Shorts from 33 channels (3.3B views, April 2023). "Shorts with under 60% VVSA rarely performed well … The best performing shorts were typically between **70 and 90%**." This is the only primary dataset behind the widely repeated 70/80% rule of thumb. Caveat: it predates 3-minute Shorts and the 2025 view-count change.
- **Vendor/blog consensus (2025–26):** ≥70% viewed is "workable" and ≥80% is "strong". One source says to rework the first two seconds below ~65%. YouTube has published no official threshold. Several guides correctly advise benchmarking against **your own median**.
- **APV [Vendor/blog]:**
  - 80–90% is commonly called healthy for Shorts under 35 s, with >100% when it loops.
  - Roughly 60–75% is called healthy for Shorts over 60 s.
  - vidIQ reports ~73.6% across its own Shorts over 12 months (one channel).
  - Jenny Hoyos, the most-cited Shorts creator (via the Creator Science podcast), says a ≤30 s Short "has to have over a 100% retention or else it's not gonna take off." In other interviews she has seen Shorts go viral at ~70%. Treat ">100% for sub-30 s" as an aspiration, not a rule.
- **Galloway 2023 [Study]:** "Shorts where the AVD was higher than 50 seconds averaged 4.1 million views." Seconds held matter, not just percentage.

### 1.5 New-channel expectations
- **[Study]** vidIQ "First 10 videos" study (July 2026; ~448k channels that posted ≥10 videos in their first 90 days), via secondary extracts:
  - The first Short averaged ~1,362 views at 30 days and the 10th ~1,344, so there is **no automatic ramp across the first ten uploads**.
  - The best of the first ten had a median of ~8.8k views.
  - 86.5% of channels had at least one Short above 1k views, and 48% had at least one above 10k.
  - Per video, only 56.6% of Shorts passed 1k and 20.9% passed 10k.
  - This sample only includes channels that kept posting (survivorship).
- **[Official]** Ritchie: an under-performing Short can still be picked up later. Claims that Shorts are routinely "re-tested weeks later" come from blogs only. Deleting and re-uploading can be treated as spam.
- **Cadence:**
  - **[Study]** Metricool 2026 says channels posting ~5 Shorts/month got 46% more views than the study average. This is correlational, and Metricool did not model frequency causally.
  - **[Vendor/blog]** The common advice is 3–5 Shorts/week for new channels. No rigorous dataset backs it.
  - **[Official]** Sherman: no ideal posting time or daily quota.
- **[Official, Nov 2026]** YouTube is rolling out **video A/B testing**: up to 3 cuts, with a retention curve for each and 7 days to pick a winner. Amjad Hanif (VP Creator Product) expects it to be used mostly for **intros** ("we really focused on the retention curves, because that is the true insight from the A/B testing"). Shorts support is reported by some outlets but **not confirmed**. If it reaches your Studio, use it to test hooks.

---

## 2. Optimal length

### Evidence
| Source | Finding | Weight |
|---|---|---|
| Galloway 2023 (5,400 Shorts, 3.3B views) | Most Shorts were 20–40 s. Longer Shorts (40 s+) that held duration did best on average, with outliers at every length. 50–60 s band had the highest average views | [Study], pre-3-min, pre-view-change |
| quso.ai (108,138 Shorts live ≥14 days) | **Median** views peak at **11–20 s (901)**, about 2.6× the 31–45 s band. 46–60 s: 188. >90 s: 51 | [Study, vendor], customer base of small creators, **post-March-2025 loop inflation favours short clips** |
| vidIQ (35B views, via Wavevision) | Two peaks, at **~13 s and ~60 s** | [Study], secondhand only |
| Mark Studios (574 recent Shorts from ~97 top channels, Oct 2026) | Median length **40 s** (mean 43.9 s). 18% run past 60 s and 13 run past 2 min. **Education channels: median 60.5 s.** Comedy: 28.5 s | [Study], describes length only (no views) |
| Adobe Express (1,000 top Shorts) | Shorts >41 s got 31% more engagement | [Vendor] |
| OpusClip | 15–30 s for retention, often >80% APV | [Vendor/blog], no methodology |
| Jenny Hoyos | Aims for ~**34 s**, because ≤30 s needed ~100% retention to go viral | [Practitioner] |
| YouTube (Sherman; recommendations help page) | No ideal length. Length is normalized. Tell the story at the length it needs | [Official] |
| YouTube Help (3-min Shorts) | Since 15 Oct 2024, vertical/square uploads up to 3 min are Shorts. Recommendations for longer Shorts are being "improved over time" | [Official] |

### Niche reference points (Zack D. Films "fact-telling" how-it-works Shorts, from Zack D. Films Wiki entries and YouTube listings)
| Short | Runtime | Views |
|---|---|---|
| "How A Flamethrower Works 🤔" (17 Jun 2024) | **0:22** | ~9.3–9.5M |
| "How A Vending Machine Works 🤔" (17 May 2024) | **0:28** | ~7.1M |
| "Slicing A Bullet In Half? 🔫" (13 May 2024) | 0:22 | not found |
| "How Stitches Work 😯" | not found | ~214–255M; the wiki calls it his most-viewed Short |

Zack D. Films' famous mechanism Shorts are therefore **22–30 s**, narrated at about **168 wpm** (ReelPantry measurement). That works out to roughly 60–85 words per Short.

### Judgement
- Sources conflict mainly because of **who** they sample (top channels vs small creators) and **when** (before or after loop-counting).
- Top education channels run long (median ~60 s), but they already have audiences that trust them.
- For a **new** channel, the format proven in this exact niche is a **25–40 s** single-mechanism Short.
- **Over 60 s:** use it only for a mechanism that truly needs more steps, and only once your 30–40 s Shorts are reliably at ≥75% viewed-vs-swiped. No dataset shows 60–180 s Shorts helping a new educational channel.
- **Under 20 s:** wins on raw (loop-inflated) views but cannot hold a real mechanism explanation.
- Confidence: **medium**.

---

## 3. Hooks: the first 1–3 seconds

### What the evidence supports
- **The first ~1–2 s decides "viewed vs swiped."** [Official: Sherman, "first second is crucial"; Ritchie's framing of early views as impressions.] There is no thumbnail in the feed, so the **first frame is the thumbnail**.
- **Visual plus verbal together beats verbal alone.** [Study, weak] A 2026 JAAFR paper of unclear sample size reports visual or combined hooks at ~58% completion and ~9.8 s average watch, against <55% and <8.5 s for verbal or text-only hooks. This is directionally consistent with practitioner consensus.
- **Hook type by views [Vendor, OpusClip, 13.5M clips, mostly repurposed podcast clips]:**
  - Expertise/credibility hooks average 6,706 views.
  - Shock: 968. Problem/solution: 623. Visual-only: 394.
  - The dataset skews heavily toward talking-head clips, so **do not transfer it to animated explainers**.
- **Hoyos's formula [Practitioner]:** hook plus foreshadowing in **two lines, ≤3 s**. Write at a **~5th-grade reading level**. Story arc: shock → intrigue → satisfy, or hook → foreshadow → narrative → twist ending.
- **Zack D. Films pattern [third-party analyses, unverified corpora]:**
  - The opening often drops into the action: the peak moment, a failure, or a paradox. An analysis of 57 of his videos puts the hook at ~18 words within 5 s.
  - **The how-it-works Shorts open with the mechanism already running**, in second person and present tense. Example: *"When you put coins into a vending machine, sensors inside instantly determine the type and amount."* ("How A Vending Machine Works", 0:28, ~7.1M views; wording from the wiki transcript extract).
  - The bullet Short opens by stating a popular myth, then overturning it (contradiction/myth-bust).
  - The flamethrower Short narrates trigger → valve → pressurized fuel → ignition at the nozzle as one continuous action.

### Hook types ranked for mechanism explainers [Inference from the above]
**Channel decision (owner, 2026-12-09): every hook is the "You're wrong" type.** The owner compared four levels (explainer, surprising fact, "you're wrong", punch) and chose "you're wrong" for all videos and all future ideas: the hook names what the viewer assumes about the object and says it is not so. Reference hooks: "Your kettle has no idea your water is boiling."; "The roar in a plane toilet isn't coming from the plane."; "That tab on your rearview mirror isn't for adjusting it."; "Your medicine cap isn't broken. It's spinning on purpose." True (narrow with "most"/"many"), no giveaway, no part names, 10 words or fewer, the object within the first five words. It is the myth-bust type (3 below) made the channel standard; the rule itself is in `docs/SCRIPT_GUIDE.md`, "Strong hook, easy explanation", and every refill and build applies it (`ideas/AUTOMATION.md`).

The research ranking that led to it:
1. **Cold open on the most striking frame, with narration already in the action.** Example: "When you pull this trigger, a valve opens…" Second person, present tense, mechanism visibly moving at frame 0. *This is the proven niche pattern.*
2. **Everyday-object curiosity gap.** Example: "You've used this a thousand times — here's what's actually inside." Strong for everyday objects. Pay it off in under 3 s with the cut-away.
3. **Myth-bust / contradiction.** Example: "Everyone thinks bullets shatter when they hit a blade. Not always." Strong because it promises a correction.
4. **Stakes / "what happens if".** Example: "If this spring fails, the elevator…" High intrigue. Must stay factual.
5. **Plain question.** Example: "Ever wondered how…?" This is the weakest. It is generic, it costs ~1 s, and it is the opening viewers have learned to swipe past. Use it only if the question itself is surprising.

**On-screen text hook:** a 2–5-word title card in the first frame, carrying the object plus the tension. Examples: "HOW A KEY ACTUALLY WORKS", "INSIDE A VENDING MACHINE", "WHY THIS DOESN'T EXPLODE". Hold it ≤2 s and keep it in the safe zone. Zack D-style titles pair a plain "How X Works" title with a single emoji.

**Real example openings found:** only the vending-machine line could be verified, with channel and view count. I could not verify first sentences for other niche channels (Steve Mould, Action Lab, Jared Owen, Animagraffs) because of the fetch and search limits. Jared Owen's channel gets ~95% of its views from long-form (OutlierKit estimate), so it is not a Shorts model.

---

## 4. Script structure, speaking rate, pacing

**Template used by the top niche channel [third-party breakdowns plus inference]:**
hook (0–2 s) → set-up / object reveal (2–5 s) → 3–5 mechanism steps (5–25 s) → payoff or twist, the "so that's why…" (last 3–6 s) → loop seam.

**Speaking rate [Study, small sample]:** ReelPantry measured 8 videos each from four big animated-explainer channels:

| Channel | Words per minute |
|---|---|
| Zack D. Films | **168** |
| Kurzgesagt | 159 |
| Low Poly Shorts | >200 |
| The Infographics Show | >200 |

The overall range was **160–215 wpm**. General explainer guidance (130–150 wpm) is too slow for the Shorts feed.

**Language [Practitioner plus inference]:**
- 5th–7th-grade vocabulary. Name technical terms once, then show them.
- Sentences ≤12–14 words.
- Second person ("you") and present tense, so the viewer is operating the machine.
- Concrete verbs: pushes, spins, seals, sparks.

**Cuts and visual changes [Vendor/blog only]:** no rigorous shot-length data exists. The heuristics most often repeated:
- A new shot or camera move resets attention.
- Static single shots longer than ~2 s bleed retention.
- Sub-second cuts help only in high-energy sections.
- For a 3D mechanism, a **continuous camera move plus a part highlight** counts as a visual change. You don't need hard cuts every second.

---

## 5. Loops and endings

**[Official]**
- Since March 2025, replays count as public views.
- APV can exceed 100%.
- Loops are excluded from *engaged views*. YouTube has not said replays are a ranking signal.

**[Practitioner/Vendor]**
- Seamless loops are universal advice: match the last frame to the first, and/or have the last sentence flow grammatically into the first. Example: last line "…and that's exactly why" leading into the first line "your car key never wears out." Hoyos stresses rewatchability for her ~15 s pieces.
- Endings are where viewers leave. Spoken outros and "subscribe" CTAs show up as a cliff on the retention curve.
- The common advice is **no spoken CTA**, or at most 1–2 s of on-screen text. Put CTAs in a pinned comment or the related-video link instead. No controlled study compares a CTA ending with a loop ending.

**Answer-first or payoff-at-the-end? [Inference]** For mechanism explainers the winning shape is **hybrid**:
- Show *what* happens immediately, with the machine working at frame 0.
- Hold back *why it works*, the clever bit, until the final 3–5 s.
- The viewer is never confused, but a question stays open.
- End on the payoff line, then cut **hard** into the loop seam. No "so there you have it", no fade.

---

## 6. Titles, descriptions, hashtags, first frame

**Titles:**
- [Official] Title, thumbnail and description matter more for discovery than tags. Most Shorts views come from the feed, where the title is shown small. Metricool 2026: the Shorts feed was 61% of views.
- Titles matter more for **search and the Shorts shelf**, which suit evergreen "how does X work" queries.
- [Study] TunePocket, >10k trending Shorts: average 51 characters / 8 words. OverseerOS, 18,436 Shorts: **21–40 characters** led on pooled views but not within channels. Its conclusion: the shortest accurate title that gives a reason to watch.

**Hashtags:**
- [Official/secondary] Up to 3 description hashtags appear above the title. Using >60 voids all of them.
- `#Shorts` is **not** required. Format (vertical, ≤3 min) defines a Short.
- Hashtags are a minor signal. Use 1–3 topical ones.

**Description:** 1–2 plain sentences naming the object and the principle (searchable). Optionally add a source line, which helps with accuracy disputes (see §8).

**Thumbnail / first frame:**
- Thumbnail Test & Compare is not available for Shorts [Official].
- Make frame 0 a **legible, high-contrast hero shot** of the object, with the 2–5-word text hook. It doubles as the shelf/search thumbnail.

---

## 7. Captions

**What the evidence says:**
- **[Study, old and general]** Verizon Media / Publicis survey (2019, n=5,616 US adults): 69% watch with sound off in public, and 80% are more likely to finish a video with captions. This is **not** Shorts-specific, and Shorts are mostly watched with sound on.
- **[Vendor]** OpusClip, 13.5M clips: 80.2% of "viral-tier" clips use burned-in captions and 78.6% animate them. This shows adoption, not causation.
- **[Vendor]** Claimed retention lifts range from 15% to 2×, with no methodology. One counter-observation notes top YouTube videos often do not burn captions.

**Judgement:** burned-in captions are the niche norm and cheap insurance. Word-level highlight helps comprehension of technical terms. The size of any lift is unproven, so treat captions as hygiene, not a growth lever. Confidence: medium on "include them", low on any number.

**Safe zones (1080×1920):**
- No official organic-Shorts pixel spec exists.
- The most consistent figures, derived from Google vertical-ad guidance, are **top 288 px, bottom 672 px, left 48 px, right 192 px**.
- That leaves a clear area of **x 48–888, y 288–1248 (840×960)**.
- The right-side button column and the bottom title/channel block are the highest-risk areas.

---

## 8. Educational-specific notes

- **[Official]** Satisfaction surveys (valued watch time) and the down-weighting of shares from viewers who rate a video poorly mean that clickbait which doesn't deliver is penalized in principle. A mechanism Short that genuinely resolves its question is aligned with the system. Strength of the effect for Shorts: unknown.
- **Accuracy is the reputational risk in this niche.** The fan-maintained "List of Zack D. Films mistakes" wiki page documents several corrections:
  - A dinosaur-models Short was privated in Dec 2025 over a false fact and re-released as "We got this dinosaur one wrong."
  - An American-flag Short was removed after its story proved to be a myth.
  - Commenters and wikis actively fact-check this genre.
- [Inference] Keep a one-line source note per script, avoid superlatives you can't source ("the strongest…", "only…"), and simplify only in ways that stay true.
- **[Background knowledge, not verified this session]** YouTube's YPP policy renamed "repetitious content" to **"inauthentic content"** (effective ~15 July 2025), targeting mass-produced, repetitive uploads. A templated AI-voiced explainer channel should make each Short substantively distinct: different mechanism, original visuals, its own script. Verify on YouTube Help before relying on this.

---

## 9. Recommended script & edit spec (opinionated)

| Parameter | Spec |
|---|---|
| **Target length** | **32 s** (range 25–40 s). Go to 45–55 s only if the mechanism needs >5 steps. No >60 s until a run of 10+ Shorts averages ≥75% viewed-vs-swiped |
| **Word count** | **85–105 words** for a 32 s Short (≈ 160–190 wpm after trimming pauses). Hard cap: 115 words at 40 s |
| **Speaking rate** | **~170 wpm** (Zack D. ≈168). Speed up to ~185 in list-like step runs. Never below 150 |
| **Sentence rules** | ≤12 words per sentence (hook ≤10). Second person + present tense. One technical term per sentence, max. ~6th-grade vocabulary. No filler openers ("So,", "Hey guys", "In this video") |
| **Hook (0–2.0 s)** | Frame 0 = the mechanism already moving, hero framing, plus a 2–5-word on-screen text hook. The first spoken line is a "You're wrong" hook (owner, 2026-12-09): it names what the viewer assumes about the object and says it is not so ("Your kettle has no idea your water is boiling."). The answer to *what* is visible by 2 s. The *why* is withheld |
| **Structure** | Hook (0–2 s) → reveal/set-up (2–5 s) → 3–5 mechanism steps, one idea each (5–27 s) → payoff/twist "that's why…" (27–31 s) → loop seam (last 0.5–1 s) |
| **Beat frequency** | New visual event every **1.5–2.5 s** (cut, camera move, cross-section reveal, part highlight, zoom). No static frame >2.5 s. Each narrated step gets its own visual change, synced to the noun |
| **Ending / loop rule** | End on the payoff line. No spoken CTA, no outro, no fade. The last frame matches the first frame's composition, and where possible the last sentence leads grammatically into the first. Subscribe prompts go in a pinned comment |
| **Captions** | Burned-in. **2–4 words per chunk, ≤2 lines**, with the current word highlighted (karaoke). Bold sans, cap height ~70–80 px, white with 6–8 px black stroke, accent colour for the highlighted word. Technical terms in the accent colour |
| **Safe zones (1080×1920)** | Everything critical inside **x 48–888, y 288–1248**. Caption block centred at **x ≈ 468, baseline band y ≈ 1080–1240**. Max caption width 800 px. Hook text card in **y 300–520**. Nothing important in the right 192 px or the bottom 672 px |
| **Title** | ≤40 characters, plain and searchable: "How a [Object] Works" / "Why [Object] Doesn't [Fail]" / "What's Inside a [Object]". 0–1 emoji. No clickbait the video doesn't pay off |
| **Description** | Line 1: one sentence stating the principle (searchable keywords). Line 2: "Source: [reference]". Line 3: 1–3 hashtags (e.g. `#engineering #howitworks #[object]`) |
| **Cadence (new channel)** | 3–5 Shorts/week, consistently, for at least the first 10–20 uploads before judging. Expect ~1–2k views per early Short (vidIQ median) and judge on viewed-vs-swiped/APV, not public views |
| **KPIs to steer by** | Viewed vs swiped ≥70% (good), ≥80% (strong). APV ≥85% at ~30 s, with >100% the stretch goal. Engaged views, not public views. Inspect each retention curve for the 0–3 s cliff and the end cliff |
| **Accuracy** | Every script carries a source note. No unsourced superlatives. Correct publicly if wrong |

---

## Sources

**Official YouTube**
- YouTube Blog: On YouTube's recommendation system (valued watch time, surveys) — https://blog.youtube/inside-youtube/on-youtubes-recommendation-system/
- YouTube Blog: Engaged views explained (Aug 2026 first-frame change) — https://blog.youtube/inside-youtube/engaged-views-youtube-explained/
- YouTube Blog: Rene's Top Five, 4 Apr 2024 (early Shorts views ≈ impressions) — https://blog.youtube/creator-and-artist-stories/renes-top-five-march-4-2024/
- YouTube Blog: Shorts deep dive with Todd Sherman and Jenny Hoyos — https://blog.youtube/creator-and-artist-stories/youtube-shorts-deep-dive/
- YouTube Blog: Five tips to master Shorts (Jordan Howlett, Todd Sherman) — https://blog.youtube/creator-and-artist-stories/five-tips-to-master-shorts/
- YouTube Blog: Creator Insider with Paddy Galloway (video A/B testing, Nov 2026) — https://blog.youtube/creator-and-artist-stories/creator-insider-paddy-galloway-youtube-ab-testing-ask-studio/
- YouTube Help: Understand three-minute Shorts — https://support.google.com/youtube/answer/15424877
- YouTube Help: Content performance (Shown in feed, Viewed vs swiped away, How viewers engaged) — https://support.google.com/youtube/answer/12220281
- YouTube Help: How YouTube recommendations work — https://support.google.com/youtube/answer/16089387

**Press coverage of official changes**
- TechCrunch: YouTube changing how Shorts views are counted (Mar 2025) — https://techcrunch.com/2025/03/26/youtube-is-changing-how-youtube-shorts-views-are-counted
- Search Engine Journal: Shorts view counts, no change to monetization — https://www.searchenginejournal.com/youtube-changes-shorts-view-counts-no-change-to-monetization/543005/
- Digiday: Shorts view count update — https://digiday.com/media/youtube-shorts-view-count-update-wins-over-brands-but
- TechCrunch: YouTube demystifies the Shorts algorithm (Sherman, 2023) — https://techcrunch.com/2023/08/25/youtube-demystifies-the-shorts-algorithm-views-and-answers-other-creator-questions/
- MediaPost: Shorts product lead insights — https://www.mediapost.com/publications/article/388588/youtube-shorts-product-lead-offers-insights-for-cr.html
- PPC Land: Shorts product lead on strategy and metrics — https://ppc.land/youtube-shorts-product-lead-discusses-strategy-and-metrics/
- PPC Land: Video tests give seven days to pick a cut — https://ppc.land/youtubes-video-tests-will-give-creators-seven-days-to-pick-a-winning-cut/
- 9to5Google: Shorts up to 3 minutes — https://9to5google.com/2024/10/03/youtube-shorts-3-minutes/

**Studies and datasets**
- Paddy Galloway, 3.3B-view Shorts study (Apr 2023), VVSA tweet — https://x.com/PaddyG96/status/1646898368495382528 ; AVD tweet — https://x.com/PaddyG96/status/1646898363466481664 ; thread — https://x.com/PaddyG96/status/1646898356419981315
- vidIQ: First 10 videos study — https://vidiq.com/research/youtube-first-10-videos-study/
- Metricool 2026 YouTube Study — https://metricool.com/press-release-youtube-study-2026/
- Buffer: State of social media engagement 2026 — https://buffer.com/resources/state-of-social-media-engagement-2026/
- quso.ai: Shorts length research — https://quso.ai/research/youtube-shorts-length
- Mark Studios: Shorts length study — https://www.markstudios.com/research/youtube-shorts-length-study ; https://www.markstudios.com/blog/how-long-should-a-youtube-video-be
- Adobe Express: Shorts length study — https://www.adobe.com/express/learn/blog/youtube-shorts-length-study
- OpusClip research: going viral on Shorts (hook types, captions) — https://www.opus.pro/research/how-to-go-viral-youtube-shorts
- TunePocket: 10k Shorts titles — https://www.tunepocket.com/youtube-shorts-video-titles/
- OverseerOS: Shorts title length — https://www.overseeros.com/blog/best-youtube-shorts-title-length
- JAAFR paper on hook types — https://rjwave.org/jaafr/papers/JAAFR2604815.pdf
- ReelPantry: Zack D. Films-style channels measured (wpm) — https://www.reelpantry.com/guides/how-to-make-animated-explainer-videos-like-zack-d-films

**Niche examples**
- Zack D. Films Wiki: How A Vending Machine Works — https://zackdfilms.fandom.com/wiki/How_A_Vending_Machine_Works_%F0%9F%A4%94
- Zack D. Films Wiki: How A Flamethrower Works — https://zackdfilms.fandom.com/wiki/How_A_Flamethrower_Works_%F0%9F%A4%94 ; YouTube: https://www.youtube.com/shorts/RsMj3mVq2nc
- Zack D. Films Wiki: How Stitches Work — https://zackdfilms.fandom.com/wiki/How_Stitches_Work_%F0%9F%98%AF
- Zack D. Films Wiki: Slicing A Bullet In Half? — https://zackdfilms.fandom.com/wiki/Slicing_A_Bullet_In_Half?_%F0%9F%94%AB_%28yikes%29=
- Zack D. Films Wiki: List of mistakes — https://zackdfilms.fandom.com/wiki/List_of_Zack_D._Films_mistakes
- OutlierKit: Jared Owen channel analysis — https://outlierkit.com/channel/jaredowen

**Practitioner interviews**
- Creator Science podcast: Jenny Hoyos — https://creatorscience.com/podcast/jenny-hoyos/
- Jay Clouse LinkedIn summary of the Hoyos interview — https://www.linkedin.com/posts/jayclouse_i-interviewed-jenny-hoyos-and-learned-a-ton-activity-7117486580600119296-QIS9

**Benchmarks and safe zones (vendor/blog, low weight)**
- ContentMatch: viewed vs swiped ratio — https://contentmatch.io/youtube-shorts-algorithm-viewed-vs-swiped-ratio-2026/
- prepublish.ai: Stayed to watch vs swiped away — https://prepublish.ai/blog/viewed-vs-swiped-away-youtube-shorts
- 1of10: Shorts analytics — https://1of10.com/blog/youtube-shorts-analytics/
- OpusClip: ideal length and format — https://www.opus.pro/blog/ideal-youtube-shorts-length-format-retention
- Zeely: YouTube safe zones — https://zeely.ai/blog/youtube-safe-zones/
- Homingo: Shorts safe zone 1080×1920 — https://learn.homingo.co.in/guides/youtube-shorts-safe-zone-1080x1920
- QuickReel: do captions boost retention (Verizon/Publicis 2019 survey cited) — https://quickreel.io/blog/captions-boost-retention
