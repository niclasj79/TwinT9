import test from 'node:test'
import assert from 'node:assert/strict'
import { bodyFrame, WristNavigator, wristPose } from '../src/wrist.ts'
const src={}
const radians=d=>d*Math.PI/180
function pose({roll=0,x=0,y=0,z=0,swing=0,pinchGap}={}){
  const r=radians(roll),s=radians(swing)
  return {
    position:{x,y,z},pinchGap,
    axis:{x:-Math.sin(s),y:Math.cos(s),z:0},
    lateral:{x:Math.cos(r)*Math.cos(s),y:Math.cos(r)*Math.sin(s),z:-Math.sin(r)}
  }
}
function sample(nav,opts,at,held=false,source=src){return nav.sample(pose(opts),source,held,at)}
const wrist=slot=>({kind:'wrist',slot})
// Neutral is only taken from a hand that has held still, so rest it up to `at` first.
function rest(nav,opts,at,source=src){
  assert.equal(sample(nav,opts,at-300,false,source),null)
  return sample(nav,opts,at,false,source)
}

test('wrist rolls only inward from row zero and reveals near-pinch at rest',()=>{
  for(const [side,sign] of [['right',-1],['left',1]]){
    const nav=new WristNavigator(side)
    assert.deepEqual(rest(nav,{},0),wrist(0))
    assert.equal(nav.engaged,false)
    assert.deepEqual(sample(nav,{pinchGap:.45},20),wrist(0))
    assert.equal(nav.engaged,true)
    assert.deepEqual(sample(nav,{roll:36*sign},250),wrist(12))
    assert.deepEqual(sample(nav,{roll:-36*sign},500),wrist(0))
    assert.equal(nav.engaged,false)
    assert.deepEqual(sample(nav,{swing:40},1100),wrist(0))
  }
})

test('only held horizontal wrist-origin displacement opens the ray; hysteresis closes near neutral',()=>{
  const nav=new WristNavigator('right')
  rest(nav,{},0)
  assert.deepEqual(sample(nav,{y:.2,roll:-37},120),wrist(12))
  assert.deepEqual(sample(nav,{x:.081},200),wrist(0))
  assert.deepEqual(sample(nav,{x:.082},279),wrist(0))
  assert.deepEqual(sample(nav,{x:.082},280),{kind:'ray'})
  assert.deepEqual(sample(nav,{x:.06},410),{kind:'ray'})
  assert.deepEqual(sample(nav,{x:.04},420),{kind:'ray'})
  assert.deepEqual(sample(nav,{x:.045},500),{kind:'ray'})
  assert.deepEqual(sample(nav,{x:.04},520),{kind:'ray'})
  assert.deepEqual(sample(nav,{x:.04},630),wrist(0))
})

test('a held pinch freezes selection and cancels pending mode toggles',()=>{
  const nav=new WristNavigator('right')
  rest(nav,{},0)
  const selected=sample(nav,{roll:-14},20)
  assert.deepEqual(sample(nav,{roll:40,z:-.15},30,true),selected)
  assert.deepEqual(sample(nav,{roll:40,z:-.15},200,true),selected)
  assert.deepEqual(sample(nav,{roll:40,z:-.15},210),wrist(0))
  assert.deepEqual(sample(nav,{z:-.15},290),{kind:'ray'})
  assert.deepEqual(sample(nav,{roll:40},300,true),{kind:'ray'})
  assert.deepEqual(sample(nav,{roll:40},430,true),{kind:'ray'})
  assert.deepEqual(sample(nav,{roll:40},450),{kind:'ray'})
  assert.deepEqual(sample(nav,{roll:40},560),wrist(0))
})

test('per-hand neutral, input source changes and tracking loss rearm without a pinch carry',()=>{
  const left=new WristNavigator('left'),right=new WristNavigator('right')
  rest(left,{x:.4},0);rest(right,{x:-.4},0)
  assert.deepEqual(sample(left,{x:.4,z:.1},100),wrist(0))
  assert.deepEqual(sample(left,{x:.4,z:.1},180),{kind:'ray'})
  assert.deepEqual(sample(right,{x:-.4},180),wrist(0))
  assert.equal(left.sample(null,src,false,190),null)
  assert.equal(sample(left,{x:.8},200,true,{}),null)
  const old=sample(right,{x:-.4,roll:-37},200)
  assert.deepEqual(old,wrist(12))
  assert.deepEqual(rest(right,{x:.7,roll:30},510,{}),wrist(0))
})

test('joints derive the origin from the wrist, not a knuckle moving during roll',()=>{
  const w={x:.2,y:.4,z:-.1}
  function joints(a){
    return {wrist:w,
      'index-finger-phalanx-proximal':{x:w.x+.03*Math.cos(a),y:w.y+.08,z:w.z-.03*Math.sin(a)},
      'pinky-finger-phalanx-proximal':{x:w.x-.03*Math.cos(a),y:w.y+.08,z:w.z+.03*Math.sin(a)}}
  }
  const nav=new WristNavigator('right')
  nav.sample(wristPose(joints(0)),src,false,-300)
  assert.deepEqual(nav.sample(wristPose(joints(0)),src,false,0),wrist(0))
  assert.deepEqual(nav.sample(wristPose(joints(radians(-36))),src,false,200),wrist(12))
  assert.deepEqual(wristPose(joints(radians(-36))).position,w)
})

