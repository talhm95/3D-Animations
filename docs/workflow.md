# Working in 3D-Studio

Use the checkout root as your working directory. For a portable Git bundle, first run `git clone 3D-Studio.bundle 3D-Studio` and `cd 3D-Studio`. Connect this repository to Codex Cloud and set its Setup Script to `bash scripts/setup.sh`. Open a session on the checkout for repository skill discovery.

## Build and export

```bash
bash scripts/setup.sh
kit=.agents/skills/teardown
node "$kit/sims/build.mjs"                   # all six upstream pages
node "$kit/sims/build.mjs" projects/coupling # Hebrew lesson
bash scripts/render.sh v8-film --config tests/software.json --to 1 --out teardown-out/studio.mp4
bash scripts/render.sh projects/coupling --still 3 --out teardown-out/detail.png
```

Copy a self-contained HTML file from `teardown-out/dist/` to any WebGL2 browser. Avoid external files, remote fonts and network fetches for offline delivery. For a film use an entry implementing the kit's render(t) contract. Live-only examples have separate film entries. The wrapper captures a 1600 × 900 layout at 1.2 device scale and 60 fps (1920 × 1080). Use --from and --to in seconds. Omit both for the complete timeline. See SKILL.md for beat sheets, audio synthesis, music and muxing. MP4 is silent unless audio is added.

On Linux without a render device the kit selects SwiftShader. Set SOFTWARE_GL=1 to force it or SOFTWARE_GL=0 for hardware. CHROMIUM can override the installed executable. Managed system browsers may block local file URLs. For CPU previews the V8 supports ?lowCost for live and --config tests/software.json for film. These keep environment lighting while reducing shadow resolution and disabling ambient occlusion and multisampling. Omit for original quality. Frame stepping preserves output timing even when each frame takes seconds.

## New projects

Create projects/<name>/main.js and optional style.css. Use unique folder names since output filenames use the basename. Import Three.js and teardown-kit/runtime.js as in projects/coupling. Keep geometry, model equations, guided camera path and controls separate for larger projects. Store shared source assets and licenses in assets/. The generated teardown-out/ directory and .cache/ stay local.

The upstream V8 demonstrates orbit, zoom, isolation, cutaway modes, graphs, selectable cylinders, numeric instruments, throttle and guided playback. The illustrative coupling adds axial disassembly, isolation, animated clipping and Hebrew RTL controls with LTR measurements. It uses system Hebrew fonts. Clipping leaves open surfaces. Closed section caps, bespoke exploded paths, translations, plots, camera choreography and model-specific physics require authoring per project. No generic CAD importer or scientific solver is included. Treat all examples as educational illustrations. For validated use, document sources, boundary conditions, calibration range, uncertainty and independent numerical comparisons.

## Verify

Run `bash tests/run.sh` after setup. Check live.png, section.png, coupling.png and studio.png in teardown-out/. The suite opens local files offline, checks WebGL and controls, captures a one-second V8 clip and tests the decoded frames. Inspect lighting, motion, clipping, label placement and scale manually. Run a separate full timeline review before releasing a film. This smoke test does not certify hardware acceleration, audio mastering or scientific accuracy.
