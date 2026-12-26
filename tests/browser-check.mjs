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
  const label=async()=>(await page.locator('#enter').textContent()).trim(), shows=id=>page.locator(id).isVisible()
  // The page is for typing at once. Tests are in the menu, each with its own page and a way back.
  await page.goto(base+'/')
  assert.equal(await label(),'Enter VR')
  assert.deepEqual([await shows('#surface'),await shows('#check-result'),await shows('#back')],[true,false,false])
  await page.locator('#menu').click()
  assert.deepEqual(await page.locator('.choices b').allTextContents(),['Practise sentences','Sentence A/B trial','Check my gestures','Compare with the Quest keyboard','Record a problem'])
  assert.equal(await page.getByRole('link',{name:'Sentence A/B trial'}).getAttribute('href'),'https://tjugo-dorrar.niclasj.chatgpt.site/verk/03.html?trial=sentences')
  await page.getByRole('link',{name:'Check my gestures'}).click()
  await page.waitForURL('**/?check')
  assert.equal(await label(),'Start check')
  assert.match(await page.locator('#note').textContent(),/^Check my gestures\./)
  assert.deepEqual([await shows('#surface'),await shows('#check-result')],[false,false])
  await page.locator('#back').click()
  await page.waitForFunction(()=>location.search==='')
  // Clicks alone write a sentence, and nothing asks for a mode first.
  for(const id of ['left6','right5',"word:I'm",'left6','right5','right5','left7','pinch:right','pick:right:1','pinch:left','pick:left:3'])await page.locator('[data-action="'+id+'"]').click()
  assert.equal(await page.locator('#text').textContent(),"I'm home! ")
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
  // The result stays on the page of the check. The page for typing never shows it.
  await page.goto(base+'/?check')
  assert.equal(await page.locator('#check-text').textContent(),result)
  assert.equal(await label(),'Repeat check')
  await page.goto(base+'/')
  assert.deepEqual([await label(),await shows('#check-result')],['Enter VR',false])
  await page.goto(base+'/?speed')
  assert.equal(await label(),'Start typing')
  assert.match(await page.locator('#note').textContent(),/^Speed test, session 1 of at most 4\. First TwinT9, in VR/)
  await page.goto(base+'/?practice')
  assert.ok(await page.locator('[data-action="sprint:start"]').isVisible())
  await page.goto(base+'/?check')
  if(process.env.SHOTS){await page.evaluate(()=>localStorage.setItem('twint9-check-v2',localStorage.getItem('twint9-check-v2').replace('"pass"','"not yet"')));await page.setViewportSize({width:1280,height:860});await page.reload();await page.waitForTimeout(400);await page.screenshot({path:process.env.SHOTS+'/check-page.png'})}
  assert.deepEqual(errors,[])
  console.log('PASS guided check in the browser')
}finally{
  await browser.close()
  await server.close()
}
