#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
kit=.agents/skills/teardown
node "$kit/sims/build.mjs"
node "$kit/sims/build.mjs" projects/coupling
python3 "$kit/run_sfx.py" --list >/dev/null
node tests/coupling.mjs
node tests/live.mjs
bash scripts/render.sh v8-film --config tests/software.json --to 1 --out teardown-out/studio.mp4
python3 tests/video.py
