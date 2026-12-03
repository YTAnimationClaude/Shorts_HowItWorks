"""Procedural sound effects — every sound is synthesised here from maths, so there is nothing to
license, download or credit. All functions return stereo float32 arrays at 48 kHz, peak-normalised
to -6 dBFS; the mixer applies each event's gain.

The palette is deliberately small and mechanical: clicks, ticks, thunks, a slide, a whoosh, and two
"status" sounds (ding = correct/open, buzz = blocked). Reusing the same palette in every episode is
part of the channel's sound identity (docs/STYLE_GUIDE.md § Sound).

    python -m pipeline.sfx            # writes one WAV per sound to .cache/sfx/ for auditioning
"""
from __future__ import annotations
import numpy as np
from scipy.signal import butter, sosfilt, sosfiltfilt

SR = 48000
_rng = lambda seed: np.random.default_rng(seed)


def _t(dur):
    return np.arange(int(dur * SR)) / SR


def _bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], btype="band", fs=SR, output="sos"), x)


def _lp(x, f, order=2):
    return sosfilt(butter(order, f, btype="low", fs=SR, output="sos"), x)


def _hp(x, f, order=2):
    return sosfilt(butter(order, f, btype="high", fs=SR, output="sos"), x)


def _norm(x, peak=0.5):
    m = np.max(np.abs(x)) + 1e-9
    return (x * (peak / m)).astype(np.float32)


def _stereo(mono, pan=0.0, width=0.0, seed=0):
    """Equal-power pan (-1..1). `width` adds a few ms of decorrelation for a wider image."""
    a = (pan + 1) * np.pi / 4
    L, R = mono * np.cos(a), mono * np.sin(a)
    if width > 0:
        d = int(width * 0.004 * SR)
        R = np.concatenate([np.zeros(d), R])[: len(L)]
    return np.stack([L, R], axis=1).astype(np.float32)


def _modal(freqs, decays, amps, dur, seed=0, strike_ms=1.5, noise=0.6):
    """Struck-object model: a short noise burst plus a handful of decaying partials."""
    t = _t(dur)
    y = np.zeros_like(t)
    for f, d, a in zip(freqs, decays, amps):
        y += a * np.sin(2 * np.pi * f * t) * np.exp(-t / d)
    n = _rng(seed).standard_normal(len(t)) * np.exp(-t / (strike_ms / 1000))
    y += noise * _hp(n, 1800)
    y[: int(0.0006 * SR)] *= np.linspace(0, 1, int(0.0006 * SR))
    return y


# ---------------------------------------------------------------------------------------- the palette
def click(pitch=1.0, pan=0.0, seed=1, **_):
    """Small metal part seating — a pin dropping into a cut."""
    p = pitch * (1 + 0.03 * (_rng(seed).random() - 0.5))
    y = _modal([2150 * p, 3480 * p, 5250 * p, 7900 * p], [0.022, 0.016, 0.011, 0.007], [1, 0.7, 0.5, 0.3], 0.12, seed)
    return _stereo(_norm(y), pan)


def tick(pitch=1.0, pan=0.0, seed=2, **_):
    """Soft tonal blip — one item confirmed. Raise `pitch` step by step for a rising run."""
    f = 880 * pitch
    y = _modal([f, f * 2.76, f * 5.4], [0.09, 0.04, 0.02], [1, 0.35, 0.15], 0.3, seed, noise=0.25)
    return _stereo(_norm(y), pan)


def ding(pitch=1.0, pan=0.0, seed=3, **_):
    """Success: everything lines up / it opens."""
    f = 1318.5 * pitch
    t = _t(1.1)
    y = _modal([f, f * 1.5, f * 2.0, f * 3.01], [0.42, 0.34, 0.22, 0.12], [1, 0.55, 0.3, 0.12], 1.1, seed, noise=0.12)
    y += 0.5 * np.sin(2 * np.pi * f * 0.5 * t) * np.exp(-t / 0.3)
    return _stereo(_norm(y), pan, width=1)


def pop(pitch=1.0, pan=0.0, **_):
    """A label appearing."""
    t = _t(0.09)
    f = (420 + 620 * (t / t[-1]) ** 0.6) * pitch
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.028)
    return _stereo(_norm(y), pan)


def thunk(pitch=1.0, pan=0.0, seed=5, **_):
    """Something heavy stopping dead — a blocked part."""
    t = _t(0.28)
    f = (120 - 55 * np.minimum(1, t / 0.08)) * pitch
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.06)
    y += 0.5 * _lp(_rng(seed).standard_normal(len(t)), 900) * np.exp(-t / 0.018)
    y += 0.25 * _modal([1600 * pitch, 2900 * pitch], [0.02, 0.012], [1, 0.6], 0.28, seed, noise=0.3)
    return _stereo(_norm(y), pan)


