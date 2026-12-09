# Voice samples, round 2: ten new male narration voices (free previews only)

Collected 2026-12-09 for the owner to compare, after round 1 (branch `voice-samples`) was rejected ("This is not
it give me other 10 males"). **Nothing is decided and nothing was changed**: `channel/voice.json` still says Brian.
Every clip is the free preview MP3 that ElevenLabs already hosts for the voice. No text-to-speech was generated
and **zero credits were spent** (the balance is the same before and after, see the end). The clips say different
sentences, chosen by each voice's creator, so compare tone, pitch and pace rather than the words. Some are short
(2 to 10 seconds).

**New target.** Round 1 was all deep, dramatic, middle-aged "documentary" voices. This round aims at the sound of
the big 3D-animated "what happens if / how it works" Shorts and viral faceless explainers: plain, casual, clear,
fairly quick, mid-pitched, friendly, matter-of-fact, a guy explaining something rather than a movie trailer. So
the ten are mostly young or young-middle-aged American "social media", "conversational" and "creator" voices,
with only two deeper ones (#1 and #10). None of round 1's six (James, Adam – Radio Announcer, Peter, Jon, Declan
Sage, Brian) is here.

**How they were found.** The account's own voices (`GET /v1/voices`: 21 premade voices), plus `GET /v1/shared-voices`
(gender male, language English) filtered by use case social_media, informative_educational and conversational,
by accent American with age young, and searches "shorts", "explainer", "tiktok", "casual", sorted by
`cloned_by_count` and by characters spoken in the last year: 646 distinct voices looked at. Left out: anything
named after, cloned from or described as imitating a real, named person (for example "Burt Reynolds™", "James
Dean™"), and voices published under a voice actor's own full name. The legacy premade voices Josh, Sam and Antoni
are no longer available (their old ids now return other voices). Three first picks (Adam – Engaging, Friendly
and Bright; Liam – Viral Short-Form Storyteller; Mark – Casual, Relaxed and Light) were swapped for others because
their previews are hosted on a server this environment cannot reach.

**Pitch** is a rough estimate of the median speaking pitch measured from each preview (for comparison: Brian's
preview measures about 99 Hz; a typical man's speaking voice is roughly 85 to 155 Hz). Higher = lighter, younger.
"How it sounds" is from the voice's labels, its creator's description and that measurement; listen to judge.

| # | File | Voice | voice_id | Age / accent / descriptive / use case | Added by users (`cloned_by_count`) | Characters spoken, last year | Pitch | How it sounds, why it may match | Type | Adding it |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `01-adam-classic.mp3` | Adam – Dominant, Firm | `pNInz6obpgDQGcFmaJgB` | middle-aged / American / — / social_media | premade (not counted) | not published | ~113 Hz | The classic premade "Adam", the default narrator of countless viral TikTok/Shorts videos. Bright tenor, confident, punchy. One of the two deeper picks. | premade | already in the account, free |
| 2 | `02-mark-natural.mp3` | Mark – Natural Conversations | `UgBBYS2sOqTuMpoF3BR0` | young / American / casual / conversational | 4,466,162 (the most-added male voice in the library) | 18.3 billion | ~120 Hz | A young adult talking naturally, unforced. The most "guy explaining something" voice in the library. | shared | free (1 voice slot) |
| 3 | `03-chris.mp3` | Chris – Charming, Down-to-Earth | `iP95p4xoKVk53GoZ742B` | middle-aged / American / casual / conversational | premade (not counted) | not published | ~132 Hz | Natural, real, down-to-earth; plain and friendly, mid-pitched. | premade | already in the account, free |
| 4 | `04-liam-creator.mp3` | Liam – Energetic, Social Media Creator | `TX3LPaxmHKxFdv7VOQHJ` | young / American / confident / social_media | premade (not counted) | not published | ~145 Hz | Young adult with energy and warmth, made for reels and Shorts. Quick and light. | premade | already in the account, free |
| 5 | `05-alex-upbeat.mp3` | Alex – Upbeat, Energetic and Clear | `yl2ZDV1MzN4HbQJbMihG` | young / American / confident / entertainment_tv | 1,296,290 | 3.85 billion | ~193 Hz | Upbeat, pleasant, clear; made "for YouTube, Shorts and social media". The lightest, highest voice here. | shared | free (1 voice slot); note: creator's notice period is only 90 days |
| 6 | `06-drew-casual.mp3` | Drew – Casual, Curious & Fun | `q0IMILNRPxOgtBTS4taI` | young / American / upbeat / social_media | 218,871 | 0.64 billion | ~152 Hz | Friendly, happy, curious; "social media's narrator for teaching and learning content". Explainer-tutorial feel. | shared | free (1 voice slot) |
| 7 | `07-lucan-rook-energetic.mp3` | Lucan Rook – Energetic Male | `15CVCzDByBinCIoCblXo` | middle-aged / American / crisp / social_media | 398,664 | 2.93 billion | ~144 Hz | Crisp and energetic, for social-media posts and e-learning; a bit older than #4–#6 but still quick. | shared | free (1 voice slot) |
| 8 | `08-tyler-youtube.mp3` | Tyler – Clear US YouTube Creator Voice | `rPMkKgdwgIwqv4fXgR6N` | young / American / upbeat / social_media | 111,808 | 0.19 billion | ~115 Hz | "Sounds like a real US creator talking straight to camera": clean diction, modern YouTube pacing, stresses the hook. | shared | free (1 voice slot) |
| 9 | `09-andrew-clear.mp3` | Andrew – Smooth, Smart and Clear | `gUABw7pXQjhjt0kNFBTF` | middle-aged / American / calm / narrative_story | 480,650 | 2.41 billion | ~110 Hz | Smooth, smart, clear, calm; a matter-of-fact explainer without the drama of round 1. | shared | free (1 voice slot) |
| 10 | `10-titan-deep.mp3` | Titan – Deep, Bold, and Powerful | `dtSEyYGNJqjrtBArPCVZ` | young / American / intense / narrative_story | 602,104 | 1.22 billion | ~130 Hz | Bold and commanding, built for "TikTok & YouTube story narrations … explainer shorts". The second deeper pick, younger than round 1. | shared | free (1 voice slot) |

**What "adding it is free" means.** The three premade voices (#1, #3, #4) are already in the account. Each shared
voice has `rate` 1.0 (no surcharge; it then costs the normal credits per character, same as Brian),
`free_users_allowed` true, no live moderation, and a 730-day notice period except Alex (#5, 90 days: the creator
could remove it from the library after 90 days' notice). Adding one uses 1 of the account's voice slots and no
credits.

**Credits.** `GET /v1/user/subscription` before this work: `character_count` 170,291 of 241,000 (creator tier).
After: `character_count` 170291 of 241000, unchanged: nothing was spent.
