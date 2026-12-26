import * as T from 'three'
import {NativeStartupGlError} from './xr-startup.ts'

const vertexSource=`#version 300 es
out vec2 uv;
void main(){
  vec2 p=vec2(float((gl_VertexID << 1) & 2),float(gl_VertexID & 2));
  uv=p;
  gl_Position=vec4(p*2.0-1.0,0.0,1.0);
}`
const fragmentSource=`#version 300 es
precision highp float;
uniform sampler2D image;
in vec2 uv;
out vec4 color;
void main(){
  vec3 c=clamp(texture(image,uv).rgb,0.0,1.0);
  vec3 srgb=mix(1.055*pow(c,vec3(1.0/2.4))-0.055,c*12.92,lessThanEqual(c,vec3(0.0031308)));
  color=vec4(srgb,1.0);
}`

function makeProgram(gl:WebGL2RenderingContext){
  function shader(type:number,source:string){
    const s=gl.createShader(type)
    if(!s)throw new Error('Could not allocate the headset compositor shader.')
    gl.shaderSource(s,source)
    gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){
      const message=gl.getShaderInfoLog(s)
      gl.deleteShader(s)
      throw new Error('Compositor shader: '+message)
    }
    return s
  }
  const vertex=shader(gl.VERTEX_SHADER,vertexSource)
  let fragment:WebGLShader|undefined, program:WebGLProgram|null=null
  try{
    fragment=shader(gl.FRAGMENT_SHADER,fragmentSource)
    program=gl.createProgram()
    if(!program)throw new Error('Could not allocate the headset compositor program.')
    gl.attachShader(program,vertex)
    gl.attachShader(program,fragment)
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error('Compositor link: '+gl.getProgramInfoLog(program))
    return program
  }catch(e){
    if(program)gl.deleteProgram(program)
    throw e
  }finally{
    gl.deleteShader(vertex)
    if(fragment)gl.deleteShader(fragment)
  }
}

function collectErrors(gl:WebGL2RenderingContext){
  const values:number[]=[]
  for(let i=0;i<8;i++){
    const error=gl.getError()
    if(error===gl.NO_ERROR)break
    values.push(error)
  }
  return values
}

// A headset always supplies a framebuffer, so a missing one is a real failure there.
// The development emulator draws to the canvas itself and reports null.
function nativeFramebuffer(layer:XRWebGLLayer,emulated:boolean){
  if(!layer.framebuffer && !emulated)throw new Error('The headset did not provide a base-layer framebuffer.')
  return layer.framebuffer
}

// No Three state is initialized for this first submission. Use the same
// bind/viewport/clear/unbind sequence as the physical Quest startup check.
export function clearNativeStartup(gl:WebGL2RenderingContext,layer:XRWebGLLayer,emulated=false){
  const framebuffer=nativeFramebuffer(layer,emulated)
  const earlier=collectErrors(gl)
  function step(label:string,op:()=>void){
    op()
    const errors=collectErrors(gl)
    if(errors.length)throw new NativeStartupGlError(label,errors)
  }
  let failure:unknown
  try{
    step('Bind headset framebuffer',()=>gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer))
    step('Set headset viewport',()=>gl.viewport(0,0,layer.framebufferWidth,layer.framebufferHeight))
    step('Disable scissor',()=>gl.disable(gl.SCISSOR_TEST))
    step('Enable color writes',()=>gl.colorMask(true,true,true,true))
    step('Set clear color',()=>gl.clearColor(.027,.12,.25,1))
    step('Clear headset framebuffer',()=>gl.clear(gl.COLOR_BUFFER_BIT))
  }catch(e){failure=e}
  try{step('Unbind headset framebuffer',()=>gl.bindFramebuffer(gl.FRAMEBUFFER,null))}catch(e){failure??=e}
  if(failure)throw failure
  return earlier
}

