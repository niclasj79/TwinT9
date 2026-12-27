// Run the shipped HTML in Chromium with IWER hands. Use the actual WebXR
// input loop for the first word, then send recognized presses to the same
// Session to cover spelling and the complete paired export in a short run.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createRequire} from 'node:module'
import {build} from 'esbuild'
import {createServer} from 'vite'
const {chromium}=createRequire(import.meta.url)('playwright')
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0}})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:640,height:640}}),errors=[]
  page.setDefaultTimeout(75000)
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,200))})
  const base='http://127.0.0.1:'+server.httpServer.address().port
  const iwer=await build({stdin:{contents:"export {XRDevice,metaQuest3} from 'iwer'",resolveDir:process.cwd()},
    bundle:true,format:'iife',globalName:'Emulation',write:false})
  await page.goto(base+'/lab/?trial=sentences&lang=sv')
  assert.equal(await page.inputValue('#copyLang'),'sv')
  await page.addScriptTag({content:iwer.outputFiles[0].text})
  await page.evaluate(()=>{
    const d=new Emulation.XRDevice(Emulation.metaQuest3,{stereoEnabled:false})
    d.installRuntime({forceInstall:true})
    d.primaryInputMode='hand'
    window.device=d
    for(const side of ['left','right']){
      const hand=d.hands[side]
      hand.poseId='microgesture'
      hand.position.set(d.position.x+(side==='left'?-.22:.22),d.position.y-.184,d.position.z-.42)
      hand.quaternion.set(0,0,0,1)
    }
    const engine=window.TwinEngine
    window.TwinEngine={...engine,beginXR(xr,s,end,fail){
      window.state=s
      return engine.beginXR(xr,s,end,fail,{emulated:true})
    }}
  })
  await page.click('#sentenceSetup summary')
  await page.fill('#customAB','Ålvea har en födelsedagspresent.')
  await page.click('#enterAB')
  const ready=()=>page.waitForFunction(()=>window.state?.sprint.phase==='running'&&state.mode.left==='typing'&&state.mode.right==='typing')
  await ready()
  assert.equal(await page.evaluate(()=>state.sprint.target),'Hej Ålvi.')
  for(const gesture of ['swipe-right','swipe-forward','swipe-backward','tap']){
    await page.evaluate(gesture=>device.remote.dispatch('microgesture',{device:'hand-left',gesture}),gesture)
  }
  await page.waitForFunction(()=>state.c.text==='Hej ')
  // Simulate the right-hand pinch and turn that opens Spell for Ålvi.
  await page.evaluate(async()=>{
    const s=state, hand=device.hands.right
    for(const [side,gesture] of [['left','swipe-left'],['left','swipe-backward'],['right','swipe-right'],['left','swipe-right']]){
      await device.remote.dispatch('microgesture',{device:'hand-'+side,gesture})
    }
    const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
    const wait=async check=>{
      const deadline=performance.now()+20000
      while(!check()){
        if(performance.now()>deadline)throw Error('Timed out choosing Spell: '+s.c.display)
        await pause(40)
      }
    }
    await wait(()=>s.c.tokens.length===4)
    await pause(350)
    const slot=s.options('right').indexOf('Spell…')
    for(let i=1;i<=10;i++){hand.updatePinchValue(i/10);await pause(24)}
    await wait(()=>s.dial.right?.sure)
    for(let i=1;i<=10;i++){
      const angle=(17+10*slot)*Math.PI/360*i/10
      hand.quaternion.set(0,0,Math.sin(angle),Math.cos(angle))
      await pause(36)
    }
    await wait(()=>s.dial.right?.slot===slot)
    await pause(200)
    hand.updatePinchValue(0)
    await wait(()=>s.c.spelling)
    hand.quaternion.set(0,0,0,1)
  })
  console.log('PASS simulated Quest hands typed Hej and turned to Spell')
  for(let i=0;i<4;i++){
    await ready()
    const result=await page.evaluate(()=>{
      const s=state,c=s.c,p=s.sprint
      const tap=(side,button)=>s.route([{side,button}])
      const choose=(side,value)=>{
        s.grip(side);s.settle(side,false)
        const slot=s.dial[side].options.indexOf(value)
        if(slot<0)throw Error('Missing '+value)
        s.turn(side,18+10*slot,slot);s.letGo(side,slot)
      }
      for(const token of p.tokens.slice(p.run.words.length)){
        if(!c.spelling)for(const n of p.model.encode(token.word))tap(+n<4?'left':'right',[5,7,6,8][+n%4])
        if(!p.rank){
          if(!c.spelling)choose('right','Spell…')
          for(const ch of token.word){
            const {side,letters}=c.picker
            tap(side,+Object.keys(letters).find(k=>letters[k]===ch.toUpperCase()))
          }
        }
        if(p.rank>1)choose('right',token.label)
        else tap('left',9)
        if(token.mark)choose('left',token.mark)
      }
      return [p.task.name,p.phase,c.text]
    })
    console.log(...result)
    assert.equal(result[1],'result')
  }
  await page.locator('#measuredAB').waitFor()
  assert.match(await page.innerText('#measuredAB'),/1 complete pair.*SV.*Quest hands/)
  const [file]=await Promise.all([page.waitForEvent('download'),page.click('#jsonAB')])
  const data=JSON.parse(await readFile(await file.path(),'utf8'))
  assert.equal(data.config.version,'webxr-sentences-1')
  assert.deepEqual(data.results.per.map(r=>r.spelled),[2,1])
  assert.equal(data.rows.length,4)
  assert.deepEqual(errors,[])
  console.log('PASS immersive paired session and scoring')
}finally{
  await browser.close()
  await server.close()
}
