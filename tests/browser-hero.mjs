// Run with Playwright available as for browser-sentences.mjs. HERO_SHOTS is an optional output directory.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {writeFile} from 'node:fs/promises'
import {createServer} from 'vite'
const {chromium}=createRequire(import.meta.url)('playwright')
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0}})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:['--disable-accelerated-2d-canvas','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1160,height:980}}), errors=[], shots=process.env.HERO_SHOTS
  page.on('pageerror',e=>errors.push(e.message.slice(0,200)))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,200))})
  page.setDefaultTimeout(20000)
  const base='http://127.0.0.1:'+server.httpServer.address().port
  await page.goto(base+'/?hero')
  const hit=id=>page.locator('[data-action="'+id+'"]').click()
  const snap=async name=>writeFile(shots+'/'+name+'.png',Buffer.from(await page.locator('#hud').evaluate(c=>{
    const out=document.createElement('canvas')
    out.width=740;out.height=Math.round(740*c.height/c.width)
    out.getContext('2d').drawImage(c,0,0,out.width,out.height)
    return out.toDataURL().split(',')[1]
  }),'base64'))
  for(const id of ['left6','right5',"word:I'm",'left6','right5','right5','left7'])await hit(id)
  await page.waitForTimeout(500)
  if(shots)await snap('keys')
  await hit('pinch:right');await hit('pick:right:1');await hit('pinch:left')
  await page.waitForTimeout(480)
  if(shots)await snap('ring')
  await hit('pick:left:2')
  assert.equal(await page.textContent('#text'),"I'm home? ")
  await page.click('#skin')
  await page.waitForFunction(()=>localStorage.getItem('twint9-skin-v1')==='calm')
  await page.goto(base+'/')
  await page.waitForSelector('[data-action="left7"]')
  // Load the app's own copy of Three to check actual submitted geometry and texture lifetime.
  const results=await page.evaluate(async capture=>{
    const {HandKeyboard}=await import('/src/hand-keyboard.ts'), {Session}=await import('/src/session.ts')
    const module=[...performance.getEntriesByType('resource')].find(e=>e.name.includes('/three.js?'))
    const T=await import(module.name)
    const scene=new T.Scene(),s=new Session(),renderer=new T.WebGLRenderer({antialias:true})
    renderer.setSize(900,760);renderer.setClearColor(0x151b26)
    const sky=await new T.TextureLoader().loadAsync('/lake.webp')
    sky.colorSpace=T.SRGBColorSpace
    const keyboard=new HandKeyboard(scene,s,sky)
    const camera=new T.PerspectiveCamera(32,900/760,.01,5)
    camera.position.set(0,.034,0);camera.lookAt(0,.034,-.5)
    const eye=new T.Vector3(), hands={left:new T.Vector3(-.085,0,-.5),right:new T.Vector3(.085,0,-.5)}
    const arm=h=>({forearm(at,v){at.copy(hands[h]);at.y-=.107;v.set(0,.8,-.6);return true}})
    const arms={left:arm('left'),right:arm('right')}
    let time=0
    const frames=n=>{for(let i=0;i<n;i++)keyboard.update(eye,hands,time+=1000/90,true,true,arms)}
    const data={}
    const render=name=>{
      renderer.render(scene,camera)
      const {calls,triangles}=renderer.info.render
      data[name]={calls,triangles,textures:renderer.info.memory.textures,
        full:keyboard.sets[s.skin].wheels.right.full,error:renderer.getContext().getError(),
        image:capture?renderer.domElement.toDataURL().split(',')[1]:null}
    }
    s.setXR(true);s.setHand('left','typing');s.setHand('right','typing')
    frames(160);render('calm')
    s.setSkin('hero');frames(160);render('armor')
    s.route([{side:'left',button:7,revision:s.c.revision}])
    frames(19);s.grip('left');frames(7);s.settle('left',false);frames(10);render('split')
    frames(28);s.turn('left',32,2);frames(18);render('magic')
    s.grip('right');s.settle('right',false);s.turn('right',21,1);frames(34);render('dual')
    s.letGo('left',2);s.release('right');frames(12);render('cast')
    if(!s.c.text.includes('?'))throw Error('Two-hand release failed: '+s.c.text)
    frames(80);render('restored')
    s.setSkin('calm');frames(110);render('back')
    renderer.dispose()
    return data
  },!!shots)
  for(const [name,r] of Object.entries(results)){
    if(shots)await writeFile(shots+'/'+name+'.png',Buffer.from(r.image,'base64'))
    delete r.image
    assert.equal(r.error,0)
  }
  console.table(results)
  assert.equal(results.calm.calls,results.back.calls)
  assert.ok(results.calm.full&&results.armor.full&&results.split.full&&results.restored.full&&!results.dual.full)
  assert.ok(results.dual.calls<50&&results.dual.triangles<3500)
  assert.ok(results.split.calls<65&&results.split.triangles<5500)
  assert.ok(results.cast.calls<75&&results.cast.triangles<5800)
  assert.equal(results.restored.calls,results.armor.calls)
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
  await server.close()
}
