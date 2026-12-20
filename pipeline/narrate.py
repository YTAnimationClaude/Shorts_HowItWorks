"""Step 1 — narration.

    python -m pipeline.narrate <episode-id>                      # free local Kokoro voice (default, always for drafts)
    python -m pipeline.narrate <episode-id> --engine elevenlabs --owner-approved "<owner's words, date>"   # paid, needs the owner's yes

Reads episodes/<ep>/script.json, speaks every line with the local Kokoro voice (free, no credits),
measures exactly when every word is spoken, and writes into episodes/<ep>/build/:

    voice.wav        processed narration, 48 kHz mono, full episode length
    timings.json     duration, per-line and per-word times, and the `cues` table the scene animates to
    captions.json    caption cards (1–3 words) with per-word times
    narration_qa.json  what a speech recogniser heard, line by line (the "by ear" check)

The animation, captions and sound effects are all timed from timings.json — never hand-typed times.
"""
from __future__ import annotations
import difflib, os, re, sys
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

from .common import SR, FPS, MODELS, VOICE_LUFS, build_dir, ep_dir, load_json, save_json, run

KOKORO_SR = 24000
LENGTH_TARGET = 32.5   # seconds; the finished file (YouTube shows it as 33 s at most). learn, 2026-12-20
MAX_WORDS, MAX_CHARS = 3, 16      # caption card limits (docs/STYLE_GUIDE.md § Captions)

_norm = lambda w: re.sub(r"[^a-z0-9']", "", w.lower().replace("’", "'"))


def synth_lines(script):
    from kokoro_onnx import Kokoro
    k = Kokoro(str(MODELS / "kokoro-v1.0.onnx"), str(MODELS / "voices-v1.0.bin"))
    voice, speed = script.get("voice", "am_michael"), float(script.get("speed", 1.0))
    out = []
    for ln in script["lines"]:
        text = ln.get("say", ln["text"])            # "say" = respelling for the voice; "text" = what captions show
        a, sr = k.create(text, voice=ln.get("voice", voice), speed=float(ln.get("speed", speed)), lang="en-us")
        assert sr == KOKORO_SR
        out.append(trim(np.asarray(a, dtype=np.float32)))
    return out


def synth_lines_elevenlabs(script, approval: str):
    """PAID VOICE — costs ElevenLabs credits (about one per character).

    Only reachable with:  python -m pipeline.narrate <ep> --engine elevenlabs --owner-approved "<what the owner said, and when>"
    The owner's rule (CLAUDE.md): never run this without the owner's yes in chat for this specific use.
    Voice, model and settings come from channel/voice.json so every episode sounds the same.
    Paid voice: Tyler (rPMkKgdwgIwqv4fXgR6N) since 2026-12-09, replacing Brian (191 wpm at speed 1.0 on episode 001).
    Run it ONCE per episode, then build with `--from sounds` so it is not generated again.
    """
    import json, os, subprocess, tempfile
    from .common import ROOT
    if not approval or len(approval.strip()) < 8:
        sys.exit("refusing: --owner-approved must quote the owner's approval for THIS use (see CLAUDE.md)")
    cfg = load_json(ROOT / "channel" / "voice.json")["paid"]
    lines = script["lines"]
    chars = sum(len(l.get("say", l["text"])) for l in lines)
    print(f"[narrate] ElevenLabs {cfg['voice_name']} / {cfg['model_id']}: {chars} characters ≈ {int(chars * cfg['credits_per_character'])} credits. Approval on record: {approval!r}")
    key = os.environ.get("ELEVENLABS_API_KEY", "proxy-injected")   # in the cloud container the proxy injects the real key
    out = []
    for i, ln in enumerate(lines):
        body = {"text": ln.get("say", ln["text"]), "model_id": cfg["model_id"], "voice_settings": cfg["voice_settings"]}
        if i > 0: body["previous_text"] = lines[i - 1].get("say", lines[i - 1]["text"])
        # No "next_text" (2026-12-08): with it, ElevenLabs often starts saying the next line at the end of
        # this clip, so the next line's first sound was heard twice, like a stutter ("s ... Some of it").
        # Seen on 005-smoke-alarm-scatter-chamber. drop_tail_stray() below removes any such sound that still appears.
        with tempfile.NamedTemporaryFile(suffix=".pcm") as f:
            r = subprocess.run(["curl", "-sS", "-f", "-X", "POST", "-H", f"xi-api-key: {key}", "-H", "content-type: application/json",
                                "-d", json.dumps(body), "-o", f.name,
                                f"https://api.elevenlabs.io/v1/text-to-speech/{cfg['voice_id']}?output_format={cfg['output_format']}"],
                               capture_output=True, text=True)
            if r.returncode != 0:
                sys.exit(f"ElevenLabs request failed for line {ln['id']}: {r.stderr.strip()}")
            pcm = np.fromfile(f.name, dtype="<i2").astype(np.float32) / 32768.0
        out.append(trim(pcm))
    return out


