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
import {panelWidth, pinPanel, readHands, TrackedHand} from '../src/xr.ts'
import {bindings} from '../src/composer.ts'
import {Drill} from '../src/speed.ts'

globalThis.DOMPointReadOnly??=class {constructor(x,y,z,w){Object.assign(this,{x,y,z,w})}}
globalThis.Path2D??=Path2D

// Supply the two browser primitives and session timing missing in Node. IWER
// animates the thumb, updates real hand spaces, and drives the gamepad edges.
// The production panel, hit map, hand classification and raycaster are used.
// This test makes no claims about GPU rendering or real user motion.
function setup(hz=90,sprint=false){
  const scene=new T.Scene(),eye=new T.Vector3(),space=new GlobalSpace()
  const session=new EventTarget()
  session[P_SESSION]={frameTrackedAnchors:new Set()}
  const state=new Session()
  state.c.setLanguage('en')
  if(sprint){state.sprint=new Sprint('pinch',()=>sprintNow,'en');state.practice=true}
  let sprintNow=0
  state.setXR(true)
  const hud=new Hud(createCanvas(1,1),state)
  hud.resize(.65)
  const panel=new T.Mesh(new T.PlaneGeometry(panelWidth,panelWidth*H/W))
  pinPanel(panel,eye,new T.Quaternion(),bindings.hudDistanceMetres)
  const tracked={},hands={}
  for(const side of ['left','right']){
    tracked[side]=new TrackedHand(scene,side)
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
      if(state.check)state.tick(now)
      const f=new XRFrame(session,frameId,true,true,now)
      const inputs=[]
      for(const hand of Object.values(hands)){
        hand.onFrameStart(f)
        if(hand.connected)inputs.push(hand.inputSource)
      }
      if(frameId%2===0)inputs.reverse()
      readHands(f,inputs,space,eye,now,tracked,hud,panel,redraw)
      redraw()
    }
  }
  function point(side,id,z=-.38){
    hands[side].poseId='open'
    // Aim upward from below eye level as a wearer would.
    hud.draw()
    const hit=typeof id==='string'?hud.hits.find(h=>h.id===id):{x:id[0],y:id[1],w:0,h:0}
    assert.ok(hit,id+' is on the panel')
    const dest=panel.localToWorld(new T.Vector3(((hit.x+hit.w/2)/W-.5)*panelWidth,(.5-(hit.y+hit.h/2)/H)*panelWidth*H/W,0))
    const source=new T.Vector3(side==='left'?-.155:.155,-.255,z)
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,-1),dest.sub(source).normalize())
    hands[side].position.set(...source.toArray())
    hands[side].quaternion.set(...q.toArray())
    frame(12)
    assert.equal(state.mode[side],'pointing')
  }
  function pinch(side,hold=12){
    for(const level of [.2,.5,.75,.93,1]){
      hands[side].updatePinchValue(level)
      frame(2)
    }
    frame(hold)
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
  /** Enter a word by its groups through the simulated thumbs. */
  function swipe(word){
    for(const l of word.toUpperCase()){
      const key=Object.keys(bindings.alphabets.en).find(k=>bindings.alphabets.en[k].includes(l))
      const item=bindings.typing.find(t=>t.left===key||t.right===key)
      gesture(item.left===key?'left':'right',item.gesture)
    }
  }
  type('left');type('right')
  return {panel,eye,swipe,state,frame,hud,hands,tracked,point,pinch,type,gesture,advance:d=>{sprintNow+=d;state.tick(sprintNow);frame()}}
}

for(const hz of [72,90]){
  test('IWER '+hz+' Hz • Come home. • both hands stay at rest',()=>{
    const {state:s,swipe,gesture,pinch,tracked,frame}=setup(hz)
    swipe('come')
    gesture('left','tap')
    assert.equal(s.c.text,'Come ')
    swipe('home')
    assert.equal(s.c.draft,'good')
    pinch('right')
    assert.equal(s.c.display,'Come home')
    gesture('left','tap')
    assert.equal(s.c.text,'Come home ')
    gesture('right','tap')
    assert.deepEqual([s.c.text,s.c.draft],['Come ','home'])
    pinch('left')
    assert.equal(s.c.text,'Come home. ')
    pinch('left');pinch('left')
    assert.equal(s.c.text,'Come home? ')
    frame(5)
    for(const side of ['left','right']){
      assert.equal(tracked[side].ray.visible,false)
      assert.equal(s.mode[side],'typing')
    }
  })
}

test('IWER • fast, slow and held pinches count once, and a swipe follows cleanly',()=>{
  const {state:s,hands,frame,swipe,gesture}=setup()
  swipe('home')
  const close=(...levels)=>{for(const level of levels){hands.right.updatePinchValue(level);frame()}}
  close(1);frame(3);close(0);frame(8)
  assert.equal(s.c.draft,'Home')
  close(...Array.from({length:30},(_,i)=>(i+1)/30));frame(120)
  assert.equal(s.c.draft,'Gone')
  close(.6,.3,0);frame(8)
  assert.equal(s.c.draft,'Gone')
  gesture('right','swipe-left')
  assert.equal(s.c.tokens.length,5)
  assert.equal(s.c.pick,null)
})

