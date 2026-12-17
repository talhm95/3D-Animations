#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
kit=.agents/skills/teardown
export npm_config_cache="$PWD/.cache/npm"
export PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-$PWD/.cache/browser}"
admin=()
if (( EUID )); then admin=(sudo); fi
missing=()
for bin in python3 ffmpeg npm; do
  command -v "$bin" >/dev/null || missing+=("$bin")
done
if ! command -v node >/dev/null; then missing+=(nodejs); fi
if (( ${#missing[@]} )); then
  "${admin[@]}" apt-get update
  "${admin[@]}" apt-get install -y "${missing[@]}"
fi
if ! node -e 'process.exit(Number(process.versions.node.split(".")[0])<20 ? 1 : 0)'; then
  "${admin[@]}" npm install -g node@22
  hash -r
fi
node -e 'if(parseInt(process.versions.node)<20) throw Error("Need Node 20+")'
node --version
python3 --version
ffprobe -version | head -n1
ffmpeg -hide_banner -encoders | grep ' libx264 '
npm ci --prefix "$kit" --ignore-scripts --no-fund
pw="$kit/node_modules/.bin/playwright"
"$pw" install chromium --only-shell
if ! node tests/browser.mjs; then
  "$pw" install-deps chromium
  node tests/browser.mjs
fi
node "$kit/sims/build.mjs" v8-live v8-film
