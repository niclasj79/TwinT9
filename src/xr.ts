import * as T from 'three'
import { bindings, sides } from './composer.ts'
import type { Side } from './composer.ts'
import { HandGate, isQuestHand, measure, readButtons } from './hand.ts'
import type { Evidence, Joints } from './hand.ts'
import { palm } from './dial.ts'
import { Hud, W, H } from './hud.ts'
import { HandKeyboard } from './hand-keyboard.ts'
import { colors } from './session.ts'
import { firstFrameGuard, nativeStartupFrame } from './xr-startup.ts'
import { clearNativeStartup, makeBaseLayerPresenter } from './xr-layer.ts'
import type { HandContour } from './hand-contour.ts'
import type { HandReading, Trace } from './trace.ts'
import type { Session, Press } from './session.ts'

// The lake stays level and turns out of view when the wearer turns.
// Mirror the landscape beyond the side meridians, fade at the poles.
function skyDome(){
  const geometry=new T.SphereGeometry(28,128,64)
  const {position,uv}=geometry.attributes
  const shade=[]
  for(let i=0;i<position.count;i++){
    const x=position.getX(i), y=position.getY(i)/28, z=position.getZ(i)
    uv.setXY(i,.5+.49*x/Math.max(.0001,Math.hypot(x,z)),.42+.565*y)
    const dim=.48*Math.min(1,Math.max(0,(.72-Math.abs(y))*6))+.025
    shade.push(dim,dim,dim)
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(shade,3))
  const texture=new T.TextureLoader().load(import.meta.env.BASE_URL+'lake.webp')
  texture.colorSpace=T.SRGBColorSpace
  return new T.Mesh(geometry,new T.MeshBasicMaterial({map:texture,vertexColors:true,side:T.BackSide,depthWrite:false}))
}

const molten=new T.Color('#ff9a37')
const axis=new T.Vector3(0,1,0)
const vec=new T.Vector3()
const transform=new T.Object3D()
const links=[0,0,1,2,3,0,5,6,7,8,0,10,11,12,13,0,15,16,17,18,0,20,21,22,23]
const numberKeys=['pinch','','','','menu','left','right','up','down','tap']
export function poseToPixel(uv:T.Vector2){return {x:uv.x*W,y:(1-uv.y)*H}}

