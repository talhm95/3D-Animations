import {playwright, CHROMIUM, CHROMIUM_ARGS} from '../.agents/skills/teardown/paths.mjs';
const browser = await playwright().chromium.launch({executablePath: CHROMIUM, args: CHROMIUM_ARGS});
try {
  const page = await browser.newPage();
  if (!await page.evaluate(()=>!!document.createElement('canvas').getContext('webgl2'))) {
    throw Error('WebGL2 unavailable. Try SOFTWARE_GL=1');
  }
  console.log('Chromium',browser.version(),'WebGL2 ready');
} finally {
  await browser.close();
}
