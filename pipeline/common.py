"""Shared paths and constants for the build pipeline."""
from __future__ import annotations
import json, os, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MODELS = ROOT / "models"
SR = 48000          # project sample rate
FPS = 30
WIDTH, HEIGHT = 1080, 1920

# Loudness targets (docs/STYLE_GUIDE.md § Sound)
MASTER_LUFS = -14.0
MASTER_TP = -1.0
VOICE_LUFS = -16.0

os.environ.setdefault("HF_HUB_DISABLE_XET", "1")


def ep_dir(ep: str) -> Path:
    d = ROOT / "episodes" / ep
    if not d.is_dir():
        sys.exit(f"no such episode: {d}")
    return d


def build_dir(ep: str) -> Path:
    d = ep_dir(ep) / "build"
    d.mkdir(exist_ok=True)
    return d


def load_json(p: Path):
    return json.loads(Path(p).read_text())


def save_json(p: Path, obj):
    Path(p).write_text(json.dumps(obj, indent=1, ensure_ascii=False) + "\n")


def run(cmd: list[str], **kw) -> subprocess.CompletedProcess:
    """Run a command, raising with stderr on failure."""
    r = subprocess.run([str(c) for c in cmd], capture_output=True, text=True, **kw)
    if r.returncode != 0:
        sys.stderr.write(r.stderr[-4000:])
        raise SystemExit(f"command failed: {' '.join(str(c) for c in cmd[:6])} ...")
    return r