export class TrackedHand {
  side:Side
  gate:HandGate
  caster=new T.Raycaster()
  dots:T.InstancedMesh
  bones:T.InstancedMesh
  ray:T.Mesh
  cursor:T.Mesh
  joints:Joints={}
  samplePoints=Array.from({length:25},()=>new T.Vector3())
  contour?:HandContour
  rawButtons=0
  private evidence:Evidence|null=null
  /** Where the thumb and the middle of the palm were when a pinch began. */
  private grip={thumb:new T.Vector3(),palm:new T.Vector3()}
  private priorTarget=''
  private rayReady=false
  constructor(scene:T.Scene, side:Side){
    this.side=side
    this.gate=new HandGate(side)
    const color=colors[side]
    const mk=(opacity:number)=>new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,depthTest:false})
    this.dots=new T.InstancedMesh(new T.SphereGeometry(1,8,6),mk(.62),25)
    this.bones=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,7),mk(.28),24)
    this.ray=new T.Mesh(new T.CylinderGeometry(.0009,.0016,1,6),mk(.72))
    this.cursor=new T.Mesh(new T.RingGeometry(.005,.0075,32),mk(1))
    for(const obj of [this.dots,this.bones,this.ray,this.cursor]){
      obj.renderOrder=3;obj.frustumCulled=false;obj.visible=false;scene.add(obj)
    }
  }
  hide(){
    this.ray.visible=this.cursor.visible=this.dots.visible=this.bones.visible=false
    if(this.contour)this.contour.root.visible=false
  }
  get tip(){return this.joints['thumb-tip'] as T.Vector3|undefined}
  private lit=false
  illuminate(amount:number){
    if(!amount&&!this.lit)return
    this.lit=amount>0
    const base=colors[this.side]
    const paint=(m:T.Material|T.Material[])=>{
      if(m instanceof T.MeshBasicMaterial)m.color.set(base).lerp(molten,amount*.86)
    }
    paint(this.dots.material);paint(this.bones.material)
    if(this.contour)paint(this.contour.mesh.material)
  }
  capture(frame:XRFrame,src:XRInputSource,space:XRReferenceSpace){
    if(!src.hand || !frame.getJointPose) return false
    let i=0, contourReady=!!this.contour
    for(const [name,joint] of src.hand){
      const pose=frame.getJointPose(joint,space)
      if(!pose || i>=25) return false
      if(this.contour && !this.contour.pose(name,pose))contourReady=false
      const {x,y,z}=pose.transform.position
      const cur=this.samplePoints[i].set(x,y,z)
      this.joints[name]=cur
      transform.position.copy(cur)
      transform.quaternion.identity()
      transform.scale.setScalar(name.endsWith('tip')?.006:.0038)
      transform.updateMatrix()
      this.dots.setMatrixAt(i,transform.matrix)
      if(i){
        const prev=this.samplePoints[links[i]]
        vec.subVectors(cur,prev)
        transform.position.lerp(prev,.5)
        transform.scale.set(.0029,vec.length(),.0029)
        transform.quaternion.setFromUnitVectors(axis,vec.normalize())
        transform.updateMatrix()
        this.bones.setMatrixAt(i-1,transform.matrix)
      }
      i++
    }
    if(i!==25)return false
    this.dots.instanceMatrix.needsUpdate=this.bones.instanceMatrix.needsUpdate=true
    if(this.contour)this.contour.root.visible=contourReady
    this.dots.visible=this.bones.visible=!contourReady
    return true
  }
  frame(frame:XRFrame,src:XRInputSource|undefined,space:XRReferenceSpace,eye:T.Vector3,now:number,s:Session){
    this.hide()
    this.evidence=null
    const hand=this.side
    if(!src || !this.capture(frame,src,space)){
      this.reset()
      this.gate.sample(src?{source:src,pose:null,pressed:readButtons(src.gamepad),supported:true}:null,now)
      s.setHand(hand,this.gate.mode)
      s.info[hand]=src?'No joint tracking':'No source'
      return null
    }
    const rayPose=frame.getPose(src.targetRaySpace,space)
    const pressed=readButtons(src.gamepad)
    const pose=this.evidence=measure(this.joints,hand,eye,!!rayPose)
    this.gate.ways=s.ways(hand)
    const button=this.gate.sample({source:src,pose,pressed,supported:isQuestHand(src),palm:palm(this.joints)},now)
    if(this.gate.event==='start'){this.thumbAt(this.grip.thumb);this.palmAt(this.grip.palm)}
    s.setHand(hand,this.gate.mode)
    const details=(src.profiles[0]||'unknown')+' · '+(src.gamepad?.buttons.length??0)+' buttons'
    if(s.info[hand]!==details){s.info[hand]=details;s.dirty()}
    if(button!==null){s.last[hand]=numberKeys[button]+' ('+button+')';s.dirty()}
    this.rawButtons=pressed
    if(pressed&1 && this.rayReady){
      this.ray.visible=true
    }else if(rayPose && this.gate.mode==='pointing'){
      const {position:p,orientation:q}=rayPose.transform
      this.caster.ray.origin.set(p.x,p.y,p.z)
      this.caster.ray.direction.set(0,0,-1).applyQuaternion(transform.quaternion.set(q.x,q.y,q.z,q.w)).normalize()
      this.ray.visible=true
      this.rayReady=true
    }else this.rayReady=false
    return button
  }
  /** Where the thumb meets the index finger, or null while this hand is lost or pointing. */
  thumbPlace(out:T.Vector3):T.Vector3|null{
    // Turning the wrist swings the thumb around. Follow the palm instead, so the ring holds still.
    if(this.gate.hold && this.palmAt(out))return out.sub(this.grip.palm).add(this.grip.thumb)
    if(!this.evidence || this.gate.mode==='pointing')return null
    return this.thumbAt(out)
  }
  private palmAt(out:T.Vector3):boolean{
    if(!this.forearm(out,vec))return false
    const i=this.joints['index-finger-phalanx-proximal']!, p=this.joints['pinky-finger-phalanx-proximal']!
    out.multiplyScalar(.5).add(vec.set((i.x+p.x)/4,(i.y+p.y)/4,(i.z+p.z)/4))
    return true
  }
  private thumbAt(out:T.Vector3):T.Vector3|null{
    const a=this.joints['index-finger-phalanx-intermediate'], b=this.joints['index-finger-phalanx-distal']
    return a&&b?out.set(a.x+(b.x-a.x)*.4,a.y+(b.y-a.y)*.4,a.z+(b.z-a.z)*.4):null
  }
  /** The wrist and the direction toward the knuckles, for the rings around the forearm. */
  forearm(at:T.Vector3,along:T.Vector3):boolean{
    const w=this.joints.wrist, i=this.joints['index-finger-phalanx-proximal'], p=this.joints['pinky-finger-phalanx-proximal']
    if(!w||!i||!p)return false
    at.set(w.x,w.y,w.z)
    along.set((i.x+p.x)/2-w.x,(i.y+p.y)/2-w.y,(i.z+p.z)/2-w.z).normalize()
    return true
  }
  /** This frame's measurements for the opt-in session log. */
  reading():HandReading{
    return {mode:this.gate.mode,evidence:this.evidence,buttons:this.rawButtons,turn:this.gate.hold?.turn}
  }
  reset(){
    this.rawButtons=0
    this.priorTarget=''
    this.rayReady=false
  }
  /** Hold the target of a pinch in progress, even if the hand drifts. */
  aim(panel:T.Mesh,hud:Hud){
    if(this.rawButtons&1)return this.ray.visible?this.priorTarget:''
    return this.priorTarget=this.rayAim(panel,hud)
  }
  private rayAim(panel:T.Mesh,hud:Hud){
    if(!this.ray.visible)return ''
    const {origin,direction}=this.caster.ray
    const hit=this.caster.intersectObject(panel,false)[0]
    const distance=hit?.distance??1.3
    this.ray.position.copy(origin).addScaledVector(direction,distance/2)
    this.ray.scale.y=distance
    this.ray.quaternion.setFromUnitVectors(axis,direction)
    if(!hit?.uv)return ''
    const pixel=poseToPixel(hit.uv)
    const id=hud.target(pixel.x,pixel.y)
    this.cursor.visible=true
    this.cursor.position.copy(hit.point).addScaledVector(direction,-.003)
    this.cursor.quaternion.copy(hit.object.quaternion)
    this.cursor.scale.setScalar(id?1.24:.84)
    return id
  }
}

