# Channel kit — what goes where in YouTube Studio

Nothing here has been uploaded. No account was created or changed; the owner does that.

## Name and handle

| | Name | Handle | Status on 2026-12-03 |
|---|---|---|---|
| **Chosen** | **Glass Gearbox** | `@GlassGearbox` | No channel with this name found; handle appeared free |
| Alternative 1 | Cog & Cutaway | `@CogAndCutaway` | No channel with this name found |
| Alternative 2 | Unseen Parts | `@UnseenParts` | No channel with this name found |
| Alternative 3 | Ratchet & Pawl | `@RatchetAndPawl` | Only small bike-part supplier channels |

Availability was checked by search from this environment, not inside YouTube Studio, and **no trademark
search (USPTO / EUIPO) has been done**. Check both before committing. If `@GlassGearbox` is taken, try
`@GlassGearboxHQ` or `@TheGlassGearbox` before changing the name.

## Files

| File | Size | YouTube Studio → Customisation | Notes |
|---|---|---|---|
| `profile-800.png` | 800×800 | Branding → Picture | Shown as a circle; the emblem sits inside the central 86% |
| `banner-2560x1440.png` | 2560×1440 | Branding → Banner image | Wordmark, tagline and art all sit inside the 1546×423 strip phones show |
| `watermark-150.png` | 150×150, transparent | Branding → Video watermark | Display time: "Entire video". Shown on long-form only, not on Shorts |
| `thumbnail-template.jpg` | 1080×1920 | — | Example of the Shorts cover frame (see below) |
| `voice.json` | — | — | The channel's narrator (free Kokoro voice for drafts; paid voice ElevenLabs Tyler since 2026-12-09) |
| `src/assets.html`, `src/lock-art.png` | — | — | Source of the artwork; regenerate with `node tools/make_channel_assets.mjs` |

## Basic info (Customisation → Basic info)

**Name:** Glass Gearbox

**Handle:** @GlassGearbox

**Description** (paste as is):

> The clever trick inside everyday things.
>
> You have used it your whole life. In thirty seconds, the outside turns to glass and you watch the one
> clever part do its job: the pins in your door lock, the bulb in a fire sprinkler, the reason train
> wheels are cones.
>
> Every mechanism is modelled part by part and checked against real sources. No stock footage, no
> "what if" fantasy — just how it actually works.
>
> New Shorts every week.

("New Shorts every week" is a promise — change it to match the schedule you actually keep.)

**Channel keywords** (Settings → Channel → Basic info → Keywords):

```
how it works, how things work, engineering, mechanisms, cutaway, 3D animation, explained, everyday objects, how does it work, mechanical engineering, inside, shorts, science, technology, how its made
```

**Category:** Science & Technology (set per video; default in Settings → Upload defaults).
**Made for kids:** No.
**Altered or synthetic content:** the videos are animation, not realistic footage, so YouTube's
realistic-content disclosure does not apply; the narration is a synthetic voice. Re-read YouTube's
current disclosure help page at launch.

## Thumbnails / cover frames for Shorts

Every episode gets a cover frame from its own render: the moment named in the episode's `post.json`
(`thumbnail.cue`), with the hook card on and labels and captions off.

```bash
python -m pipeline.post <episode-id> --thumb     # writes episodes/<ep>/final/<ep>.thumb.png and .jpg
```

It is also made automatically at the end of a final `pipeline.build`. `thumbnail-template.jpg` is the
pilot's. The rule: the mechanism in its "solved" state (green line), hook card on top, wordmark above —
the same layout every time, so the channel page reads as a series.

On Shorts, YouTube lets you pick a frame from the video as the cover when uploading from the phone app;
choose the frame nearest the thumbnail, or upload the JPG where a custom thumbnail is offered.

## Voice

See `voice.json` and `docs/BRAND.md` § Voice and tone. Drafts use the free Kokoro voice `am_michael`.
The paid ElevenLabs voice is "Tyler – Clear US YouTube Creator Voice" (owner's choice 2026-12-09, replacing
"Brian"); each generation needs the owner's yes (or, in automatic sessions, the Keep on the Idea Board).
