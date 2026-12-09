# 04: Topic Selection, Positioning and Naming for a "How Things Work" Shorts Channel

*Research date: 2026-12-03. Prepared for a new channel of code-rendered (3D/2D) narrated Shorts, 30–50 s.*

---

## 0. Method, and how far to trust the numbers

**Verified data (primary):** I scraped YouTube's public search results on 2026-12-03 for 80 topic queries. Each query ran twice: once unfiltered and once with the Shorts filter. View counts are the rounded figures YouTube shows (for example "16M views"). I resolved channel names through YouTube's oEmbed endpoint and took channel subscriber and video counts from the public channel pages. I checked name availability by testing whether `youtube.com/@<handle>` resolves (HTTP 200 means taken, 404 means free) and by running a YouTube channel search for each name.

**Verified data (secondary):** I fetched mechanism facts from Wikipedia articles (Pin tumbler lock, Fire sprinkler, Wheelset, Freewheel, Flush toilet, Microwave oven, Seat belt, Retractable pen, Ballpoint pen, Linus Yale Jr.). The web-search summaries I used covered Snopes and BIC on the pen-cap hole, the Kapwing "AI Slop Report", and YouTube's July 2025 "inauthentic content" policy.

**Not available, so not claimed:**
- Reddit (r/explainlikeimfive, r/mechanical_gifs) returned HTTP 403 from the session proxy.
- Google Trends was not reachable.
- Scraping YouTube comments was blocked by the permission system.
- The web-search budget ran out partway through.
- Patent sites (patents.google.com) and most non-Wikipedia sites could not be fetched.

As a result, "search interest" below means YouTube search-result evidence, not Trends data. Any claims about what commenters ask for are **inference**, labelled as such. No trademark-database search was possible; the name checks cover YouTube only.

**Saturation scale used in the table** (based on the top ~25–48 Shorts YouTube returned per query):
- **Low:** no Short of 1M+ views.
- **Med:** 1–3 Shorts of 1M+.
- **High:** 4 or more Shorts of 1M+, or a Zack D. Films video of 10M+ on the exact topic.

**Animatability:** 1–5, where 5 means it can be built entirely from code primitives (cylinders, boxes, springs, gears, lathe and extrusion profiles) with a clear moving payoff.

Context on the incumbents (channel pages, 2026-12-03): Zack D. Films has **29.9M subscribers and 4.3K videos**. Jared Owen has 4.45M, Branch Education 2.78M, Animagraffs 1.94M, Know Art 910K and Engineezy 1.39M. Zack D. is still dominant: his "How Microwaves Work" reached **3.1M views within 4 days**.

---

## 1. Topic demand table (66 topics)

The best Short and best long-form figures are views shown in YouTube search on 2026-12-03. ⚠ marks a myth-bust or oversimplification opportunity (details in §1b).