def clunk(pitch=1.0, pan=0.0, seed=6, **_):
    """A mechanism completing its travel — the plug turning home, a bolt sliding back."""
    a = thunk(pitch * 0.9, seed=seed)[:, 0]
    b = _modal([1250 * pitch, 2300 * pitch, 3900 * pitch], [0.05, 0.03, 0.02], [1, 0.6, 0.35], 0.3, seed + 1, noise=0.5)
    y = np.zeros(int(0.45 * SR))
    y[: len(a)] += a
    o = int(0.055 * SR)
    y[o : o + len(b)] += 0.75 * b / (np.max(np.abs(b)) + 1e-9) * 0.5
    return _stereo(_norm(y), pan, width=0.5)


def buzz(pitch=1.0, pan=0.0, **_):
    """Blocked / wrong: two short low pulses."""
    t = _t(0.34)
    sq = np.sign(np.sin(2 * np.pi * 138 * pitch * t)) * 0.6 + np.sin(2 * np.pi * 69 * pitch * t) * 0.6
    env = ((t < 0.12) | ((t > 0.17) & (t < 0.31))).astype(float)
    env = _lp(env, 120)
    return _stereo(_norm(_lp(sq, 1400) * env), pan)


def whoosh(dur=0.5, pan=0.0, seed=7, **_):
    """Air movement for a cut or a fast camera move. Sweeps left to right slightly."""
    dur = max(0.25, float(dur))
    n = int(dur * SR)
    x = _rng(seed).standard_normal(n)
    u = np.linspace(0, 1, n)
    fc = 300 * (2600 / 300) ** np.sin(np.pi * u ** 0.8)      # centre frequency up then down
    # time-varying state-variable band-pass
    y = np.zeros(n); lo = bd = 0.0
    q = 0.9
    for i in range(n):
        f = 2 * np.sin(np.pi * fc[i] / SR)
        hi = x[i] - lo - q * bd
        bd += f * hi
        lo += f * bd
        y[i] = bd
    y *= np.sin(np.pi * u) ** 1.6
    a = (np.clip(pan + (u - 0.5) * 0.9, -1, 1) + 1) * np.pi / 4
    st = np.stack([y * np.cos(a), y * np.sin(a)], axis=1)
    return _norm(st)


def slide(dur=0.8, pan=0.0, reverse=False, seed=8, **_):
    """Metal sliding on metal — a key going in (or, reversed, coming out)."""
    dur = max(0.2, float(dur))
    n = int(dur * SR)
    x = _rng(seed).standard_normal(n)
    y = _bp(x, 2200, 7500) * 0.8 + _bp(x, 700, 1500) * 0.4
    u = np.linspace(0, 1, n)
    env = np.minimum(1, u / 0.08) * (1 - u ** 3) * (0.75 + 0.25 * np.sin(2 * np.pi * 31 * u * dur))
    y = y * env
    if reverse:
        y = y[::-1]
    return _stereo(_norm(y), pan, width=0.6)


def turn(dur=0.6, pan=0.0, seed=9, **_):
    """A part rotating under load: low friction rumble with a fine ratchet."""
    dur = max(0.25, float(dur))
    n = int(dur * SR)
    t = np.arange(n) / SR
    u = t / dur
    y = _lp(_rng(seed).standard_normal(n), 420) * np.sin(np.pi * u) ** 0.7
    ratchet = np.zeros(n)
    for k in np.arange(0.03, dur - 0.05, 0.034):
        i = int(k * SR)
        c = _modal([2600, 4100], [0.006, 0.004], [1, 0.6], 0.03, seed + int(k * 1000), noise=0.4)
        ratchet[i : i + len(c)] += c[: n - i] * 0.35
    return _stereo(_norm(y + ratchet), pan, width=0.5)


def shimmer(pitch=1.0, pan=0.0, seed=10, **_):
    """The signature: the shell turning to glass."""
    t = _t(1.3)
    r = _rng(seed)
    y = np.zeros_like(t)
    for f in [1760, 2217, 2637, 3520, 4435, 5274]:
        f *= pitch * (1 + 0.004 * (r.random() - 0.5))
        y += np.sin(2 * np.pi * f * t + r.random() * 6.28) * np.exp(-t / (0.25 + 0.5 * r.random())) / (f / 1760) ** 0.7
    y *= np.minimum(1, t / 0.06)
    sparkle = _hp(r.standard_normal(len(t)), 6000) * np.exp(-t / 0.18) * 0.12
    return _stereo(_norm(y + sparkle), pan, width=1)


PALETTE = {f.__name__: f for f in (click, tick, ding, pop, thunk, clunk, buzz, whoosh, slide, turn, shimmer)}


def render(event: dict) -> np.ndarray:
    name = event["sfx"]
    if name not in PALETTE:
        raise SystemExit(f"unknown sfx '{name}' — palette: {sorted(PALETTE)}")
    kw = {k: v for k, v in event.items() if k not in ("sfx", "t", "gain")}
    kw.setdefault("seed", int(event.get("t", 0) * 1000) % 100000 + 1)
    return PALETTE[name](**kw)


if __name__ == "__main__":
    import soundfile as sf
    from .common import ROOT
    out = ROOT / ".cache" / "sfx"
    out.mkdir(parents=True, exist_ok=True)
    for name, fn in PALETTE.items():
        sf.write(out / f"{name}.wav", fn(), SR)
        print("wrote", out / f"{name}.wav")
