# 03 — Visual & Audio Style for a Code-Rendered "How Things Work" Shorts Channel

*Research date: 2026-12-03. Scope: mechanism and how-it-works explainer Shorts, 2025–2026.*

**How to read this report.** Each claim carries a tag:
- **[V]** Verified from a primary or official source, or measured directly in this container.
- **[S]** Secondary source: a third-party tracker, vendor blog or press report. Treat it as an indication, not a proof.
- **[I]** My own inference or practitioner judgement (motion-design and audio-post experience). No source backs it.

**Limits of this research.** The session's network allowlist blocked direct page fetches for most sites (remotion.dev, pixabay.com, polyhaven.com, kenney.nl, ambientcg.com, blendernation.com, services.google.com and others). For those I relied on search-engine extracts of the pages. Hugging Face and GitHub could be fetched directly. The web-search budget ran out near the end, so a few planned checks were not done: caption-preset specifics, The Action Lab's Shorts numbers, and official Shorts length and retention data. These gaps are flagged where they matter.

---

## 1. Executive summary

1. **The leading look is 3D, and the camera never stops moving.** The largest channel in the niche, Zack D. Films (~29.9M subscribers, ~84.4B lifetime views, top Short "How Stitches Work" at ~255M views) **[S]**, uses semi-real stylised 3D with cutaways. So does Professor Of How (~13.5–16M subscribers, ~4.2B views) **[S]**. The long-form engineering channels (Jared Owen, Animagraffs, Branch Education, Lesics) all build in Blender **[S]**. Flat 2D vector work (the Kurzgesagt family) is a strong brand but is not where the Shorts view leaders in this niche sit **[I]**.
2. **AI-generated video is now a liability.** Since 27 May 2026, YouTube automatically puts an on-video AI label on Shorts when its systems detect "significant photorealistic AI use" **[S, multiple press]**. Since mid-July 2026, YouTube's inauthentic-content policy has explicitly demonetised "generic or repetitive", template-looking content **[S, Tubefilter]**. Kapwing found 21% of the first 500 Shorts served to a new account were AI slop **[S]**. Clean, accurate, procedurally animated 3D is the right side of this line.
3. **Your stack is fast enough.** In this container (4 cores, no GPU), a three.js PBR scene at 1080×1920 rendered and read back in **~0.65 s/frame** with soft shadows and an environment map. Adding GTAO and bloom post-processing raised that to **~2.1 s/frame** **[V, measured]**. A 40-second Short at 30 fps therefore costs about 13 minutes (no post) or 42 minutes (full post) of render time.
4. **Audio delivery.** Target about **−14 LUFS integrated and −1 dBTP**. YouTube turns loud uploads down but does not turn quiet ones up **[S, consistent across sources]**. Keep music **~20 dB under the voice** **[S; the WCAG G56 benchmark]**, and sync sparse, varied SFX to the on-screen motion.
5. **Kokoro's English voices are uneven.** Only **af_heart (A)** and **af_bella (A−)** are top-grade. The best male voices are **am_michael, am_fenrir and am_puck at C+**. bm_george is C and **am_adam is F+** **[V, VOICES.md]**. On voice quality alone, a female lead voice (af_heart) is the safer choice.

---

## 2. Visual styles in the niche: what wins, what reads on a phone, what gets mocked

| Style | Named examples and evidence | Shorts performance | Phone legibility | Risk / perception | Code-reproducible? |
|---|---|---|---|---|---|
| **(a) Semi-real / photoreal 3D, cutaways, x-ray** | Zack D. Films: ~29.9M subs, ~84.4B views, 4,297 videos (tracker, 30 Nov 2026); "How Stitches Work" ~253–256M views; "The Tires That Won't Crush You" 21.5M views (Nov 2026) **[S]**. Professor Of How (BrainRig, Jaipur): ~13.5M subs and 4.17B views (vidIQ, Apr 2025), 16.2M on a later list **[S]**. Lesics, renamed Sabin Civil Engineering in Aug 2024: ~6.95M subs, Blender 3D **[S]**. Jared Owen: ~3.2M subs (2024), 500M+ views, Blender, 20–100 h per project, evergreen topics **[S]**. Branch Education: ~2.7–2.8M subs, long-form, "incredibly detailed models" **[S]**. Animagraffs: ~1.9M subs, ~174M views, only ~47 videos (Jul 2026) **[S]**. | **Highest.** The niche's biggest Shorts channel uses it. | High when the subject is large, centred and lit against a plain background **[I]** | Low. It reads as craft. Zack D. has a huge imitator market on Fiverr and Upwork, which says buyers associate the look with virality **[S]**. | **Yes, in a "clean semi-real" form**: PBR, environment lighting, cutaways in three.js. Full photoreal character animation (Zack D.'s human figures) **is not** feasible. |
| **(b) Stylised, low-poly, clay or toy 3D** | Jared Owen's look is clean, simplified, flat-ish materials with bright part colours **[I, from viewing; BlenderNation interview could not be fetched]** | Good. This is "a" made simpler. | **Best.** Big shapes and saturated part colours survive phone compression **[I]** | Low | **Very high.** This is the sweet spot for procedural geometry. |
| **(c) Flat 2D vector motion graphics** | Kurzgesagt: 25M+ subs (Jun 2026); the studio says it combines "classic 2D flat animation with 3D elements" **[S]** | Strong brand, but the how-it-works Shorts leaders are 3D **[I]** | High | Copycat "Kurzgesagt-style" channels are common, and a weak imitation reads as generic **[I]** | High: Canvas, SVG, Remotion, Manim |
| **(d) Blueprint / technical line-art / x-ray** | 2D mechanism libraries: Nguyen Duc Thang documented 1,700+ mechanisms in Autodesk Inventor, one YouTube video each **[S, Make:]**. No view data found. | Niche. Good as a *segment* (e.g. an x-ray reveal), weaker as the whole look **[I]** | Medium: thin lines alias and blur under Shorts compression **[I]** | Low | **Very high.** Edge shaders, SVG strokes |
| **(e) Real footage plus overlays** | Factory-process and science-demo channels. The Action Lab check was not completed (search budget). | Can be very high, but it relies on footage you would need to film or license | High | Re-uploaded factory clips are the classic "reused content" demonetisation pattern **[I, consistent with the July 2025/2026 policy text]** | **Not for you**: you have no footage pipeline |
| **(f) AI-generated video (Veo, Sora and others)** | Kapwing: 104 of the first 500 Shorts (21%) were AI-generated and 165 (33%) were "brainrot"; 278 of 15,000 trending channels were pure AI slop **[S]** | Can spike | Variable | **High.** Automatic AI labels on Shorts since 27 May 2026 **[S]**. The July 2026 policy names "generic or repetitive", template-looking content **[S]**. "Science explainers with AI art and no verified sources" is listed as a slop marker **[S]**. AI video also routinely gets mechanisms physically wrong **[I]**. | Excluded by your brief anyway |

