#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
name=${1:?Pass a film name or project directory}
if [[ "$name" == v8-film ]]; then export TEARDOWN_OUT="${TEARDOWN_OUT:-$PWD/demos/v8/output}"; fi
shift
kit=.agents/skills/teardown/sims
node "$kit/build.mjs" "$name"
node "$kit/capture.mjs" "$(basename "$name")" --size 1600x900 --dpr 1.2 --fps 60 "$@"