export const panelWidth=.825
// Slightly below eye level. The text sits near the top edge, the maps lower down.
const PANEL_DROP=12*Math.PI/180
/** Pin the panel in the room, level and facing the viewer. It then stays put until recentered. */
export function pinPanel(panel:T.Mesh,eye:T.Vector3,rot:T.Quaternion,distance:number){
  const ahead=new T.Vector3(0,0,-1).applyQuaternion(rot), rise=Math.sign(ahead.y)
  // Looking straight up or down has no heading of its own, so use the top of the head.
  if(ahead.setY(0).lengthSq()<.01)ahead.set(0,-rise,0).applyQuaternion(rot).setY(0)
  ahead.normalize()
  panel.position.copy(eye).addScaledVector(ahead,distance*Math.cos(PANEL_DROP))
  panel.position.y-=distance*Math.sin(PANEL_DROP)
  panel.lookAt(eye)
  panel.updateMatrixWorld(true)
}
export function readHands(frame:XRFrame,inputs:Iterable<XRInputSource>,ref:XRReferenceSpace,eye:T.Vector3,now:number,
  hands:Record<Side,TrackedHand>,hud:Hud,panel:T.Mesh,redraw:()=>void,trace?:Trace){
  const s=hud.s
  const sources=Array.from(inputs).filter(i=>i.hand)
  const blocked=sources.some(i=>(readButtons(i.gamepad)&16)!==0)
  const presses:Press[]=[]
  for(const side of sides){
    const src=blocked?undefined:sources.find(i=>i.handedness===side)
    const button=hands[side].frame(frame,src,ref,eye,now,s)
    if(button!==null)presses.push({side,button,revision:s.c.revision,late:hands[side].gate.late})
  }
  if(blocked)s.check?.menu()
  redraw()
  for(const side of sides){
    const hand=hands[side]
    const target=hand.aim(panel,hud)
    s.setHover(side,target)
    const click=presses.find(p=>p.side===side&&p.button===0)
    if(click)click.target=target
  }
  if(trace){
    for(const side of sides){
      const {drop,since,event,stray,chosen}=hands[side].gate
      if(drop)trace.event(side,'dropped',drop+(drop==='after pinch'?' '+Math.round(since)+' ms':''))
      if(stray!==null)trace.event(side,'taken back',Math.round(stray)+' ms before a pinch')
      // The number of the option only, never the word.
      if(event==='let go')trace.event(side,'choice',String(chosen+1))
      if(event==='short')trace.event(side,'short pinch')
    }
    // Name the kind of target only. A suggestion's id would hold the word itself.
    for(const p of presses)trace.event(p.side,p.button?p.late?'late swipe':'swipe':'ray pinch',
      p.button?numberKeys[p.button]:p.target?.split(':')[0]||'nothing')
  }
  if(presses.length)s.route(presses)
  for(const side of sides){
    const {gate}=hands[side], {event,stray,drop,hold}=gate
    if(drop==='after pinch')s.check?.filtered('after',gate.since)
    if(event==='start')s.grip(side)
    if(event==='sure'){
      if(stray!==null)s.check?.filtered('before',stray)
      s.settle(side,stray!==null)
    }
    if(hold && !s.turn(side,hold.turn,hold.slot))gate.rezero()
    if(event==='let go')s.letGo(side,gate.chosen)
    if(event==='short')s.check?.filtered('short')
    if(event==='short'||event==='cancelled')s.release(side)
  }
}