def trim(a, thresh_db=-42.0, pad=0.02):
    """Strip Kokoro's leading/trailing silence so pauses are set by the script, not by the model."""
    win = int(KOKORO_SR * 0.01)
    n = len(a) // win
    rms = np.sqrt((a[: n * win].reshape(n, win) ** 2).mean(axis=1) + 1e-12)
    loud = np.where(20 * np.log10(rms) > thresh_db)[0]
    if len(loud) == 0:
        return a
    s = max(0, loud[0] * win - int(pad * KOKORO_SR))
    e = min(len(a), (loud[-1] + 1) * win + int(pad * 2 * KOKORO_SR))
    a = a[s:e].copy()
    f = int(0.008 * KOKORO_SR)
    a[:f] *= np.linspace(0, 1, f); a[-f:] *= np.linspace(1, 0, f)
    return a


def drop_tail_stray(a, words, max_len=0.12, min_gap=0.10, after_last=0.35, pad=0.04):
    """Cut a short sound left alone after a line's last word (the start of the next line, a click, a breath).

    The same measure as pipeline/stray_check.py (5 ms steps, loud = within 38 dB of the line's loud parts): at most
    `max_len` long, after at least `min_gap` of quiet, and starting at least `after_last` after the start of the
    line's last word as the recogniser placed it, so the end of a real last word is never taken.
    Returns (audio, list of what was cut)."""
    hop = int(KOKORO_SR * 0.005)
    cuts = []
    while True:
        n = len(a) // hop
        if n < 10:
            break
        db = 20 * np.log10(np.sqrt((a[: n * hop].astype(np.float64).reshape(n, hop) ** 2).mean(axis=1)) + 1e-9)
        loud = np.where(db > max(np.percentile(db, 95) - 38.0, -70.0))[0]
        if len(loud) < 2:
            break
        breaks = np.where(np.diff(loud) > 3)[0]          # dips of up to 15 ms belong to the same sound
        if len(breaks) == 0:
            break
        s0, prev_end = loud[breaks[-1] + 1], loud[breaks[-1]]
        length, gap = (loud[-1] + 1 - s0) * 0.005, (s0 - prev_end - 1) * 0.005
        last_start = words[-1]["start"] if words else 0.0
        if not (length <= max_len and gap >= min_gap and s0 * 0.005 - last_start >= after_last):
            break
        cut = min(len(a), (prev_end + 1) * hop + int(pad * KOKORO_SR))
        a = a[:cut].copy()
        f = min(len(a), int(0.008 * KOKORO_SR))
        a[-f:] *= np.linspace(1, 0, f)
        cuts.append({"at": round(float(s0) * 0.005, 3), "length": round(float(length), 3), "after_quiet": round(float(gap), 3)})
    end = len(a) / KOKORO_SR
    for w in words:
        w["end"] = min(w["end"], end); w["start"] = min(w["start"], w["end"])
    return a, cuts


def align_words(model, audio24, text):
    """Word start/end times (seconds, relative to this line) for the words of `text`."""
    a16 = resample_poly(audio24, 2, 3).astype(np.float32)
    segs, _ = model.transcribe(a16, word_timestamps=True, language="en", beam_size=5,
                               initial_prompt=text, condition_on_previous_text=False, vad_filter=False)
    heard = []
    for s in segs:
        for w in s.words:
            tok = w.word.strip()
            if tok.startswith("-") and heard:      # "spring -loaded" -> "spring-loaded"
                heard[-1] = (heard[-1][0] + tok, heard[-1][1], float(w.end))
            else:
                heard.append((tok, float(w.start), float(w.end)))
    words = text.split()
    dur = len(audio24) / KOKORO_SR
    A, B = [_norm(w) for w in words], [_norm(h[0]) for h in heard]
    times = [None] * len(words)
    sm = difflib.SequenceMatcher(a=A, b=B, autojunk=False)
    matched = 0
    for i, j, n in sm.get_matching_blocks():
        for k in range(n):
            times[i + k] = (heard[j + k][1], heard[j + k][2]); matched += 1
    # fill gaps by sharing the time between known neighbours in proportion to word length
    i = 0
    while i < len(words):
        if times[i] is not None:
            i += 1; continue
        j = i
        while j < len(words) and times[j] is None:
            j += 1
        t0 = times[i - 1][1] if i > 0 else 0.0
        t1 = times[j][0] if j < len(words) else dur
        lens = np.array([max(1, len(A[k])) for k in range(i, j)], dtype=float)
        edges = t0 + (t1 - t0) * np.concatenate([[0], np.cumsum(lens) / lens.sum()])
        for k in range(i, j):
            times[k] = (float(edges[k - i]), float(edges[k - i + 1]))
        i = j
    # monotonic clean-up
    out, prev = [], 0.0
    for w, (s, e) in zip(words, times):
        s = min(max(s, prev), dur); e = min(max(e, s + 0.04), dur)
        out.append({"text": w, "start": s, "end": e}); prev = s
    heard_text = " ".join(h[0] for h in heard)
    return out, heard_text, matched / max(1, len(words))