| # | Topic | Best Short (views, channel) | Best long-form (views, channel) | Anim. | Shorts saturation |
|---|---|---|---|---|---|
| 1 | Pin-tumbler lock / key ⚠ | 16M, Zack D. Films "How A Keys Unlocks" (bump-key Short 34M, Covert Instruments) | 29M lock-pick hack (Billshowto) | 5 | High |
| 2 | Combination padlock | 8.1M Zack D.; 8M Unsecure Steve; 1.5M Lock Noob | 12.5M LockPickingLawyer | 4 | High |
| 3 | Padlock shackle mechanism | 5M Simple Idea; 1.4M Scienceverse | — | 5 | Med |
| 4 | Toilet flush / siphon ⚠ | 3.6M Got2Learn | 977K Canny; 697K Got2Learn; 629K fill valve (Hacks by Dad) | 3 (water) | Med |
| 5 | Retractable click pen ⚠ | 758K Engineezy; 32K Jared Owen Shorts | 1.57M engineerguy; 908K Jared Owen | 5 | **Low** |
| 6 | Hole in pen cap ⚠ | 14M Zack D. | — | 4 | Med (one dominant) |
| 7 | Zipper | 4.4M Veritasium; 131K The Quick Compass | 9.97M Veritasium | 4 | Med |
| 8 | Car differential | 12M Zack D.; 10M Jimmy The Mower; 5.3M Car Fix; 3.5M curv lab | 25.2M Sabin Civil Eng.; 22.3M 1937 Chevrolet film | 5 | Very high |
| 9 | Manual gearbox ⚠ | 26M Amazingproduction; 7.8M Car Fix; 6.2M Inside Machines-TK | — | 4 | High |
| 10 | 4-stroke car engine | 37M RevZone; 17M Zack D. "How a car starts" | 19.8M Animagraffs; 12.5M SmarterEveryDay | 4 | Very high |
| 11 | Jet engine | 7.3M Warped Lab; 3.4M Veritasium | 41.7M Sabin; 19.5M Animagraffs | 4 | High |
| 12 | Refrigerator cycle ⚠ | 370K Innovationstudy4u (a 25M "How a refrigerator works" is from Capybluh, a comedy channel) | 5.3M Sabin | 3 | Med |
| 13 | Air conditioner ⚠ | 16M Zack D.; 1.3M ezz editz; 1.2M Consulab | 8.3M Sabin | 3 | High |
| 14 | Microwave oven ⚠ | 3.1M Zack D. (4 days old); 2.4M Curism | — | 3 | High |
| 15 | Noise-cancelling headphones ⚠ | 9M Know Art; 7.4M Zack D.; 3.4M Smart Nonsense; 2.7M Odd Tilt | — | 3 (2D waves) | High |
| 16 | Touchscreen ⚠ | 14M Zack D.; 1.5M Kurzgesagt | 4.1M Branch Education; 1.76M TED-Ed "sausage" | 3 | High |
| 17 | Fire sprinkler bulb ⚠ | 5.1M Zack D.; 1M ModernMilt | 7.36M Slow Mo Guys | 5 | Med |
| 18 | Aerosol can | 59K (spray bottle) | 9.3M refill how-to | 4 | Low (low demand) |
| 19 | Seatbelt locking retractor ⚠ | 14M Adnaan Al-Taher; 11M Zack D. | 7.66M Sabin; 1.06M Real Engineering | 4 | High |
| 20 | Lighter (flint / piezo) ⚠ | 363M & 107M UrDay (real macro footage); 18M kya; 9.2M G 3D Visual | 5.4M Steve Mould (piezo) | 4 | High |
| 21 | Mechanical watch escapement | 4.6M DailyWatch Talks; 3.8M Prof. Kiran Puri | 6.3M Animagraffs | 4 | High |
| 22 | Quartz watch | 7.2M Zack D.; 545K engineerguy | — | 3 | Med |
| 23 | Bicycle freewheel / hub ⚠ | 26M Mech Marvels; 20M kya; 6.2M Cad Mechanisms | 4.9M RJ The Bike Guy | 5 | High (no Zack D.) |
| 24 | Escalator (comb teeth) | 5.3M Zack D.; 716K Elevator Clips | 20M Jared Owen; 17.1M Veritasium "teeth" | 4 | Med |
| 25 | Elevator safety brake ⚠ | 2.2M Quirk Vision; 140K ExplainedInSeconds | 7.96M Jared Owen (elevator) | 5 | Low–Med |
| 26 | Smoke detector ⚠ | 1M Chemteacherphil (radioactive) | 3.13M Technology Connections; 1.2M Branch | 3 | Low |
| 27 | Thermostat (car wax-pellet) | 1.3M Panda Bewok; 1.1M MotorCarNut | — | 4 | Med |
| 28 | Coin validator / vending | 30M & 26M Zack D.; 17M Trial & Eureka "washers" | 20M Science Channel | 4 | High |
| 29 | Stapler (and anvil) | 1.4M "How does it work? \| Inside Everyday Things"; 956K Know Art "staples bend outwards" | 1.2M reassembly | 5 | Low–Med |
| 30 | Tape-measure sliding hook | 2.3M Father Son DIY Garage | — | 5 | Low–Med |
| 31 | Pez dispenser | 26M / 11M "hack" Shorts (not mechanism) | 1.9M BabbleTop | 5 | Low (as explainer) |
| 32 | Rubik's cube core | 52M Tingman (trick); 48K ExplainedInSeconds | 2.8M Jared Owen 2x2 | 5 | Low (as mechanism) |
| 33 | Lava lamp | 958K JaDropping Science | 4.3M Tom Scott (Cloudflare) | 3 | Med |
| 34 | Pressure cooker | 2.1M Dynamic Yog (Hindi); 241K Terra Physica | 2.2M MocomiKids | 4 | Med |
| 35 | Espresso machine | 214K LuminCAD | — | 3 | Low |
| 36 | Nail gun | 4M Zack D.; 40M product demo | — | 4 | Med |
| 37 | Hydraulic jack (Pascal) | 720K KHS; 604K HACKIN'IT; 367K Deconstructed | 4.0M AJ Restorations | 5 | Low |
| 38 | Toaster ⚠ | 43M MLK Man (3 weeks); 8.8M Zach King; 3.5M Zack D. | 10.2M Tom Scott "dial numbers"; 3.4M Technology Connections | 4 | High |
| 39 | MRI ⚠ | 29M Mark Rober; 22M Radiology School | 12.9M LifeAda; 4.1M Real Engineering | 2 | High |
| 40 | Hotel key-card lock | 21M Zack D. (credit-card door trick) | 234K | 3 | Med |
| 41 | Soda-can stay-tab | **40K** SeeThroughWorks (top result) | **19.5M** engineerguy "Ingenious design of the aluminum can" | 5 | **Low (gap)** |
| 42 | Revolving door | 175K | 103K | 4 | Low (low demand) |
| 43 | Sewing-machine lockstitch ⚠ | **536M** Smart Design; 15M KnowFrame | 15.8M Veritasium | 3 (thread) | High |
| 44 | Hole in airplane window ⚠ | 27M Zack D.; 761K Captain Steeeve | 582K Captain Joe | 4 | High |
| 45 | Tiny jeans pocket | 48M Zack D.; 2.7M FactoHolic | 2.06M Simple Things | 3 | High |
| 46 | Fuel-gauge arrow | ≈3K max (all results) | — | 2 | Low (no proven demand) |
| 47 | Padlock bottom hole | 89K Curious Insights | 87K History of Simple Things | 4 | Low |
| 48 | Ratchet wrench | 4.4M Simple Idea; 326K | — | 5 | Low–Med |
| 49 | Can opener ⚠ | 6.1M CrazyRussianHacker; 1.7M Oak Light | 3.0M Technology Connections | 5 | Med |
| 50 | Mouse trap | 15M & 15M Zack D. | 26.5M Mark Rober (car) | 5 | High |
| 51 | Hard drive | 10M mryeester | 16.2M Slow Mo Guys | 4 | Med |
| 52 | Typewriter / Selectric ball | 18M Zack D. | — | 4 | High |
| 53 | Train wheels (conical) ⚠ | **68M** 3D Printer Academy; 51M Tech WarmUp; 12M Zack D.; 4.7M Know Art | 32M Sabin | 5 | High |
| 54 | Self-climbing tower crane | 1.1M Mafier; 923K The World Decoded (13 days) | 7.7M Art of Engineering | 5 | Med |
| 55 | Canal lock / Panama | 7.2M timelapse; 3.5M Zack D. | 13.1M Sabin; 2.0M Practical Engineering | 4 | Med |
| 56 | Geneva drive | **61M** CAD to Reality; 12M Mech Motion 3D | — | 5 | Med |
| 57 | Wind turbine | 41M KSSE | 5.0M Real Engineering | 4 | High |
| 58 | Washing machine | 18M Steve Mould | — | 3 | High |
| 59 | Airbag | 12M Zack D. | — | 3 | Med |
| 60 | Doorbell (chime) | 6.3M PRANIMATES | — | 5 | Med |
| 61 | Pencil sharpener / mech. pencil | 14M Zack D.; 4.9M bungu | — | 5 | High |
| 62 | Disc brakes | 8M SEE SEE; 5.4M BikeFitness | 4.0M Sabin | 5 | High |
| 63 | Umbrella (linkage) | 771K Mech Mechanism | — | 5 | Low |
| 64 | Gumball machine | 1.8M Sean Andrew | 4.2M Jared Owen | 5 | Med |
| 65 | Key-copy machine | 45M Lock Noob; 13M Tool_Tips | — | 5 | High |
| 66 | Gear pump | 2.5M Wings of Machines | — | 5 | Med |