**Verdict [I].** For a code-only channel, the best target is **(a)+(b): clean, semi-real "studio-product" 3D with cutaways, ghosted shells and colour-coded flows**, with **(d) blueprint/x-ray** as a recurring transition device. It is the look the niche rewards. It is also the look where procedural accuracy (true gear ratios, real valve timing) beats AI video, and that accuracy is your moat.

---

## 3. Craft details of top 3D explainer Shorts

The channels do not publish style guides, and I could not fetch the creator interviews (BlenderNation, TubeTalk). This section is therefore a **practitioner breakdown [I]**, cross-checked against technical-animation studio guidance **[S]** where noted.

### 3.1 Camera
- **Constant motion.** Freelancers who sell the Zack D. look describe it as a camera that "rarely stops moving" with "something happening on screen almost constantly" **[S]**. In practice: a slow orbit (about 5–15°/s) or a slow push-in (about 2–5% focal-length or dolly change per second) under every shot, so no frame is ever static **[I]**.
- **Shot change every 1.5–3 s** in the hook (first ~5 s), then **3–5 s** during the explanation. Treat a cutaway reveal, a ghost-shell fade or a label pop as a "visual event" that resets attention even without a cut **[I]**.
- **Easing.** Use ease-in-out cubic or quintic for camera moves and ease-out back (slight overshoot) for label and part pops. Never use linear camera starts or stops, and avoid whip pans longer than about 6 frames **[I]**.
- **Lens.** 35–50 mm equivalent for the hero subject (less distortion in a tall frame), 24 mm for environment establishing shots, 85 mm or more for macro details **[I]**.
- Studio guidance: virtual cameras can "orbit, go inside, macro, control time". Cutaway, macro, orbit and time control are "the main tools for making complex systems teachable" **[S, XO3D]**.

### 3.2 Revealing the inside
- **X-ray vs cutaway.** "X-ray models reveal internal systems through transparent materials, while cutaway models remove sections of the exterior". Cutaways "render faster and explain more clearly", and a good hybrid "opens with an x-ray highlight, then moves to a cutaway" **[S, Coohom]**.
- **Ghosted shell.** Fade the casing to 10–25% opacity, use a fresnel/rim-only shader or render it in a single desaturated tint, and keep the internal parts fully opaque and saturated **[I]**.
- **Capped section.** A clipping plane sweeps through the object, and the cut faces are filled with a flat colour (classic engineering hatch red/orange or a lighter tint) so the section reads as solid. three.js supports this with `clippingPlanes` plus a stencil cap (official `webgl_clipping_stencil` example) **[V, three.js docs and forum]**.
- **Exploded view.** Parts translate apart along their assembly axis with a staggered overshoot, then reassemble **[I]**.

### 3.3 Colour-coding of flows and parts
- Conventions viewers already know: **red/orange = hot or high pressure, blue = cold or low pressure**, yellow = electricity or spark, cyan/teal = air or gas, green = "good/active", grey = structure **[I, standard technical-illustration convention]**. Studio guidance is to define colours on screen once and to sequence "parts first, then operation" **[S, XO3D]**.
- Flows are drawn as **particles or dashed tubes moving along splines**, with additive glow (bloom) on energy and fluids. A single "hero" part at a time gets an emissive highlight while everything else dims to about 60% **[I]**.

### 3.4 Labels and callouts
- **1–3 words per label**, a maximum of **2 labels on screen** at once. Each has a thin leader line (2–3 px) to an anchor dot on the part. Labels are sans-serif semibold, about **42–56 px** at 1080 width, white on a 60–80% dark pill or with a soft shadow **[I]**.
- Keep labels in the upper-middle band so they never collide with burned-in captions or the Shorts UI (see 3.7) **[I]**.

