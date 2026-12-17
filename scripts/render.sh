#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
name=${1:?Pass a film name or project directory}
shift
kit=.agents/skills/teardown/sims
node "$kit/build.mjs" "$name"
node "$kit/capture.mjs" "$(basename "$name")" --size 1600x900 --dpr 1.2 --fps 60 "$@"