**What the table shows:**
1. Demand is near-universal for mechanical everyday objects. The constraint is saturation and framing, not demand.
2. Zack D. Films sits at the top of roughly a third of these queries. Topics without a Zack D. entry are freewheel, click pen, soda tab, tape measure, ratchet, hydraulic jack, umbrella, stapler and Geneva drive.
3. The clearest gaps between proven demand and Shorts saturation are:
   - Soda-can tab: 19.5M long-form, but no Short above 40K.
   - Click pen: 1.57M and 908K long-form, with only one Short above 100K.
   - Tape-measure hook, stapler anvil, hydraulic jack, ratchet, elevator brake.

### 1b. Myth-bust opportunities (⚠)

| Topic | Common claim | Accurate version | Source |
|---|---|---|---|
| Pin-tumbler lock | "The key pushes all the pins up to the top." | Pins have no single "up" position. Each key pin is lifted so the **gap between key pin and driver pin** sits exactly at the shear line. | Wikipedia, *Pin tumbler lock* |
| Toilet | "Water pushes the waste down"; "the swirl reverses in the southern hemisphere." | The trapway works as a **siphon** that pulls the bowl empty. The gurgle is air breaking the siphon. Swirl direction comes from the rim-jet angle. Wikipedia calls the Coriolis idea "a common misconception." | Wikipedia, *Flush toilet* |
| Microwave | "Tuned to water's resonant frequency"; "cooks from the inside out." | Wikipedia: "It is a common misconception that microwave ovens heat food at a special resonance of water molecules." 2.45 GHz penetrates only about 1 cm; the interior heats by conduction. | Wikipedia, *Microwave oven* |
| Fire sprinkler | "All the sprinklers go off at once"; "smoke sets them off." | Each head is set off by **heat at its own bulb**. "Contrary to motion picture representation, the entire sprinkler system does not activate at the same time, unless the system is a special deluge type." | Wikipedia, *Fire sprinkler* (citing NFPA 13) |
| Train wheels | "The flanges keep the train on the rails." | Coned treads (about 1:20) on a rigid axle steer the wheelset. Flanges are a backstop, and flange contact is what makes the squeal. | Wikipedia, *Wheelset (rail transport)* |
| Seatbelt | "It locks because you pulled it too fast." | That is only one of two sensors. A **webbing-sensitive** centrifugal clutch reacts to pull-out speed. A **vehicle-sensitive** pendulum or ball reacts to deceleration or rollover, so the belt locks in a crash even if you don't move. | Wikipedia, *Seat belt* |
| Pen-cap hole | Often called a myth. | It is **true**: the hole exists for choking safety (ISO 11540, first issued in 1993). BIC adds that it also helps airflow. Fine to cover, but it is not a myth-bust. | Snopes; BIC FAQ (via search summary) |
| Click pen | "A spring pushes the tip out." | The **button** pushes the cartridge out and a rotating cam latches it. The spring only **retracts** it. Wikipedia describes the cams as "a bistable system." | Wikipedia, *Retractable pen*; engineerguy video |
| Refrigerator / AC | "It makes cold." | It **moves heat** from inside to the coils outside. (Standard thermodynamics; no specific source fetched.) | Textbook |
| Lighter | "Lighters use a piezo crystal." | Flint-wheel lighters (e.g. BIC) do not. Push-button "electronic" lighters use a piezo hammer. | Steve Mould video (5.4M) covers piezo |
| Toaster | "The dial numbers are minutes." | They are not. Tom Scott's 10.2M video covers this. | Tom Scott |
| Manual gearbox | "Gears slide into mesh." | In modern constant-mesh boxes, gears are always meshed. Synchros and dog collars slide. (Standard; not fetched.) | Textbook |
| Touchscreen | "It senses your body's electricity." | It senses a **change in capacitance** (TED-Ed: a sausage works). | TED-Ed / Branch Education |
| MRI | "It uses radiation like X-rays." | It uses no ionising radiation: a strong magnetic field plus radio waves. Mark Rober's 29M Short is about the magnet danger. | Standard (not fetched) |