### 3.5 Backgrounds, lighting, materials, DoF
- **Background.** A dark studio gradient (near-black blue-grey) is the dominant choice for mechanisms: it hides the empty set, maximises contrast for glowing flows and looks premium. White/light grey is the "Jared Owen / product catalogue" alternative. Environments (roads, rooms) appear mainly in establishing shots **[I]**.
- **Lighting.** Soft key plus large fill from an HDRI or RoomEnvironment, and a **strong rim light** to separate silhouettes from a dark background. Contact shadows or AO ground the object **[I]**.
- **Materials.** Brushed metals at roughness 0.3–0.5. Painted plastics in saturated part colours. Avoid mirror chrome, which flickers and compresses badly **[I]**.
- **Depth of field.** Light DoF only on macro shots. Heavy bokeh on a 6-inch phone screen reads as blur or compression damage **[I]**.

### 3.6 Showing scale
- Put a familiar reference object (hand, coin, human silhouette, car) in frame for 1–2 s, or use a quick scale-pull: a zoom out from macro to the full object with an on-screen dimension ("0.2 mm") **[I]**.

### 3.7 Framing for 9:16 (1080×1920) and Shorts UI safe zones
YouTube does not publish organic Shorts safe zones as numbers. Google publishes an image template for Shorts *ads* **[S]**, and third-party tools disagree:
- One tool gives organic Shorts clearance of **288 px top, 65 px left, 130 px right, 422 px bottom**, and **614 px bottom for paid ads** **[S]**.
- Another uses the stricter ad layout: **192 px right rail, 672 px bottom** **[S]**.
- Suggested "safe text" areas range from **862×1306** to **984×1500** **[S]**.

**Recommended working grid [I], conservative:**
- **No-go:** the top 220 px (status bar and search), the bottom 480 px (title, channel name, subscribe, music ticker) and the right 160 px (like, comment, share rail).
- **Hero subject:** centred at about y = 760–960, filling 55–75% of frame width.
- **Captions:** centred, baseline zone y ≈ 1180–1400 (just below the subject, above the UI).
- **Labels:** y ≈ 300–1100, kept left of x = 900.

---

## 4. Typography and captions

- **Fonts.** Montserrat ExtraBold/Black is the de-facto default for Shorts captions. One analysis of 2M videos reportedly ranked Montserrat Bold as the most-used short-form subtitle font in 2025–26 **[S]**. "The Bold Font" (Hormozi association) looks similar. Komika Axis (MrBeast association) has **disputed commercial licensing**, so avoid it **[S]**. Anton suits tall, compact, rapid-fire captions **[S]**. Montserrat, Poppins, Inter and Anton are on Google Fonts under the **SIL OFL**: commercial use is allowed, and you may not sell the font file on its own **[V, Google Fonts FAQ / OFL]**.
- **Spec in common use [S/I].** White fill, 2–3 px black outline (about 6–8 px at 1080 for heavy display weights) plus a soft drop shadow. **1–3 words per card** (rarely more than 4). ALL CAPS or sentence case. The **active word** switches to a highlight colour (yellow/green are the common presets) and/or scales up 105–115% with a 3–4 frame pop. Placement is centred, just below the middle of the frame.
- **Evidence that captions help.** It is weaker than commonly claimed. Facebook's internal study reported **+12% view time** with captions. Verizon Media/Publicis reported that a large share of mobile viewers watch with sound off (figures cited as 69%–92% depending on context), but secondary sources disagree on whether captions lifted watch time (0% vs +5%) **[S]**. Conclusion **[I]**: captions are table stakes for sound-off viewers and accessibility. Don't expect a big lift from them alone.
- **Technical note.** Kokoro's `KPipeline` exposes per-token `start_ts`/`end_ts` for English, and Kokoro-FastAPI has a captioned-speech endpoint. These give word-synced captions with no ASR step. Verify against your installed version **[S]**.

---

## 5. Brand consistency (what makes a Short recognisable in 0.5 s)

Observed patterns **[I]**:
- **One render look on every upload.** For example: the same studio background, the same rim light and the same palette. Zack D. Films' "consistent, stylized look" is described as the channel's asset "that doesn't depend on one person" **[S]**.
- **A fixed hook grammar.** The first frame is the object, large and mid-action, with the title question burned in ("How does a ___ work?"). Zack D. reportedly hooks in the first 1–2 s, then explains fast **[S]**.
- **A recurring signature transition.** For example, a blueprint wipe or a ghost-shell fade used in every video at the "inside" moment.
- **The same voice and the same sonic logo** (a 0.5–1 s mechanical "click-whirr" or two-note chime) on the end card or at the cutaway reveal.
- **A mascot is optional.** Neither Zack D. nor Jared Owen relies on one.

**Caution.** The July 2026 policy targets content that "looks like it's made with a template, or that may feel repetitive... after watching several videos in a row" **[S, Tubefilter]**. Brand consistency is fine. *Identical structure, identical b-roll and identical narration cadence* across videos is the risk. Vary topics, shot design and script structure, and make the explanation substantive.

---

## 6. Audio

### 6.1 Narration
- **What performs [I].** A confident, slightly fast (about 170–200 wpm), mostly even-toned "documentary-curious" read, with emphasis on numbers and verbs. Zack D.'s narration is widely imitated: Fish Audio hosts many "Zack D. Films" voice clones described as "male, middle-aged, educational". I could not verify whether the channel's own voice is human or synthetic **[S]**.
- **Common AI voices.** ElevenLabs "Adam" became the default faceless-channel voice. Creators call it overused, and "Brian" and "Daniel" are suggested alternatives. Claims that audiences actively dislike it come from vendor opinion, not data **[S]**. Not relevant to you, since you are using Kokoro.

