#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../../.."
p="projects/Crutch Design/Crutch Design_GPT"
export XDG_CACHE_HOME="$PWD/.cache"
export OPENBLAS_NUM_THREADS=1
(
  cd "$p"
  python3 cad.py
  python3 cad.py 845 front
  python3 check_step.py
)
python3 "$p/verify.py"
node .agents/skills/teardown/sims/build.mjs "$p"
node "$p/test.mjs"
node "$p/report.mjs"
