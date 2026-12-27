// Use a Chromium build with H.264 and AAC support. Pass published base URLs to check a deployment.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {createServer} from 'vite'
const {chromium}=createRequire(import.meta.url)('playwright')
const bases=process.argv.slice(2)
const server=bases.length?null:await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0}})
if(server){
  await server.listen()
  bases.push('http://127.0.0.1:'+server.httpServer.address().port+'/')
}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--disable-accelerated-2d-canvas']})
try{
  for(const base of bases){
    const p=await browser.newPage(),errors=[],media=[]
    p.setDefaultTimeout(20000)
    p.on('pageerror',e=>errors.push(e.message.slice(0,200)))
    p.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])})
    p.on('request',r=>{if(r.url().includes('superhero.mp4'))media.push(r.url())})
    await p.goto(base)
    await p.locator('#watch').waitFor()
    assert.equal(await p.getAttribute('#demo .try-mode','href'),'?hero')
    for(const [width,height] of [[320,648],[390,844],[768,1024],[1366,768]]){
      await p.setViewportSize({width,height})
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      if(process.env.DEMO_SHOTS)await p.screenshot({path:process.env.DEMO_SHOTS+'/demo-'+width+'.png'})
    }
    assert.equal(media.length,0)
    await p.click('[data-action="left6"]')
    const text=await p.textContent('#text')
    assert.ok(text)
    await p.click('#watch')
    const video=p.locator('#movie video')
    await p.waitForFunction(()=>document.querySelector('#movie video').currentTime>.17)
    assert.equal(media[0],base+'superhero.mp4')
    assert.ok(await video.evaluate(v=>!v.muted&&v.videoWidth===1920&&Math.abs(v.duration-20)<.1))
    await video.evaluate(v=>{v.currentTime=15})
    await p.waitForFunction(()=>document.querySelector('#movie video').currentTime>15.2)
    if(process.env.DEMO_SHOTS)await p.screenshot({path:process.env.DEMO_SHOTS+'/demo-open.png'})
    await p.keyboard.press('Escape')
    await p.waitForFunction(()=>document.querySelector('#movie video').paused)
    await p.setViewportSize({width:390,height:844})
    await p.click('#watch')
    await p.waitForFunction(()=>!document.querySelector('#movie video').paused)
    await p.click('#movie .try-mode')
    await p.waitForFunction(()=>document.querySelector('#movie video').paused)
    assert.equal(p.url(),base+'?hero')
    assert.equal(await p.textContent('#text'),text)
    assert.equal(await p.getAttribute('#skin','aria-pressed'),'true')
    assert.equal(await p.evaluate(()=>localStorage.getItem('twint9-skin-v1')),null)
    await p.click('#demo .try-mode')
    assert.equal(await p.getAttribute('#skin','aria-pressed'),'false')
    await p.goto(base+'pinch/')
    await p.click('#watch')
    await p.waitForFunction(()=>document.querySelector('#movie video').currentTime>.1)
    assert.equal(media.at(-1),base+'superhero.mp4')
    await p.click('#movie .dismiss')
    await p.click('#demo .try-mode')
    assert.equal(await p.getAttribute('#skin','aria-pressed'),'true')
    await p.goto(base+'?practice')
    await p.locator('[data-action="sprint:start"]').waitFor()
    assert.ok(await p.locator('#demo').isHidden())
    assert.deepEqual(errors,[])
    console.log('Demo playback, seeking, draft, skin and pinch link passed',base)
    await p.close()
  }
}finally{
  await browser.close()
  await server?.close()
}