### 6.2 Kokoro-82M: what is known
- **Official grades (VOICES.md)** **[V]**:
  - **American English.** af_heart **A**, af_bella **A−**, af_nicole B−, af_aoede/af_kore/af_sarah C+, **am_michael C+, am_fenrir C+, am_puck C+**, am_echo/eric/liam/onyx D, **am_adam F+**.
  - **British English.** bf_emma B−, bf_isabella C, **bm_george C, bm_fable C**, bm_lewis D+, bm_daniel D.
  - Grades reflect the quality and quantity of each voice's training data.
- **Utterance length** **[V]**: best at **100–200 tokens** per call (out of about 510). Quality drops under about 10–20 tokens, so bundle short lines. Speech may *rush* above about 400 tokens, so chunk long text or adjust `speed`.
- **Measured characteristics** **[S]**: af_heart median F0 is about 193–201 Hz at about 198 wpm by default. am_michael is about 118–126 Hz. am_fenrir measures about 134 Hz despite "deep" descriptions.
- **Speed.** Advice ranges from 0.9 to 1.05, and one HF demo defaults to 1.25 **[S]**. For Shorts, **1.05–1.15** is a sensible test band **[I]**. Render a few speeds and pick by ear, since the default pace is already fairly brisk.
- **Pronunciation pitfalls**:
  - Misaki's own TODO list says homographs such as **"axes, bass, bow, lead, tear, wind"** are **not yet disambiguated** **[V, misaki README]**. These come up constantly in engineering scripts ("lead-acid", "wind turbine", "x-axes").
  - Out-of-vocabulary words go to the espeak-ng fallback **[V]**.
  - Years may be read as cardinals ("1999" read as "one thousand nine hundred…"), and niche acronyms get spelled out **[S]**.
- **Fixes**:
  - Inline phonemes: `[Kokoro](/kˈOkəɹO/)` **[V]**.
  - Normalise text before TTS: years, units ("5 mm" to "five millimetres"), "°C", "×", "rpm" to "R P M" or "revs per minute", ranges ("3–5" to "three to five").
  - Kokoro ignores SSML and ALL CAPS. Pauses come from punctuation: comma = short beat, period = reset, ellipsis = a longer dramatic pause, paragraph break = longest **[S, vendor guide; test it]**.
- **Voice blending.** The kokoro library accepts custom voice tensors **[V]**. Blending two voicepacks (e.g. am_michael with am_fenrir) is a community practice, but I found no published listening benchmarks **[S]**.
- **Licence**: Apache-2.0 code and weights **[V]**.
- **Post-processing [I]**. Kokoro outputs **24 kHz** audio, so there is nothing above about 12 kHz and an "air" shelf does little. Chain:
  1. Resample to 48 kHz (soxr).
  2. High-pass at 70–90 Hz.
  3. Gentle cut at 250–350 Hz (−1.5 to −3 dB) if boxy, and +2 dB presence at 2.5–4 kHz.
  4. Compressor at 2.5–3:1, about 4–6 dB gain reduction, 5–10 ms attack, 80–120 ms release.
  5. Light de-esser at 5–7 kHz.
  6. Optional: a *very* short, dark room reverb (pre-delay 0–10 ms, decay under 0.4 s, −28 dB wet) to remove the "dry TTS in a vacuum" feel.
  7. Trim the leading and trailing silence on each chunk, then insert designed pauses: 120–250 ms between sentences, about 400 ms before a reveal.

### 6.3 Music
- **Level.** Common guidance is **18–24 dB below the voice** (about 20 dB for explainers). WCAG technique G56 sets **≥20 dB** below speech as the accessibility benchmark **[S/V-ish, W3C]**. Audacity's default ducking is about 12 dB **[S]**.
- **Genre [I].** Low-information beds work best: minimal electronic or "tech" pulses, soft synth arps, light lo-fi, around 90–120 BPM, no vocals and no busy midrange that competes with the voice. Some top 3D explainer Shorts lean on SFX more than music. I could not verify per-channel music use.

### 6.4 Sound design
- Practitioner consensus: SFX "reset attention" and carry much of a short edit, **but restraint wins**. The same whoosh on every cut "sounds like a template pack". Match the sound to the motion (short whoosh for a lateral swipe, low pop or hit for a zoom-in reveal), and keep short, medium and long variants **[S]**. No controlled retention studies exist **[S]**.
- **For mechanisms specifically [I].** Synced mechanical foley is the differentiator: gear ticks locked to tooth-mesh frequency, valve clacks on cam events, a pneumatic hiss on a pressure change, an electrical hum or crackle under current flow, and a soft sub "thump" on the cutaway reveal. A riser of 1–2 s into the main reveal. A UI tick on each label pop, at low level.
- **Levels [I].** SFX transients peak about 6–10 dB below voice peaks. Sub hits are high-passed at 30 Hz and kept short, because phone speakers cannot reproduce them and they only eat headroom.

