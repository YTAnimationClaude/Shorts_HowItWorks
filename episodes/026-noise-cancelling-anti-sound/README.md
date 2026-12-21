# 026 — Noise-cancelling earbuds: silence made of sound

**Title:** Your earbuds secretly add more noise  
**Hook (voice):** "Your earbuds make silence by secretly playing more noise."  
**Hook card:** SILENCE IS / MADE OF **SOUND**  
**Description:** Noise-cancelling earbuds listen to the hum outside with a microphone, and a chip plays a flipped copy of it through the speaker; the two waves cancel. It works on steady hums, but a sudden voice still slips through.

## Sources (written from what is known; automatic build, no fact-check step — owner, 2026-12-05)
1. Wikipedia, "Active noise control" — https://en.wikipedia.org/wiki/Active_noise_control
   - A microphone picks up the ambient noise; electronics generate a sound wave of the same amplitude with
     inverted phase (antiphase), which a speaker plays; the two combine and cancel (destructive interference).
   - It works best on steady, low-frequency sound (engine and cabin hum); higher, sudden sounds are left mostly
     to the passive seal of the headphone or ear tip.
2. S. M. Kuo and D. R. Morgan, "Active noise control: a tutorial review", Proceedings of the IEEE 87(6), 1999.
   - Feedforward systems use a reference microphone facing the noise; a controller (a signal-processing chip)
     drives a loudspeaker with an anti-noise signal so the residual sound at the ear is minimised.
   - Cancellation is effective at low frequencies, where the wavelength is long compared with the space.

## Claims in the script
- The hum still leaks into the ear past the ear tip (passive sealing reduces it, mostly at high frequencies).
- A tiny microphone on the outside picks up the hum (feedforward microphone).
- Sound is a wave of air pressure: compressions (push) and rarefactions (pull).
- The chip makes the inverted copy (anti-noise): low pressure where the hum has high pressure.
- The speaker plays it into the ear at the same time; the two cancel.
- ANC works on steady hums; a sudden voice is not cancelled much.

## Simplifications (each still true)
- The waves are drawn hugely slowed down and as a pressure graph (up = push, down = pull) running along the
  canal; the dots show the real thing: the air bunching and spreading along the canal.
- The chip works continuously and in real time; the video shows one copy being made and flipped.
- "Silence": real cancellation cuts the hum a lot (roughly 20–30 dB at low frequencies), not to zero.
- Many earbuds also use a second microphone inside, facing the ear, to correct the result (feedback ANC); not shown.
- The ear canal is drawn as a glass tube with the eardrum at its end.
- Hook "more noise": the anti-noise is extra sound played on purpose (engineers call it "anti-noise").

## QA record
- Automated checks (final, Tyler take, 2026-12-21): ALL AUTOMATED CHECKS PASSED — 30.13 s, 90 words, 179 wpm,
  -14.2 LUFS / -1.4 dBTP, 38/38 caption cards in sync, recogniser match 98.9%, loop difference 2.21.
- Fact review: none (automatic production, owner 2026-12-05: "no checker").
- Frames looked at: draft contact sheets 1–4 before the paid take; final sheet 1 and the thumbnail after it.
- Engine note: the wave ribbons set `isLine2` so the ambient-occlusion pass skips them (otherwise the outside
  line rendered grey at final quality).
