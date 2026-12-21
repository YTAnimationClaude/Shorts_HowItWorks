# Re-space the lines of an already-recorded take (no new narration): new uniform gap between lines.
import sys, json, numpy as np, soundfile as sf
sys.path.insert(0, '/home/user/Shorts_HowItWorks')
from pipeline.common import ep_dir, build_dir, load_json, save_json
from pipeline import narrate as N
ep, gap = sys.argv[1], float(sys.argv[2])
out = build_dir(ep)
tm = load_json(out / 'timings.json')
raw, sr = sf.read(out / 'voice_raw.wav', dtype='float32')
assert sr == N.KOKORO_SR
script = load_json(ep_dir(ep) / 'script.json')
gaps = {ln['id']: ln.get('gap_after') for ln in script['lines']}
pieces, t, lines = [], 0.0, []
for ln in tm['lines']:
    a = raw[int(round(ln['start'] * sr)): int(round(ln['end'] * sr))]
    d = t - ln['start']
    words = [{**w, 'start': round(w['start'] + d, 3), 'end': round(w['end'] + d, 3)} for w in ln['words']]
    lines.append({**ln, 'start': round(t, 3), 'end': round(t + len(a) / sr, 3), 'words': words})
    g = gaps.get(ln['id']); g = gap if g is None else float(g)
    pieces += [a, np.zeros(int(g * sr), dtype=np.float32)]
    t += len(a) / sr + g
frames = int(np.ceil(t * N.FPS - 1e-6)); duration = frames / N.FPS
full = np.concatenate(pieces); full = np.pad(full, (0, max(0, int(duration * sr) - len(full))))[: int(duration * sr)]
from pipeline.stray_check import strays
found = strays(full, sr)
if found: sys.exit(f'STUTTER {found}')
sf.write(out / 'voice_raw.wav', full, sr, subtype='PCM_16')
N.process_voice(out / 'voice_raw.wav', out / 'voice.wav')
cues = {}
for ln in lines:
    cues[ln['id']] = ln['start']; cues[ln['id'] + '.end'] = ln['end']; seen = {}
    for w in ln['words']:
        k = N._norm(w['text']); seen[k] = seen.get(k, 0) + 1
        cues[f"{ln['id']}:{k}" + (f"#{seen[k]}" if seen[k] > 1 else '')] = w['start']
nw = sum(len(l['words']) for l in lines)
save_json(out / 'timings.json', {**tm, 'frames': frames, 'duration': duration, 'words': nw, 'wpm': round(nw / duration * 60, 1), 'cues': cues, 'lines': lines})
save_json(out / 'captions.json', N.make_captions(lines))
print(f'regap {gap}: duration {duration:.2f}s, {nw} words, {nw / duration * 60:.1f} wpm')