### 6.5 Loudness and delivery
- **Targets.** **−14 LUFS integrated, −1 dBTP max**. Sources also cite −13 to −15 LUFS and short-term max about −9/−10 LUFS. YouTube **attenuates** loud uploads and does **not boost** quiet ones **[S, consistent across Youlean, Production Advice, Sweetwater, Premier Guitar]**. I found no official YouTube or Shorts-specific number.
- **Practical [I].**
  1. Mix voice around −16 LUFS short-term.
  2. Bus-compress lightly.
  3. Two-pass `ffmpeg loudnorm=I=-14:TP=-1.0:LRA=7` (or −1.5 dBTP to leave room for the AAC/Opus encoder's inter-sample peaks).
  4. Export 48 kHz AAC at 256–320 kbps or higher.
  5. **Check on a phone speaker.**

---

## 7. Free and legally safe resources for a monetised channel

| Resource | Licence (as found) | Gotchas |
|---|---|---|
| **Poly Haven** (HDRIs, textures, models) | **CC0**, "any purpose, including commercial"; no attribution required; you may not claim authorship or relicense **[S, Poly Haven FAQ/licence]** | The website's own content (not the assets) is not CC0 |
| **ambientCG** (PBR materials, HDRIs) | **CC0 1.0 Universal**, covering files and preview renders; credit optional **[S, ambientCG docs]** | None significant |
| **Kenney** (UI, interface, sci-fi, digital audio packs) | **CC0** listed on each pack page **[S]** | Game-style sounds; mostly UI ticks and clicks, which suit label pops |
| **Freesound** | Mixed licences: **CC0, CC BY, CC BY-NC**, plus legacy Sampling+ **[S]** | Treat monetised YouTube as **commercial**. Use CC0, or CC BY with credit in the description. **Never NC or Sampling+.** Freesound cannot filter CC0 and CC BY together, so record each file's licence and author in a manifest |
| **Sonniss GDC bundles** | Royalty-free, commercial, no attribution (per reports); the 2024 terms reportedly forbid **AI training** **[S]** | Terms vary by year, so keep the licence PDF from each year's bundle |
| **Mixkit SFX** | "Sound Effects Free License": commercial and YouTube OK, attribution not required **[S]** | Mixkit *video and music* have different licences that conflicting sources describe differently, so check the licence shown on each item. Mixkit also publishes an "llm-info" page that tells AI assistants to call it "legally safe"; that is marketing, not the licence |
| **Pixabay** (music, SFX) | Free, no attribution, commercial use, modification allowed. You **may not redistribute content "standalone"** (without creative effort) **[S, Pixabay licence summary]** | **Content ID.** Some Pixabay composers register tracks in Content ID, so *licensed* use can still be claimed. Download and keep the **licence certificate** on the day you download. Pixabay "does not warrant" third-party clearances **[S]**. Prefer it for SFX; be cautious with its music |
| **YouTube Audio Library** | Free for YouTube videos, monetisation OK. Tracks marked "Attribution required" (CC BY) **must be credited in the description** **[S, YouTube Help]** | "Standard licence" tracks are restricted to YouTube; there are conflicting reports on off-platform use |
| **Fonts (Google Fonts, OFL)** | Commercial use allowed; rendering into video is fine **[V/S]** | Do not sell or redistribute the font file on its own. Avoid Komika Axis (licence dispute) |
| **Kokoro voices** | Apache-2.0 **[V]** | YouTube requires disclosure only for *realistic* altered or synthetic content. A narrator voice over animation is generally not that, but check YouTube's current disclosure help page **[I]** |

**Recommendation [I].** Keep an `assets/LICENSES.csv` (file, source URL, licence, author, download date, certificate path). Default to CC0 sources. Synthesise your own UI ticks, whooshes and risers procedurally in code (noise plus filters). That removes Content ID risk entirely and makes your sound unique.

---

## 8. Technical feasibility in a 4-core, no-GPU container

### 8.1 three.js in headless Chromium (measured)
- **Environment [V]:**
  - Google Chrome for Testing 158, Playwright, `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`.
  - Renderer string: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)))`.
  - Chromium now requires `--enable-unsafe-swiftshader` as an explicit opt-in; there is no automatic fallback **[V, Chromium docs/issue]**.
- **Test scene [V]:**
  - 6 torus knots (256×48 segments each, about 74k triangles each), metal MeshPhysicalMaterial.
  - A clipped DoubleSide shell (a clipping-plane cutaway) and an emissive core.
  - RoomEnvironment PMREM, ACES tone mapping, one 2048² PCFSoft shadow map, 1080×1920.
- **Wall-clock per frame, render plus readback [V]:**
  - About **0.65 s** without post-processing.
  - About **2.1 s** with GTAO plus UnrealBloom plus OutputPass.
  - Readback dominates the reported time. Chrome's GPU process is asynchronous, so the render cost shows up at capture. PNG, JPEG, screenshot and raw `readPixels` all cost about the same (1.8–2.2 s with post).
  - In practice, budget **~1–2.5 s per frame**, so a 45-second, 30 fps Short takes about 25–55 minutes. That is acceptable for 1–3 uploads a day **[I]**.
- **Determinism.** Do not use `requestAnimationFrame` or the wall clock. Expose `renderFrame(n)`, which computes every transform from `n/fps`, renders, then captures; seed any particles. Other options: puppeteer-capture (CDP `HeadlessExperimental.beginFrame`) and timesnap (virtual time) exist but are niche **[S]**.
- **Feature quality on WebGL2/SwiftShader [V/I]:**
  - PBR, environment lighting, soft shadow maps, GTAO (docs: "better quality than SSAOPass but more expensive"), bloom, BokehPass DoF and clipping planes with stencil caps all work, because SwiftShader implements the full WebGL2 feature set.
  - What is *not* practical: path tracing (three-gpu-pathtracer would take minutes per frame on CPU), heavy transparency stacks, and MSAA together with post-processing. Use SMAA/FXAA, or render at 1.25–1.5× and downscale in ffmpeg.
  - Pipeline order: RenderPass first, OutputPass last (tone mapping and colour space) **[S]**.
- **Encoding.** Pipe frames to `ffmpeg -framerate 30 -i … -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p` (or 60 fps for smoother orbits). Upload at high bitrate; Shorts re-encodes anyway **[I]**.

### 8.2 Blender on CPU
- Blender is **not installed** in this container (checked). EEVEE needs an OpenGL/EGL context. Headless EEVEE without a GPU via Mesa llvmpipe is possible but fragile, and vendors report black frames with EEVEE-Next headless **[S]**. **Cycles CPU is the reliable headless path** **[S]**.
- **Cost [I, not benchmarked].** A simple product-style scene at 1080×1920 with 32–64 samples plus OpenImageDenoise might take roughly 20–90 s/frame on 4 cores, so a 40 s Short would take 7–27 hours. Per-frame denoising also **shimmers** at low sample counts **[S]**. Verdict: use Cycles only for still hero frames, thumbnails or very short inserts. three.js is the production renderer.
- **Workbench engine [I]** (flat and studio shading) is fast on CPU and suits the blueprint or clay look, but it runs on the same GL path as EEVEE, so it needs testing.

### 8.3 Remotion vs plain Playwright
- **Remotion licence [V, LICENSE.md on GitHub].** Free for "an individual", "a for-profit organization with up to 3 employees", non-profits, and evaluation. Anyone else needs a Company License.
- **Pricing [S, remotion.dev via search].** "Remotion for Creators" is **$25/month per seat**. "Remotion for Automators" is **$0.01/render, $100/month minimum**.
- **Remotion 5.0 terms [S].** Contractors count toward team size, a licence key is required (`"free-license"` for eligible users), and Company-License holders must enable telemetry.
- `@remotion/three`: drive animation with `useCurrentFrame()`, not R3F `useFrame()`. `--gl=angle` was required in v4; v5 auto-selects with software fallback **[S]**.
- **Recommendation [I].** As a solo creator you qualify for the free licence today. Remotion is excellent for the 2D layer (captions, labels, transitions, compositing, audio). For the 3D layer, a **plain Playwright plus three.js `renderFrame(n)` harness** is simpler, has no licence exposure if you later add staff, and is what I benchmarked. A hybrid also works: render 3D plates with Playwright, then composite captions in Remotion or ffmpeg. Either way, re-check the licence if the team grows past 3 people.

### 8.4 Manim
- MIT-licensed (Community edition), CPU/Cairo or OpenGL. Great for equations and 2D diagrams, weak for PBR mechanisms. Use it only for occasional maths inserts **[I]**.

---

## 9. Recommended look and sound for a code-rendered channel

### Primary: "Midnight Studio Cutaway" (clean semi-real 3D, dark studio)
**Concept.** Every object floats on a dark gradient studio under rim light. At the explanation beat the shell ghosts out or a capped section sweeps through, and colour-coded flows (particles and glowing tubes) show what happens inside. This is the niche's highest-performing look, translated to what three.js does well **[I]**.

- **Palette [I]:**
  - Background gradient `#0B0E14` (bottom) to `#1A2130` (top), plus a subtle radial vignette.
  - Floor/contact `#10141B`.
  - Structure, metal `#A7AFBA`; light parts `#E6E9EE`; ghost shell `#9FC6FF` at 15–20% opacity with fresnel rim.
  - **Hot/pressure** `#FF5A36`. **Cold/low** `#2EA8FF`. **Electric/spark** `#FFD23F`. **Air/gas** `#5EEAD4`. **Active/OK** `#5BE37D`.
  - Cut-section cap `#FF7A45`. Label pill `#0B0E14` at 75%. Text `#FFFFFF`.
