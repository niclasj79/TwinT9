// Runs the ?trial simulation in a real browser with software WebGL, start to finish.
// Needs Playwright. Set CHROMIUM_PATH to use a specific browser.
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
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(type,options){
      if(type!=='webgl2')return original.call(this,type,options)
      window.xrCanvas=this
      return original.call(this,type,{...options,preserveDrawingBuffer:true})
    }
  })
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/?trial&trace=1')
  const report=page.locator('#trial'), text=()=>report.textContent()
  await report.waitFor()
  await page.locator('#enter').click()
  await page.waitForFunction(()=>/FAIL|PASS swipes/.test(document.querySelector('#trial').textContent),{},{timeout:30000})
  assert.doesNotMatch(await text(),/FAIL/)
  // The night sky has smooth dark gradients. A linear 8-bit target skipped from 0 to 13.
  const steps=await page.evaluate(()=>{
    const c=document.createElement('canvas'), {width,height}=window.xrCanvas
    c.width=width;c.height=height
    const g=c.getContext('2d')
    g.drawImage(window.xrCanvas,0,0)
    const px=g.getImageData(0,0,width,Math.floor(height*.28)).data, seen=new Set()
    for(let i=0;i<px.length;i+=4)seen.add(px[i+1])
    return [...seen].sort((a,b)=>a-b).slice(0,12)
  })
  assert.ok(steps.length===12 && steps.every((v,i)=>!i||v-steps[i-1]<=2),'dark levels '+steps)
  await page.waitForFunction(()=>/FAIL|Trial passed/.test(document.querySelector('#trial').textContent),{},{timeout:60000})
  console.log((await text()).trim())
  assert.doesNotMatch(await text(),/FAIL/)
  await page.waitForFunction(()=>document.querySelector('#log').open)
  const summary=await page.locator('#logText').textContent()
  console.log('\n'+summary+'\n')
  assert.match(summary,/LEFT\nSwipes and taps: 6 accepted[^]*?Choices: 2 entered, 0 let go on nothing · ray pinches: 0/)
  assert.match(summary,/RIGHT\nSwipes and taps: 6 accepted[^]*?Choices: 3 entered, 1 let go on nothing · ray pinches: 2/)
  assert.match(summary,/LEFT[^]*?in order: left ×1, up ×1, tap ×1, right ×1, up ×1, choice 3 ×1, right ×1, choice 8 ×1\n/)
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#logSave').click()])
  assert.match(download.suggestedFilename(),/^twint9-trace-[\d-]+\.json$/)
  const saved=JSON.parse(await (await import('node:fs/promises')).readFile(await download.path(),'utf8'))
  assert.equal(saved.format,'twint9-trace')
  assert.ok(saved.frames.length>50 && saved.frames.every(f=>f.length===saved.columns.length))
  assert.doesNotMatch(JSON.stringify(saved.events),/come|home/i)
  assert.deepEqual(errors,[])
  console.log('PASS simulation, dark levels '+steps.join(' ')+', session log with '+saved.frames.length+' frames')
}finally{
  await browser.close()
  await server.close()
}
