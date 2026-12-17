# 3D-Studio

Create offline Three.js lessons and frame-stepped films with Codex and [Teardown](.agents/skills/teardown/SKILL.md).

From the checkout root, run this once or use it as the Codex Cloud **Setup Script**.

```bash
bash scripts/setup.sh
```

The script installs the locked packages and Playwright Chromium headless shell and checks WebGL2 and FFmpeg. Internet access is required during initial setup. Use a Debian/Ubuntu Cloud image with Node 20+ and npm. Missing system packages or browser libraries may require root or sudo. The tested Cloud image already had Node 24, Python 3 and FFmpeg.

For the optional V8 demo, run `bash demos/v8/build.sh`. Open `demos/v8/output/dist/v8-live.html` locally in a WebGL2 browser. Drag to orbit, scroll to zoom, choose SECTION or ISOLATE, and press Space to pause. On slow hardware append `?lowCost` to the file URL.

Ask Codex in English or Hebrew, for example

> Build an interactive planetary gearbox with a ratio graph, an exploded view and a 10-second guided film. Label all assumed dimensions.

> צור הדמיה תלת־ממדית של בולם זעזועים עם חתך נע, שליטה בקשיחות הקפיץ וגרף כוח מול העתק. הצג את ההנחות בעברית.

See [workflow and verification](docs/workflow.md) and [provenance](docs/upstream.md).