export async function beginXR(session:XRSession,s:Session,onEnd:()=>void,onFailure:(detail:string)=>void,
  {trace,emulated=false}:{trace?:Trace,emulated?:boolean}={}) {
  const canvas=document.createElement('canvas')
  const context=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true,xrCompatible:true})
  if(!context)throw new Error('WebGL 2 context creation failed.')
  const gl=context
  let renderer:T.WebGLRenderer|undefined
  let layer:XRWebGLLayer
  const submitStartup=nativeStartupFrame()
  const scene=new T.Scene()
  const hud=new Hud(document.createElement('canvas'),s)
  hud.resize(1.7)
  const texture=new T.CanvasTexture(hud.panel)
  texture.colorSpace=T.SRGBColorSpace
  texture.generateMipmaps=false
  texture.minFilter=T.LinearFilter
  const panel=new T.Mesh(new T.PlaneGeometry(panelWidth,panelWidth*H/W),
    new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,side:T.FrontSide}))
  panel.visible=false
  const sky=skyDome()
  panel.renderOrder=1
  scene.add(sky,panel)
  const viewRot=new T.Quaternion()
  let pinned=false, needed=0
  // Pin again on the next frame, after a Recenter or a move of the headset's origin.
  const resetAnchor=()=>{pinned=false;keyboard.rig.reset()}
  const keyboard=new HandKeyboard(scene,s,sky.material.map!), thumbs={left:new T.Vector3(),right:new T.Vector3()}
  /** The keyboard at the hands holds only typing. Everything else needs the panel. */
  const panelOnly=()=>s.check?s.check.phase==='ready'||s.check.phase==='result':s.layout==='panel'||s.guide||!s.focus||!!s.drill?.done||!!s.sprint?.native
  function showPanel(now:number){
    if(panelOnly()||s.pointer||!keyboard.ready)needed=now
    // A palm can waver while it closes. Don't let the panel flicker.
    const show=now-needed<(panelOnly()?1:250)
    if(!show){panel.visible=false;return}
    if(!pinned || (!panel.visible && (s.layout==='hands'||!!s.check)))pinPanel(panel,eye,viewRot,bindings.hudDistanceMetres)
    pinned=panel.visible=true
  }
  const hands={left:new TrackedHand(scene,'left'),right:new TrackedHand(scene,'right')}
  const eye=new T.Vector3()
  let frameTime=0, painted=-1, ended=false, failed=false, firstPaint=false, reported=false, nativePaint=false, painting=false
  let requestID:number|undefined
  let ref:XRReferenceSpace
  let presenter:ReturnType<typeof makeBaseLayerPresenter>|undefined
  let stage='preparing WebGL'
  const startup=firstFrameGuard(fail)
  function waitingAt(next:string){
    stage=next
    startup.waitingAt(next)
  }
  function report(detail:string){
    if(reported)return
    reported=true
    onFailure(detail)
  }
  function fail(detail:string){
    if(ended||failed)return
    failed=true
    startup.stop()
    // Put the diagnostic on the flat page even when a device never resolves end().
    const exitFallback=setTimeout(()=>{finish();report(detail)},1000)
    void Promise.resolve().then(()=>session.end()).catch(()=>{}).finally(()=>{
      clearTimeout(exitFallback)
      finish()
      report(detail)
    })
  }
  function redraw(){
    showPanel(frameTime)
    if(!panel.visible || painted===s.changes)return
    hud.draw()
    painting=true
    texture.needsUpdate=true
    painted=s.changes
  }
  // A pinch with the palm toward the face opens the headset menu, which blurs the session.
  function visibility(){
    if(session.visibilityState!=='visible')s.drill?.interrupt?.()
    if(session.visibilityState==='visible-blurred')s.check?.menu()
    suspend()
  }
  function suspend(){
    trace?.pause()
    for(const h of sides){
      hands[h].gate.reset()
      hands[h].reset()
      hands[h].hide()
      s.release(h)
      s.setHand(h,'lost')
    }
  }
  function finish(){
    if(ended)return
    ended=true
    startup.stop()
    session.removeEventListener('visibilitychange',visibility)
    ref?.removeEventListener('reset',resetAnchor)
    session.removeEventListener('end',onSessionEnd)
    canvas.removeEventListener('webglcontextlost',onContextLost)
    if(requestID!==undefined)session.cancelAnimationFrame(requestID)
    presenter?.dispose()
    for(const hand of Object.values(hands))hand.contour?.dispose()
    const maps=new Set<T.Texture>()
    scene.traverse(obj=>{
      if(obj instanceof T.Mesh){
        obj.geometry.dispose()
        if(obj.material.map)maps.add(obj.material.map)
        obj.material.dispose()
        if(obj instanceof T.InstancedMesh)obj.dispose()
      }
    })
    for(const map of maps)map.dispose()
    renderer?.dispose()
    s.exit=s.recenter=()=>{}
    s.onRefuse=()=>{}
    if(s.sprint?.invalidate())s.dirty()
    s.setXR(false)
    onEnd()
  }
  function onSessionEnd(){
    finish()
    if(!firstPaint&&!failed)report('The headset closed VR before the first frame ('+stage+').')
  }
  function onContextLost(e:Event){
    e.preventDefault()
    fail('The headset WebGL context was lost while '+stage+'.')
  }
  function frameLoop(now:number,frame:XRFrame){
    requestID=undefined
    if(ended||failed)return
    try{
      drawFrame(now,frame)
      if(!ended&&!failed)requestID=session.requestAnimationFrame(frameLoop)
    }catch(e){
      const detail=e instanceof Error?e.message:String(e)
      fail('Error while '+stage+': '+detail)
    }
  }
  if(s.sprint?.invalidate())s.dirty()
  s.setXR(true)
  s.exit=()=>{void session.end().catch(finish)}
  s.recenter=resetAnchor
  if(trace)s.onRefuse=side=>trace.event(side,'refused')
  session.addEventListener('visibilitychange',visibility)
  session.addEventListener('end',onSessionEnd)
  canvas.addEventListener('webglcontextlost',onContextLost)
  try{
    waitingAt('making WebGL compatible with the headset')
    if(!gl.getContextAttributes()?.xrCompatible)await gl.makeXRCompatible()
    if(ended||failed)return
    waitingAt('creating the headset base layer')
    layer=new XRWebGLLayer(session,gl,{antialias:false,alpha:false,depth:true,stencil:false})
    session.updateRenderState({baseLayer:layer,depthNear:.025,depthFar:60})
    waitingAt('requesting the local reference space')
    ref=await session.requestReferenceSpace('local')
    if(ended||failed)return
    ref.addEventListener('reset',resetAnchor)
    trace?.begin({started:new Date().toISOString(),userAgent:navigator.userAgent,frameRate:session.frameRate??null,
      framebuffer:[layer.framebufferWidth,layer.framebufferHeight]})
    waitingAt('waiting for an immersive frame')
    requestID=session.requestAnimationFrame(frameLoop)
  }catch(e){
    fail('Error while '+stage+': '+(e instanceof Error?e.message:String(e)))
  }
  function drawFrame(now:number,frame:XRFrame){
    const begun=performance.now()
    painting=false
    trace?.tick(now)
    waitingAt('reading the viewer pose')
    const viewer=frame.getViewerPose(ref)
    if(!viewer || session.visibilityState==='hidden'){
      waitingAt('waiting for a visible viewer pose')
      if(s.sprint?.invalidate())s.dirty()
      suspend()
      return
    }
    if(!nativePaint){
      const active=!!viewer.views.length && session.renderState.baseLayer===layer && (emulated || !!layer.framebuffer)
      waitingAt('clearing the native headset layer')
      const result=submitStartup(active,()=>clearNativeStartup(gl,layer,emulated))
      if(result==='pending')waitingAt('waiting for the headset to activate its render layer')
      if(result==='retry')waitingAt('retrying the native headset clear')
      if(result==='ready'){
        nativePaint=true
        waitingAt('waiting to draw the keyboard')
      }
      return
    }
    if(!presenter){
      waitingAt('initializing the keyboard renderer after the native frame')
      renderer=new T.WebGLRenderer({canvas,context:gl,antialias:false,alpha:false})
      renderer.setClearColor(0x07142a)
      presenter=makeBaseLayerPresenter(renderer,gl,layer,emulated)
    }
    const {position:p, orientation:q}=viewer.transform
    eye.set(p.x,p.y,p.z)
    sky.position.copy(eye)
    viewRot.set(q.x,q.y,q.z,q.w)
    frameTime=now
    s.tick(performance.now())
    // Draw both eyes even while the permission overlay temporarily blurs input.
    if(firstPaint && session.visibilityState==='visible'){
      waitingAt('sampling hands')
      readHands(frame,session.inputSources,ref,eye,now,hands,hud,panel,redraw,trace)
    }else suspend()
    if(ended||failed)return
    waitingAt('drawing the immersive frame')
    redraw()
    keyboard.update(eye,{left:hands.left.thumbPlace(thumbs.left),right:hands.right.thumbPlace(thumbs.right)},now,!panelOnly(),!panel.visible,hands)
    const {left,right}=keyboard.intensity
    sky.material.color.setScalar(1-.24*Math.max(left,right)-.08*Math.min(left,right))
    hands.left.illuminate(left);hands.right.illuminate(right)
    if(presenter?.draw(scene,viewer.views)){
      if(!firstPaint){
        firstPaint=true;startup.painted()
        void loadContours()
      }
      if(session.visibilityState==='visible')trace?.frame(performance.now()-begun,painting,{left:hands.left.reading(),right:hands.right.reading()})
    }else waitingAt('waiting for headset views')
  }
  async function loadContours(){
    try{
      const {HandContour}=await import('./hand-contour.ts')
      if(ended||failed)return
      await Promise.all(sides.map(async side=>{
        try{
          const contour=await HandContour.load(import.meta.env.BASE_URL+'hands/'+side+'.glb',colors[side])
          if(ended||failed){contour.dispose();return}
          hands[side].contour=contour
          scene.add(contour.root)
        }catch{/* The tracked skeleton is always available as a fallback. */}
      }))
    }catch{/* Never block or end XR for an optional mesh download. */}
  }
}
