import {Sprint} from '../src/sprint.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createCanvas,Path2D} from '@napi-rs/canvas'
import {XRHandInput,oculusHandConfig} from 'iwer/lib/device/XRHandInput.js'
import {GlobalSpace, XRFrame, P_SESSION} from 'iwer/lib/host.js'
import {MicrogesturePlayer} from 'iwer/lib/remote/microgesture.js'
import {Session} from '../src/session.ts'
import {Hud, W, H} from '../src/hud.ts'
import {panelWidth, readHands, TrackedHand} from '../src/xr.ts'
import {wristPose} from '../src/wrist.ts'

globalThis.DOMPointReadOnly??=class {constructor(x,y,z,w){Object.assign(this,{x,y,z,w})}}
globalThis.Path2D??=Path2D

// Supply the two browser primitives and session timing missing in Node. IWER
// animates the thumb, updates real hand spaces, and drives the gamepad edges.
// The production panel, hit map, hand classification and raycaster are used.
// This test makes no claims about GPU rendering or real user motion.
function setup(hz=90,wrist=false,sprint=false){
  const scene=new T.Scene(),eye=new T.Vector3(),head=new T.Quaternion(),space=new GlobalSpace()
  const session=new EventTarget()
  session[P_SESSION]={frameTrackedAnchors:new Set()}
  const state=new Session()
  if(sprint)state.sprint=new Sprint(wrist?'wrists':'v5',()=>sprintNow)
  let sprintNow=0
  state.setXR(true)
  state.wristExperiment=wrist
  const hud=new Hud(createCanvas(1,1),state)
  hud.resize(.65)
  hud.wristExperiment=wrist
  const width=panelWidth*hud.canvasWidth/W
  const panel=new T.Mesh(new T.PlaneGeometry(width,panelWidth*H/W))
  panel.position.x=-(width-panelWidth)/2
  panel.position.z=-.9
  panel.updateMatrixWorld()
  const tracked={},hands={}
  for(const side of ['left','right']){
    tracked[side]=new TrackedHand(scene,side,wrist)
    hands[side]=new XRHandInput(oculusHandConfig,side,space)
  }
  let frameId=0,painted=-1
  function redraw(){
    if(painted!==state.changes){
      hud.draw()
      painted=state.changes
    }
  }
  function frame(n=1){
    for(let i=0;i<n;i++){
      const now=++frameId*1000/hz
      const f=new XRFrame(session,frameId,true,true,now)
      const inputs=[]
      for(const hand of Object.values(hands)){
        hand.onFrameStart(f)
        if(hand.connected)inputs.push(hand.inputSource)
      }
      if(frameId%2===0)inputs.reverse()
      readHands(f,inputs,space,eye,now,tracked,hud,panel,redraw,head)
      redraw()
    }
  }
  function point(side,x=549,y=821,z=-.38){
    hands[side].poseId='open'
    // Aim upward from below eye level as a wearer would. Do not lift
    // an unrotated wrist above the viewer to reach the top of the HUD.
    const dest=new T.Vector3(panel.position.x+(x-hud.canvasWidth/2)*panelWidth/W,(H/2-y)*panelWidth/W,-.9)
    const source=new T.Vector3(side==='left'?-.155:.155,-.255,z)
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,-1),dest.sub(source).normalize())
    hands[side].position.set(...source.toArray())
    hands[side].quaternion.set(...q.toArray())
    frame(12)
    assert.equal(state.mode[side],'pointing')
  }
  function pinch(side){
    for(const level of [.2,.5,.75,.93,1]){
      hands[side].updatePinchValue(level)
      frame(2)
    }
    frame(12)
    hands[side].updatePinchValue(0)
    frame(5)
  }
  function type(side){
    hands[side].position.set(side==='left'?-.22:.22,-.184,-.42)
    hands[side].quaternion.set(0,0,0,1)
    hands[side].poseId='microgesture'
    frame(10)
    assert.equal(state.mode[side],'typing')
  }
  function gesture(side,action){
    const player=new MicrogesturePlayer(hands[side],action)
    for(let i=0;i/hz<player.duration;i++){
      player.apply(i/hz)
      frame()
    }
    player.finish()
    frame(3)
  }
  type('left');type('right')
  // Wrist control takes its neutral from hands that have rested for a moment.
  if(wrist)frame(Math.ceil(hz*.3))
  return {head,state,frame,hud,hands,tracked,point,pinch,type,gesture,advance:d=>{sprintNow+=d;state.tick(sprintNow);frame()}}
}

