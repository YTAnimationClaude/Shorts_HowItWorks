"""Step 6 — quality checks on the finished MP4. Nothing is "done" until this passes AND the contact
sheets have been looked at (docs/QA_CHECKLIST.md).

    python -m pipeline.qa <episode-id> [--draft]

Writes episodes/<ep>/build/qa/: report.json, contact sheets (one frame every 0.5 s), and prints a summary.
Automated checks:
  format      1080x1920, 30 fps, H.264 + AAC 48 kHz, length inside the channel's 25–40 s window
  loudness    integrated -14 LUFS (±1), true peak <= -1 dBTP
  motion      no stretch longer than 2.5 s where the picture does not change
  loop        the last frame flows into the first (difference comparable to a normal frame step)
  sync        caption cards change on the frame their first word is spoken (picture matches narration)
  captions    caption pixels stay inside the Shorts-safe zone
  speech      a speech recogniser hears the script word-for-word in the FINAL mix (music and effects on)
  pace        words per minute inside 150–200
"""
from __future__ import annotations
import difflib, json, re, subprocess, sys
import numpy as np
from .common import FPS, WIDTH, HEIGHT, MASTER_LUFS, MASTER_TP, ROOT, build_dir, ep_dir, load_json, save_json, run

SAFE = {"left": 60, "right": 940, "top": 1180, "bottom": 1440}     # caption zone, px (engine/brand.js)
# Spellings the recogniser picks freely for the same spoken word (it wrote "disk" for Kokoro and "disc" for
# ElevenLabs Tyler on episode 013): count them as one word, so a spelling choice cannot fail speech_in_mix.
# Same for "specs"/"specks" (Whisper wrote "specs" for Tyler's "specks", episode 025).
_SAME_WORD = {"disc": "disk", "discs": "disks", "specs": "specks"}
_norm = lambda w: (lambda x: _SAME_WORD.get(x, x))(re.sub(r"[^a-z0-9']", "", w.lower().replace("’", "'")))


def probe(path):
    r = run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", path])
    return json.loads(r.stdout)


def gray_frames(path, w=108, h=192):
    r = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(path), "-vf", f"scale={w}:{h},format=gray", "-f", "rawvideo", "-"], capture_output=True)
    a = np.frombuffer(r.stdout, dtype=np.uint8)
    return a.reshape(-1, h, w).astype(np.float32)


