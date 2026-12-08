#!/usr/bin/env python3
"""Stutter check: find a short sound left alone just before a pause that is followed by speech.

    python3 stray_check.py <narration.wav> [timings.json]     exit 0 = clean, 1 = strays found

Owner, 2026-12-08: "when the voice starts a new phrase, it says the first letter of the new word, like a stutter".
Two causes were found: (1) a line voiced with the next line's text as context (ElevenLabs `next_text`) began that
next line at the end of its clip, so the first sound was heard twice (Glass Gearbox); (2) silence inserted between
sentences was cut at the service's word times, which run late, so the cut fell inside the next word's first sound
("B ... [silence] ... Back", Map Says So, ellis-island-new-jersey). Both leave the same mark: a sound of at most
about 0.12 s, with quiet before it and, right after it, a pause the pipeline inserted (digital silence, at least
0.05 s), then the next word. A word's own short pieces (a final "p" after its closure, "But" before "each") are
followed by the natural quiet of the voice, not by digital silence: tested on 26 Glass Gearbox, 72 Map Says So,
25 Lobe & Behold and other channels' narrations, the stutters had 87 ms or more of digital silence after them,
real speech 12 ms or less.

With a timings file (any JSON with word lists whose items have "start" or "t" in seconds), the word after each
stray is named. Run it on the narration before it is mixed; music and effects hide the quiet it looks for.
"""
import json, sys
import numpy as np, soundfile as sf

MAX_LEN, QUIET_BEFORE, QUIET_AFTER, AUDIBLE_DB, LOUD_DB = 0.12, 0.10, 0.08, 32.0, 38.0
DIGITAL_SILENCE_DB, MIN_SILENCE = -80.0, 0.05   # an inserted pause: samples at true digital silence
HOP = 0.005


def _silent_run(seg):
    """Longest run of samples at digital silence, in samples."""
    z = np.abs(seg) < 10 ** (DIGITAL_SILENCE_DB / 20)
    if not z.any():
        return 0
    edges = np.diff(np.concatenate([[0], z.astype(np.int8), [0]]))
    return int((np.where(edges == -1)[0] - np.where(edges == 1)[0]).max())


def strays(x, sr):
    if x.ndim > 1:
        x = x.mean(axis=1)
    h = int(sr * HOP); n = len(x) // h
    if n < 10:
        return []
    db = 20 * np.log10(np.sqrt((x[: n * h].reshape(n, h).astype(np.float64) ** 2).mean(axis=1)) + 1e-9)
    ref = np.percentile(db, 95)
    loud = db > max(ref - LOUD_DB, -70.0)
    regions, i = [], 0                                   # loud regions, joining dips under 15 ms
    while i < n:
        if loud[i]:
            j = i
            while j < n and loud[j]: j += 1
            if regions and i - regions[-1][1] <= 3: regions[-1][1] = j
            else: regions.append([i, j])
            i = j
        else:
            i += 1
    out = []
    for k in range(1, len(regions) - 1):
        a, b = regions[k]
        before = (a - regions[k - 1][1]) * HOP; after = (regions[k + 1][0] - b) * HOP; length = (b - a) * HOP
        if length <= MAX_LEN and before >= QUIET_BEFORE and after >= QUIET_AFTER and db[a:b].max() >= ref - AUDIBLE_DB \
                and _silent_run(x[b * h:regions[k + 1][0] * h]) >= MIN_SILENCE * sr:
            out.append({"at": round(a * HOP, 3), "length": round(length, 3), "quiet_before": round(before, 3),
                        "pause_after": round(after, 3), "next_speech": round(regions[k + 1][0] * HOP, 3)})
    return out


def word_starts(obj):
    found = []
    def walk(o):
        if isinstance(o, dict):
            for key in ("words",):
                if isinstance(o.get(key), list):
                    for w in o[key]:
                        if isinstance(w, dict):
                            t = w.get("start", w.get("t", w.get("s")))
                            txt = w.get("text", w.get("w", w.get("word", "")))
                            if isinstance(t, (int, float)): found.append((float(t), str(txt)))
            for v in o.values(): walk(v)
        elif isinstance(o, list):
            for v in o: walk(v)
    walk(obj)
    return sorted(set(found))


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    x, sr = sf.read(sys.argv[1], dtype="float32")
    words = word_starts(json.load(open(sys.argv[2]))) if len(sys.argv) > 2 else []
    found = strays(x, sr)
    for s in found:
        nxt = min(words, key=lambda w: abs(w[0] - s["next_speech"]))[1] if words else "?"
        print(f"STUTTER at {s['at']:.2f}s: a {s['length'] * 1000:.0f} ms sound alone before a {s['pause_after']:.2f}s pause, then \"{nxt}\" at {s['next_speech']:.2f}s")
    print(f"stray_check: {len(found)} stray sound(s) in {sys.argv[1]}" + ("" if found else " (clean)"))
    sys.exit(1 if found else 0)


if __name__ == "__main__":
    main()
