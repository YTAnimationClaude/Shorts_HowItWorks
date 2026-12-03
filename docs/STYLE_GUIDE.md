# Style guide

The look is called **midnight studio cutaway**. It is defined in code — `engine/brand.js` (numbers),
`engine/stage.js` (studio), `engine/materials.js` (materials), `engine/overlay.js` (text) — and this page
explains the choices so they are applied the same way every time. Research basis:
`research/03-visual-and-audio-style.md`.

## Frame

- 1080 × 1920, 30 fps, H.264. Every frame is rendered, nothing is interpolated.
- Safe zones (px from the top-left; the Shorts interface covers the rest):

| Zone | y | Notes |
|---|---|---|
| Wordmark | ~96–130 | "GLASS GEARBOX", always on |
| Hook card | ~160–360 | first 2.5 s only |
| **Subject** | **350–1210** | the mechanism lives here; centre ≈ 780 |
| Captions | ~1290–1385 | centre 1335, at most 780 wide |
| Keep clear | below 1440 | title, channel name, progress bar |
| Keep clear | right of x = 930 (lower half) | like / comment / share buttons |

`engine/camera.js` puts the framed point in the middle of the subject zone automatically (lens shift), so
shots are described by what they frame, not by camera coordinates.

## Studio

- Background: vertical gradient `#070a11 → #111827 → #0a0e16` with a soft blue pool of light behind the
  subject and a light vignette. No environment, no horizon, no props.
- The object floats above an invisible floor that only catches its soft shadow.
- Lighting: warm key from upper right front (the only shadow caster), cool rim from back left, soft-box
  reflections for metals, a big frontal fill so flat metal never goes black.
- Finish: ambient occlusion (final quality), 4× MSAA, neutral tone mapping, a little bloom.
- **Bloom is for annotations only.** Physical surfaces are clamped below the bloom threshold
  (`noFlare` in `materials.js`), so a reflection can never flare over the mechanism. Only glowing lines,
  arrows and flow particles bloom.

## Colour

| Name | Hex | Meaning — the same in every episode |
|---|---|---|
| accent | `#ffc53d` | Look here: active caption word, hook-card key word, default label, neutral highlight |
| go | `#39d98a` | Free, open, correct, aligned |
| stop | `#ff4d5e` | Blocked, locked, wrong |
| cold | `#2ea8ff` | First coded part — or water/cold when temperature or liquid is the subject |
| hot | `#ff8a1f` | Second coded part — or heat/pressure/fire when that is the subject |
| air | `#5eead4` | Third coded part — or air/gas/vacuum |
| ghost | `#9fc6ff` | Glass shells |
| steel / darkSteel / brass / copper | see `brand.js` | Structure. Structure is never a signal colour. |

Rules:
- At most **three** coded parts per episode. Everything else is neutral metal or plastic.
- A coded part keeps its colour for the whole episode and its caption word is highlighted in the same
  colour when it is named.
- Green and red are states, not parts. Never paint a part green or red; light the line/segment/marker.
- A "blocked" marker must not rely on red alone: draw it as a thick red bar with a white core (or a red
  ring) that sticks out past the part, so it reads on top of an orange part and for colour-blind viewers.
- **Cut faces** (where a part is sliced) are flat, matte, lighter versions of the part's own colour, so the
  boundary between neighbouring parts stays obvious.

## Showing the inside

Three tools, used in this order of preference:

1. **Section + glass.** Slice the housing, keep the back half solid with matte cut faces, draw the front
   half as a faint rim-lit glass shell (`mat.ghost`). This is the signature look.
2. **True cross-section.** A second "set" sliced in another direction when a motion (usually rotation)
   reads better end-on. Cut between sets; do not morph.
3. **Glass parts.** A part that must stay visible but would hide the action (a key head, a cover) is drawn
   in glass.

Moving parts are never sliced: pins, springs, balls, levers stay whole and sit in front of the cut face.