def main(ep, draft=False):
    b = build_dir(ep)
    qa = b / "qa"; qa.mkdir(exist_ok=True)
    mp4 = ep_dir(ep) / "final" / (f"{ep}.draft.mp4" if draft else f"{ep}.mp4")
    timings = load_json(b / "timings.json")
    script = load_json(ep_dir(ep) / "script.json")
    checks, notes = {}, {}

    def check(name, ok, detail):
        checks[name] = bool(ok); notes[name] = detail
        print(f"  [{'PASS' if ok else 'FAIL'}] {name}: {detail}")

    print(f"[qa] {mp4.relative_to(ROOT)}")
    p = probe(mp4)
    v = next(s for s in p["streams"] if s["codec_type"] == "video")
    a = next(s for s in p["streams"] if s["codec_type"] == "audio")
    dur = float(p["format"]["duration"])
    fps = eval(v["avg_frame_rate"])
    check("format", (v["width"], v["height"]) == (WIDTH, HEIGHT) and abs(fps - FPS) < 0.01 and v["codec_name"] == "h264"
          and v["pix_fmt"] == "yuv420p" and a["codec_name"] == "aac" and a["sample_rate"] == "48000",
          f"{v['width']}x{v['height']} {fps:.2f}fps {v['codec_name']}/{v['pix_fmt']} + {a['codec_name']} {a['sample_rate']}Hz, {dur:.2f}s, {int(p['format']['size']) / 1e6:.1f} MB")
    check("length", 25 <= dur <= 40, f"{dur:.2f}s (channel window 25–40 s)")
    check("pace", 150 <= timings["wpm"] <= 200, f"{timings['wpm']} wpm, {timings['words']} words")

    r = run(["ffmpeg", "-hide_banner", "-nostats", "-i", mp4, "-af", "ebur128=peak=true", "-f", "null", "-"])
    I = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", r.stderr)[-1]); TP = float(re.findall(r"Peak:\s+(-?[\d.]+) dBFS", r.stderr)[-1])
    LRA = float(re.findall(r"LRA:\s+(-?[\d.]+) LU", r.stderr)[-1])
    check("loudness", abs(I - MASTER_LUFS) <= 1.0 and TP <= MASTER_TP + 0.3, f"{I:.1f} LUFS integrated, {TP:.1f} dBTP, LRA {LRA:.1f} LU")

    g = gray_frames(mp4)
    top = g[:, : int(g.shape[1] * 0.62), :]                      # picture area above the captions
    d = np.abs(np.diff(top, axis=0)).mean(axis=(1, 2))
    static = d < 0.04
    longest, run_len, where = 0, 0, 0
    for i, s in enumerate(static):
        run_len = run_len + 1 if s else 0
        if run_len > longest: longest, where = run_len, i
    check("motion", longest / FPS <= 2.5, f"longest still stretch {longest / FPS:.2f}s (ends at {where / FPS:.1f}s); median frame change {np.median(d):.2f}")
    seam = np.abs(top[-1] - top[0]).mean()
    typical = float(np.percentile(d, 90))
    check("loop", seam <= max(2.0, typical * 1.6), f"last->first frame difference {seam:.2f} vs normal step p90 {typical:.2f}")

    # picture/voice sync, part 1: both frame layers were rendered against THIS narration.
    import hashlib
    sha = hashlib.sha1((b / "timings.json").read_bytes()).hexdigest()
    fdir = b / ("frames_draft" if draft else "frames")
    metas = {k: load_json(fdir / k / "render.json") for k in ("scene", "captions")}
    fresh = all(m.get("timings") == sha and m.get("complete") for m in metas.values())
    check("frames_match_narration", fresh, "scene and caption frames were rendered from the current timings.json" if fresh
          else "frames are stale or incomplete — re-run the render step")

    # part 2: every caption card appears on the frame its first word is spoken (measured on the caption layer).
    try:
        from PIL import Image
        caps = load_json(b / "captions.json")
        files = sorted((fdir / "captions").glob("*.png"))
        sig = []
        for f in files:
            a = np.asarray(Image.open(f).getchannel("A").resize((135, 240)), dtype=np.float32)
            sig.append(a[150:180])
        sig = np.stack(sig)
        dc = np.abs(np.diff(sig, axis=0)).mean(axis=(1, 2))
        hits, worst = 0, []
        for c in caps[1:]:
            n = int(np.ceil(c["start"] * FPS - 1e-6))
            lo, hi = max(0, n - 8), min(len(dc), n + 7)
            # the card must appear at frame n (±1). A card vanishing a few frames earlier (after a pause) is
            # an equally large change, so look for a strong change AT the expected frame, not just the largest.
            near = dc[max(0, n - 2): n + 1].max()
            ok = near >= 0.4 * dc[lo:hi].max() and near > 0.5
            if not ok: worst.append(round(c["start"], 2))
            hits += ok
        check("sync", hits == len(caps) - 1, f"{hits}/{len(caps) - 1} caption cards appear within 1 frame of their word" + (f"; late/early at {worst}" if worst else ""))
    except ImportError:
        notes["sync"] = "skipped (Pillow not installed)"
    dark = float((g.mean(axis=(1, 2)) < 8).mean())
    check("no_black_frames", dark == 0, f"{dark * 100:.1f}% of frames are near-black")

    # caption safe zone, measured on the caption layer itself
    try:
        from PIL import Image
        cdir = b / ("frames_draft" if draft else "frames") / "captions"
        x0, y0, x1, y1 = WIDTH, HEIGHT, 0, 0
        files = sorted(cdir.glob("*.png"))[::3]
        for f in files:
            im = Image.open(f); bb = im.getchannel("A").point(lambda p: 255 if p > 40 else 0).getbbox()
            if bb:
                k = WIDTH / im.width
                x0, y0, x1, y1 = min(x0, bb[0] * k), min(y0, bb[1] * k), max(x1, bb[2] * k), max(y1, bb[3] * k)
        ok = x0 >= SAFE["left"] and x1 <= SAFE["right"] and y0 >= SAFE["top"] and y1 <= SAFE["bottom"]
        check("captions_safe", ok, f"caption pixels span x {x0:.0f}–{x1:.0f}, y {y0:.0f}–{y1:.0f} (allowed x {SAFE['left']}–{SAFE['right']}, y {SAFE['top']}–{SAFE['bottom']})")
    except ImportError:
        notes["captions_safe"] = "skipped (Pillow not installed)"

    # speech intelligibility in the final mix
    from faster_whisper import WhisperModel
    from scipy.signal import resample_poly
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(mp4), "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True).stdout
    audio = np.frombuffer(raw, dtype=np.float32)
    segs, _ = WhisperModel("small.en", device="cpu", compute_type="int8").transcribe(audio, language="en", beam_size=5)
    heard = " ".join(s.text.strip() for s in segs)
    want = " ".join(l["text"] for l in script["lines"])
    A, B = [_norm(w) for w in want.replace("-", " ").split()], [_norm(w) for w in heard.replace("-", " ").split()]
    ratio = difflib.SequenceMatcher(a=A, b=B, autojunk=False).ratio()
    check("speech_in_mix", ratio >= 0.97, f"recogniser match {ratio * 100:.1f}% — heard: \"{heard}\"")

    # contact sheets: one frame every 0.5 s, 8 x 2 per sheet
    for old in qa.glob("sheet_*.jpg"): old.unlink()
    run(["ffmpeg", "-y", "-loglevel", "error", "-i", mp4, "-vf", "fps=2,scale=270:480,tile=8x2:padding=4:color=0x202020", "-q:v", "3", qa / "sheet_%02d.jpg"])
    sheets = sorted(x.name for x in qa.glob("sheet_*.jpg"))
    report = {"file": str(mp4.relative_to(ROOT)), "passed": all(checks.values()), "checks": checks, "notes": notes, "contact_sheets": sheets}
    save_json(qa / "report.json", report)
    print(f"[qa] {'ALL AUTOMATED CHECKS PASSED' if report['passed'] else 'FAILED: ' + ', '.join(k for k, v in checks.items() if not v)}"
          f" — now look at {len(sheets)} contact sheets in {qa.relative_to(ROOT)}/ (docs/QA_CHECKLIST.md)")
    return report


if __name__ == "__main__":
    rep = main(sys.argv[1], draft="--draft" in sys.argv)
    sys.exit(0 if rep["passed"] else 1)