---

## 2. What makes a how-it-works Short go viral (with evidence)

1. **"I've used this my whole life and never knew."** These are the biggest single-object numbers in the dataset:
   - Jeans pocket: **48M** (Zack D.)
   - Airplane-window hole: **27M**
   - Pen-cap hole: **14M**
   - Tape-measure moving tip: **2.3M**
   - Know Art "Why staples bend outwards sometimes": **956K**

   The object is instantly recognisable, so the first second needs no explanation. Counter-example: "arrow next to the fuel gauge" tops out around **3K** in search, so not every hidden feature has demand. Check each one.
2. **Counter-intuitive mechanism or history ("that can't be right").**
   - Train wheels "design is genius": **68M**; "never slip on curves": **51M**.
   - Trial & Eureka, a channel with only **12 videos and 30.2K subscribers**, has "Why Old Soda Bottles Couldn't Stand Up" (**23M**), "Why Vending Machines Used to Take Washers" (**17M**) and "Why Starting a Car Used to Break Wrists" (**5.6M**).
3. **Pure satisfying motion.**
   - Geneva drive: **61M**
   - Bicycle freewheel: **26M**
   - Sewing-machine lockstitch: **536M**
   - Lighter macro (real footage): **363M**

   These are loopable and need almost no narration.
4. **Danger and stakes.**
   - Mark Rober "Why MRI Machines Are So Dangerous": **29M**
   - Seatbelt Shorts: **14M / 11M**
   - "Life-Saving Lift That Works With Gravity": **2.2M**
5. **Scale.**
   - Wind turbine: **41M**
   - Panama Canal timelapse: **7.2M**
   - Self-climbing crane: **923K** in 13 days from a 3-subscriber channel (an outlier with weak evidence)
6. **A second-person "you invented it" frame.** Odd Tilt (287K subs, 80 videos) titles every Short "How you invented X!" and lands **1–19M** consistently (blinds 19M, treehouse 6.2M, noise-cancelling headphones 2.7M).

