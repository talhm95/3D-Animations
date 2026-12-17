import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {playwright, CHROMIUM, CHROMIUM_ARGS, DIST, OUT} from '../.agents/skills/teardown/paths.mjs';
const browser = await playwright().chromium.launch({executablePath:CHROMIUM,args:CHROMIUM_ARGS});
try {
  const page = await browser.newPage({offline:true,viewport:{width:1600,height:900}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text())});
  await page.goto(pathToFileURL(DIST+'/coupling.html').href);
  await page.waitForFunction(()=>window.SIM?.ready);
  assert.equal(await page.locator('section').getAttribute('dir'),'rtl');
  await page.getByRole('slider',{name:'מרחק פירוק'}).fill('22');
  await page.getByLabel('חתך השרוול').fill('4');
  await page.waitForFunction(()=>document.querySelector('output').value==='22 mm');
  await page.screenshot({path:OUT+'/coupling.png'});
  await page.getByRole('checkbox').check();
  assert.deepEqual(errors,[]);
  console.log('Hebrew controls passed');
} finally {
  await browser.close();
}