test('IWER • taps and swipes are never taken for a pinch',()=>{
  const {state:s,swipe,gesture}=setup()
  swipe('home')
  const {pick}=s.c
  for(const side of ['left','right'])for(let i=0;i<5;i++)gesture(side,'tap')
  assert.equal(pick,null)
  assert.ok(!/[.,?!]/.test(s.c.text))
})

for(const [side,hz] of [['left',72],['right',90]]){
  test('IWER '+hz+' Hz • '+side+' hand points at digits while the other keeps typing',()=>{
    const {state:s,hud,gesture,point,type,pinch}=setup(hz)
    assert.ok(!hud.hits.some(t=>t.id==='close'))
    point(side,'mode:123')
    assert.equal(s.mode[side==='left'?'right':'left'],'typing')
    assert.equal(s.hover[side],'mode:123')
    pinch(side)
    point(side,'char:4');pinch(side)
    point(side,'char:2');pinch(side)
    assert.equal(s.c.text,'42')
    gesture(side==='left'?'right':'left','swipe-left')
    assert.equal(s.c.tokens.length,1)
    type(side)
    assert.equal(s.board,'ABC')
  })
}

test('IWER • Spell a name by ray, then return to swipes',()=>{
  const {state:s,swipe,point,pinch,type,gesture}=setup()
  swipe('maja')
  gesture('left','tap')
  assert.equal(s.c.spelling,true)
  for(const l of 'MAJA'){point('right','spell:'+l);pinch('right')}
  type('right')
  gesture('left','tap')
  assert.equal(s.c.text,'Maja ')
})

test('IWER • close and reopen preserve a draft',()=>{
  const {state:s,swipe,point,pinch}=setup()
  swipe('hello')
  point('left',[500,300]);point('left','close');pinch('left')
  assert.equal(s.focus,false)
  point('left','open');pinch('left')
  assert.equal(s.focus,true)
  assert.equal(s.c.draft,'Hello')
})

test('IWER • a lost hand, held pinch and menu cannot send extra input',()=>{
  const {state:s,hands,frame,swipe}=setup()
  swipe('home')
  hands.left.updatePinchValue(1);frame(10)
  assert.equal(s.c.text,'Good. ')
  hands.left.connected=false;frame()
  assert.equal(s.mode.left,'lost')
  hands.left.connected=true;frame(12)
  assert.equal(s.c.text,'Good. ')
  hands.right.updateGestureButton('menu',1);frame()
  assert.deepEqual(s.mode,{left:'lost',right:'lost'})
  hands.right.updateGestureButton('menu',0);frame(10)
  assert.equal(s.c.text,'Good. ')
})

test('IWER • a held ray pinch keeps its first target while the hand drifts',()=>{
  const {state:s,hands,frame,point,pinch}=setup()
  point('right','mode:123');pinch('right')
  point('right','char:3')
  hands.right.updatePinchValue(1);frame(10)
  point('right','char:9')
  assert.equal(s.hover.right,'char:3')
  assert.equal(s.c.text,'3')
  hands.right.updatePinchValue(0);frame(8)
  pinch('right')
  assert.equal(s.c.text,'39')
})

test('IWER can start practice by ray, then type into it',()=>{
  const {state:s,point,pinch,advance,gesture,type}=setup(90,true)
  point('right','sprint:start');pinch('right')
  assert.equal(s.sprint.phase,'countdown')
  type('right')
  gesture('left','swipe-right')
  assert.equal(s.c.display,'')
  advance(3000)
  gesture('left','swipe-right')
  assert.equal(s.c.groups[0],'GHI')
  assert.equal(s.sprint.progress(s.c),1)
})

test('IWER • either hand can aim at every control, near or stretched',()=>{
  const x=setup(90,true), {state:s,hud,point,type,swipe}=x
  swipe('maj')
  const sweep=name=>{
    // Read the list while pointing, when every control is live.
    hud.draw()
    for(const {id} of hud.hits.filter(h=>h.ray))for(const side of ['left','right'])for(const z of [-.38,-.5]){
      type('left');type('right')
      point(side,[500,300]);point(side,id,z)
      assert.equal(s.hover[side],id,name+' '+side+' '+z)
    }
  }
  sweep('typing')
  s.c.spelling=true;s.dirty();sweep('spelling')
  s.guide=true;s.dirty();sweep('help')
})

