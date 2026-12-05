#!/usr/bin/env bash
# One-time setup for a fresh checkout / fresh container. Safe to re-run.
#   bash tools/setup.sh
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$HOME/.local/bin:$PATH"     # uv, when it was installed for the user
export HF_HUB_DISABLE_XET=1

echo "== node deps (three.js, fonts) =="
npm install --no-audit --no-fund

echo "== python venv =="
if [ ! -d .venv ]; then uv venv -p 3.12 .venv 2>/dev/null || python3 -m venv .venv; fi
# shellcheck disable=SC1091
. .venv/bin/activate
if command -v uv >/dev/null; then uv pip install -q -r requirements.txt; else pip install -q -r requirements.txt; fi

echo "== Kokoro TTS model (free, local, Apache-2.0) =="
mkdir -p models
BASE=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0
[ -s models/kokoro-v1.0.onnx ] || curl -fL --retry 4 -o models/kokoro-v1.0.onnx "$BASE/kokoro-v1.0.onnx"
[ -s models/voices-v1.0.bin ]  || curl -fL --retry 4 -o models/voices-v1.0.bin  "$BASE/voices-v1.0.bin"

echo "== Whisper (word timing + narration QA) =="
# The Xet download backend is blocked by this environment's proxy; plain HTTPS works.
HF_HUB_DISABLE_XET=1 python - <<'PY'
from faster_whisper import WhisperModel
WhisperModel("small.en", device="cpu", compute_type="int8")
print("whisper small.en ready")
PY

echo "== checks =="
ffmpeg -version | head -1
node -e "import('playwright').then(()=>console.log('playwright ok')).catch(()=>{try{require('playwright');console.log('playwright ok')}catch(e){console.log('playwright MISSING: npm i -g playwright && npx playwright install chromium')}})"
echo "== self-test: does this machine draw the approved look? =="
python -m pipeline.selftest || echo "SELF-TEST FAILED — read docs/RUNBOOK.md 'If something fails' before making a video"
echo "setup done"
