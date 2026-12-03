"""Step 5 — assemble the final MP4.

    python -m pipeline.assemble <episode-id> [--draft]

Composites the scene frames and the caption frames, adds build/master.wav, and writes
episodes/<ep>/final/<ep>.mp4 (1080x1920, 30 fps, H.264 High, AAC 48 kHz) — the upload file.
"""
from __future__ import annotations
import sys
from .common import FPS, WIDTH, HEIGHT, SR, build_dir, ep_dir, load_json, run


def main(ep, draft=False):
    b = build_dir(ep)
    t = load_json(b / "timings.json")
    sub = "draft" if draft else ""
    scene = b / ("frames_draft" if draft else "frames") / "scene"
    caps = b / ("frames_draft" if draft else "frames") / "captions"
    meta = load_json(scene / "render.json")
    for d in (scene, caps):
        have = len(list(d.glob(f"*.{load_json(d / 'render.json')['ext']}")))
        if have != t["frames"]:
            sys.exit(f"[assemble] {d} has {have} frames, expected {t['frames']} — re-run the render step")
    out_dir = ep_dir(ep) / "final"
    out_dir.mkdir(exist_ok=True)
    out = out_dir / (f"{ep}.draft.mp4" if draft else f"{ep}.mp4")
    cext = load_json(caps / "render.json")["ext"]
    vf = ("[0:v][1:v]overlay=format=auto,"
          f"scale={WIDTH}:{HEIGHT}:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p[v]")
    cmd = ["ffmpeg", "-y", "-loglevel", "error",
           "-framerate", FPS, "-i", scene / f"%05d.{meta['ext']}",
           "-framerate", FPS, "-i", caps / f"%05d.{cext}",
           "-i", b / "master.wav",
           "-filter_complex", vf, "-map", "[v]", "-map", "2:a",
           "-c:v", "libx264", "-profile:v", "high", "-level", "4.2", "-preset", "medium" if draft else "slow",
           "-crf", "20" if draft else "15", "-g", FPS * 2, "-bf", "2",
           "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv",
           "-c:a", "aac", "-b:a", "256k", "-ar", SR, "-ac", "2",
           "-t", f"{t['duration']:.4f}", "-movflags", "+faststart", out]
    run(cmd)
    print(f"[assemble] wrote {out.relative_to(ep_dir(ep).parent.parent)} ({out.stat().st_size / 1e6:.1f} MB)")
    return out


if __name__ == "__main__":
    main(sys.argv[1], draft="--draft" in sys.argv)