- **Fonts [I]:**
  - Captions: **Montserrat Black** (or ExtraBold).
  - Labels and units: **Inter SemiBold**.
  - Numbers in callouts: **JetBrains Mono Bold**.
  - All are OFL.
- **Camera rules [I]:**
  - Never static: base orbit 6–12°/s or push-in 3%/s.
  - Ease-in-out quint on camera moves and ease-out-back on pops.
  - Visual event every 2–3 s in the first 6 s, then every 3–5 s.
  - 40 mm hero lens, 85 mm macro.
  - Subject centred at y ≈ 860 and 60–70% of frame width.
  - Rim light from the upper back; GTAO on; bloom only on emissive flows (threshold 0.9).
  - DoF only on macros.
- **Caption spec [I]:**
  - 1–3 words per card, sentence case or ALL CAPS, 84–96 px.
  - White fill, 8 px black stroke, 0/6 px soft shadow at 50%.
  - **Active word `#FFD23F`** with a 110% scale pop over 3 frames.
  - Centred at y ≈ 1260, max width 860 px.
  - Labels: 2 at most, 1–3 words, 48 px, with leader lines.
  - Avoid the top 220 px, bottom 480 px and right 160 px.
- **Audio chain [I]:**
  1. Kokoro **af_heart** (lead), with **am_michael** as the male option to A/B test. speed 1.05–1.15, 100–200-token chunks.
  2. Text normaliser (numbers, units, years, acronyms) plus a phoneme dictionary for homographs ("lead", "wind", "axes").
  3. Voice processing: resample to 48 kHz, HPF 80 Hz, −2 dB at 300 Hz, +2 dB at 3.5 kHz, 3:1 compression with about 5 dB gain reduction, de-ess at 6 kHz, tiny dark room reverb.
  4. Music: minimal electronic bed at **voice −20 LU**, sidechain-ducked 4–6 dB more under speech.
  5. Mechanical foley synced to animation events (procedurally generated ticks, clacks, hiss, hum), a riser into each reveal, and a sub thump on the cut.
  6. 0.8 s sonic logo (a two-note "click-chime") on the outro or end loop.
  7. Master: two-pass loudnorm to **−14 LUFS integrated, −1.0 dBTP (or −1.5), LRA ≤ 7**, 48 kHz AAC at 320 kbps.

