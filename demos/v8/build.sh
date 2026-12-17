#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export TEARDOWN_OUT="$PWD/demos/v8/output"
node .agents/skills/teardown/sims/build.mjs v8-live v8-film
