import * as T from 'three'
import { bindings, sides } from './composer.ts'
import type { Side } from './composer.ts'
import { HandGate, isQuestHand, measure, readButtons } from './hand.ts'
import type { Evidence, Joints } from './hand.ts'
import { Hud, W, H } from './hud.ts'
import { colors } from './session.ts'
import { firstFrameGuard, nativeStartupFrame } from './xr-startup.ts'
import { clearNativeStartup, makeBaseLayerPresenter } from './xr-layer.ts'
import type { WristTarget } from './wrist.ts'
import type { HandContour } from './hand-contour.ts'
import { atlasUV, XRPanelRig } from './xr-panels.ts'
import { bodyFrame, WristNavigator, WristPinch, wristPose } from './wrist.ts'
import type { BodyFrame } from './wrist.ts'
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

const axis=new T.Vector3(0,1,0)
const vec=new T.Vector3()
const transform=new T.Object3D()
const links=[0,0,1,2,3,0,5,6,7,8,0,10,11,12,13,0,15,16,17,18,0,20,21,22,23]
const numberKeys=['pinch','','','','menu','left','right','up','down','tap']
export function poseToPixel(uv:T.Vector2){return {x:uv.x*W,y:(1-uv.y)*H}}

export class TrackedHand {
  side:Side
  gate=new HandGate()
  caster=new T.Raycaster()
  dots:T.InstancedMesh
  bones:T.InstancedMesh
  ray:T.Mesh
  cursor:T.Mesh
  joints:Joints={}
  samplePoints=Array.from({length:25},()=>new T.Vector3())
  contour?:HandContour
  wrist?:WristNavigator
  wristPinch=new WristPinch()
  wristCommit?:WristTarget
  rawButtons=0
  private evidence:Evidence|null=null
  private pinchHeld=false
  private priorTarget=''
  private rayReady=false
  constructor(scene:T.Scene, side:Side, wrist=false){
    this.side=side
    if(wrist)this.wrist=new WristNavigator(side)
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
  frame(frame:XRFrame,src:XRInputSource|undefined,space:XRReferenceSpace,eye:T.Vector3,now:number,s:Session,body?:BodyFrame){
    this.hide()
    this.evidence=null
    const hand=this.side
    if(!src || !this.capture(frame,src,space)){
      this.resetWrist()
      this.gate.sample(src?{source:src,pose:null,pressed:readButtons(src.gamepad),supported:true}:null,now)
      s.setHand(hand,'lost')
      s.info[hand]=src?'No joint tracking':'No source'
      return null
    }
    const rayPose=frame.getPose(src.targetRaySpace,space)
    const pressed=readButtons(src.gamepad)
    const pose=this.evidence=measure(this.joints,hand,eye,!!rayPose)
    const button=this.gate.sample({source:src,pose,pressed,supported:isQuestHand(src)},now)
    s.setHand(hand,this.gate.mode)
    const details=(src.profiles[0]||'unknown')+' · '+(src.gamepad?.buttons.length??0)+' buttons'
    if(s.info[hand]!==details){s.info[hand]=details;s.dirty()}
    if(button!==null){s.last[hand]=numberKeys[button]+' ('+button+')';s.dirty()}
    this.rawButtons=pressed
    this.wristCommit=undefined
    if(this.wrist){
      this.pinchHeld=!!(pressed&1)
      if(!pose || !isQuestHand(src))this.resetWrist()
      else{
        const count=Math.max(1,s.wristTargets(this.side).length)
        const step=this.side==='right'?7:s.board==='123'?4:3
        if(!this.pinchHeld)this.wrist.configure(count,step)
        this.wrist.sample(wristPose(this.joints),src,this.pinchHeld,now,body,this.gate.mode==='pointing')
      }
    }
    const useRay=!this.wrist || this.wrist.choice?.kind==='ray'
    if(this.wrist && this.pinchHeld && this.rayReady && useRay){
      this.ray.visible=true
    }else if(rayPose && this.gate.mode==='pointing' && useRay){
      const {position:p,orientation:q}=rayPose.transform
      this.caster.ray.origin.set(p.x,p.y,p.z)
      this.caster.ray.direction.set(0,0,-1).applyQuaternion(transform.quaternion.set(q.x,q.y,q.z,q.w)).normalize()
      this.ray.visible=true
      this.rayReady=true
    }else this.rayReady=false
    return button
  }
  /** This frame's measurements for the opt-in session log. */
  reading():HandReading{
    const w=this.wrist, kind=w?.choice?.kind
    return {mode:this.gate.mode,evidence:this.evidence,buttons:this.rawButtons,
      wrist:!kind?'none':kind==='ray'?'ray':w!.engaged?'engaged':'rest',
      roll:w?.angle??0,reach:w?.reach??0,gap:w?wristPose(this.joints)?.pinchGap??NaN:NaN,recenters:w?.recenters??0}
  }
  resetWrist(){
    this.wrist?.reset()
    this.wristPinch.reset()
    this.wristCommit=undefined
    this.rawButtons=0
    this.pinchHeld=false
    this.priorTarget=''
    this.rayReady=false
  }
  aim(panel:T.Mesh|XRPanelRig,hud:Hud){
    if(!this.wrist)return this.rayAim(panel,hud)
    const choice=this.wrist.choice
    const s=hud.s
    if(choice?.kind!=='wrist'){
      this.wristPinch.reset()
      const current=this.rayAim(panel,hud)
      if(this.pinchHeld)return this.ray.visible?this.priorTarget:''
      this.priorTarget=current
      return current
    }
    const id=s.wristTargets(this.side)[choice.slot]??''
    const stable=this.gate.mode!=='lost' && this.gate.mode!=='unsupported' && this.wrist.engaged
    const target=id && stable?{id,revision:s.c.revision,board:s.board}:undefined
    this.wristCommit=this.wristPinch.update(this.rawButtons,target)
    this.priorTarget=''
    if(this.pinchHeld)return this.wristPinch.locked?.id??''
    return target?.id??''
  }

  private rayAim(panel:T.Mesh|XRPanelRig,hud:Hud){
    if(!this.ray.visible)return ''
    const {origin,direction}=this.caster.ray
    const hit=(panel instanceof XRPanelRig?this.caster.intersectObjects(panel.targets(),false):this.caster.intersectObject(panel,false))[0]
    const distance=hit?.distance??1.3
    this.ray.position.copy(origin).addScaledVector(direction,distance/2)
    this.ray.scale.y=distance
    this.ray.quaternion.setFromUnitVectors(axis,direction)
    if(!hit?.uv)return ''
    const pixel={x:hit.uv.x*hud.canvasWidth,y:(1-hit.uv.y)*H}
    const id=hud.target(pixel.x,pixel.y)
    this.cursor.visible=true
    this.cursor.position.copy(hit.point).addScaledVector(direction,-.003)
    this.cursor.quaternion.copy(hit.object.quaternion)
    this.cursor.scale.setScalar(id?1.24:.84)
    return id
  }
}

export const panelWidth=.675
export function readHands(frame:XRFrame,inputs:Iterable<XRInputSource>,ref:XRReferenceSpace,eye:T.Vector3,now:number,
  hands:Record<Side,TrackedHand>,hud:Hud,panel:T.Mesh|XRPanelRig,redraw:()=>void,head?:T.Quaternion,trace?:Trace){
  const s=hud.s, body=head&&bodyFrame(eye,head)
  const sources=Array.from(inputs).filter(i=>i.hand)
  const blocked=sources.some(i=>(readButtons(i.gamepad)&16)!==0)
  const presses:Press[]=[]
  for(const side of sides){
    const src=blocked?undefined:sources.find(i=>i.handedness===side)
    const button=hands[side].frame(frame,src,ref,eye,now,s,body)
    if(button!==null)presses.push({side,button,revision:s.c.revision,late:hands[side].gate.late})
  }
  for(const side of sides){
    const hand=hands[side]
    if(hand.wrist){
      const wheel=hand.wrist.choice?.kind
      hud.setWristMode(side,wheel==='wrist' && (!hand.wrist.engaged || !s.wristTargets(side).length)?undefined:wheel)
    }
  }
  redraw()
  for(const side of sides){
    const hand=hands[side]
    const target=hand.aim(panel,hud)
    s.setHover(side,target)
    const click=presses.find(p=>p.side===side&&p.button===0)
    if(hand.wristCommit){
      if(click)presses.splice(presses.indexOf(click),1)
      const p=hand.wristCommit
      presses.push({side,button:0,target:p.id,revision:p.revision,wrist:true,board:p.board})
    }else if(click && hand.wrist?.choice?.kind!=='wrist')click.target=target
  }
  if(trace){
    for(const side of sides)if(hands[side].gate.drop)trace.event(side,'dropped',hands[side].gate.drop)
    // Name the kind of target only. A suggestion's id would hold the word itself.
    for(const p of presses)trace.event(p.side,p.button?p.late?'late swipe':'swipe':p.wrist?'wrist pinch':'ray pinch',
      p.button?numberKeys[p.button]:p.target?.split(':')[0]||'nothing')
  }
  if(presses.length)s.route(presses)
}

export async function beginXR(session:XRSession,s:Session,onEnd:()=>void,onFailure:(detail:string)=>void,wrist=false,
  {trace,emulated=false}:{trace?:Trace,emulated?:boolean}={}) {
  const canvas=document.createElement('canvas')
  const context=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true,xrCompatible:true})
  if(!context)throw new Error('WebGL 2 context creation failed.')
  const gl=context
  let renderer:T.WebGLRenderer|undefined
  let layer:XRWebGLLayer
  const submitStartup=nativeStartupFrame()
  const scene=new T.Scene()
  const hud=new Hud(document.createElement('canvas'),s,s.integrated)
  hud.resize(1.45)
  hud.wristExperiment=wrist
  s.wristExperiment=wrist
  const texture=new T.CanvasTexture(hud.panel)
  texture.colorSpace=T.SRGBColorSpace
  texture.generateMipmaps=false
  texture.minFilter=T.LinearFilter
  const width=panelWidth*hud.legacyWidth/W
  const panel=new T.Mesh(new T.PlaneGeometry(width,panelWidth*H/W),
    new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,side:T.FrontSide}))
  if(hud.legacyWidth!==hud.canvasWidth)atlasUV(panel,0,0,hud.legacyWidth,H,hud.canvasWidth,H)
  const sky=skyDome()
  panel.renderOrder=1
  scene.add(sky,panel)
  const rig=s.integrated?new XRPanelRig(scene,texture):undefined
  const viewRot=new T.Quaternion()
  // The headset moved its origin, so poses remembered in the room no longer apply.
  const resetAnchor=()=>{
    rig?.resetAnchor()
    for(const h of sides)hands[h].resetWrist()
  }
  const hands={left:new TrackedHand(scene,'left',wrist),right:new TrackedHand(scene,'right',wrist)}
  const eye=new T.Vector3()
  let painted=-1, ended=false, failed=false, firstPaint=false, reported=false, nativePaint=false, painting=false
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
    if(painted===s.changes)return
    hud.draw()
    painting=true
    texture.needsUpdate=true
    painted=s.changes
  }
  function suspend(){
    trace?.pause()
    for(const h of sides){
      hands[h].gate.reset()
      hands[h].resetWrist()
      if(wrist)hud.setWristMode(h,undefined)
      hands[h].hide()
      s.setHand(h,'lost')
    }
  }
  function finish(){
    if(ended)return
    ended=true
    startup.stop()
    session.removeEventListener('visibilitychange',suspend)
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
    s.exit=()=>{}
    s.onRefuse=()=>{}
    s.wristExperiment=false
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
  if(trace)s.onRefuse=side=>trace.event(side,'refused')
  session.addEventListener('visibilitychange',suspend)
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
    const layout=()=>{
      const parts=rig?hud.xrParts():[]
      panel.visible=!parts.length
      if(parts.length)rig!.update(parts,eye,viewRot,now,hud.canvasWidth,H,bindings.hudDistanceMetres)
      else{
        rig?.hide()
        panel.position.copy(eye);panel.quaternion.copy(viewRot)
        panel.translateX(-(width-panelWidth)/2);panel.translateZ(-bindings.hudDistanceMetres)
        panel.updateMatrixWorld(true)
      }
    }
    s.tick(performance.now())
    // Draw both eyes even while the permission overlay temporarily blurs input.
    if(firstPaint && session.visibilityState==='visible'){
      waitingAt('sampling hands')
      readHands(frame,session.inputSources,ref,eye,now,hands,hud,rig&&hud.xrParts().length?rig:panel,()=>{redraw();layout()},viewRot,trace)
    }else suspend()
    if(ended||failed)return
    waitingAt('drawing the immersive frame')
    redraw()
    layout()
    if(presenter?.draw(scene,viewer.views)){
      if(!firstPaint){
        firstPaint=true;startup.painted()
        if(s.integrated)void loadContours()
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
