"""Re-space an already generated narration (no new synthesis): cut each line out of build/voice_raw.wav
at its recorded start/end and join them again with a new gap. Rewrites voice_raw.wav, voice.wav,
timings.json and captions.json. Usage: python respace.py <ep> <gap>"""
import sys, json, numpy as np, soundfile as sf
sys.path.insert(0, '/home/user/Shorts_HowItWorks')
from pipeline.narrate import process_voice, make_captions, _norm, KOKORO_SR, FPS
from pipeline.common import build_dir, ep_dir, load_json, save_json

ep, gap = sys.argv[1], float(sys.argv[2])
out = build_dir(ep)
script = load_json(ep_dir(ep) / "script.json")
tim = load_json(out / "timings.json")
raw, sr = sf.read(out / "voice_raw.wav", dtype="float32")
assert sr == KOKORO_SR, sr
t, pieces, lines = 0.0, [], []
for ln, sl in zip(tim["lines"], script["lines"]):
    assert ln["id"] == sl["id"]
    a = raw[int(round(ln["start"] * sr)): int(round(ln["end"] * sr))]
    shift = t - ln["start"]
    words = [{**w, "start": round(w["start"] + shift, 3), "end": round(w["end"] + shift, 3)} for w in ln["words"]]
    dur = len(a) / sr
    lines.append({**ln, "start": round(t, 3), "end": round(t + dur, 3), "words": words})
    pieces.append(a)
    g = float(sl.get("gap_after", gap))
    pieces.append(np.zeros(int(g * sr), dtype=np.float32))
    t += dur + g
t += float(script.get("tail", 0.0))
frames = int(np.ceil(t * FPS - 1e-6)); duration = frames / FPS
full = np.concatenate(pieces)
full = np.pad(full, (0, max(0, int(duration * sr) - len(full))))[: int(duration * sr)]
sf.write(out / "voice_raw.wav", full, sr, subtype="PCM_16")
process_voice(out / "voice_raw.wav", out / "voice.wav")
cues = {}
for ln in lines:
    cues[ln["id"]] = ln["start"]; cues[ln["id"] + ".end"] = ln["end"]
    seen = {}
    for w in ln["words"]:
        k = _norm(w["text"]); seen[k] = seen.get(k, 0) + 1
        cues[f"{ln['id']}:{k}" + (f"#{seen[k]}" if seen[k] > 1 else "")] = w["start"]
nw = sum(len(l["words"]) for l in lines)
save_json(out / "timings.json", {**tim, "frames": frames, "duration": duration, "words": nw, "wpm": round(nw / duration * 60, 1), "cues": cues, "lines": lines})
save_json(out / "captions.json", make_captions(lines))
print(f"[respace] gap {gap}: duration {duration:.2f}s ({frames} frames), {nw} words, {nw / duration * 60:.1f} wpm")
