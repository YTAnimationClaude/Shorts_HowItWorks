"""Build an episode end to end:  topic folder -> finished vertical MP4.

    python -m pipeline.build <episode-id>              # everything, final quality
    python -m pipeline.build <episode-id> --draft      # half-resolution preview (about 4x faster)
    python -m pipeline.build <episode-id> --from mix   # resume from a step
    python -m pipeline.build <episode-id> --only narrate

Steps, in order:
    narrate   script.json -> voice.wav, timings.json, captions.json          (Kokoro, free, local)
    sounds    scene.js    -> sounds.json  (effects timed by the animation itself)
    mix       voice + effects + music bed -> master.wav (-14 LUFS)
    render    scene.js    -> frames/scene/*.png and frames/captions/*.png   (headless Chromium + three.js)
    assemble  frames + master.wav -> final/<episode>.mp4
    qa        automated checks + contact sheets
    post      post.json -> final/<episode>.post.txt, and (final builds) the thumbnail final/<episode>.thumb.png/.jpg

Paid voice, only after the owner's yes in chat (CLAUDE.md):
    python -m pipeline.build <episode-id> --engine elevenlabs --owner-approved "<the owner's words, date>"
"""
from __future__ import annotations
import shutil, subprocess, sys, time
from .common import ROOT, build_dir, ep_dir

STEPS = ["narrate", "sounds", "mix", "render", "assemble", "qa", "post"]


def node(*args):
    r = subprocess.run(["node", str(ROOT / "tools" / "render.mjs"), *map(str, args)], cwd=ROOT)
    if r.returncode != 0:
        sys.exit("render failed")


def main(argv):
    values = {argv[i + 1] for i, a in enumerate(argv[:-1]) if a in ("--from", "--only", "--engine", "--owner-approved")}
    ep = next(a for a in argv if not a.startswith("--") and a not in values)
    draft = "--draft" in argv
    start = argv[argv.index("--from") + 1] if "--from" in argv else STEPS[0]
    only = argv[argv.index("--only") + 1] if "--only" in argv else None
    steps = [only] if only else STEPS[STEPS.index(start):]
    ep_dir(ep); b = build_dir(ep)
    t0 = time.time()
    for step in steps:
        print(f"\n=== {step} ===", flush=True)
        if step == "narrate":
            from . import narrate
            opt = lambda k, d="": argv[argv.index(k) + 1] if k in argv else d
            narrate.main(ep, engine=opt("--engine", "kokoro"), approval=opt("--owner-approved"))
            # narration timing changed -> every frame is stale
            for d in ("frames", "frames_draft"):
                shutil.rmtree(b / d, ignore_errors=True)
        elif step == "sounds":
            node(ep, "--sounds")
        elif step == "mix":
            from . import mix; mix.main(ep)
        elif step == "render":
            sub = "frames_draft" if draft else "frames"
            common = ["--scale", "0.5", "--format", "jpeg"] if draft else []
            node(ep, "--layer", "scene", "--out", b / sub / "scene", *common)
            node(ep, "--layer", "captions", "--out", b / sub / "captions", *(["--scale", "0.5"] if draft else []), "--workers", "4")
        elif step == "assemble":
            from . import assemble; assemble.main(ep, draft=draft)
        elif step == "qa":
            from . import qa; rep = qa.main(ep, draft=draft)
            if not rep["passed"]:
                sys.exit(1)
        elif step == "post":
            from . import post
            if (ep_dir(ep) / "post.json").exists():
                post.main(ep, thumb=not draft)      # post texts always; thumbnail with the final build
            else:
                print("[post] no post.json yet — write it (docs/RUNBOOK.md stage 6) and run: python -m pipeline.post", ep, "--thumb")
        else:
            sys.exit(f"unknown step {step}; steps: {STEPS}")
    print(f"\n[build] finished in {(time.time() - t0) / 60:.1f} min")


if __name__ == "__main__":
    main(sys.argv[1:])