**The glass move:** every episode opens on the object nearly solid and dissolves the near half to glass in
the first 0.6 s, with the mechanism already moving, and re-solidifies in the last second so the loop
closes.

## Camera

- Never static: every shot has a slow orbit or push-in plus a tiny handheld-like drift.
- Moves are eased, in "shot space" (orbit and zoom), never straight-line slides through the object.
- A new shot or a clear camera move every 3–5 s; a visual event every 1.5–2.5 s.
- **Changing sets is a whip-pan, not a hard cut.** The outgoing shot swings ~40° toward where the next
  view looks from (last 0.2 s), the incoming shot arrives from the opposite side (first 0.28 s), with a
  whoosh. It tells the viewer "same object, we walked round it". See `whipOut` / `whipIn` in episode 001.
- Close-ups keep the object clear of the caption zone (frame width ≥ ~2.7 units for a 2.6-unit-tall
  object).
- A small camera shake (≤ 0.05 units, 0.3 s) marks impacts: something jams, something locks home.

## Text on screen

**Captions** (burned in, separate render layer)
- Montserrat Black, 88 px, uppercase, white with a 12 px `#070a11` stroke and soft shadow.
- 1–3 words per card, at most 16 characters before a break; a card never straddles a sentence end; a
  named phrase ("driver pin") stays on one card.
- The word being spoken turns accent yellow (or its `emph` colour) and pops by 9% for a sixth of a second.
  Words not yet spoken are at 62% opacity.
- Cards are auto-shrunk to fit 780 px; never two lines.

**Hook card** — Montserrat Black ~104 px, two lines, one word in accent yellow, top of frame, on screen
from frame 0 until about 2.5 s.

**Labels** — Inter SemiBold 46 px caps in a dark pill with a coloured border, joined to the part by a
leader line with a dot on the part. One to three words. The label appears on the word, in the part's
colour, and stays until the shot changes. At most two labels on screen at once. Place pills over plain
areas (a housing face, empty background), never over the moving parts.

**Wordmark** — Inter Bold 30 px, letter-spaced, 70% white, top centre.

## Sound

Everything is synthesised in `pipeline/sfx.py` and `pipeline/music.py`. Nothing is downloaded, so there is
nothing to license and nothing that can trigger a Content ID claim.

- **Voice** on top, always intelligible: processed (high-pass, presence, gentle compression, de-ess) to
  -16 LUFS before the mix.
- **Effects palette:** `click` (part seats), `tick` (item confirmed; rising pitch for a run), `ding`
  (success), `buzz` (blocked), `thunk` (hard stop), `clunk` (mechanism completes), `slide`, `turn`,
  `whoosh` (cuts and fast moves), `pop` (label), `shimmer` (the glass move, at 0.0 s in every episode).
  New sounds are added to the palette file, not to an episode.
- The mixer automatically drops any impact (`thunk`, `clunk`, `buzz`, `ding`) by 3 dB if it overlaps a
  spoken word.
- **Result sounds land just after the word, not on it.** A ding, thunk or clunk is placed at the end of
  the word or clause that announces it (in the gap), so no effect masks a key word.
- **Effects are timed by the animation.** `scene.js` returns sound events computed from the same motion
  functions that move the parts, so a click cannot drift from its pin.
- **Music:** one recipe — warm pad over four chords, soft clockwork pulse, sub — at ~16.5 LU under the
  voice, ducking a further 5 dB under speech. The tempo is fitted so the episode is a whole number of
  4-bar cycles and the music loops with the picture.
- **Master:** -14 LUFS integrated, true peak ≤ -1 dBTP, 48 kHz stereo AAC 256 kb/s.

## What is not allowed

- Photoreal environments, people, hands, faces, stock footage, AI-generated images or video.
- More than three coded colours, gradients on parts, textures with baked text.
- Decorative motion that does not explain anything.
- Emoji, stickers, progress bars, subscribe animations, end cards.
