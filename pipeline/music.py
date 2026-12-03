"""Procedural music bed — original, generated from maths, nothing to license.

One fixed recipe for the whole channel (that is the sonic identity): a slow warm pad over four chords,
a soft clockwork pulse, and a sub. The tempo is fitted so the episode is a whole number of 4-bar
cycles, which makes the video loop musically as well as visually.

    from pipeline.music import make_bed
    bed = make_bed(duration_seconds, seed=episode_number)     # stereo float32 @ 48 kHz
"""
from __future__ import annotations
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
A4 = 440.0
midi = lambda n: A4 * 2 ** ((n - 69) / 12)

# D minor colour, no thirds clashing with speech range: Dm9 | Bbmaj7 | Fmaj9 | Csus
CHORDS = [
    {"root": 38, "notes": [57, 60, 64, 65, 69]},   # D2 | A3 C4 E4 F4 A4
    {"root": 34, "notes": [58, 62, 65, 69]},        # Bb1 | Bb3 D4 F4 A4
    {"root": 41, "notes": [57, 60, 64, 67]},        # F2 | A3 C4 E4 G4
    {"root": 36, "notes": [55, 60, 62, 67]},        # C2 | G3 C4 D4 G4
]


def _lp(x, f):
    return sosfilt(butter(2, f, btype="low", fs=SR, output="sos"), x, axis=0)


def _hp(x, f):
    return sosfilt(butter(2, f, btype="high", fs=SR, output="sos"), x, axis=0)


def fit_tempo(duration, lo=84, hi=104):
    """Pick bars (multiple of 4) and BPM so that bars * 4 beats == duration exactly."""
    best = None
    for bars in range(4, 200, 4):
        bpm = bars * 4 * 60 / duration
        if lo <= bpm <= hi:
            best = (bars, bpm); break
    if best is None:   # very short/long clips: nearest
        bars = max(4, int(round(duration * 94 / 240 / 4)) * 4)
        best = (bars, bars * 240 / duration)
    return best


def make_bed(duration: float, seed: int = 1) -> np.ndarray:
    rng = np.random.default_rng(seed)
    n = int(round(duration * SR))
    bars, bpm = fit_tempo(duration)
    bar = duration / bars
    beat = bar / 4
    t = np.arange(n) / SR
    out = np.zeros((n, 2))

    def add(sig, start, pan=0.0):
        i = int(start * SR)
        if i >= n:
            return
        sig = sig[: n - i]
        a = (pan + 1) * np.pi / 4
        out[i : i + len(sig), 0] += sig * np.cos(a)
        out[i : i + len(sig), 1] += sig * np.sin(a)

    # --- pad: each chord swells in and out over a bar, overlapping its neighbours (wraps around the loop)
    for b in range(bars):
        ch = CHORDS[b % 4]
        L = int((bar * 1.5) * SR)
        tt = np.arange(L) / SR
        env = np.sin(np.pi * np.clip(tt / (bar * 1.5), 0, 1)) ** 1.5
        for k, note in enumerate(ch["notes"]):
            f = midi(note)
            v = np.zeros(L)
            for det in (-0.0035, 0.0, 0.004):
                ph = rng.random() * 6.28
                for h, amp in ((1, 1.0), (2, 0.32), (3, 0.14), (4, 0.06)):
                    v += amp * np.sin(2 * np.pi * f * (1 + det) * h * tt + ph * h)
            v *= env * (0.9 + 0.1 * np.sin(2 * np.pi * 0.23 * tt + k))
            start = b * bar - bar * 0.25
            pan = (k / (len(ch["notes"]) - 1) - 0.5) * 1.1
            sig = v * 0.05
            if start < 0:                       # wrap the head of the first chord to the end -> seamless loop
                cut = int(-start * SR)
                add(sig[:cut], duration + start, pan); add(sig[cut:], 0, pan)
            elif start + L / SR > duration:     # wrap the tail of the last chord to the beginning
                keep = int((duration - start) * SR)
                add(sig[:keep], start, pan); add(sig[keep:], 0, pan)
            else:
                add(sig, start, pan)
    out[:] = _lp(out, 2600)

    # --- sub: root on the bar, soft
    sub = np.zeros(n)
    for b in range(bars):
        f = midi(CHORDS[b % 4]["root"])
        L = int(bar * SR)
        tt = np.arange(L) / SR
        s = np.sin(2 * np.pi * f * tt) * np.minimum(1, tt / 0.04) * np.exp(-tt / (bar * 0.7)) * 0.16
        i = int(b * bar * SR)
        sub[i : i + L] += s[: n - i]
    out += sub[:, None]

    # --- clockwork pulse: eighth-note plucks walking through the chord, alternating sides
    for b in range(bars):
        ch = CHORDS[b % 4]["notes"]
        for e in range(8):
            if e in (3,):       # leave a breath
                continue
            note = ch[(e * 2 + b) % len(ch)] + (12 if e % 4 == 2 else 0)
            f = midi(note)
            L = int(0.5 * SR)
            tt = np.arange(L) / SR
            p = (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * 2 * f * tt) + 0.14 * np.sin(2 * np.pi * 3 * f * tt)) * np.exp(-tt / 0.11) * np.minimum(1, tt / 0.003)
            vel = 0.07 * (1.0 if e % 2 == 0 else 0.6) * (0.9 + 0.2 * rng.random())
            add(p * vel, b * bar + e * beat / 2, pan=0.55 if e % 2 else -0.55)
            add(p * vel * 0.35, b * bar + e * beat / 2 + beat * 0.75, pan=-0.55 if e % 2 else 0.55)   # echo

    # --- soft kick on 1 and 3, tick on the off-beats (very low: it should be felt, not noticed)
    for b in range(bars):
        for q in range(4):
            start = b * bar + q * beat
            if q in (0, 2):
                L = int(0.25 * SR); tt = np.arange(L) / SR
                k = np.sin(2 * np.pi * np.cumsum(48 + 60 * np.exp(-tt / 0.03)) / SR) * np.exp(-tt / 0.09)
                add(k * 0.2, start)
            L = int(0.03 * SR); tt = np.arange(L) / SR
            h = rng.standard_normal(L) * np.exp(-tt / 0.006)
            add(_hp(h, 7000) * 0.022, start + beat / 2, pan=0.3 if q % 2 else -0.3)

    out = _hp(out, 30)
    peak = np.max(np.abs(out)) + 1e-9
    return (out * (0.5 / peak)).astype(np.float32), {"bars": bars, "bpm": round(bpm, 2)}


if __name__ == "__main__":
    import sys, soundfile as sf
    from .common import ROOT
    d = float(sys.argv[1]) if len(sys.argv) > 1 else 32.0
    bed, info = make_bed(d)
    (ROOT / ".cache").mkdir(exist_ok=True)
    sf.write(ROOT / ".cache" / "bed.wav", bed, SR)
    print("wrote .cache/bed.wav", info)