// A wearer in the room: the head and each hand turn or move about a vertical spine.
const turned=(v,deg)=>{const a=radians(deg);return {x:v.x*Math.cos(a)+v.z*Math.sin(a),y:v.y,z:-v.x*Math.sin(a)+v.z*Math.cos(a)}}
const heading=deg=>({x:0,y:Math.sin(radians(deg)/2),z:0,w:Math.cos(radians(deg)/2)})
function wearer({body=0,head=0,lean=0,roll=0,tilt=0,reach=0}={}){
  const shift=v=>({x:v.x+lean,y:v.y,z:v.z}), t=radians(tilt), r=radians(-roll)
  const axis={x:0,y:Math.sin(t),z:-Math.cos(t)}, side={x:1,y:0,z:0}, up={x:0,y:Math.cos(t),z:Math.sin(t)}
  const lateral={x:side.x*Math.cos(r)+up.x*Math.sin(r),y:side.y*Math.cos(r)+up.y*Math.sin(r),z:side.z*Math.cos(r)+up.z*Math.sin(r)}
  return {pose:{position:shift(turned({x:.2,y:-.3,z:-.4-reach},body)),axis:turned(axis,body),lateral:turned(lateral,body)},
    frame:bodyFrame(shift(turned({x:0,y:0,z:-.1},body)),heading(body+head))}
}
function play(nav,from,to,at,ms,pointing=false){
  let result
  for(let t=11;t<=ms;t+=11){
    const f=Math.min(1,t/Math.min(ms,400)), w=wearer(Object.fromEntries(Object.keys({...from,...to}).map(k=>[k,(from[k]??0)+((to[k]??from[k]??0)-(from[k]??0))*f])))
    result=nav.sample(w.pose,src,false,at+t,w.frame,pointing)
  }
  return result
}

test('turning, leaning or only looking aside is neither a reach nor a roll',()=>{
  for(const side of ['left','right'])for(const tilt of [0,20,40])for(const move of [{body:30},{body:-30},{body:90},{head:35},{head:-35},{lean:.4}]){
    const nav=new WristNavigator(side)
    play(nav,{tilt},{tilt},0,400)
    let at=400
    for(let t=11;t<=800;t+=11){
      const f=Math.min(1,t/400), w=wearer({tilt,...Object.fromEntries(Object.entries(move).map(([k,v])=>[k,v*f]))})
      assert.deepEqual(nav.sample(w.pose,src,false,at+t,w.frame),wrist(0),JSON.stringify({side,tilt,move,t}))
      assert.equal(nav.engaged,false)
    }
  }
})

test('a real roll and a real reach still work after the wearer has turned',()=>{
  const nav=new WristNavigator('left')
  play(nav,{},{},0,400)
  play(nav,{},{body:60},400,600)
  assert.deepEqual(play(nav,{body:60},{body:60,roll:18},1000,440),wrist(6))
  play(nav,{body:60,roll:18},{body:60},1500,440)
  assert.deepEqual(play(nav,{body:60},{body:60,reach:.14},2000,500,true),{kind:'ray'})
})

test('neutral waits for the hand to settle instead of taking its first tracked pose',()=>{
  const nav=new WristNavigator('left')
  for(let i=0;i<=20;i++)assert.equal(sample(nav,{roll:-20+i,x:i*.01},i*11),null)
  assert.equal(sample(nav,{x:.2},300),null)
  assert.deepEqual(sample(nav,{x:.2},480),wrist(0))
  assert.equal(nav.engaged,false)
  assert.deepEqual(sample(nav,{x:.2,roll:9},500),wrist(3))
  // A hand that never settles must not be locked out.
  const shaky=new WristNavigator('left')
  let first
  for(let t=0;t<=2200&&first===undefined;t+=11)if(sample(shaky,{x:t%22?.02:0},t))first=t
  assert.ok(first>=2000&&first<=2022,String(first))
})

test('neutral follows a resting hand and lets go of a pose it was left in',()=>{
  const drift=new WristNavigator('right')
  rest(drift,{},0)
  for(let t=11;t<=20000;t+=11)assert.deepEqual(sample(drift,{x:t*.00001},t),wrist(0))
  assert.ok(drift.reach<.03,String(drift.reach))
  const moved=new WristNavigator('right')
  rest(moved,{},0)
  for(let t=11;t<=700;t+=11)sample(moved,{x:.1},t)
  assert.deepEqual(moved.choice,{kind:'ray'})
  for(let t=711;t<=1000;t+=11)sample(moved,{x:.1},t)
  assert.deepEqual(moved.choice,wrist(0))
  assert.equal(moved.recenters,1)
  // An open hand that keeps pointing holds its ray for as long as it wants.
  const aiming=new WristNavigator('right')
  rest(aiming,{},0)
  for(let t=11;t<=6000;t+=11)aiming.sample(pose({z:-.12}),src,false,t,undefined,true)
  assert.deepEqual(aiming.choice,{kind:'ray'})
  // Reading a choice for three seconds keeps it. A roll left for longer is the new rest.
  const rolled=new WristNavigator('left')
  rest(rolled,{},0)
  for(let t=11;t<=3000;t+=11)sample(rolled,{roll:12},t)
  assert.deepEqual(rolled.choice,wrist(4))
  for(let t=3011;t<=4400;t+=11)sample(rolled,{roll:12},t)
  assert.deepEqual(rolled.choice,wrist(0))
  assert.equal(rolled.engaged,false)
})

test('a small roll after a long rest is a choice, not a new resting place',()=>{
  for(const [step,roll] of [[3,3],[7,7]]){
    const nav=new WristNavigator('left')
    nav.configure(3,step)
    rest(nav,{},0)
    for(let t=11;t<=10000;t+=11)sample(nav,{},t)
    for(let t=10011;t<=13800;t+=11){
      sample(nav,{roll:Math.min(roll,(t-10000)/100)},t)
      if(t>11000)assert.deepEqual(nav.choice,wrist(1),step+' degrees at '+t)
    }
    assert.equal(nav.recenters,0)
    for(let t=13811;t<=15200;t+=11)sample(nav,{roll},t)
    assert.equal(nav.recenters,1)
  }
})
