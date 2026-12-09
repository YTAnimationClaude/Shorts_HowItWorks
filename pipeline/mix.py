"""Step 3 — sound mix.

    python -m pipeline.mix <episode-id>

Combines build/voice.wav + the scene's sound events (build/sounds.json) + the music bed into
build/master.wav (48 kHz stereo), mastered to -14 LUFS integrated / -1 dBTP.

Balance rules (docs/STYLE_GUIDE.md § Sound): the voice is always on top; music sits ~20 LU under it
and ducks a further few dB while he speaks; effects are short, mechanical and never mask a word.
"""
from __future__ import annotations
import json, re, sys
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt

from .common import SR, MASTER_LUFS, MASTER_TP, build_dir, ep_dir, load_json, save_json, run
from . import sfx as sfxlib
from .music import make_bed

MUSIC_BELOW_VOICE_LU = 16.5     # music bed loudness relative to the voice
DUCK_DB = 5.0                   # extra dip while the voice is speaking
SFX_TRIM_DB = -1.0              # global trim for all effects
IMPACTS = {"thunk", "clunk", "buzz", "ding"}   # the loud, tonal effects
ON_WORD_DB = 3.0                # extra reduction for an impact that overlaps a spoken word
# True-peak-safe limiter: limit at 4x oversampling (inter-sample peaks) and leave headroom for the AAC
# encode, which adds a few tenths of a dB. A plain sample-peak limiter let a deep voice through at -0.1 dBTP.
CEILING_DB = MASTER_TP - 1.0
def limiter(ceiling_db=CEILING_DB):
    return f"aresample=192000:resampler=soxr,alimiter=limit={10 ** (ceiling_db / 20):.4f}:attack=2:release=60:level=disabled,aresample={SR}:resampler=soxr"


LIMITER = limiter()


def db(x):
    return 10 ** (x / 20)


def lufs(path) -> tuple[float, float]:
    r = run(["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-af", "ebur128=peak=true", "-f", "null", "-"])
    txt = r.stderr
    i = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", txt)[-1])
    tp = float(re.findall(r"Peak:\s+(-?[\d.]+) dBFS", txt)[-1])
    return i, tp


def main(ep):
    out = build_dir(ep)
    timings = load_json(out / "timings.json")
    duration = timings["duration"]
    n = int(round(duration * SR))

    voice, sr = sf.read(out / "voice.wav", dtype="float32")
    assert sr == SR
    voice = np.pad(voice, (0, max(0, n - len(voice))))[:n]
    sf.write(out / "_v.wav", voice, SR)
    v_lufs, _ = lufs(out / "_v.wav")

    # --- effects
    fx = np.zeros((n, 2), dtype=np.float32)
    events = load_json(out / "sounds.json") if (out / "sounds.json").exists() else []
    words = [w for ln in timings["lines"] for w in ln["words"]]
    on_word = 0
    for e in events:
        gain = float(e.get("gain", 0)) + SFX_TRIM_DB
        # An impact that lands while a word is being spoken is pulled down so it cannot mask the word.
        if e["sfx"] in IMPACTS and any(w["start"] - 0.03 <= float(e["t"]) <= w["end"] for w in words):
            gain -= ON_WORD_DB; on_word += 1
        s = sfxlib.render(e) * db(gain)
        i = int(round(float(e["t"]) * SR))
        if i >= n:
            continue
        s = s[: n - i]
        fx[i : i + len(s)] += s

    # --- music, fitted to the episode length so it loops with the picture
    ep_num = int(re.match(r"(\d+)", ep).group(1)) if re.match(r"\d+", ep) else 1
    bed, info = make_bed(duration, seed=ep_num)
    bed = bed[:n]
    sf.write(out / "_m.wav", bed, SR)
    m_lufs, _ = lufs(out / "_m.wav")
    bed = bed * db((v_lufs - MUSIC_BELOW_VOICE_LU) - m_lufs)
    # duck under speech: envelope follower on the voice
    env = np.abs(voice)
    env = sosfilt(butter(1, 6, btype="low", fs=SR, output="sos"), env)
    env = np.clip(env / (np.percentile(env, 95) + 1e-9), 0, 1)
    duck = 1 - (1 - db(-DUCK_DB)) * np.clip(env * 3, 0, 1)
    bed = bed * duck[:, None]

    mix = np.stack([voice, voice], axis=1) + fx + bed
    sf.write(out / "premaster.wav", mix, SR, subtype="PCM_24")

    # --- master: measure, apply a static gain to reach the target, then a true-peak-safe limiter
    i_lufs, tp = lufs(out / "premaster.wav")
    gain = MASTER_LUFS - i_lufs
    run(["ffmpeg", "-y", "-loglevel", "error", "-i", out / "premaster.wav", "-af",
         f"volume={gain:.2f}dB,{LIMITER}",
         "-ar", SR, "-c:a", "pcm_s24le", out / "master.wav"])
    f_lufs, f_tp = lufs(out / "master.wav")
    if abs(f_lufs - MASTER_LUFS) > 0.4:      # the limiter ate some loudness: one corrective pass
        run(["ffmpeg", "-y", "-loglevel", "error", "-i", out / "premaster.wav", "-af",
             f"volume={gain + (MASTER_LUFS - f_lufs):.2f}dB,{LIMITER}",
             "-ar", SR, "-c:a", "pcm_s24le", out / "master.wav"])
        f_lufs, f_tp = lufs(out / "master.wav")
    # The AAC encode can overshoot a sharp voice transient by more than the 1 dB headroom (a bright voice
    # went from -2.0 dBTP in the master to -0.4 dBTP in the MP4). Test-encode the master; only if the AAC
    # copy is over the target, lower the limiter's ceiling by the excess and master again.
    ceiling, aac_tp = CEILING_DB, None
    for _ in range(3):
        run(["ffmpeg", "-y", "-loglevel", "error", "-i", out / "master.wav", "-c:a", "aac", "-b:a", "256k",
             "-ar", SR, "-ac", "2", out / "_aac.m4a"])
        _, aac_tp = lufs(out / "_aac.m4a")
        if aac_tp <= MASTER_TP - 0.3:
            break
        ceiling -= aac_tp - (MASTER_TP - 0.5)
        g = gain + (MASTER_LUFS - f_lufs) if abs(f_lufs - MASTER_LUFS) > 0.4 else gain
        run(["ffmpeg", "-y", "-loglevel", "error", "-i", out / "premaster.wav", "-af",
             f"volume={g:.2f}dB,{limiter(ceiling)}",
             "-ar", SR, "-c:a", "pcm_s24le", out / "master.wav"])
        f_lufs, f_tp = lufs(out / "master.wav")
    (out / "_aac.m4a").unlink(missing_ok=True)
    for tmp in ("_v.wav", "_m.wav"):
        (out / tmp).unlink(missing_ok=True)
    report = {"duration": duration, "voice_lufs": round(v_lufs, 2), "music_lufs_before_duck": round(v_lufs - MUSIC_BELOW_VOICE_LU, 2),
              "sfx_events": len(events), "impacts_ducked_on_words": on_word, "music": info, "master_lufs": f_lufs, "master_true_peak_db": f_tp,
              "limiter_ceiling_db": round(ceiling, 2), "aac_true_peak_db": aac_tp}
    save_json(out / "mix_report.json", report)
    print(f"[mix] {len(events)} sfx, music {info['bpm']} bpm / {info['bars']} bars, master {f_lufs:.1f} LUFS, peak {f_tp:.1f} dBTP")


if __name__ == "__main__":
    main(sys.argv[1])
