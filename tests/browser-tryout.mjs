// Runs the end of the guided try-out in a real browser with simulated hands, then both questions.
// Needs Playwright.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { createServer } from 'vite'
const {chromium}=createRequire(import.meta.url)('playwright')
const server=await createServer({logLevel:'error',server:{port:0,host:'127.0.0.1'}})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:640,height:640}}), errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>localStorage.getItem('twint9-tryout-v1')??localStorage.setItem('twint9-tryout-v1','{"done":3}'))
  const label=async()=>(await page.locator('#enter').textContent()).trim(), base='http://127.0.0.1:'+server.httpServer.address().port
  await page.goto(base+'/?trial=try')
  await page.locator('#trial').waitFor()
  assert.match(await page.locator('#speed-note').textContent(),/^Try the new keyboard, in VR\./)
  await page.locator('#enter').click()
  await page.waitForFunction(()=>/FAIL|Trial passed/.test(document.querySelector('#trial')?.textContent??''),{},{timeout:80000,polling:50})
  const text=await page.evaluate(()=>document.querySelector('#trial')?.textContent??'')
  console.log(text.trim())
  assert.doesNotMatch(text,/FAIL/)
  await page.waitForFunction(()=>/want to keep/.test(document.querySelector('#ask-text').textContent),{},{timeout:15000})
  assert.ok(!await page.locator('#enter').isVisible())
  await page.getByRole('button',{name:'Letters at my hands'}).click()
  await page.waitForFunction(()=>/hands feel best/.test(document.querySelector('#ask-text').textContent))
  await page.getByRole('button',{name:'On my lap'}).click()
  await page.waitForFunction(()=>/^Speed test, session 1 of at most 4\. First TwinT9/.test(document.querySelector('#speed-note').textContent))
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('twint9-tryout-v1'))),{done:5,keep:'hands',hold:'lap'})
  // A wearer who passed the check earlier gets the try-out first. Free typing stays available.
  await page.evaluate(()=>{localStorage.setItem('twint9-tryout-v1','{"done":0}');localStorage.setItem('twint9-check-v1','{"verdict":"pass","steps":[]}')})
  await page.goto(base+'/')
  assert.match(await page.locator('#speed-note').textContent(),/^Try the new keyboard/)
  assert.equal(await label(),'Start typing')
  await page.goto(base+'/?free&panel')
  assert.equal(await label(),'Enter VR')
  assert.deepEqual(errors,[])
  console.log('PASS guided try-out in the browser')
}finally{
  await browser.close()
  await server.close()
}
