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
import {parts,Wheel} from '../src/wheel.ts'
import {calm} from '../src/calm.ts'
import {hero} from '../src/hero.ts'
import {HandKeyboard} from '../src/hand-keyboard.ts'
import {HALF} from '../src/rig.ts'
import {chipAngle,shown} from '../src/ring.ts'
import {OUT,START,STEP} from '../src/dial.ts'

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
  let frameId=0,painted=-1,watch=()=>{}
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
      watch(now)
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
  /** Hold a pinch, turn the forearm by some degrees, and let go. Inward is positive. */
  function choose(side,degrees,{before=()=>{},during=()=>{}}={}){
    const hand=hands[side], sign=side==='right'?1:-1
    const roll=d=>hand.quaternion.set(0,0,Math.sin(sign*d*Math.PI/360),Math.cos(d*Math.PI/360))
    before()
    for(const level of [.2,.5,.75,.93,1]){hand.updatePinchValue(level);frame(2)}
    frame(6)
    for(let i=1;i<=12;i++){roll(degrees*i/12);frame()}
    frame(12);during()
    hand.updatePinchValue(0);frame(8)
    for(let i=11;i>=0;i--){roll(degrees*i/12);frame()}
    frame(20)
  }
  function type(side){
    hands[side].position.set(side==='left'?-.22:.22,-.184,-.42)
    hands[side].quaternion.set(0,0,0,1)
    hands[side].poseId='microgesture'
    // A closing palm needs a moment before its swipes count.
    frame(20)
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
  return {eachFrame:f=>{watch=f},panel,eye,swipe,state,frame,hud,hands,tracked,point,pinch,choose,type,gesture,advance:d=>{sprintNow+=d;state.tick(sprintNow);frame()}}
}

for(const hz of [72,90]){
  test('IWER '+hz+' Hz • Come home? • switch between swipes and held pinches',()=>{
    const {state:s,swipe,gesture,choose,tracked,frame}=setup(hz)
    swipe('come')
    gesture('left','tap')
    assert.equal(s.c.text,'Come ')
    swipe('home')
    assert.equal(s.c.draft,'good')
    choose('right',27,{during:()=>{
      assert.equal(s.mode.right,'choosing')
      assert.equal(s.view.text,'Come home')
      assert.equal(s.c.display,'Come good')
    }})
    assert.equal(s.c.text,'Come home ')
    gesture('right','tap')
    assert.deepEqual([s.c.text,s.c.tokens.length],['Come ',4])
    choose('right',-27)
    assert.equal(s.c.text,'Come home ','turning outward works too')
    choose('left',37)
    assert.equal(s.c.text,'Come home? ')
    choose('left',0);choose('right',0);choose('left',9)
    assert.equal(s.c.text,'Come home? ','a pinch without a turn')
    frame(5)
    for(const side of ['left','right']){
      assert.equal(tracked[side].ray.visible,false)
      assert.equal(s.mode[side],'typing')
    }
  })
}

test('IWER • twenty switches between swipes, taps and choices, with a stray around every pinch',()=>{
  const {state:s,hands,frame,choose,gesture}=setup()
  const stray=(side,name)=>{hands[side].updateGestureButton(name,1);frame(2);hands[side].updateGestureButton(name,0)}
  for(let i=0;i<20;i++){
    s.c.clear();s.c.text='x '
    for(const g of ['swipe-right'])gesture('left',g)
    frame(25)
    const side=i%2?'left':'right', name=['tap','swipe-left','swipe-right','swipe-forward'][i%4]
    choose(side,17,{before:()=>{stray(side,name);frame(3)}})
    assert.match(s.c.text,side==='left'?/^x \S+\. $/:/^x \S+ $/,i+' '+name)
    gesture('left','swipe-right')
    assert.equal(s.c.tokens.length,1,'a swipe after the pinch counts again')
  }
})