for(const [side,hz] of [['left',72],['right',90]]){
  test('IWER '+hz+' Hz • Hej, Åsa • '+side+' hand points, pinches, releases and returns',()=>{
    const {state:s,hud,gesture,point,type,pinch}=setup(hz)
    for (const x of [549,667,785,903])assert.equal(hud.target(x,821),'')
    assert.ok(!hud.hits.some(t=>t.id==='close'))
    gesture('right','swipe-left')
    gesture('left','swipe-forward')
    gesture('right','swipe-forward')
    assert.equal(s.c.draft,'Hej')
    point(side)
    assert.equal(s.mode[side==='left'?'right':'left'],'typing')
    assert.ok(hud.hits.some(t=>t.id==='close'))
    assert.equal(s.hover[side],'char:,')
    pinch(side)
    assert.equal(s.c.text,'Hej, ')
    assert.equal(s.step,4)
    assert.match(hud.hint(),/Å/)
    point(side,667,821)
    assert.equal(s.hover[side],'char:å')
    pinch(side)
    assert.equal(s.mode[side],'pointing')
    assert.deepEqual(s.c.tokens,['å'])
    assert.equal(s.step,5)
    if(side==='left')type(side)
    gesture('left','swipe-right')
    // The exact two-letter word år outranks both longer name completions.
    assert.deepEqual(s.c.tokens,['å','7'])
    assert.equal(s.c.draft,'år')
    assert.ok(s.c.matches.includes('Åsa'))
    assert.equal(s.step,6)
    if(side==='right'){
      assert.equal(s.mode.right,'pointing')
      type(side)
    }
    assert.ok(!hud.hits.some(t=>t.id==='close'))
    gesture('left','swipe-left')
    assert.equal(s.c.draft,'Åsa')
    gesture('left','tap')
    assert.equal(s.c.text,'Hej, Åsa ')
    assert.equal(s.step,8)
    gesture('right','tap')
    assert.equal(s.c.text,'Hej, Åsa')
  })
}

test('IWER • mixed hands, one-shot shortcut and close/reopen preserve a draft',()=>{
  const {state:s,gesture,point,type,pinch,hud}=setup()
  gesture('left','swipe-right')
  gesture('left','swipe-backward')
  point('right',903,821)
  assert.equal(s.hover.right,'char:ö')
  pinch('right')
  gesture('left','swipe-right')
  assert.equal(s.c.draft,'Smör')
  point('left')
  type('right')
  assert.ok(hud.hits.find(t=>t.id==='close'))
  point('left',914,237)
  assert.equal(s.hover.left,'close')
  pinch('left')
  assert.equal(s.focus,false)
  point('left',500,456)
  pinch('left')
  assert.equal(s.focus,true)
  assert.equal(s.c.draft,'Smör')
})

test('IWER • a lost hand, held pinch and menu cannot send extra clicks',()=>{
  const {state:s,hands,frame,point}=setup()
  point('right')
  hands.right.updatePinchValue(1);frame(10)
  assert.equal(s.c.text,', ')
  hands.right.connected=false;frame()
  assert.equal(s.mode.right,'lost')
  hands.right.connected=true;frame(12)
  assert.equal(s.c.text,', ')
  hands.left.updateGestureButton('menu',1);frame()
  assert.deepEqual(s.mode,{left:'lost',right:'lost'})
  hands.left.updateGestureButton('menu',0);frame(10)
  assert.equal(s.c.text,', ')
})

test('IWER • moving a held pinch from comma to Å cannot type a second character',()=>{
  const {state:s,hands,frame,point,pinch,hud}=setup()
  point('right')
  hands.right.updatePinchValue(1)
  frame(10)
  point('right',667,821)
  assert.equal(s.c.display,', ')
  assert.equal(s.hover.right,'char:å')
  hands.right.updatePinchValue(0)
  frame(8)
  for(const [x,letter] of [[667,'å'],[785,'ä'],[903,'ö']]){
    point('right',x,821)
    assert.equal(hud.target(x,821),'char:'+letter)
    assert.equal(hud.hits.filter(hit=>hit.id==='char:'+letter).length,1)
    pinch('right')
  }
  assert.deepEqual(s.c.tokens,['å','ä','ö'])
  assert.equal(s.c.display,', åäö')
})
function rollHand({tracked,hands,frame},side,degrees){
  const {axis,position}=wristPose(tracked[side].joints)
  const hand=hands[side]
  const rotation=new T.Quaternion().setFromAxisAngle(new T.Vector3(axis.x,axis.y,axis.z),(side==='left'?1:-1)*degrees*Math.PI/180)
  const q=new T.Quaternion(hand.quaternion.x,hand.quaternion.y,hand.quaternion.z,hand.quaternion.w).premultiply(rotation)
  hand.quaternion.set(...q.toArray())
  frame()
  const {position:p}=wristPose(tracked[side].joints)
  hand.position.set(hand.position.x+position.x-p.x,hand.position.y+position.y-p.y,hand.position.z+position.z-p.z)
  frame(10)
}

