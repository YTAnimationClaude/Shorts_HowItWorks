# Learner log (job `learn`, every 2 days since 2026-12-18; it keeps the name of the `optimize` job it replaced)

Newest section last. Each run: the owner's points and where they became rules, the top and bottom videos,
what was found and how sure, every change and its file, and what the next run should check.

## 2026-12-18 — first learner run

**Data.** 41 videos at least a day old (58 on the channel, 17 still scheduled), public counts only (views,
likes, comments; no retention, swipe-away, impressions or click-through: those need the YouTube Analytics
scope, which the owner would add when reconnecting the channel). Today the hub could not run (see "Agents"),
so the numbers are the newest of 91 earlier uploads runs (2026-12-17 18:39 UTC), read from the hub's run
logs with the new `ideas/metrics_history.py`; snapshot `research/metrics/2026-12-18.tsv` (with views at
24 h and 72 h after release).

**Shape of a video's life.** A Short gets almost all its views in its first 24 hours and then flattens
(typical: 1,000–1,500 by 24 h, +5–15 % after). So views per day since release overrates young videos;
compare at 24 h or by total once a video is 2+ days old.

**Top** (total views): Why escalators have teeth 23,777 (18× the median; 15,346 at 24 h) · Why you have
to push to open this cap 5,157 · Your remote's buttons aren't switches 2,906 · Why drilling a safe can
backfire 2,771 · Why extinguishers fail upside down 2,493 · That little pin by your door latch 2,468 ·
Why these pliers grip with no hands 2,281.
**Bottom:** Why you must pull the oxygen mask 7 (public, 8 days: YouTube gave it no reach; it names
"sodium chlorate") · Your fridge doesn't make cold 647 · Why fire exits have a bar 931 (1 day) · Why plane
windows have a tiny hole 960 · Shake your phone 989 · Why a padlock locks without its key 1,075.
Median of the 41: about 1,350. Likes run 0.4–2.8 per 100 views and do not track views.

**Findings** (medians, 41 videos; confidence in brackets):
- Topic area: tools/locks/safety 2,040 (n=10) and electronics 1,860 (n=5) beat home 1,434 (n=11), city
  1,277 (n=8, plus the one breakout) and transport 1,174 (n=6, none above 1,300; plus the 7-view oxygen
  mask). The winners are hidden safety tricks in things people touch or walk past daily that act by
  themselves. (medium)
- Hooks: the 29 hooks built on a bare negation ("isn't", "doesn't", "no", "never") 1,295; the 12 without
  one 1,714. The two breakouts point at a visible thing and give it a secret job ("That metal comb at the
  top of the escalator is watching your shoes."; "Your medicine cap isn't broken. It's spinning on
  purpose."). (medium-low: a confound is topic)
- Hook eras by release date: before the "You're wrong" rule (to 12-08) 1,324 (n=11); "You're wrong"
  (12-09 to 12-15) 1,390 (n=26); "Aggressive hooks" (12-16 on) 1,128 (n=4, only 1–2 days old). Neither
  change measurably raised the median yet; too early to judge the aggressive one. (low)
- Hook length: 13+ words 1,628 (n=9), 10–12 1,295 (n=23), ≤9 1,296 (n=9). The 4–9 word rule of 12-16 is
  not supported by the numbers. (low)
- Length: 31–33 s about 1,800 (n=18), 34–36 s about 1,270 (n=15). (medium-low)
- Posting slot: 06:00 2,100 (n=4) and 08:00 1,990 (n=3) above 02:00 1,288 (n=11), 10:00, 14:00 and 20:00
  (~1,100–1,300). Too few videos per slot to move the slots; recheck. (low)
- Weekday, "Why …" titles vs statements, "Your/You" in the title: no difference.

**Owner's points since the start:** no notes, stars or drops on the board; the points of 12-09 (hook
style, Tyler, his pace), 12-16 (aggressive hooks) and 12-17 (round, learner, full power) were already
written as rules by their chat sessions (`ideas/FEEDBACK_LOG.md`). The owner's "much more aggressive"
stands; this run sharpens how, it does not soften it.

**Changes** (each marked "learn, 2026-12-18" where it lives):
1. Hooks: "Point at it, then give it a secret job"; a bare negation is not enough on its own; 4–12 words
   (was 4–9). `docs/SCRIPT_GUIDE.md` ("Aggressive hooks", "Strong hook, easy explanation"), `CLAUDE.md`.
