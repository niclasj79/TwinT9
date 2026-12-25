// Runs one guided speed session in a real browser: TwinT9 with simulated hands in VR, then the
// text field for the system keyboard, then both questions. Needs Playwright.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { createServer } from 'vite'
const {chromium}=createRequire(import.meta.url)('playwright')
const server=await createServer({logLevel:'error',server:{port:0,host:'127.0.0.1'}})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const shots=process.env.SHOTS
try{
  const page=await browser.newPage({viewport:{width:640,height:640}}), errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  // Five sentences are done already, to keep the simulation short.
  await page.addInitScript(()=>{
    localStorage.setItem('twint9-speed-v1',JSON.stringify([{date:'',times:{twint9:[24000],system:[]}}]))
    localStorage.getItem('twint9-speed-v1-turn')??localStorage.setItem('twint9-speed-v1-turn',
      JSON.stringify([{date:'',times:{twint9:[1e4,1e4,1e4,1e4,1e4],system:[7e3,7e3,7e3,7e3,7e3]}}]))
  })
  // Render VR small. Slow frames would make the simulated fingers jump.
  const shot=async name=>{
    if(!shots)return
    await page.setViewportSize({width:1280,height:860});await page.waitForTimeout(200)
    await page.screenshot({path:shots+'/speed-'+name+'.png'})
  }
  const label=async()=>(await page.locator('#enter').textContent()).trim(), note=()=>page.locator('#speed-note').textContent()
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/?trial=speed')
  await page.locator('#trial').waitFor()
  assert.match(await note(),/session 1 of at most 4\. First TwinT9, in VR/)
  await page.locator('#enter').click()
  const trial=()=>document.querySelector('#trial')?.textContent??''
  await page.waitForFunction(()=>/FAIL|Trial passed/.test(document.querySelector('#trial')?.textContent??''),{},{timeout:80000,polling:50})
  const text=await page.evaluate(trial)
  console.log(text.trim())
  assert.doesNotMatch(text,/FAIL/)
  // VR closes by itself and the page is ready for the other keyboard.
  await page.waitForFunction(()=>/Now the Quest keyboard/.test(document.querySelector('#speed-note').textContent),{},{timeout:15000})
  assert.equal(await label(),'Continue')
  await shot('system')
  await page.locator('#enter').click()
  assert.ok(await page.evaluate(()=>document.activeElement.id==='native-text'))
  const phase=async wanted=>page.waitForFunction(w=>!!document.querySelector('[data-action="drill:skip"]')===w,wanted,{timeout:9000})
  await phase(true)
  await page.waitForTimeout(3300)
  await page.keyboard.type('the quick brown fox jumps over the lazy dog.')
  await phase(false) // The result shows no Skip.
  await phase(true)
  assert.equal(await page.locator('#native-text').inputValue(),'')
  assert.ok(await page.evaluate(()=>document.activeElement.id==='native-text'),'the keyboard stays open')
  await page.waitForTimeout(3300)
  await page.keyboard.type('Hi Maja, I am on my way home now. Can you send me the new time for the meeting tomorrow?')
  await page.locator('#ask').waitFor()
  await shot('ask')
  assert.ok(!await page.locator('#surface').isVisible() && !await page.locator('#enter').isVisible())
  assert.match(await page.locator('#ask-text').textContent(),/comfortable/)
  await page.getByRole('button',{name:'TwinT9',exact:true}).click()
  await page.waitForFunction(()=>/eyes on the text/.test(document.querySelector('#ask-text').textContent))
  await page.getByRole('button',{name:'No difference'}).click()
  await page.waitForFunction(()=>/session 2 of at most 4\. First the Quest keyboard/.test(document.querySelector('#speed-note').textContent))
  const result=await page.locator('#check-text').textContent()
  console.log('\n'+result+'\n')
  assert.match(result,/^Speed test: 1 of at most 4 sessions done\.\nSession 1: TwinT9 \d+\.\d and Quest keyboard \d+\.\d words per minute\. TwinT9 reached \d+%\. Comfort: TwinT9\. Eyes on the text: No difference\.\nEarlier, with the floating panel and the old pinch: TwinT9 7\.0 words per minute\.$/)
  assert.equal(await label(),'Start typing')
  await shot('next')
  const [saved]=await page.evaluate(()=>JSON.parse(localStorage.getItem('twint9-speed-v1-turn')))
  assert.equal(saved.times.twint9[6],null)
  assert.ok(saved.times.twint9[5]>1000 && saved.times.system.length===7 && saved.times.system.every(t=>t>0))
  assert.deepEqual(errors,[])
  console.log('PASS guided speed session in the browser')
}finally{
  await browser.close()
  await server.close()
}
