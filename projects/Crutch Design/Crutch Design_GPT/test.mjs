import {playwright,CHROMIUM_ARGS,DIST,OUT} from '../../../.agents/skills/teardown/paths.mjs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await playwright().chromium.launch({args:CHROMIUM_ARGS})
try{
const page=await browser.newPage({offline:true,viewport:{width:1440,height:900}})
const errors=[]
page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
await page.goto(pathToFileURL(DIST+'/Crutch Design_GPT.html').href)
const shot=async name=>{await page.waitForTimeout(550);await page.screenshot({path:OUT+'/crutch/'+name+'.png',fullPage:true})}
await shot('assembly')
assert.match(await page.innerText('#stress'),/26.4/)
await page.click('#cut');await shot('section')
await page.selectOption('#axis','1')
await page.selectOption('#load','1')
await page.fill('#h','925')
assert.match(await page.innerText('#stress'),/78.4/)
await page.click('#apart');await shot('exploded')
await page.click('#play');await page.waitForTimeout(350)
assert.notEqual(await page.innerText('#force'),'981 N')
await page.click('#whole')
await page.setViewportSize({width:390,height:844})
await shot('phone')
assert.deepEqual(errors,[])
console.log('PASS')
}finally{await browser.close()}