**Negative evidence: format alone does not work.** Channels that literally do "hidden mechanism inside everyday objects" with plain titles are flat:
- **SeeThroughWorks:** 135 videos, 2.23K subs, recent Shorts at 269–6.1K views. Example titles: "Rice Cooker: How It Knows the Rice Is Done", "Car Window: Why It Never Tilts".
- **So You Built a…:** 29 videos, about 1K views each.

Searches for every mechanism return dozens of near-identical "How X Works 🤔 #shorts" uploads with 1–3K views, many from channels days or weeks old. This matches Kapwing's finding that **21% of the first 500 Shorts shown to a fresh account were AI slop, and 33% "brainrot"** (Kapwing AI Slop Report, reported via TechSpot and The Decoder).

---

## 3. Positioning: where the gap is

| Angle | Evidence for | Evidence against | Verdict |
|---|---|---|---|
| (a) Hidden mechanism with clean, accurate cutaways | Demand is proven on every topic (§1) | Plain execution floods the niche and fails (SeeThroughWorks, "Inside Everyday Things" at 26–44K on most uploads despite one 1.4M hit) | **Necessary, not sufficient** |
| (b) One mechanism per Short, recurring visual signature | Know Art: 910K subs and 166 videos, one tool detail per Short in a consistent clean style, reaching 71K–3.4M ("crosscut saws can't rip" 3.4M). Odd Tilt shows a fixed format compounds. | A series label alone fails ("So You Built a…") | **Strong**, if each Short has its own hook |
| (c) "The clever trick inside…" ingenuity framing | "Genius" titles over-index: train wheels 68M, "Genius Mechanism Inside Every Car" 3.5M, Trial & Eureka "Genius Way to Stop a Train" 3.2M | Risk of clickbait sameness ("🤯 genius") | **Strong**. Use it as the editorial lens, not as a word in every title |
| (d) Series formats ("Inside the…", numbered) | Fixed second-person or "Why X used to…" formulas work (Odd Tilt, Trial & Eureka) | No evidence that numbered series help on Shorts | **Use a title formula, not numbering** |
| (e) Sources-cited trust angle | Platform tailwind: YouTube's July 15, 2025 "inauthentic content" rename targets "mass-produced or repetitive" content, and the Kapwing data shows the slop problem is visible | No measured view uplift from citing sources on Shorts | **Use it as the backbone** (pinned sources comment, "verified" end-card), not as the hook |