def process_voice(raw_path, out_path):
    """Broadcast-style voice chain: clean lows, add presence, even out level, set loudness."""
    chain = ",".join([
        f"aresample={SR}:resampler=soxr",
        "highpass=f=85",
        "equalizer=f=260:t=q:w=1.0:g=-2.0",       # reduce boxiness
        "equalizer=f=3800:t=q:w=1.2:g=2.0",       # presence
        "equalizer=f=9500:t=q:w=0.9:g=1.5",       # air (Kokoro tops out at 12 kHz)
        "acompressor=threshold=-20dB:ratio=3:attack=6:release=110:makeup=2",
        "deesser=i=0.25",
        f"loudnorm=I={VOICE_LUFS}:TP=-2:LRA=7",
        f"aresample={SR}",
    ])
    run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw_path, "-af", chain, "-ac", "1", "-ar", SR, "-c:a", "pcm_s24le", out_path])


def make_captions(lines):
    """Group words into cards of 1–3 words; never across a sentence end or a long pause."""
    cards = []
    for ln in lines:
        ws = ln["words"]
        # emphasis phrases: colour every word of the phrase, and keep the phrase on one card
        emph_at, phrase_len = {}, {}
        for phrase, colour in (ln.get("emph") or {}).items():
            toks = [_norm(p) for p in phrase.split()]
            for i in range(len(ws) - len(toks) + 1):
                if [_norm(w["text"]) for w in ws[i:i + len(toks)]] == toks:
                    for k in range(len(toks)):
                        emph_at[i + k] = colour
                    phrase_len[i] = len(toks)
        cur = []
        def flush():
            if cur:
                cards.append({"line": ln["id"], "words": cur.copy()}); cur.clear()
        for i, w in enumerate(ws):
            shown = re.sub(r"[.,;:!?…]+$", "", w["text"]).replace("—", "").strip()
            if not shown:
                continue
            item = {"text": shown, "start": round(w["start"], 3), "end": round(w["end"], 3)}
            if i in emph_at:
                item["emph"] = emph_at[i]
            chars = sum(len(x["text"]) for x in cur) + len(cur) + len(shown)
            n_phrase = phrase_len.get(i, 1)        # words that must stay together starting here
            if cur and (len(cur) + n_phrase > MAX_WORDS or chars > MAX_CHARS):
                flush()
            cur.append(item)
            ends_clause = bool(re.search(r"[.,;:!?…]$", w["text"]))
            pause = (ws[i + 1]["start"] - w["end"]) if i + 1 < len(ws) else 1.0
            if ends_clause or pause > 0.28:
                flush()
        flush()
    # A card stays up until the next one starts (no flicker), unless there is a real pause.
    for i, c in enumerate(cards):
        c["start"] = c["words"][0]["start"]
        last = c["words"][-1]["end"]
        nxt = cards[i + 1]["words"][0]["start"] if i + 1 < len(cards) else last + 0.25
        c["end"] = round(nxt if nxt - last < 0.45 else last + 0.2, 3)
    # Avoid a single short word left alone when it can join its neighbour.
    return cards