// Render into a normal color/depth target; the opaque WebXR framebuffer is used
// only by the browser's documented bind, clear and draw path within a session frame.
// Never inspect, attach, blit, or delete its attachments, even indirectly via Three.
export function makeBaseLayerPresenter(renderer:T.WebGLRenderer, gl:WebGL2RenderingContext, layer:XRWebGLLayer, emulated=false){
  const width=layer.framebufferWidth,height=layer.framebufferHeight
  // Three writes linear light here. Eight linear bits band badly in the dark, so store sRGB.
  const target=new T.WebGLRenderTarget(width,height,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false,colorSpace:T.SRGBColorSpace})
  const camera=new T.PerspectiveCamera()
  camera.matrixAutoUpdate=false
  let program:WebGLProgram|undefined, vao:WebGLVertexArrayObject|null=null
  let startupErrors:number[]=[], firstScene=true
  function assertClean(stage:string){
    const errors=collectErrors(gl)
    if(errors.length){
      const inherited=startupErrors.length?' (earlier setup errors: '+startupErrors.join(', ')+')':''
      throw new Error(stage+' produced WebGL '+errors.join(', ')+inherited+'.')
    }
  }
  function bindNative(){
    const buffer=nativeFramebuffer(layer,emulated)
    gl.bindFramebuffer(gl.FRAMEBUFFER,buffer)
    gl.viewport(0,0,width,height)
    gl.disable(gl.SCISSOR_TEST)
    gl.disable(gl.BLEND)
    gl.disable(gl.CULL_FACE)
    gl.disable(gl.DEPTH_TEST)
    gl.disable(gl.STENCIL_TEST)
    gl.colorMask(true,true,true,true)
  }
  function reset(){
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    renderer.resetState()
  }
  function draw(scene:T.Scene,all:readonly XRView[]){
    // The emulator's single-eye preview gives the right eye no width on purpose.
    const views=emulated?all.filter(view=>layer.getViewport(view)?.width):all
    if(!views.length) return false
    const rectangles=views.map(view=>{
      const v=layer.getViewport(view)
      if(!v || v.width<=0 || v.height<=0)throw new Error('The headset did not provide a drawable eye viewport.')
      return v
    })
    if(firstScene){
      startupErrors.push(...collectErrors(gl))
      program=makeProgram(gl)
      vao=gl.createVertexArray()
      if(!vao)throw new Error('Could not allocate the headset compositor vertex array.')
      assertClean('Native compositor initialization')
    }
    try{
      target.scissorTest=true
      for(let i=0;i<views.length;i++){
        const view=views[i], v=rectangles[i]
        target.viewport.set(v.x,v.y,v.width,v.height)
        target.scissor.copy(target.viewport)
        renderer.setRenderTarget(target)
        if(firstScene)assertClean('Offscreen target for eye '+view.eye)
        camera.matrix.fromArray(view.transform.matrix)
        camera.matrixWorldNeedsUpdate=true
        camera.projectionMatrix.fromArray(view.projectionMatrix)
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
        renderer.render(scene,camera)
        if(firstScene)assertClean('Offscreen scene render for eye '+view.eye)
      }
      const source=(renderer.properties.get(target.texture) as {__webglTexture?:WebGLTexture}).__webglTexture
      if(!source || !program || !vao)throw new Error('The offscreen image was not ready for the headset compositor.')
      bindNative()
      if(firstScene)assertClean('Headset framebuffer binding for composite')
      gl.useProgram(program)
      gl.bindVertexArray(vao)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D,source)
      gl.uniform1i(gl.getUniformLocation(program,'image'),0)
      if(firstScene)assertClean('Native compositor setup')
      gl.drawArrays(gl.TRIANGLES,0,3)
      if(firstScene)assertClean('Native headset composite draw')
      firstScene=false
      return true
    }finally{reset()}
  }
  return {draw,dispose(){
    reset()
    if(vao)gl.deleteVertexArray(vao)
    if(program)gl.deleteProgram(program)
    target.dispose()
  }}
}