**Recommended positioning: "the clever trick inside everyday things", done right.** The format is (b) plus (c), with (a) as the craft standard and (e) as the moat:
- One object and one "aha" per Short, ideally a myth or a "you've used this forever" fact.
- The 1-second hook shows the familiar object and a false belief, said as a "You're wrong" line (owner's choice, 2026-12-09, for every idea: "Your key doesn't push the pins to the top"; full rule in `02-hooks-structure-retention.md` §3).
- Then comes a **signature transition**: the object splits along a glowing section plane into a clean cutaway. The same move every time becomes the channel's visual brand.
- The payoff is a slow-motion replay of the mechanism with labels.
- Sources go in the pinned comment or description.

Also borrow the history and problem frame ("Why X used to…", "the problem this solved"). It is the most efficient angle found: Trial & Eureka reached 23M with 12 uploads. Tone should stay human: write scripts with personality and use the narrator as a consistent voice, to stay clear of the "inauthentic content" pattern of "template-based" narration.

**What commenters want: inference only, not verified** (comment scraping was blocked). Recurring patterns on large explainer Shorts, based on general platform knowledge, are corrections ("that's not how it works"), complaints about AI voices, and requests for "part 2" or a slower replay. Treat these as hypotheses to check manually on the 20 Shorts linked in the raw data before committing.

---

## 4. Channel naming

**Patterns among successful explainer channels:**
- **Person-name brands:** Jared Owen, Steve Mould, Mark Rober, Zack D. Films. These build trust and are hard to copy.
- **Coined or blended words:** Animagraffs (animation + infographics), Lesics, Kurzgesagt ("in short"), Veritasium.
- **Plain descriptive names:** Branch Education, Real Engineering, Practical Engineering, Technology Connections, engineerguy, Know Art.
- **Successful new Shorts brands:** short, abstract and two-word (Odd Tilt, Trial & Eureka).

**Key finding: the obvious LLM-style names are already squatted by mass-produced channels.** Checked handles that are taken, often by explicit "how it works / explained" channels:
- @Cogwisehtw ("htw" = how things work)
- "Partwise – Explained in 3D"
- "Sliced Open – How Things Work"
- @CutawayExplainedOfficial (2.78K) and @CutawayHowItWorks (1.33K); @cutaway itself is taken (5.26K)
- @Mechanimateshorts (3.37K)
- @Under_the_Lid_Explains
- @Mechsplained, @cogsplain, @Thingsplain, @gearwhy (45 videos)
- @hiddenlever, Gizmology Explained, Mech Anatomy 3D, Object Anatomy (1.08K), Hidden Gears, Unseen Mechanism, Tiny Cutaway, Half Section 3D, @shearline3d
- A Glimpse Inside (217K), @Kinematic (10.8K)

**Avoid all of these.** A distinctive coined name is itself a positioning signal against slop.

**Candidates.** "@ free" means `youtube.com/@handle` returned 404 on 2026-12-03. No trademark database was checked (USPTO/EUIPO not reachable). Run a USPTO TESS/EUIPO search, plus a Google search, before committing.

| # | Name | Handle | Nearest existing channels found | Notes |
|---|---|---|---|---|
| 1 | **Cog & Cutaway** | @cogandcutaway free | none returned | Describes the format; alliterative-ish. **Top pick** |
| 2 | **Glass Gearbox** | @glassgearbox free | GearBox Creative (56.8K, unrelated), Glass Piston (850) | Evokes "see-through machine" |
| 3 | **Unseen Parts** | @unseenparts free | none returned | Plain-English promise |
| 4 | **Ratchet & Pawl** | @ratchetandpawl free | bike-pawl part suppliers (81–368 subs) | A real mechanism pair; memorable |
| 5 | **Pin & Tumbler** | @pinandtumbler free | "Phinn & Tumbler" (6 subs) | Strong if the pilot is the lock |
| 6 | Spring & Cog | @springandcog free | Cog & Curve (7 subs) | |
| 7 | Cam & Spring | @camandspring free | "Star, Cam & Spring" (316) | Slight overlap |
| 8 | Bevel & Bolt | @bevelandbolt free | none relevant | |
| 9 | Detent & Dowel | @detentanddowel free | none returned | Harder for laypeople to read |
| 10 | Machine Slice | @machineslice free | Accu-Slice (meat slicers, 7K) | |
| 11 | The Sprung Bit | @thesprungbit free | none relevant | Playful |
| 12 | Pinion & Pawl | @pinionandpawl free | "Pawl & Pinion" (1 sub) | |
| 13 | Clevis | @clevis free | "Clevis" music (608) | One word; generic hardware term, so higher TM risk |
| 14 | Gubbins | @gubbins free | "Gubbins" (399) | British slang for "the bits inside"; less global |
| 15 | Tickover | @tickover free | Tickover lab (8) | UK idle-engine term |
| 16 | Tick Inside | @tickinside free | Inside The Tick (5) | Could be misread as the insect |
| 17 | Grommet Lab | @grommetlab free | none relevant | |
| 18 | Opened Machines | @openedmachines free | "Machines Opened Up" (34) | Close collision |
| 19 | Keyway | @keyway free | Keyway (1.17K); Keyway is a plastics company brand | TM risk |

Rejected for collisions: Halfcut (Half Cut Garage, 52K), Inside Job (Netflix and film), Slicewise (Jira product), The Hidden Spring (farm channels at 242K), Gear Seconds (vs Second Gear, 89.5K), Partwise (niche collision).

A person-name brand ("<Name> Explains", or a character mascot) is also worth considering. It is the most defensible pattern among the leaders.

---

## 5. Five ranked pilot topics

Criteria: proven demand; buildable from primitives; a 1–2 s visual hook; a satisfying "aha"; a well-documented mechanism.

### #1: Pin-tumbler lock: "Why only YOUR key turns"

- **Demand:** Zack D. "How A Keys Unlocks": 16.5M (watch-page count 16,505,531). Bump-key inside-view Short: 34M (Covert Instruments). Key-copy Short: 45M (Lock Noob).
- **Primitives:** extruded key blade with V-cuts, a cylinder plug inside a housing, 5 pin stacks (cylinders), helical springs. All trivial.
- **Hook:** an X-ray key slides in and the pins dance. **Aha:** the gaps line up on one line.

**Mechanism:**
1. A rotating **plug** sits inside a fixed **housing (shell)**. The thin boundary between them is the **shear line**. "To open the lock, the plug must rotate." (Wikipedia)
2. "Typically five or six" holes are drilled vertically through housing and plug (Wikipedia). Each holds a stack, from the bottom up: **key pin** (varying length, tip rounded or pointed), **driver pin** (uniform), **spring**.
3. With no key, springs push the driver pins down so they **straddle the shear line** and block rotation.
4. Inserting a key raises every stack; pins ride up and down over the cuts (the clicking).
5. With the correct key fully inserted, each cut's depth matches its key-pin length, so every **key-pin/driver-pin gap sits exactly at the shear line**.
6. The plug can now turn. A **cam or tailpiece** at the rear retracts the bolt or latch.
7. With a wrong key, at least one key pin crosses the line (cut too shallow) or a driver pin remains in the plug (cut too deep), so it stays locked.
8. Optional ending: master-keyed locks add a **master wafer** (spacer pin), giving a second shear point for a second key (Wikipedia).

- **Misconceptions:** "pins go to the top"; "the lock reads the key's shape" (only the cut heights at the pin positions matter); "Yale invented it" (it has roots in Egypt around 2000 BC; Stansbury patented a double-acting pin tumbler in 1805; Linus Yale Jr.'s **US 48,475, 27 June 1865** covers "cylinder locks… with tumbler pins which are set by pushing the key in"; Wikipedia *Linus Yale Jr.*).
- **Dimensions:** typical residential 5–6 pins.

  > ⚠ Not verified: pin diameter about 3 mm (0.115 in) and plug diameter about 12–13 mm are commonly cited. Check against a Kwikset KW1 / Schlage SC1 spec sheet before modelling.
- **Safety note:** do not teach picking or bumping steps.

### #2: Fire-sprinkler glass bulb: "Why they don't all go off like in the movies"

- **Demand:** Zack D. 5.1M; ModernMilt 1M; Slow Mo Guys long-form 7.36M.
- **Primitives:** frame (two arms with a yoke), small capsule bulb (lathe), cap disc, deflector (toothed disc), pipe.
- **Hook:** a red bulb shatters in slow motion. **Aha:** only the one head over the fire opens.

**Mechanism:**
1. In a typical (wet-pipe) system, the ceiling pipes already hold pressurised water right up to each head.

   > ⚠ Not verified: the general wet-pipe description is standard per NFPA 13, but Wikipedia did not cover it in the fetched text.
2. Each head's orifice is sealed by a **cap (plug)** held in place by a **glass bulb** wedged between the cap and the frame (Wikipedia: the bulb "presses on a pipe cap which acts as a plug").
3. The bulb is filled with a coloured liquid. The colour encodes the rating per NFPA 13: **orange 57 °C / red 68 °C** (135–170 °F "ordinary"); yellow/green 79–107 °C; blue 121–149 °C; purple 163–191 °C; black 204–246 °C.
4. Hot gases from a fire rise along the ceiling and heat the nearest bulb. "The bulb breaks as a result of the thermal expansion of the liquid inside the bulb."
5. Water pressure blows out the cap. Water strikes the **deflector**, which spreads it into a spray pattern.
6. Each head responds **independently** to its own temperature. Others stay shut unless they get hot too (Wikipedia: not all at once unless it is a deluge system).
7. Speed: 3 mm quick-response bulbs have an RTI of about 33; 5 mm standard bulbs about 65–90. Lower RTI means faster (Wikipedia table).

- **Misconceptions:** smoke, a pulled fire alarm or burnt toast sets them off (it takes heat at the bulb); all heads fire together; the water is dirty or flooding by design.
- **Supporting stat:** Wikipedia says that in properly maintained buildings, over 99% of fires were controlled by sprinklers alone.

### #3: Train wheels: "Trains have no differential, so how do they turn?"

- **Demand:** 68M (3D Printer Academy), 51M (Tech WarmUp), 12M (Zack D.); Sabin long-form 32M. Saturated, but the demand is enormous.
- **Primitives:** two cones on a rod, two rails. The simplest model in this list.
- **Mechanism:**
  1. Wheels are "mounted rigidly on an axle", so both turn at the same rpm.
  2. Treads taper about **1 in 20**; rails are inclined about **1 in 40**.
  3. On a curve, the wheelset drifts outward, so the outer wheel rolls on a larger diameter and the inner on a smaller one.
  4. The outer wheel therefore travels farther per revolution, and the wheelset steers itself.
  5. On straight track the same effect self-centres (too much causes **hunting oscillation**).
  6. Flanges are a backstop. Flange contact causes squeal.

  Source: Wikipedia *Wheelset (rail transport)*.
- **Misconception:** "the flanges steer."

### #4: Bicycle freewheel: "Why your bike clicks when you stop pedalling"

- **Demand:** 26M (Mech Marvels), 20M (kya hub), 6.2M (Cad Mechanisms). No Zack D. entry.
- **Primitives:** ring with internal saw teeth, 2–3 pawls, leaf or wire springs, hub body.
- **Hook:** the sound. **Aha:** the click is the pawls skipping teeth.
- **Mechanism:**
  1. Most bicycle freewheels use "an internally stepped drum with two or more spring-loaded, hardened steel pawls".
  2. Pedalling makes the pawls catch the teeth and drive the wheel.
  3. When coasting, the wheel overruns, the teeth ramp the pawls down, and springs snap them back: the click, whose rate rises with the speed difference.
  4. "Simultaneous engagement of more than two pawls is rarely achieved."
  5. Freewheel means the ratchet is in the sprocket cluster; freehub means it is in the hub.
  6. History: Van Anden, 1869.

  Source: Wikipedia *Freewheel*.
- **Misconception:** "the click is the brakes or the gears."

### #5: Retractable click pen: "One button, two positions: the rotating-cam trick"

- **Demand:** engineerguy long-form 1.57M (Parker Jotter teardown); Jared Owen long-form 908K; Engineezy Short 758K; Jared Owen Shorts 32K. **Lowest Shorts saturation of the five.**
- **Primitives:** tubes, a rotating crown with sawtooth teeth, splined barrel ribs, a spring.
- **Mechanism (simplified):**
  1. The button (plunger) ends in sawtooth teeth.
  2. Below it sits a **rotating cam** with matching angled teeth and side lugs, riding in **longitudinal ribs or channels** inside the barrel.
  3. Pressing pushes the cam below the ribs, and the angled teeth twist it a fraction of a turn.
  4. On release, the spring pushes the cam back up, and its lugs land either **on top of rib notches** (tip locked out) or **down a channel** (tip retracts).
  5. This gives two stable states: Wikipedia calls the cams "a bistable system".
  6. History: the first patent was by John J. Loud, 1888.

  > ⚠ Exact tooth counts and rotation per click are not verified. Model from the engineerguy video, or from a physical teardown, before animating.
- **Misconception:** "a spring pushes the tip out."

**Alternates:**
- **Tape-measure sliding hook (2.3M, Low saturation):** the hook moves by its own thickness, so inside and outside measurements are both true. Trivial geometry, strong "never knew" effect.
- **Soda-can stay-tab:** 19.5M long-form demand against a 40K Short ceiling.
- **Toilet siphon:** strong myth-bust, but the water animation is harder.

---

## 6. Sources

- YouTube search and channel pages, scraped 2026-12-03 (video IDs listed in the scratch data). Key items:
  - Zack D. Films "How A Keys Unlocks" `5aTVou7esaw`
  - "How Fire Sprinklers Actually Work" `5OKnVNMItsM`
  - Mech Marvels "Bicycle Freewheel" `iHVlswR6EQ0`
  - 3D Printer Academy train wheels `fYq5F_jMfxc`
  - engineerguy "How a Retractable Ballpoint Pen Works" `MhVw-MHGv4s`
  - Got2Learn toilet `wS2kHeb53M4`
  - Trial & Eureka `@TrialAndEureka`, Odd Tilt `@OddTilt`, Know Art `@KnowArt`, SeeThroughWorks `@SeeThroughWorks`
- Wikipedia: [Pin tumbler lock](https://en.wikipedia.org/wiki/Pin_tumbler_lock), [Linus Yale Jr.](https://en.wikipedia.org/wiki/Linus_Yale_Jr.), [Fire sprinkler](https://en.wikipedia.org/wiki/Fire_sprinkler), [Wheelset (rail transport)](https://en.wikipedia.org/wiki/Wheelset_(rail_transport)), [Freewheel](https://en.wikipedia.org/wiki/Freewheel), [Flush toilet](https://en.wikipedia.org/wiki/Flush_toilet), [Microwave oven](https://en.wikipedia.org/wiki/Microwave_oven), [Seat belt](https://en.wikipedia.org/wiki/Seat_belt), [Retractable pen](https://en.wikipedia.org/wiki/Retractable_pen), [Ballpoint pen](https://en.wikipedia.org/wiki/Ballpoint_pen)
- Pen-cap hole: [Snopes](https://www.snopes.com/fact-check/holes-pen-caps-prevent-choking/); [Make Tech Easier on ISO 11540](https://maketecheasier.com/bic-cristal-cap-hole-iso-11540/)
- AI slop on Shorts: [Kapwing AI Slop Report](https://www.kapwing.com/blog/ai-slop-report-the-global-rise-of-low-quality-ai-videos/); [TechSpot](https://www.techspot.com/news/110735-over-21-youtube-now-ai-slop-report.html); [The Decoder](https://the-decoder.com/one-in-five-youtube-shorts-shown-to-new-users-is-ai-generated-slop-study-finds/)
- YouTube "inauthentic content" policy: [Search Engine Journal](https://searchenginejournal.com/youtube-targets-mass-produced-content-in-monetization-update/550337/); [ghacks](https://www.ghacks.net/2025/07/15/youtube-wont-allow-inauthentic-videos-to-be-monetized-no-more-ai-trash/)
