# Voice samples — candidate narration voices (free previews only)

Collected 2026-12-09 for the owner to compare. **Nothing is decided and nothing was changed**: `channel/voice.json`
still says Brian. Every clip below is the free preview MP3 that ElevenLabs already hosts for the voice (no
text-to-speech was generated, zero credits spent). The clips say different sentences, chosen by each voice's
creator, so compare tone and texture rather than the words.

Brief: a deep, calm, confident, slightly dramatic American documentary/storyteller voice, middle-aged, clear
and steady, like the narration of popular 3D-animated "what happens if…" Shorts. Original voices only — anything
named after, cloned from or described as imitating a real, named person was left out (e.g. "Burt Reynolds™",
"Hank – … reminiscent of James Earl Jones").

How they were found: `GET /v1/shared-voices` with gender=male, language=en, accent=american, age=middle_aged,
use cases narrative_story / informative_educational and no filter, searches "narrator", "documentary", "deep",
"storyteller", "explainer", "what if", sorted by `cloned_by_count` and by 1-year usage, several pages
(1,088 distinct voices looked at); plus the account's own voices (`GET /v1/voices`).

**Adding any of the shared voices to the account is free**: each has `rate` 1.0 (no surcharge — it then costs the
normal credits per character, same as Brian), `free_users_allowed` true, no live moderation, and a 730-day
notice period (the creator must give two years' notice before removing it). Adding one uses 1 of the 30 voice
slots (0 used now). Brian is a premade voice already in the account.

| # | File | Voice | voice_id | Labels (age / accent / descriptive / use case) | Added by users (`cloned_by_count`) | Characters spoken, last year |
|---|---|---|---|---|---|---|
| 1 | `1-james.mp3` | James – Husky, Engaging and Bold | `EkK5I93UQWFDigLMpZcX` | middle-aged / American / deep / narrative_story | 2,099,045 | 4.63 billion |
| 2 | `2-adam-radio-announcer.mp3` | Adam – Radio Announcer | `wBXNqKUATyqu0RtYt25i` | middle-aged / American / deep / narrative_story | 1,690,608 | 3.38 billion |
| 3 | `3-peter.mp3` | Peter | `ZthjuvLPty3kTMaNKVKb` | middle-aged / American / confident / narrative_story | 1,443,426 | 3.46 billion |
| 4 | `4-jon-grounded-storyteller.mp3` | Jon – Warm & Grounded Storyteller | `MFZUKuGQUsGJPQjTS4wC` | middle-aged / American / calm / narrative_story | 872,443 | 7.33 billion (highest of all) |
| 5 | `5-declan-sage.mp3` | Declan Sage – Wise and Captivating | `kqVT88a5QfII1HNAEPTJ` | middle-aged / American / deep / narrative_story (ElevenLabs "featured") | 688,217 | 1.36 billion |
| 6 | `6-brian-current.mp3` | Brian – Deep, Resonant and Comforting (**current voice, reference**) | `nPczCjzI2devNBz1zQrb` | middle-aged / American / classy / social_media (premade) | premade (in account) | — |

## Details

**1. James – Husky, Engaging and Bold** · `EkK5I93UQWFDigLMpZcX` · public_owner_id
`4924aa9f5b71211c5655bbeed2ee9b9e8e58e840807ba5d783a0fe0d339afc54`
- Description: "A slightly husky and bassy voice with a standard American accent. Modulated, controlled, and direct" — for audiobooks, captivating narration, storytelling.
- Why: the most-added deep narrator in the library; bassy, controlled, a little dramatic — closest to the brief.
- Preview says: "I must not fear. Fear is the mind-killer. Fear is the little death that brings total obliteration." (9.1 s)

**2. Adam – Radio Announcer** · `wBXNqKUATyqu0RtYt25i` · public_owner_id
`f2b1981731ba6ce7fb5fa85dc143fcca4ae9727a819c4ebfe7bf73ca398967c6`
- Description: "A middle aged American male voice with a rich tone, good for a radio announcer."
- Why: rich, deep, confident announcer tone; very high and currently rising use (230 million characters in the last 7 days, the most of this list).
- Preview says: "Your anger against every form of insult and oppression must be out of love." (4.3 s; the original preview is a WAV file, converted to MP3 here)

**3. Peter** · `ZthjuvLPty3kTMaNKVKb` · public_owner_id
`37242178387aa74ac807790c7307e81312f0791cf06777a4791b86d941a77525`
- Description: "Confident, reliable, credible narrator. A resolute voice that you can trust."
- Why: confident, steady, credible explainer delivery; very popular.
- Preview says: "Jackson not only sounds great, he also communicates with feeling and intelligence." (5.2 s)

**4. Jon – Warm & Grounded Storyteller** · `MFZUKuGQUsGJPQjTS4wC` · public_owner_id
`b45c1524a1f360319535f16b301e5b6f37edf26fd1d59861eda66206ff25cdc9`
- Description: "A warm, trustworthy American voice with a mature and grounded tone ... an intelligent and calm presence ... delivering messages with clarity."
- Why: calm, mature storyteller; the most-used voice of all 1,088 by characters spoken last year.
- Preview says: "Sometimes it's the quiet moments that say the most. A single breath between words can turn a story into something you feel, not just hear." (8.8 s)

**5. Declan Sage – Wise and Captivating** · `kqVT88a5QfII1HNAEPTJ` · public_owner_id
`e1506ec853022e8460008ef8dc290d1d81ba50aac0263ad91627fe64701a3a09`
- Description: "A deep, resonant male voice with a standard American accent and a slight husky and raspy quality ... controlled, measured, and direct delivery, perfect for authoritative narrations ... requiring gravitas and clarity."
- Why: the most "documentary gravitas" of the set; deep and measured.
- Preview says: "In the stillness of contemplation, the universe whispers its secrets, waiting only for a heart that is open enough to listen." (7.8 s)

**6. Brian – Deep, Resonant and Comforting** (current channel voice) · `nPczCjzI2devNBz1zQrb` · premade
- Description: "Middle-aged man with a resonant and comforting tone. Great for narrations and advertisements."
- Preview says: "The thing always happens that you really believe in, and the belief in a thing makes it happen." (5.5 s)

Runner-up not downloaded: Henry – Deep, Professional, and Soothing (`pVnrL6sighQX7hVz89cp`, 463,865 adds), described
for documentaries and clear explainers.

The preview texts were written down by a local speech recogniser (faster-whisper small.en), not by ElevenLabs.