def main(ep, engine="kokoro", approval=""):
    script = load_json(ep_dir(ep) / "script.json")
    out = build_dir(ep)
    shown = f"voice={script.get('voice')} speed={script.get('speed')}" if engine == "kokoro" else "voice and settings from channel/voice.json"
    print(f"[narrate] {ep}: {len(script['lines'])} lines, engine={engine}, {shown}")
    if engine == "elevenlabs":
        audio = synth_lines_elevenlabs(script, approval)
    elif engine == "kokoro":
        audio = synth_lines(script)
    else:
        sys.exit(f"unknown engine {engine!r} (kokoro | elevenlabs)")

    from faster_whisper import WhisperModel
    asr = WhisperModel("small.en", device="cpu", compute_type="int8")

    gap = float(script.get("gap", 0.16))
    t = float(script.get("lead", 0.0))
    lines, pieces, qa = [], [], []
    if t > 0:
        pieces.append(np.zeros(int(t * KOKORO_SR), dtype=np.float32))
    for ln, a in zip(script["lines"], audio):
        words, heard, score = align_words(asr, a, ln["text"])
        a, strays = drop_tail_stray(a, words)
        dur = len(a) / KOKORO_SR
        for w in words:
            w["start"] = round(w["start"] + t, 3); w["end"] = round(w["end"] + t, 3)
        lines.append({"id": ln["id"], "text": ln["text"], "start": round(t, 3), "end": round(t + dur, 3), "words": words, "emph": ln.get("emph")})
        qa.append({"id": ln["id"], "script": ln["text"], "heard": heard, "match": round(score, 3), "stray_cut": strays})
        flag = "" if score >= 0.999 else "   <-- CHECK"
        print(f"  {ln['id']:>8} {t:6.2f}-{t + dur:6.2f}  match={score:.2f}  heard: {heard}{flag}")
        for c in strays:
            print(f"           cut a stray sound after the last word: {c['length']:.2f}s at {c['at']:.2f}s, after {c['after_quiet']:.2f}s of quiet")
        pieces.append(a)
        g = float(ln.get("gap_after", gap))
        pieces.append(np.zeros(int(g * KOKORO_SR), dtype=np.float32))
        t += dur + g
    t += float(script.get("tail", 0.0))
    # Episode length = narration length, rounded up to a whole frame.
    frames = int(np.ceil(t * FPS - 1e-6))
    duration = frames / FPS
    full = np.concatenate(pieces)
    full = np.pad(full, (0, max(0, int(duration * KOKORO_SR) - len(full))))[: int(duration * KOKORO_SR)]
    sf.write(out / "voice_raw.wav", full, KOKORO_SR, subtype="PCM_16")
    # Stutter check (owner, 2026-12-08): no short piece of a word left alone before a pause, anywhere in the narration.
    from .stray_check import strays
    found = strays(full, KOKORO_SR)
    for x in found:
        print(f"[narrate] STUTTER at {x['at']:.2f}s: a {x['length'] * 1000:.0f} ms sound alone before a {x['pause_after']:.2f}s pause")
    if found and os.environ.get("STUTTER_OK") != "1":
        sys.exit("[narrate] STOP: the narration stutters (see above). Fix the cut and rebuild from the saved lines; never a new take.")
    process_voice(out / "voice_raw.wav", out / "voice.wav")

    cues = {}
    for ln in lines:
        cues[ln["id"]] = ln["start"]
        cues[ln["id"] + ".end"] = ln["end"]
        seen = {}
        for w in ln["words"]:
            key = _norm(w["text"])
            seen[key] = seen.get(key, 0) + 1
            cues[f"{ln['id']}:{key}" + (f"#{seen[key]}" if seen[key] > 1 else "")] = w["start"]
    nwords = sum(len(l["words"]) for l in lines)
    save_json(out / "timings.json", {"episode": ep, "fps": FPS, "frames": frames, "duration": duration, "words": nwords,
                                     "wpm": round(nwords / duration * 60, 1), "cues": cues, "lines": lines})
    save_json(out / "captions.json", make_captions(lines))
    save_json(out / "narration_qa.json", qa)
    print(f"[narrate] duration {duration:.2f}s ({frames} frames), {nwords} words, {nwords / duration * 60:.0f} wpm")
    if duration > LENGTH_TARGET:   # learn, 2026-12-20: videos of 31 s or less on YouTube did best, 34-36 s worst
        print(f"[narrate] LENGTH: {duration:.2f}s is over the channel's {LENGTH_TARGET} s target (docs/SCRIPT_GUIDE.md). "
              + ("Cut words or a sentence now: Tyler runs at about the free voice's pace, so the paid take will be as long."
                 if engine == "kokoro" else "Tighten the line gaps of this same take (gap 0.2, never below 0.15) and rebuild --from sounds; never re-narrate."))
    bad = [q["id"] for q in qa if q["match"] < 0.999]
    if bad:
        print(f"[narrate] WARNING: the recogniser did not hear these lines word-for-word: {bad} — listen/inspect, respell with \"say\" if needed")


if __name__ == "__main__":
    argv = sys.argv[1:]
    opt = lambda k, d="": argv[argv.index(k) + 1] if k in argv else d
    main(next(a for a in argv if not a.startswith("--")), engine=opt("--engine", "kokoro"), approval=opt("--owner-approved"))
