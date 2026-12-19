import test from 'node:test'
import assert from 'node:assert/strict'
import { Matrix4, Scene } from 'three'
import { makeBaseLayerPresenter } from '../src/xr-layer.ts'

function setup({invalid=false,incomplete=false,glError=0}={}){
  const framebuffer={}
  const calls=[]
  const renderer={
    outputColorSpace:'srgb',
    setRenderTargetFramebuffer(target,actual){assert.equal(actual,framebuffer);assert.equal(target.isXRRenderTarget,true)},
    setRenderTarget(target){if(target) calls.push([target.viewport.toArray(),target.scissor.toArray(),target.scissorTest])},
    render(_scene,camera){calls.at(-1).push(camera.matrix.elements[12],camera.projectionMatrix.elements[0])}
  }
  const gl={FRAMEBUFFER:1,FRAMEBUFFER_COMPLETE:2,NO_ERROR:0,
    checkFramebufferStatus(){return incomplete?0:2},getError(){return glError}}
  const layer={framebuffer,framebufferWidth:400,framebufferHeight:220,
    getViewport(v){if(invalid&&v.eye==='right')return undefined;return {x:v.eye==='left'?0:200,y:0,width:200,height:220}}}
  const views=['left','right'].map((eye,i)=>({eye,
    transform:{matrix:new Matrix4().makeTranslation(i?0.03:-0.03,0,0).elements},
    projectionMatrix:new Matrix4().makeScale(i?3:2,1,1).elements}))
  return {presenter:makeBaseLayerPresenter(renderer,gl,layer),views,calls}
}

test('the native XR base layer draws both eyes with bounded clears and distinct matrices',()=>{
  const {presenter,views,calls}=setup()
  assert.equal(presenter.draw(new Scene(),[]),false)
  assert.equal(presenter.draw(new Scene(),views),true)
  assert.deepEqual(calls,[
    [[0,0,200,220],[0,0,200,220],true,-.03,2],
    [[200,0,200,220],[200,0,200,220],true,.03,3]
  ])
})

test('incomplete or off-limits eye draw is not reported as the first successful frame',()=>{
  for(const [fixture,error] of [[{invalid:true},/viewport/],[{incomplete:true},/incomplete/],[{glError:1282},/1282/]]){
    const {presenter,views}=setup(fixture)
    assert.throws(()=>presenter.draw(new Scene(),views),error)
  }
})
