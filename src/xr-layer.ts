import * as T from 'three'

type XRFramebufferRenderer=T.WebGLRenderer & {
  setRenderTargetFramebuffer(target:T.WebGLRenderTarget,framebuffer:WebGLFramebuffer):void
}

// Three draws the scene, but WebXR owns session startup, frame scheduling and
// the framebuffer. In particular Three's XR manager never creates a projection layer.
export function makeBaseLayerPresenter(renderer:T.WebGLRenderer, gl:WebGL2RenderingContext, layer:XRWebGLLayer){
  const target=new T.WebGLRenderTarget(layer.framebufferWidth,layer.framebufferHeight)
  ;(target as T.WebGLRenderTarget & {isXRRenderTarget:boolean}).isXRRenderTarget=true
  target.texture.colorSpace=renderer.outputColorSpace
  target.scissorTest=true
  const camera=new T.PerspectiveCamera()
  camera.matrixAutoUpdate=false
  let checked=false
  function draw(scene:T.Scene,views:readonly XRView[]){
    if(!views.length) return false
    const framebuffer=layer.framebuffer
    if(!framebuffer)throw new Error('The headset did not provide a base-layer framebuffer.')
    const rectangles=views.map(view=>{
      const v=layer.getViewport(view)
      if(!v || v.width<=0 || v.height<=0)throw new Error('The headset did not provide a drawable eye viewport.')
      return v
    })
    ;(renderer as XRFramebufferRenderer).setRenderTargetFramebuffer(target,framebuffer)
    for(let i=0;i<views.length;i++){
      const view=views[i], v=rectangles[i]
      target.viewport.set(v.x,v.y,v.width,v.height)
      target.scissor.copy(target.viewport)
      renderer.setRenderTarget(target)
      if(!checked && gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
        throw new Error('The headset base-layer framebuffer is incomplete.')
      }
      camera.matrix.fromArray(view.transform.matrix)
      camera.matrixWorldNeedsUpdate=true
      camera.projectionMatrix.fromArray(view.projectionMatrix)
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
      renderer.render(scene,camera)
    }
    if(!checked){
      const err=gl.getError()
      if(err!==gl.NO_ERROR)throw new Error('WebGL rejected the first headset frame ('+err+').')
      checked=true
    }
    return true
  }
  return {draw,dispose(){renderer.setRenderTarget(null);target.dispose()}}
}
