import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import path from 'node:path'
import {createRequire} from 'node:module'
const {chromium}=createRequire(import.meta.url)('playwright')
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
  const c=await browser.newContext()
  await c.route('https://twint9.test/**',async route=>{
    const url=new URL(route.request().url()), file=url.pathname==='/next/'?'index.html':url.pathname.slice(6)
    if(!file || file.includes('..'))return route.abort()
    try{await route.fulfill({path:path.resolve('dist',file)})}catch{await route.abort()}
  })
  const p=await c.newPage()
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>{
    const matrix=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
    const projection=new Float32Array([1.02,0,0,0,0,1.02,0,0,0,0,-1.005,-1,0,0,-.05,0])
    let gl,native,callback,at=0,session,pending,texture,error=0,inject=true
    const frames=[0,1].map(i=>({eye:i?'right':'left',projectionMatrix:projection,transform:{matrix}}))
    window.xrTrace={attempts:0,presents:0,clearBeforeReady:0}
    const frame={getViewerPose:()=>({
      transform:{matrix,position:{x:0,y:0,z:0},orientation:{x:0,y:0,z:0,w:1}},views:frames
    })}
    window.stepXR=active=>{
      if(active && pending)session.renderState=pending
      if(!callback)throw Error('Missing callback')
      const next=callback;callback=null;next(at+=16,frame)
    }
    window.inspectXR=()=>{
      gl.bindFramebuffer(gl.FRAMEBUFFER,native)
      const px=new Uint8Array(640*320*4);gl.readPixels(0,0,640,320,gl.RGBA,gl.UNSIGNED_BYTE,px)
      gl.bindFramebuffer(gl.FRAMEBUFFER,null)
      const lit=[0,0]
      for(let i=0;i<px.length;i+=4)if(px[i]>170 && px[i+1]>170 && px[i+2]>170)lit[(i/4)%640<320?0:1]++
      return {lit,code:gl.getError(),...window.xrTrace}
    }
    const original=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(name,opts){
      const ctx=original.call(this,name,opts)
      if(name==='webgl2' && ctx)ctx.makeXRCompatible=async()=>{}
      return ctx
    }
    window.XRWebGLLayer=class{
      constructor(_,context){
        gl=context
        this.framebufferWidth=640;this.framebufferHeight=320
        native=this.framebuffer=gl.createFramebuffer()
        texture=gl.createTexture()
        gl.bindTexture(gl.TEXTURE_2D,texture)
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,640,320,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
        gl.bindFramebuffer(gl.FRAMEBUFFER,native)
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0)
        gl.bindFramebuffer(gl.FRAMEBUFFER,null)
        const clear=gl.clear.bind(gl), getError=gl.getError.bind(gl), draw=gl.drawArrays.bind(gl)
        gl.clear=(...args)=>{
          if(gl.getParameter(gl.FRAMEBUFFER_BINDING)===native){
            window.xrTrace.attempts++
            if(session.renderState?.baseLayer!==this)window.xrTrace.clearBeforeReady++
            if(inject){inject=false;error=1282;return}
          }
          return clear(...args)
        }
        gl.getError=()=>{if(error){const e=error;error=0;return e}return getError()}
        gl.drawArrays=(...args)=>{
          if(gl.getParameter(gl.FRAMEBUFFER_BINDING)===native)window.xrTrace.presents++
          return draw(...args)
        }
      }
      getViewport(v){return {x:v.eye==='right'?320:0,y:0,width:320,height:320}}
    }
    Object.defineProperty(navigator,'xr',{value:{
      requestSession:async(mode,options)=>{
        if(mode!=='immersive-vr'||options.requiredFeatures[0]!=='hand-tracking')throw Error('Wrong session contract')
        session=Object.assign(new EventTarget(),{
          renderState:{},visibilityState:'visible',inputSources:[],
          updateRenderState(value){pending=value},
          requestReferenceSpace:async()=>new EventTarget(),
          requestAnimationFrame(fn){callback=fn;window.readyForXR=true;return 1},
          cancelAnimationFrame(){callback=null},
          async end(){this.dispatchEvent(new Event('end'))}
        })
        return session
      }
    }})
  })
  await p.goto('https://twint9.test/next/')
  await p.waitForFunction(()=>document.querySelector('[aria-label="English. Switch to Swedish"]'))
  await p.locator('#enter').click()
  await p.waitForFunction(()=>window.readyForXR || document.querySelector('#issue').open,{},{timeout:9000}); assert.ok(await p.evaluate(()=>window.readyForXR),await p.locator('#detail').textContent())
  const result=await p.evaluate(()=>{
    stepXR(false);stepXR(true);stepXR(true);stepXR(true);stepXR(true)
    return inspectXR()
  })
  assert.equal(result.clearBeforeReady,0)
  assert.ok(result.attempts>=2,result)
  assert.ok(result.presents>=1,result)
  assert.ok(result.lit.every(n=>n>20),JSON.stringify(result))
  assert.equal(result.code,0)
  assert.deepEqual(errors,[])
  console.log('PASS production WebGL2: inactive layer skipped, first 1282 recovered, bright content composited to each eye', result)
}finally{await browser.close()}