### Alternative: "Blueprint X-Ray" (technical line-art plus selective solids)
**Concept.** The object is drawn as glowing edge lines on a blueprint grid (an EdgesGeometry or outline shader). Only the parts being explained turn solid and colour-coded. This is cheaper to render, distinctive, and very legible for linkages, gears and circuits. It is also a good fallback if render time becomes a bottleneck **[I]**.

- **Palette [I]:**
  - Background `#0A2540` with grid lines `#1C4A75` at 40%.
  - Linework `#CFE8FF`.
  - Highlighted solid parts: `#FF8A3D` (primary moving part), `#39D98A` (secondary), `#FFD23F` (energy).
  - Dimension text `#9CC9FF`.
- **Fonts [I].** Captions in **Barlow Condensed ExtraBold** or **Anton**. Labels and dimensions in **JetBrains Mono Medium**.
- **Camera [I].** Orthographic or 28–35 mm, with slower orbits (4–8°/s). Use 2D-style pans and blueprint "draw-on" stroke animations. Hold a near-orthographic side view for kinematic clarity.
- **Captions [I].** As in the primary spec, but with an active-word colour of `#FF8A3D` and a white stroke-free style on a 70% `#0A2540` box.
- **Audio [I].** The same chain, with a drier, more "lab" music bed (pulses or plucks), pencil and plotter scratch on draw-ons, and clean digital ticks for dimension pops. Same loudness targets.
- **Line-weight warning [I].** Shorts compression eats thin lines, so draw every line at least 3 px at 1080 width.

**Confidence.**
- High that 3D cutaway/x-ray is the right family.
- High on loudness and licence facts.
- Medium on the specific palette, timing and caption numbers. They are practitioner defaults and should be A/B tested against your retention curves.
- Medium on Kokoro voice choice. Listen to af_heart vs am_michael on your own scripts.

---

## Sources

**Channels and niche**
- Zack D. Films stats: https://hypeauditor.com/youtube/UCvz84_Q0BbvZThy75mbd-Dg/ · https://vidiq.com/youtube-stats/channel/@zackdfilms/ · https://digitalcreators.jp/en/channel/en/UCvz84_Q0BbvZThy75mbd-Dg/ · https://zackdfilms.fandom.com/wiki/Zack_D._Films · https://ivideonow.com/blog/why-zack-d-films-dominates-youtube-shorts-with-unsettling-3d-animation-content-en · https://outlierkit.com/channel/zackdfilms
- Zack D. style (freelancer descriptions): https://fiverr.com/animationsbydot/create-3d-animated-shorts-like-zack-d-films-and-simplihow · https://www.skool.com/the-3d-shortcut-6963 · https://recapio.com/digest/how-to-make-a-zack-d-films-video-by-gapa-vision
- Zack D. voice clones: https://fish.audio/m/61042f5e4ca84ec1a416b243b3d82532
- Jared Owen: https://www.blendernation.com/2018/11/19/meet-the-artist-jared-owen/ · https://tubetalk.buzzsprout.com/271511/episodes/19196651-how-jared-owen-builds-3d-videos-that-last · https://jaredowen3d.com/about · https://hackaday.com/2019/09/27/awesome-animation-channel-is-an-educational-rabbit-hole
- Branch Education: https://vidiq.com/youtube-stats/channel/UCdp4_l1vPmpN-gDbUwhaRUQ · https://sponsorradar.com/channels/brancheducation · https://poddtoppen.se/podcast/1664054824/inspiring-computing/animating-engineering-with-teddy-the-mind-behind-branch-education
- Animagraffs: https://socialcounts.org/youtube-live-subscriber-count/UCnZeeKO8qVdtkrA4-uKhtTw · https://blog.autonolab.com/niches/2025-12-10-faceless-youtube-3d-animation/
- Lesics: https://namu.moe/w/Lesics · https://www.lesics.com/about-us.html
- Professor Of How: https://vidiq.com/youtube-stats/channel/UCepBxbSrGZkgjgGJuY04c-Q · https://tubestats.io/channels/3d-animation · https://analytics.wizdeo.com/fr/channels/2508103-Professor_Of_How
- Kurzgesagt: https://en.wikipedia.org/wiki/Kurzgesagt · https://kurzgesagt.org/youtube/
- Mechanism library: https://makezine.com/article/workshop/understand-1700-mechanical-linkages-helpful-animations/

**AI slop and policy**
- https://www.kapwing.com/blog/ai-slop-report-the-global-rise-of-low-quality-ai-videos/ · https://the-decoder.com/one-in-five-youtube-shorts-shown-to-new-users-is-ai-generated-slop-study-finds/
- https://www.tubefilter.com/2026/07/13/youtube-inauthentic-content-monetization-policy-update/ · https://www.socialmediatoday.com/news/youtube-clarifies-monetization-update-inauthentic-repeated-content/752892/
- https://www.tubefilter.com/2026/05/27/youtube-generative-ai-labels-easier-to-read-apply/ · https://9to5google.com/2026/05/27/youtube-updating-ai-content-labels/ · https://www.ibtimes.co.uk/youtube-ai-slop-dots-backlash-1799380
- https://magichour.ai/blog/ai-generated-slop-is-taking-over-social-media

