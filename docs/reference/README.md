# Reference: the approved look

`approved-pilot.jpg` — twelve frames of episode 001 as the owner approved it on 2026-12-05. This is what
a Glass Gearbox video looks like: the studio, the glass section, the colour code, the captions, the
labels, the hook card, the wordmark. A new episode should look like it belongs next to these.

`frames/` — the same frames as exact PNGs, plus `manifest.json`. `python -m pipeline.selftest` re-renders
them from the reference episode and compares. It must pass on a fresh setup and after any change to
`engine/` or `tools/render.mjs`.

Re-record the references (`python -m pipeline.selftest --update`) only when the owner has approved a
change to the look.