/** Run the real wheels beside the real input, and look at them after every frame. */
function wheels(hz,look,each){
  globalThis.document??={createElement:()=>createCanvas(1,1)}
  const world=setup(hz), scene=new T.Scene(), maps=parts(look), at={at:new T.Vector3(),x:new T.Vector3(1,0,0),y:new T.Vector3(0,1,0),z:new T.Vector3(0,0,1)}
  const both={left:new Wheel('left',scene,look,maps),right:new Wheel('right',scene,look,maps)}
  world.eachFrame(now=>{for(const side of ['left','right']){
    both[side].update(world.state,true,1/hz,at,1,null,new T.Vector3())
    const w=both[side]
    each(side,{full:w.full,whole:w.group.visible&&!w.apart,mode:world.state.mode[side],now})
  }})
  return {...world,both}
}
for(const [hz,look,name] of [[72,calm,'calm'],[90,calm,'calm'],[72,hero,'superhero'],[90,hero,'superhero']])test('IWER '+hz+' Hz • the core of a '+name+' wheel is full only while swipes count',()=>{
  const wrong=[], late=[], since={}, was={}, seen={full:0,not:0}
  const {hands,frame,swipe,choose,gesture,point,type}=wheels(hz,look,(side,{full,mode,now})=>{
    seen[full?'full':'not']++
    if(mode==='typing')since[side]??=now
    else{
      // One frame to react.
      if(full&&was[side])wrong.push([side,mode,now])
      delete since[side]
    }
    was[side]=mode!=='typing'
    if(since[side]&&!full)late.push(now-since[side])
  })
  frame(90)
  late.length=0
  swipe('home');gesture('left','tap')
  choose('right',17);gesture('right','swipe-left')
  choose('left',0);gesture('left','swipe-right')
  // A pinch too short to open the ring.
  hands.left.updatePinchValue(1);frame(5);hands.left.updatePinchValue(0);frame(40)
  point('right','mode:123');type('right');frame(20)
  hands.left.connected=false;frame(30);hands.left.connected=true;frame(80)
  assert.deepEqual(wrong,[])
  assert.ok(Math.max(0,...late)<=60,'filled after '+Math.max(...late)+' ms')
  assert.ok(seen.full>200&&seen.not>100,JSON.stringify(seen))
})
test('IWER • a wheel is whole again before the next swipe counts, and taken apart while the ring is open',()=>{
  const log=[]
  const {frame,choose}=wheels(90,calm,(side,x)=>{if(side==='right')log.push({...x})})
  frame(120);log.length=0
  let during
  choose('right',17,{during:()=>{during=log.at(-1)}})
  assert.deepEqual([during.whole,during.full,during.mode],[false,false,'choosing'])
  const ready=log.findIndex((x,i)=>i>log.indexOf(during)&&x.mode==='typing')
  assert.ok(ready>0&&log[ready].whole,'the plates are home when swipes count')
  const lit=log.findIndex((x,i)=>i>=ready&&x.full)
  assert.ok(lit>0&&log[lit].now-log[ready].now<=60,'lit after '+(log[lit]?.now-log[ready].now))
})

test('IWER • taps and swipes are never taken for a choice',()=>{
  const {state:s,swipe,gesture}=setup()
  swipe('home')
  for(const side of ['left','right'])for(let i=0;i<5;i++)gesture(side,'tap')
  assert.ok(!/[.,?!]/.test(s.c.text))
  assert.deepEqual(s.dial,{})
})