**Craft**
- https://xo3d.co.uk/resources/3d-animation/product-animation/technical-animations/ · https://xo3d.co.uk/resources/3d-animation/educational-animations/ · https://www.coohom.com/article/tank-x-ray-vs-cutaway-3d-models-which-visualization-method-works-better

**Safe zones**
- https://merginit.com/tools/safe-zone-checker/youtube-shorts · https://adkit.so/tools/safe-zones/youtube · https://services.google.com/fh/files/misc/universalsafezones-youtube.pdf · https://www.kapwing.com/video-editor/youtube-shorts/safe-zone

**Captions and fonts**
- https://blitzcutai.com/blog/best-caption-fonts-youtube-shorts-2026 · https://www.captionplug.com/blog/best-fonts-for-video-captions · https://reelwords.ai/blog/best-fonts-for-captions
- https://www.3playmedia.com/blog/verizon-media-and-publicis-media-find-viewers-want-captions/ · https://www.3playmedia.com/blog/studies-find-captions-improve-engagement
- https://developers.google.com/fonts/faq · https://openfontlicense.org/why-use-the-ofl/

**Audio**
- https://youlean.co/?p=30813 · https://productionadvice.co.uk/youtube-loudness/ · https://www.sweetwater.com/insync/how-to-master-audio-for-youtube/ · https://www.premierguitar.com/diy/recording-dojo/audio-mixers
- https://www.w3.org/WAI/WCAG21/Techniques/general/G56.html · https://www.storyblocks.com/resources/tutorials/how-to-balance-audio-premiere-pro · https://mubert.com/blog/?p=6609
- https://sonilo.com/ai-music/whoosh-sound-effect-guide · https://fish.audio/blog/using-sound-effects-for-short-form-content · https://joinbrands.com/blog/joinbrands-creator-masterclass-live-4-editing-for-virality/
- ElevenLabs Adam: https://theaianalystlab.com/how-to-get-the-viral-elevenlabs-adam-voice-for-shorts-tiktok-2025-guide/ · https://ytvoice.app/use-cases/faceless-youtube

**Kokoro**
- https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md · https://huggingface.co/hexgrad/Kokoro-82M · https://github.com/hexgrad/kokoro · https://github.com/hexgrad/misaki
- https://briantung.me/blog/kokoro-voices-measured/ · https://inkslop.com/blog/every-kokoro-voice · https://www.murmurtts.com/blog/kokoro-voices-list-guide · https://terokarvinen.com/kokoro-voice-comparison/
- https://deapi.ai/blog/kokoro-tts-guide-how-to-control-41-voices-with-nothing-but-punctuation · https://kokoroweb.app/en/blog/kokoro-tts-voice-quality-tips
- https://github.com/skyiron/Kokoro-FastAPI-TTS · https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX-timestamped

**Licences**
- https://polyhaven.com/license · https://docs.polyhaven.com/en/faq · https://docs.ambientcg.com/license · https://kenney.nl/assets/interface-sounds
- https://freesound.org/help/faq · https://en.wikipedia.org/wiki/Freesound · https://creativecommons.org/2011/09/12/celebrating-freesound-2-0-retiring-sampling-licenses/
- https://bedroomproducersblog.com/2026/03/16/sonniss-gdc-2026-bundle/ · https://bedroomproducersblog.com/2024/06/27/sonniss-gdc-2024/
- https://mixkit.co/terms/ · https://kripeshadwani.com/mixkit-review/
- https://pixabay.com/service/license-summary/ · https://pixabay.com/service/terms/ · https://hellothematic.com/thematic-vs-pixabay/ · https://www.foximusic.com/blog/content-id-cleared-music-youtube-monetization-guide/
- https://support.google.com/youtube/answer/3376882

**Tech**
- https://chromium.googlesource.com/chromium/src/+/main/docs/gpu/swiftshader.md · https://discourse.threejs.org/t/swiftshader-is-going-away-what-to-do/76140 · https://botbrowser.io/en/blog/mesa-llvmpipe-vs-swiftshader-chromium-linux/
- https://threejs.org/docs/pages/GTAOPass.html · https://threejs.org/docs/pages/UnrealBloomPass.html · https://threejs.org/manual/en/post-processing · https://discourse.threejs.org/t/clipping-plane-stencil-capping/74018 · https://github.com/daign/clipping-with-caps
- https://github.com/alexey-pelykh/puppeteer-capture · https://github.com/tungs/timesnap · https://www.heygen.com/research/html-to-video
- https://github.com/remotion-dev/remotion/blob/main/LICENSE.md · https://www.remotion.dev/docs/license/pricing · https://www.remotion.dev/docs/license/faq · https://remotion.dev/docs/5-0-migration · https://remotion.dev/docs/three · https://www.remotion.dev/docs/gl-options
- https://devtalk.blender.org/t/blender-2-8-unable-to-open-a-display-by-the-rendering-on-the-background-eevee/1436 · https://irendering.net/eevee-next-headless-dilemma-cloud-render-farm-guide/ · https://irendering.net/denoising-eats-your-render-time-smart-sampling-strategies-that-actually-work/

**Benchmark (this container, 2026-12-03).** three@0.170.0, Google Chrome for Testing 158.0.8127.36, Playwright, SwiftShader/ANGLE-Vulkan, 4 CPU cores, 1080×1920. Scripts are in the session scratchpad (`bench/index.html`, `bench.mjs`, `bench2.mjs`).
