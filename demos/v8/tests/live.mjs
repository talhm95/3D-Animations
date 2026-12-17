import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {playwright, CHROMIUM, CHROMIUM_ARGS, DIST, OUT} from '../../../.agents/skills/teardown/paths.mjs';

const browser = await playwright().chromium.launch({executablePath: CHROMIUM, args: CHROMIUM_ARGS});
try {
  const page = await browser.newPage({offline:true, viewport:{width:1600,height:900}});
  page.setDefaultTimeout(120000);
  const errors = [];
  page.on('console', m => {if(m.type()==='error') errors.push(m.text())});
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => {if(/^https?:/.test(r.url())) errors.push(r.url())});
  await page.goto(pathToFileURL(DIST+'/v8-live.html').href+'?lowCost');
  await page.waitForFunction(()=>window.SIM_SHOWN);
  const t = await page.evaluate(()=>{
    const r = LIVE.st.renderer;
    if(r.getContext().isContextLost() || !r.info.render.calls) throw Error('WebGL failed');
    return LIVE.T;
  });
  await page.waitForFunction(start=>LIVE.T>start+0.1,t);
  await page.screenshot({path:OUT+'/live.png'});
  const pause = page.locator('.tb').filter({hasText:/❚❚|▶.*PLAY/}).first();
  await pause.click();
  await page.waitForFunction(()=>/▶\s+PLAY/.test(document.body.innerText));
  const section = page.getByText('SECTION',{exact:true});
  const bg = el=>el.style.background;
  const before = await section.evaluate(bg);
  await section.click();
  await page.waitForFunction(([el,old])=>el.style.background!==old,[await section.elementHandle(),before]);
  await page.screenshot({path:OUT+'/section.png'});
  await pause.click();
  await page.waitForFunction(()=>/❚❚\s+PAUSE/.test(document.body.innerText));
  assert.deepEqual(errors,[]);
  console.log('Offline WebGL, time, pause, section and resume passed');
} finally {
  await browser.close();
}
