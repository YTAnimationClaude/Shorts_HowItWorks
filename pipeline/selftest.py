"""Self-test: does this checkout still draw the approved pilot the way the owner approved it?

    python -m pipeline.selftest             # render reference frames of episode 001 and compare
    python -m pipeline.selftest --update    # re-record the references (ONLY after the owner approves a look change)

Renders a set of frames of episodes/001-pin-tumbler-lock from its approved timings
(episodes/001-pin-tumbler-lock/approved/) at quarter size and compares them with docs/reference/frames/.
Run it after setup on a new machine and after ANY change to engine/, tools/render.mjs or the reference
episode. The stage, palette, captions and labels are the channel's identity: if this fails and you did
not mean to change the look, undo your change.
"""
from __future__ import annotations
import json, shutil, subprocess, sys
import numpy as np
from .common import ROOT

EP = "001-pin-tumbler-lock"
REF = ROOT / "docs" / "reference" / "frames"
TMP_EP = "_selftest"
TOLERANCE = 2.0       # mean absolute difference per pixel channel (0–255); identical renders give 0.0


def render(times, out_dir):
    src = ROOT / "episodes" / EP
    tmp = ROOT / "episodes" / TMP_EP
    shutil.rmtree(tmp, ignore_errors=True)
    (tmp / "build").mkdir(parents=True)
    shutil.copy(src / "scene.js", tmp / "scene.js")
    for f in ("timings.json", "captions.json"):
        shutil.copy(src / "approved" / f, tmp / "build" / f)
    try:
        r = subprocess.run(["node", str(ROOT / "tools" / "render.mjs"), TMP_EP, "--layer", "all", "--scale", "0.25",
                            "--stills", ",".join(f"{t:.2f}" for t in times), "--out", str(out_dir)], cwd=ROOT, capture_output=True, text=True)
        if r.returncode != 0 or "[page error]" in r.stderr or "player failed" in r.stderr:
            sys.stderr.write(r.stdout[-2000:] + r.stderr[-3000:])
            sys.exit("[selftest] FAILED: the reference episode does not render")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def main(update=False):
    from PIL import Image
    manifest = REF / "manifest.json"
    if update:
        cues = json.loads((ROOT / "episodes" / EP / "approved" / "timings.json").read_text())["cues"]
        times = [0.0, 0.4, 2.6, cues["plug:turn"] + 0.5, cues["block.end"], cues["stack:driver"] + 0.5, cues["lift:lifts"] + 0.4,
                 cues["lift.end"], cues["turn.end"], cues["wrong:one"] + 1.0, cues["wrong:keeps"] + 0.45, cues["loop"] + 1.2]
        times = [round(t, 2) for t in times]
        shutil.rmtree(REF, ignore_errors=True); REF.mkdir(parents=True)
        render(times, REF)
        manifest.write_text(json.dumps({"episode": EP, "scale": 0.25, "times": times}, indent=1) + "\n")
        print(f"[selftest] recorded {len(times)} reference frames in {REF.relative_to(ROOT)}")
        return True
    times = json.loads(manifest.read_text())["times"]
    out = ROOT / ".cache" / "selftest"
    shutil.rmtree(out, ignore_errors=True)
    render(times, out)
    ok = True
    for t in times:
        name = f"all_{t:06.2f}.png"
        a = np.asarray(Image.open(REF / name).convert("RGB"), dtype=np.float32)
        b = np.asarray(Image.open(out / name).convert("RGB"), dtype=np.float32)
        d = float(np.abs(a - b).mean()) if a.shape == b.shape else 999.0
        good = d <= TOLERANCE
        ok &= good
        print(f"  [{'PASS' if good else 'FAIL'}] t={t:6.2f}s  difference {d:.3f}" + ("" if good else f"   compare {REF / name} with {out / name}"))
    print("[selftest] " + ("PASSED — this checkout draws the approved pilot as approved" if ok else
                           "FAILED — the look has changed. If that was not intended, undo the change. If the owner approved a new look, run with --update."))
    return ok


if __name__ == "__main__":
    sys.exit(0 if main(update="--update" in sys.argv) else 1)
