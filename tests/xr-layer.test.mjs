import test from 'node:test'
import assert from 'node:assert/strict'
import { Matrix4, Scene, SRGBColorSpace } from 'three'
import { clearNativeStartup, makeBaseLayerPresenter } from '../src/xr-layer.ts'

function setup({emulated=false,invalid=false,sceneError=false,nativeError=false,staleError=false,clearError=false}={}){
  const framebuffer=emulated?null:{}, source={}, calls=[], native=[], errors=staleError?[1282]:[]
  let bound=null
  const gl={
    getError(){return errors.shift()??0},NO_ERROR:0,
    bindFramebuffer(_target,value){bound=value},
    viewport(){},disable(){},colorMask(){},clearColor(){},
    clear(){assert.equal(bound,framebuffer);native.push('clear');if(clearError)errors.push(1282)},
    drawArrays(){assert.equal(bound,framebuffer);native.push('composite');if(nativeError)errors.push(1282)},
    createShader(){return {}}, shaderSource(){},compileShader(){},getShaderParameter(){return true},deleteShader(){},
    createProgram(){return {}},attachShader(){},linkProgram(){},getProgramParameter(){return true},deleteProgram(){},
    createVertexArray(){return {}},bindVertexArray(){},deleteVertexArray(){},
    useProgram(){},activeTexture(){},bindTexture(_type,tex){assert.equal(tex,source)},getUniformLocation(){return {}},uniform1i(){},
    checkFramebufferStatus(){throw new Error('Opaque framebuffer status is not needed')},
    getFramebufferAttachmentParameter(){throw new Error('Illegal on an opaque framebuffer')},
    blitFramebuffer(){throw new Error('Do not use the opaque framebuffer as a blit target')}
  }
  const renderer={
    resetState(){assert.equal(bound,null)},
    properties:{get(){return {__webglTexture:source}}},
    setRenderTarget(target){
      if(!emulated)assert.notEqual(bound,framebuffer)
      if(target)assert.equal(target.texture.colorSpace,SRGBColorSpace)
      if(target) calls.push([target.viewport.toArray(),target.scissor.toArray(),target.scissorTest])
    },
    render(_scene,camera){
      if(!emulated)assert.notEqual(bound,framebuffer)
      calls.at(-1).push(camera.matrix.elements[12],camera.projectionMatrix.elements[0])
      if(sceneError)errors.push(1282)
    }
  }
  const layer={framebuffer,framebufferWidth:400,framebufferHeight:220,
    getViewport(v){if(invalid&&v.eye==='right')return undefined;if(emulated&&v.eye==='right')return {x:200,y:0,width:0,height:220};return {x:v.eye==='left'?0:200,y:0,width:200,height:220}}}
  const views=['left','right'].map((eye,i)=>({eye,
    transform:{matrix:new Matrix4().makeTranslation(i?0.03:-0.03,0,0).elements},
    projectionMatrix:new Matrix4().makeScale(i?3:2,1,1).elements}))
  return {presenter:makeBaseLayerPresenter(renderer,gl,layer,emulated),views,calls,native,gl,layer}
}

test('the opaque WebXR framebuffer gets only a native clear and compositor draw; Three draws both eyes offscreen',()=>{
  const {presenter,views,calls,native,gl,layer}=setup({staleError:true})
  clearNativeStartup(gl,layer)
  assert.deepEqual(native,['clear'])
  assert.deepEqual(calls,[])
  assert.equal(presenter.draw(new Scene(),[]),false)
  assert.equal(presenter.draw(new Scene(),views),true)
  assert.deepEqual(calls,[
    [[0,0,200,220],[0,0,200,220],true,-.03,2],
    [[200,0,200,220],[200,0,200,220],true,.03,3]
  ])
  assert.deepEqual(native,['clear','composite'])
})

test('eye viewport, offscreen shader draw and native composite failures remain distinguishable',()=>{
  for(const [fixture,error] of [
    [{invalid:true},/viewport/],
    [{sceneError:true},/Offscreen scene render for eye left produced WebGL 1282/],
    [{nativeError:true},/Native headset composite draw produced WebGL 1282/]
  ]){
    const {presenter,views,gl,layer}=setup(fixture)
    clearNativeStartup(gl,layer)
    assert.throws(()=>presenter.draw(new Scene(),views),error)
  }
})

test('startup checks the native clear independently from stale WebGL errors',()=>{
  const {gl,layer}=setup({staleError:true,clearError:true})
  assert.throws(()=>clearNativeStartup(gl,layer),/Clear headset framebuffer produced WebGL 1282/)
})

test('only the emulator may draw one eye to the canvas; a headset without a framebuffer still fails',()=>{
  const {presenter,views,calls,native,gl,layer}=setup({emulated:true})
  assert.throws(()=>clearNativeStartup(gl,layer),/did not provide a base-layer framebuffer/)
  assert.throws(()=>makeBaseLayerPresenter({},gl,layer).draw(new Scene(),[views[1]]),/drawable eye viewport/)
  clearNativeStartup(gl,layer,true)
  assert.equal(presenter.draw(new Scene(),views),true)
  assert.equal(calls.length,1)
  assert.deepEqual(native,['clear','composite'])
})