2. Length target 30–33 s, 95–104 words (QA limits unchanged). `docs/SCRIPT_GUIDE.md`, `CLAUDE.md` table.
3. Topic mix: tools/locks/safety and electronics first, transport last (at most 6 in 50 per refill); no
   chemical, oxidiser or explosive names in narration or captions. `docs/BRAND.md` ("Topic mix from the
   numbers"), `ideas/AUTOMATION.md` (refill steps 2 and 4).
4. Board: the 43 waiting ideas re-ranked 1–43 by that mix (transport now 29 and 31–43), with the top 11
   hooks rewritten to the new style (e.g. door closer "That box above heavy doors is guarding your
   fingers.", trackpad "Your MacBook's trackpad is faking every single click."). A refill was running at
   the same time; its new ideas carry their own ranks 1–50 and interleave with these.
5. Agents: `ideas/metrics_history.py` (new: every earlier uploads run's numbers, views at 24 h and 72 h);
   `ideas/youtube_uploads.sh` now prints GitHub's reason when a run fails and flags a billing block as
   `OWNER ACTION`; the round starts no builds and reports that first; learn step 2 runs the history first.

**Agents' record.** Since 2026-12-17 20:27 UTC every run of the publishing hub has been refused by GitHub:
"The job was not started because recent account payments have failed or your spending limit needs to be
increased" (Billing & plans). Nothing can upload or be read until the owner fixes it; the videos already
on YouTube (scheduled to 2026-12-20 14:00 Berlin) are unaffected. The round of 12-18 started no builds
because the uploads list failed twice (correct). Every custom thumbnail since the start was refused
(channel not phone-verified): YouTube picks the frame. No failed or restarted builds in the last 3 days
except power-line damper (2 restarts, 12-11).

**Next run should check:** whether the billing block is gone (if not, nothing new was published); views at
24 h of the first videos built with "point at it, secret job" hooks against the 1,300 median; whether
transport stays last; the 06:00/08:00 slot lead with more videos; whether the oxygen-mask video ever got
reach (if one more video with a chemical name stalls, make the rule firm).

## 2026-12-20 — second learner run

**Data.** 64 videos on the channel (51 at least a day old, 6 still scheduled), public counts only (views,
likes, comments; still no retention, swipe-away, impressions or click-through: those need the YouTube
Analytics scope, which the owner would add when reconnecting the channel). The hub runs again (GitHub billing
fixed; uploads on 2026-12-19 and the round of 12-20 worked). Snapshot `research/metrics/2026-12-20.tsv` from 107
uploads runs (newest 2026-12-20 04:14 UTC). Median of the 51: about 1,330 (1,350 on 12-18).

**Top** (total views; 24 h where known): Why escalators have teeth 23,793 (15,346) · Why you have to push to
open this cap 5,162 · **Why revolving doors are never open 3,356 (2,265; new, 12-17)** · Your remote's buttons
aren't switches 2,910 · Why drilling a safe can backfire 2,773 · Why extinguishers fail upside down 2,497 ·
That little pin by your door latch 2,479 · Why these pliers grip with no hands 2,281.
**Bottom:** Why you must pull the oxygen mask 7 · **Your shelf screw never touches the wall 82 (1.4 days, 0
likes: no reach, new)** · **Why the dial goes right, left, right 477 (403 at 24 h, new)** · Your fridge doesn't
make cold 647 · Shake your phone 989 · Why plane windows have a tiny hole 997.

**Findings** (medians; confidence in brackets):
- **Length, now firm** (medium): YouTube length ≤31 s 1,476 (n=15), 32–33 s 1,397 (n=17), 34–36 s 1,289 (n=19);
  9 of the 10 videos above 2,000 views ran ≤33 s. YouTube rounds up (a 32.0 s file shows as 33 s). **The 30–33 s
  aim of 12-18 was not reachable:** Tyler runs at 182–187 wpm, so 95–104 words make 32–35 s, and 7 of the 13
  videos built 12-17/12-19 ran 34–36 s (the trackpad worker re-spaced its gaps and still got 36 s).
- **Topic** (medium-low): electronics 1,864 (n=5) best; safety and tools fell to 1,435 (n=15) after two lock
  flops (dial 477, wall plug 82); home 1,418 (n=10); city 1,320 (n=10, both big hits); transport 1,178 (n=11).
  Locks win only with a thief or danger (safe 2,773, deadlatch 2,479) and flop as a code/key explainer
  (padlock 1,076, dial 477).
- **Hooks** (medium-low): negation hooks 1,306 (n=40) against 1,628 (n=11) without, as on 12-18. The new
  hit (revolving door) is a paradox the viewer can feel ("never open, even while you walk through"), like the
  pliers; the flops are claims about invisible insides (fridge, dial, toaster, padlock). Opening with
  "That …" by itself proves nothing (n=5, 1,250). All six 12-19 builds opened "That/Those … is/are …": a
  template risk for the next run to watch.
- **Eras** (low): before "You're wrong" 1,324 (n=11), "You're wrong" 1,341 (n=27), "Aggressive" (12-16 on)
  1,317 (n=13). No era moved the median; the hits are topic plus hook together. The 12-18 rules ("point at it,
  secret job", 30–33 s, topic order) reach YouTube only from 2026-12-20 20:00 (the six 024 videos): not
  measurable yet.
- **Slots and weekdays** (low): no effect outside the breakouts (02:00 1,324 n=14; 08:00 1,331 n=5; 14:00
  1,317 n=5; 20:00 1,411 n=5; the old 06:00 2,103 n=4). Slots unchanged.
- **No-reach videos** (low): the second video with almost no distribution (wall plug, 82 views, 0 likes) names
  no chemical, so the 12-18 chemical-name theory does not explain it; cause unknown (possibly YouTube's
  classifier). Recheck its views; if a third one appears, compare their first frames and texts.

**Owner's points since 2026-12-18:** none on the board (no notes, stars or drops). In chat: "move the learner
to every 2 days not 3" (12-18), already written as a rule by that session. A chat session also fixed the hub
(12-19, `publish/publish.py`: merge a clashing `published.json`); not the learner's to touch.

**Changes** (each marked "learn, 2026-12-20" where it lives):
1. Length: aim 90–98 words with `"gap": 0.2` for a 29.5–32.5 s file; allowed 88–110 words, 28–36 s; check the
   length on the free voice and cut before the paid take; a long paid take is tightened by its gaps, never
   re-narrated. `docs/SCRIPT_GUIDE.md` (top, shape table), `CLAUDE.md` (table, Tyler, non-negotiables),
   `docs/BRAND.md`, `docs/RUNBOOK.md`, `ideas/AUTOMATION.md` (build step 3, step 5). Code:
   `pipeline/narrate.py` prints a `LENGTH` warning above 32.5 s (print only; nothing else changed).
2. Hooks: "Or a paradox the viewer can feel"; never a claim about an invisible inside; vary the opening (not
   "That …" after a video that opened so). `docs/SCRIPT_GUIDE.md`, `CLAUDE.md`.
3. Topic mix: electronics first; locks only with a thief or danger; transport last. `docs/BRAND.md`,
   `ideas/AUTOMATION.md` (refill steps 2 and 4: one ranking, new ideas after the waiting ones).
4. Board: the 83 waiting ideas re-ranked into **one** list 1–79 (the two refills had each ranked 1–50, so the
   automatic keep met ties): electronics and everyday protective tricks first (bank card, safe hinges, earbuds,
   fire door, keyboard, shop tag, claw machine, …), transport 63–79. Hooks rewritten for analog-stick drift,
   laptop heat pipe, SIM tray and headphones (bare negations or invisible insides). **Dropped 4** transport
   ideas about hidden car internals (fuel gauge, gearbox collar, clutch spring, disc-brake seal), which also
   settles the refill's note that transport was over its cap.

**Agents' record.** The round of 12-20 worked as written (8 of 8 slots filled, 4 auto-keeps, 7 sessions
archived). No failed or restarted builds since 12-18. Six builds on 12-19 all named their folder `024-…`
(allowed; numbers are labels). The refill of 12-18 ranked its ideas 1–50 beside the older 1–50 (fixed in
refill step 4). `meta/learn.last_summary` still showed the billing alarm after it was fixed (replaced now).
Custom thumbnails are still refused (channel not phone-verified).

**Next run should check:** the 24 h views of the six 024 videos (first built under the 12-18 hook and topic
rules, all "That/Those …" hooks) against the ~1,330 median; whether builds now land at ≤33 s on YouTube;
electronics vs the rest with more videos; whether the wall-plug video ever got reach; template fatigue in hooks.