for(const hz of [72,90]){
  test('IWER '+hz+' Hz: right wrist commits the third candidate without aim',()=>{
    const s=setup(hz,true)
    s.state.c.add('5');s.state.dirty()
    Object.defineProperty(s.state.c,'matches',{get:()=>['Here','Hero','Help']})
    rollHand(s,'right',12)
    assert.equal(s.state.hover.right,'word:Help')
    assert.equal(s.tracked.right.ray.visible,false)
    s.pinch('right')
    assert.equal(s.state.c.text,'Help ')
  })
}
test('IWER: left wrist commits Ö once at 36 degrees inward',()=>{
  const s=setup(90,true)
  rollHand(s,'left',36)
  assert.equal(s.state.hover.left,'char:ö')
  s.hands.left.updatePinchValue(1);s.frame(4)
  assert.deepEqual(s.state.c.tokens,['ö'])
  rollHand(s,'left',-30);s.frame(10)
  assert.deepEqual(s.state.c.tokens,['ö'])
  assert.equal(s.tracked.left.ray.visible,false)
})
test('IWER: left wrist reaches the last digit without aiming after mode selection',()=>{
  const s=setup(90,true)
  s.point('right',500,760,-.54)
  assert.equal(s.state.hover.right,'mode:123')
  s.pinch('right')
  s.type('right')
  assert.equal(s.state.board,'123')
  rollHand(s,'left',36)
  assert.equal(s.state.hover.left,'char:0')
  assert.equal(s.tracked.left.ray.visible,false)
  s.pinch('left')
  assert.equal(s.state.c.text,'0')
  assert.equal(s.state.board,'123')
})
test('IWER can start Sprint on the left panel, then type into the standard pad',()=>{
  const {state,point,pinch,advance,gesture,type}=setup(90,false,true)
  point('right',185,815)
  assert.equal(state.hover.right,'sprint:start')
  pinch('right')
  assert.equal(state.sprint.phase,'countdown')
  type('right')
  gesture('right','swipe-backward')
  assert.equal(state.c.display,'')
  advance(3000)
  gesture('right','swipe-backward')
  assert.equal(state.c.groups[0],'TUVW')
  assert.equal(state.sprint.progress(state.c),1)
})
test('IWER: turning the whole body keeps wrist control and its first symbol',()=>{
  const s=setup(90,true), up=new T.Vector3(0,1,0), hands=Object.values(s.hands)
  const step=new T.Quaternion().setFromAxisAngle(up,Math.PI/180)
  for(let i=0;i<45;i++){
    s.head.premultiply(step)
    for(const hand of hands){
      hand.position.set(...new T.Vector3(hand.position.x,hand.position.y,hand.position.z).applyQuaternion(step).toArray())
      const q=hand.quaternion
      hand.quaternion.set(...new T.Quaternion(q.x,q.y,q.z,q.w).premultiply(step).toArray())
    }
    s.frame()
    for(const side of ['left','right'])assert.deepEqual(s.tracked[side].wrist.choice,{kind:'wrist',slot:0},side+' at '+(i+1)+'°')
  }
  rollHand(s,'left',36)
  assert.equal(s.state.hover.left,'char:ö')
  s.pinch('left')
  assert.deepEqual(s.state.c.tokens,['ö'])
})
test('IWER: the wrist strip closes when the hand rests again after a pinch',()=>{
  const s=setup(90,true), hand=s.hands.left, {x,y,z}=hand.position
  rollHand(s,'left',3.4)
  assert.equal(s.state.hover.left,'char:,')
  s.pinch('left')
  hand.quaternion.set(0,0,0,1);hand.position.set(x,y,z)
  s.frame(4)
  assert.equal(s.tracked.left.wrist.engaged,false)
  assert.equal(s.state.hover.left,'')
  assert.equal(s.state.c.text,', ')
})