test('IWER • the thumb wheel holds still while the wrist turns',()=>{
  const {tracked,choose}=setup(), {right}=tracked, at=()=>right.thumbPlace(new T.Vector3()), thumb=()=>right.joints['index-finger-phalanx-distal'].clone()
  const from=at(), start=thumb()
  choose('right',45,{during:()=>{
    assert.ok(thumb().distanceTo(start)>.02,'thumb '+thumb().distanceTo(start))
    // The simulated hand turns about a point beside the palm, not about the forearm, so allow for that.
    assert.ok(at().distanceTo(from)<.022,'moved '+at().distanceTo(from))
  }})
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

test('IWER • write a new word with the hands alone. It is known the next time',()=>{
  const {state:s,swipe,choose,gesture,frame}=setup()
  s.c.text='Hi '
  // Same groups as good, home and gone, so there are three words before Spell.
  swipe('homf')
  assert.deepEqual(s.options('right'),['good','home','gone','Spell…'])
  choose('right',52)
  assert.deepEqual([s.c.text,s.c.spelling,s.mode.right],['Hi ',true,'typing'])
  const pick=(side,way)=>gesture(side,'swipe-'+way)
  // H is second of GHI, O third of MNO, M first of MNO, F third of DEF.
  pick('left','forward');pick('right','right')
  assert.equal(s.c.display,'Hi ho··')
  // A swipe of the wrong hand does nothing. A right tap takes the last letter back.
  pick('left','forward')
  assert.equal(s.c.display,'Hi ho··')
  gesture('right','tap')
  assert.equal(s.c.display,'Hi h···')
  pick('right','right');pick('right','left');pick('left','right')
  assert.deepEqual([s.c.spelling,s.c.matches],[false,['Homf','homf']])
  gesture('left','tap')
  assert.equal(s.c.text,'Hi Homf ')
  swipe('homf')
  assert.equal(s.c.draft,'Homf')
  frame(1)
})

for(const hz of [72,90])test('IWER '+hz+' Hz • write I’m without an apostrophe, and with one from an outward turn',()=>{
  const {state:s,swipe,choose,gesture,frame}=setup(hz)
  // A pinch right after a swipe of the same hand would take that swipe back.
  swipe('im');frame(20)
  const at=s.options('right').indexOf("I'm")
  choose('right',17+10*at)
  assert.equal(s.c.text,"I'm ")
  swipe('i');frame(20)
  choose('left',-16)
  assert.equal(s.c.text,"I'm I'")
  swipe('m');gesture('left','tap')
  assert.equal(s.c.text,"I'm I'm ")
})
test('the mark on the ring lands on the option that is chosen, both ways',()=>{
  for(const [n,step,out] of [[4,STEP,false],[7,OUT,true]])for(let i=0;i<n;i++)assert.ok(Math.abs(shown(START+(i+.5)*step,out)-chipAngle(i,out))<1e-9)
  assert.ok(chipAngle(3)+chipAngle(6,true)<360-20,'the two sides do not meet')
})
test('IWER • the left hand reaches every symbol outward and every mark inward, and a swipe follows each',()=>{
  const {state:s,swipe,choose}=setup(), {marks,symbols}=bindings.pinch
  for(const [i,sign] of [...marks,...symbols].entries()){
    const out=i-marks.length
    s.c.clear();s.c.text='x';s.c.autoSpace=false
    choose('left',out<0?17+10*i:-(16.5+7.7*out))
    assert.ok(s.c.text.trim().slice(1).trim()===sign,sign+' gave '+s.c.text)
    swipe('a');assert.equal(s.c.tokens.length,1,'the swipe after '+sign)
  }
})
test('IWER • the whole keyboard stays one piece while the hands move, choose and get lost',()=>{
  globalThis.document??={createElement:()=>createCanvas(1,1)}
  const world=setup(90), {state:s,hands,tracked,swipe,choose,gesture,point,type,frame,eye}=world, scene=new T.Scene(), keyboard=new HandKeyboard(scene,s)
  const thumbs={left:new T.Vector3(),right:new T.Vector3()}, gaps={apart:0,frames:0}
  s.layout='hands'
  world.eachFrame(now=>{
    keyboard.update(eye,{left:tracked.left.thumbPlace(thumbs.left),right:tracked.right.thumbPlace(thumbs.right)},now,true,!s.pointer,tracked)
    const {rig}=keyboard, {left,right}=rig.wheels
    if(!rig.ready)return
    gaps.frames++
    const gap=left.at.distanceTo(right.at)/rig.scale-2*HALF, both=['left','right'].every(h=>s.dial[h]?.sure)
    if(gap>.0005)gaps.apart++
    assert.ok(gap>-1e-9&&gap<.049&&(both||gaps.ringing||gap<.0005),'gap '+gap)
    if(both)gaps.ringing=true
    assert.ok(Number.isFinite(rig.card.at.x)&&rig.card.at.clone().sub(rig.board.at).dot(rig.board.y)>HALF*rig.scale,'the text is on top')
  })
  frame(30);swipe('home');choose('right',27);gesture('left','swipe-right')
  hands.left.position.x-=.2;hands.right.position.y-=.25;frame(40)
  hands.right.connected=false;frame(20);hands.left.position.z-=.1;frame(20);hands.right.connected=true;frame(40)
  assert.deepEqual([gaps.apart,gaps.frames>300],[0,true])
  // Both rings open: only now do the circles make room.
  type('left');type('right')
  for(const h of ['left','right'])for(const v of [.3,.7,1]){hands[h].updatePinchValue(v);frame(2)}
  frame(60);assert.ok(gaps.apart>20)
  for(const h of ['left','right'])hands[h].updatePinchValue(0)
  frame(120)
  const {rig}=keyboard;assert.ok(rig.wheels.left.at.distanceTo(rig.wheels.right.at)/rig.scale-2*HALF<.0005,'back together')
})
test('IWER • either hand can aim at the star, which changes the look and back',()=>{
  const {state:s,point,pinch}=setup(), looks=[]
  s.layout='hands';s.onSkin=k=>looks.push(k)
  for(const side of ['left','right']){point(side,[500,300]);point(side,'skin');pinch(side)}
  assert.deepEqual(looks,['hero','calm'])
})

test('IWER • Spell a name by ray, then return to swipes',()=>{
  const {state:s,swipe,point,pinch,type,gesture}=setup()
  swipe('kvixa')
  gesture('left','tap')
  assert.equal(s.c.spelling,true)
  for(const l of 'KVIXA'){point('right','spell:'+l);pinch('right')}
  type('right')
  gesture('left','tap')
  assert.equal(s.c.text,'Kvixa ')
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
  hands.left.updatePinchValue(1);frame(20)
  assert.equal(s.mode.left,'choosing')
  hands.left.quaternion.set(0,0,-.2,.98);frame(12)
  assert.ok(s.dial.left.slot>=0)
  hands.left.connected=false;frame(30)
  assert.equal(s.mode.left,'lost')
  hands.left.connected=true;frame(12)
  assert.deepEqual([s.dial.left,s.c.text],[undefined,''])
  hands.right.updateGestureButton('menu',1);frame()
  assert.deepEqual(s.mode,{left:'lost',right:'lost'})
  hands.right.updateGestureButton('menu',0);frame(10)
  assert.equal(s.c.text,'')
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

/** Do what the check asks until it shows a result. */
const swipeFor={tap:'tap',left:'swipe-left',right:'swipe-right',forward:'swipe-forward',backward:'swipe-backward'}
function follow(x,act=({side,thumb,slot})=>thumb?x.gesture(side,swipeFor[thumb]):x.choose(side,17+10*slot)){
  const {state:s,frame}=x
  s.startCheck()
  const saved=[]
  s.onCheck=r=>saved.push(r)
  for(let i=0;i<20000&&s.check.phase!=='result';i++){
    if(s.check.phase==='run' && !s.check.done)act(s.check.prompt)
    else frame()
  }
  return saved
}
test('IWER • the guided check runs by itself, switches at every prompt and leads on to typing',()=>{
  const x=setup(), {state:s,gesture,frame}=x, saved=follow(x)
  assert.equal(saved.length,1)
  assert.deepEqual(saved[0].hands,{left:{thumb:[6,6],choice:[6,6]},right:{thumb:[6,6],choice:[6,6]}})
  assert.deepEqual([saved[0].verdict,saved[0].wrong,saved[0].resting],['pass',[],0])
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
test('IWER • the check waits while the hand is away and says why',()=>{
  const x=setup(), {state:s,hands,frame,type}=x
  s.startCheck();frame(120)
  assert.equal(s.check.phase,'lead')
  frame(420)
  assert.equal(s.check.phase,'run')
  hands.left.connected=false;frame(900)
  assert.deepEqual([s.check.paused,s.check.lost,s.check.index],['lost',1,0])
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
  for(const verdict of ['pass','repeat','not yet']){
    s.check.phase='result';s.check.result={date:'',verdict,lost:0,wrong:[],resting:0,strays:{before:[],after:[90],short:0},hands:{left:{thumb:[6,6],choice:[5,6]},right:{thumb:[6,6],choice:[6,6]}}};s.dirty();sweep(verdict)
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
