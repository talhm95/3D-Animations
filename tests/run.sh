#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
kit=.agents/skills/teardown
export TEARDOWN_OUT="$PWD/demos/v8/output"
node "$kit/sims/build.mjs" v8-live v8-film
python3 "$kit/run_sfx.py" --list >/dev/null
node demos/v8/tests/live.mjs
bash scripts/render.sh v8-film --config demos/v8/tests/software.json --to 1 --out demos/v8/output/studio.mp4
python3 demos/v8/tests/video.py
