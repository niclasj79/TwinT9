import test from 'node:test'
import assert from 'node:assert/strict'
import { WristNavigator, wristPose } from '../src/wrist.ts'
const src={}
const radians=d=>d*Math.PI/180
function pose({roll=0,x=0,y=0,z=0,swing=0}={}){
  const r=radians(roll),s=radians(swing)
  return {
    position:{x,y,z},
    axis:{x:-Math.sin(s),y:Math.cos(s),z:0},
    lateral:{x:Math.cos(r)*Math.cos(s),y:Math.cos(r)*Math.sin(s),z:-Math.sin(r)}
  }
}
function sample(nav,opts,at,held=false,source=src){return nav.sample(pose(opts),source,held,at)}
const wrist=slot=>({kind:'wrist',slot})

test('steady wrist rolls to seven mirrored row slots, with no ray and no activation signal',()=>{
  for(const [side,sign] of [['right',1],['left',-1]]){
    const nav=new WristNavigator(side)
    assert.deepEqual(sample(nav,{},0),wrist(3))
    assert.deepEqual(sample(nav,{roll:14*sign},250),wrist(4))
    assert.deepEqual(sample(nav,{roll:37*sign},500),wrist(6))
    assert.deepEqual(sample(nav,{roll:-37*sign},750),wrist(0))
    assert.deepEqual(sample(nav,{roll:0},1000),wrist(3))
    // Swing alone should not be misread as wrist roll; no origin movement.
    assert.deepEqual(sample(nav,{swing:40},1100),wrist(3))
  }
})

test('only held horizontal wrist-origin displacement opens the ray; hysteresis closes near neutral',()=>{
  const nav=new WristNavigator('right')
  sample(nav,{},0)
  assert.deepEqual(sample(nav,{y:.2,roll:37},120),wrist(6))
  assert.deepEqual(sample(nav,{x:.081},200),wrist(3))
  assert.deepEqual(sample(nav,{x:.082},279),wrist(3))
  assert.deepEqual(sample(nav,{x:.082},280),{kind:'ray'})
  assert.deepEqual(sample(nav,{x:.06},410),{kind:'ray'})
  assert.deepEqual(sample(nav,{x:.04},420),{kind:'ray'})
  assert.deepEqual(sample(nav,{x:.045},500),{kind:'ray'})
  assert.deepEqual(sample(nav,{x:.04},520),{kind:'ray'})
  assert.deepEqual(sample(nav,{x:.04},630),wrist(3))
})

test('a held pinch freezes selection and cancels pending mode toggles',()=>{
  const nav=new WristNavigator('right')
  sample(nav,{},0)
  const selected=sample(nav,{roll:14},20)
  assert.deepEqual(sample(nav,{roll:-40,z:-.15},30,true),selected)
  assert.deepEqual(sample(nav,{roll:-40,z:-.15},200,true),selected)
  assert.deepEqual(sample(nav,{roll:-40,z:-.15},210),wrist(0))
  assert.deepEqual(sample(nav,{z:-.15},290),{kind:'ray'})
  assert.deepEqual(sample(nav,{roll:-40},300,true),{kind:'ray'})
  assert.deepEqual(sample(nav,{roll:-40},430,true),{kind:'ray'})
  assert.deepEqual(sample(nav,{roll:-40},450),{kind:'ray'})
  assert.deepEqual(sample(nav,{roll:-40},560),wrist(0))
})

test('per-hand neutral, input source changes and tracking loss rearm without a pinch carry',()=>{
  const left=new WristNavigator('left'),right=new WristNavigator('right')
  sample(left,{x:.4},0);sample(right,{x:-.4},0)
  assert.deepEqual(sample(left,{x:.4,z:.1},100),wrist(3))
  assert.deepEqual(sample(left,{x:.4,z:.1},180),{kind:'ray'})
  assert.deepEqual(sample(right,{x:-.4},180),wrist(3))
  assert.equal(left.sample(null,src,false,190),null)
  assert.equal(sample(left,{x:.8},200,true,{}),null)
  const old=sample(right,{x:-.4,roll:37},200)
  assert.deepEqual(old,wrist(6))
  assert.deepEqual(sample(right,{x:.7,roll:30},210,false,{}),wrist(3))
})

test('joints derive the origin from the wrist, not a knuckle moving during roll',()=>{
  const w={x:.2,y:.4,z:-.1}
  function joints(a){
    return {wrist:w,
      'index-finger-phalanx-proximal':{x:w.x+.03*Math.cos(a),y:w.y+.08,z:w.z-.03*Math.sin(a)},
      'pinky-finger-phalanx-proximal':{x:w.x-.03*Math.cos(a),y:w.y+.08,z:w.z+.03*Math.sin(a)}}
  }
  const nav=new WristNavigator('right')
  assert.deepEqual(nav.sample(wristPose(joints(0)),src,false,0),wrist(3))
  assert.deepEqual(nav.sample(wristPose(joints(radians(36))),src,false,200),wrist(6))
  assert.deepEqual(wristPose(joints(radians(36))).position,w)
})