/** Do what the panel asks until it shows a result. */
function follow(x,act=(side,gesture)=>gesture==='pinch'?x.pinch(side,3):x.gesture(side,{tap:'tap',left:'swipe-left',right:'swipe-right',forward:'swipe-forward',backward:'swipe-backward'}[gesture])){
  const {state:s,frame}=x
  s.startCheck()
  const saved=[]
  s.onCheck=r=>saved.push(r)
  for(let i=0;i<20000&&s.check.phase!=='result';i++){
    const {phase,step,outcomes}=s.check
    if(phase==='run' && outcomes.length<step.count)act(step.side,step.gesture)
    else frame()
  }
  return saved
}
test('IWER • the guided check runs by itself, counts every gesture and leads on to typing',()=>{
  const x=setup(), {state:s,gesture,frame}=x, saved=follow(x)
  assert.equal(saved.length,1)
  assert.deepEqual(saved[0].steps.map(r=>[r.side,r.gesture,r.outcomes.filter(o=>o==='ok').length]),
    saved[0].steps.map(r=>[r.side,r.gesture,r.count]))
  assert.equal(saved[0].steps.length,12)
  assert.equal(saved[0].verdict,'pass')
  // Nothing done in the check may reach the text. A stray tap must not skip the result.
  assert.equal(s.c.display,'')
  gesture('left','tap')
  assert.equal(s.check.phase,'result')
  frame(150);gesture('left','tap')
  assert.equal(s.check,undefined)
  assert.equal(s.c.display,'')
  gesture('left','swipe-right')
  assert.equal(s.c.groups[0],'GHI')
})
test('IWER • taps reported as pinches end the check early',()=>{
  const x=setup(), [r]=follow(x,side=>x.pinch(side,3))
  assert.equal(r.verdict,'stop')
  assert.equal(r.steps.length,4)
  assert.ok(r.steps[0].outcomes.every(o=>o==='as pinch'))
})
test('IWER • the check waits while the hand is away and says why',()=>{
  const x=setup(), {state:s,hands,frame,type}=x
  s.startCheck();frame(120)
  assert.equal(s.check.phase,'lead')
  frame(470)
  assert.equal(s.check.phase,'run')
  hands.left.connected=false;frame(900)
  assert.deepEqual([s.check.paused,s.check.lost,s.check.outcomes.length],['lost',1,0])
  hands.left.connected=true;type('left')
  assert.equal(s.check.paused,'')
  hands.right.updateGestureButton('menu',1);frame(3)
  assert.equal(s.check.paused,'menu')
  hands.right.updateGestureButton('menu',0);frame(20)
  assert.equal(s.check.paused,'')
})
test('IWER • either hand can aim at every control of the check',()=>{
  const x=setup(), {state:s,hud,point,pinch,type}=x
  const sweep=name=>{
    hud.draw()
    const ids=hud.hits.map(h=>h.id)
    assert.ok(ids.includes('exit'),name)
    for(const id of ids)for(const side of ['left','right'])for(const z of [-.38,-.5]){
      type('left');type('right')
      point(side,[500,300]);point(side,id,z)
      assert.equal(s.hover[side],id,name+' '+side+' '+z)
    }
  }
  s.startCheck();s.dirty();sweep('start')
  for(const verdict of ['pass','repeat','stop']){
    s.check.phase='result';s.check.result={date:'',verdict,lost:0,steps:[]};s.dirty();sweep(verdict)
  }
  point('right','check:again');pinch('right')
  assert.equal(s.check.phase,'ready')
  point('right','check:skip');pinch('right')
  assert.equal(s.check,undefined)
})

test('IWER • either hand can aim at every control of the speed test',()=>{
  const {state:s,hud,point,type}=setup(90,true)
  s.drill=new Drill(s.sprint,s.c,{keyboard:'twint9',session:1,left:[6]})
  s.dirty();hud.draw()
  const ids=hud.hits.map(h=>h.id)
  assert.deepEqual(ids.filter(id=>!/^(left|right)\d/.test(id)),['drill:skip','mode:ABC','mode:123','mode:?!#','recenter','guide','exit'])
  for(const id of ids)for(const side of ['left','right'])for(const z of [-.38,-.5]){
    type('left');type('right')
    point(side,[500,300]);point(side,id,z)
    assert.equal(s.hover[side],id,side+' '+z)
  }
})

test('the panel is pinned level, faces the viewer and has its text just below eye level',()=>{
  const panel=new T.Mesh(new T.PlaneGeometry(panelWidth,panelWidth*H/W)), eye=new T.Vector3(.3,1.2,-.4)
  const at=(x,y)=>panel.localToWorld(new T.Vector3((x/W-.5)*panelWidth,(.5-y/H)*panelWidth*H/W,0)).sub(eye)
  const pitch=v=>Math.asin(v.y/v.length())*180/Math.PI
  for(const [yaw,tilt] of [[0,0],[2,-.6],[-1,.5],[.4,-Math.PI/2],[.4,Math.PI/2]]){
    const head=new T.Quaternion().setFromEuler(new T.Euler(tilt,yaw,.2*Math.cos(tilt),'YXZ'))
    pinPanel(panel,eye,head,1.1)
    assert.ok(Math.abs(at(500,465).length()-1.1)<1e-6)
    assert.ok(Math.abs(at(0,465).y-at(1000,465).y)<1e-6,'level')
    assert.ok(pitch(at(500,280))<-1&&pitch(at(500,280))>-8,'text at '+pitch(at(500,280)))
    const ahead=new T.Vector3(-Math.sin(yaw),0,-Math.cos(yaw)), flat=at(500,465).setY(0).normalize()
    assert.ok(flat.dot(ahead)>.99,'ahead of the body at '+[yaw,tilt])
  }
})
