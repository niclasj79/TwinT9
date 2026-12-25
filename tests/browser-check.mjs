// Runs the guided switching check in a real browser with simulated hands. Needs Playwright.
// Three prompts get a wrong answer first, so the check must end with Not yet.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { createServer } from 'vite'
const {chromium}=createRequire(import.meta.url)('playwright')
const server=await createServer({logLevel:'error',server:{port:0,host:'127.0.0.1'}})
await server.listen()
const base='http://127.0.0.1:'+server.httpServer.address().port
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:640,height:640}}), errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(type,options){
      if(type!=='webgl2')return original.call(this,type,options)
      window.xrCanvas=this
      return original.call(this,type,{...options,preserveDrawingBuffer:true})
    }
  })
  // A first visit offers the check. The page itself needs no headset to say so.
  await page.goto(base+'/')
  assert.match(await page.locator('#enter').textContent(),/Start check/)
  assert.ok(await page.locator('#check-note').isVisible())
  // A pass in the earlier check, which never tested switching, does not count.
  await page.evaluate(()=>localStorage.setItem('twint9-check-v1','{"verdict":"pass","steps":[]}'));await page.reload()
  assert.match(await page.locator('#enter').textContent(),/Start check/)
  assert.ok(!await page.locator('#check-result').isVisible())
  await page.goto(base+'/?native=1')
  assert.match(await page.locator('#enter').textContent(),/Enter VR/)
  await page.goto(base+'/?trial=check')
  const report=page.locator('#trial'), text=()=>report.textContent()
  await report.waitFor()
  await page.locator('#enter').click()
  const until=async pattern=>{
    await page.waitForFunction(p=>new RegExp('FAIL|'+p).test(document.querySelector('#trial').textContent),pattern,{timeout:90000,polling:50})
    assert.doesNotMatch(await text(),/FAIL/)
    if(!process.env.SHOTS)return
    const image=await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>done(window.xrCanvas.toDataURL('image/jpeg',.92)))))
    await (await import('node:fs/promises')).writeFile(process.env.SHOTS+'/check-'+pattern.replace(/\W+/g,'-')+'.jpg',Buffer.from(image.split(',')[1],'base64'))
  }
  for(const step of ['PASS check starts','PASS left right','PASS left choice','PASS right left','Trial passed'])await until(step)
  console.log((await text()).trim())
  assert.match(await text(),/Result not yet/)
  await page.waitForFunction(()=>!document.querySelector('#check-result').hidden)
  const result=await page.locator('#check-text').textContent()
  console.log('\n'+result+'\n')
  assert.match(result,/^Switching check: NOT YET\. 21 of 24/)
  assert.match(result,/Left hand: swipes and taps 3\/6, choices 6\/6\nRight hand: swipes and taps 6\/6, choices 6\/6\nWrong: /)
  // The result survives a reload, and the check is offered again until it is passed.
  await page.goto(base+'/')
  assert.equal(await page.locator('#check-text').textContent(),result)
  assert.match(await page.locator('#enter').textContent(),/Repeat check/)
  await page.evaluate(()=>localStorage.setItem('twint9-check-v2',localStorage.getItem('twint9-check-v2').replace('"not yet"','"pass"')))
  await page.reload()
  // A pass leads on to the speed test.
  assert.match(await page.locator('#enter').textContent(),/Start typing/)
  assert.match(await page.locator('#speed-note').textContent(),/^Speed test, session 1 of at most 4\. First TwinT9, in VR/)
  assert.ok(!await page.locator('#check-note').isVisible())
  await page.goto(base+'/?free')
  assert.match(await page.locator('#enter').textContent(),/Enter VR/)
  assert.ok(!await page.locator('#speed-note').isVisible())
  await page.goto(base+'/')
  if(process.env.SHOTS){await page.evaluate(()=>localStorage.setItem('twint9-check-v2',localStorage.getItem('twint9-check-v2').replace('"pass"','"not yet"')));await page.setViewportSize({width:1280,height:860});await page.reload();await page.waitForTimeout(400);await page.screenshot({path:process.env.SHOTS+'/check-page.png'})}
  assert.deepEqual(errors,[])
  console.log('PASS guided check in the browser')
}finally{
  await browser.close()
  await server.close()
}
