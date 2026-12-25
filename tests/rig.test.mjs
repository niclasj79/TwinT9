import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {CARD, float, Follower, LOWEST, Rig, WHEEL} from '../src/rig.ts'

const eye=new Vector3(.2,1.2,-.3), deg=Math.PI/180
const down=p=>{const v=p.clone().sub(eye);return Math.asin(-v.y/v.length())/deg}
/** Hands `apart` metres, `low` degrees below the eye, `far` metres away, facing `turn`. */
function hands(apart,low,far=.5,turn=0,tilt=0){
  const at=x=>new Vector3(x,-far*Math.sin(low*deg)+x*tilt,-far*Math.cos(low*deg)).applyAxisAngle(new Vector3(0,1,0),turn).add(eye)
  return {left:at(-apart/2),right:at(apart/2)}
}
function settle(h){const r=new Rig();r.update(eye,h,.011);return r}

test('letters stay at raised hands and never sink below 37 degrees',()=>{
  const near=new Vector3().copy(eye).add(new Vector3(.1,-.2,-.42))
  assert.ok(float(eye,near).distanceTo(near)<1e-9)
  let last=0
  for(let low=10;low<=88;low+=2){
    const {left}=hands(.3,low), p=float(eye,left)
    assert.ok(down(p)<LOWEST/deg+1e-6 && down(p)>=last-1e-9,low+' gives '+down(p));last=down(p)
    // Still straight above its hand in the wearer's view.
    const yaw=v=>Math.atan2(v.x-eye.x,-(v.z-eye.z))
    assert.ok(Math.abs(yaw(p)-yaw(left))<1e-6)
  }
  assert.ok(Number.isFinite(float(eye,eye.clone().add(new Vector3(0,-.5,0))).x))
})
test('text and letters stay level when the wearer turns or the hands are uneven',()=>{
  for(const turn of [0,1,-2.5])for(const tilt of [0,.3,-.4]){
    const r=settle(hands(.36,30,.5,turn,tilt))
    for(const part of [r.card,r.wheels.left,r.wheels.right]){
      assert.ok(Math.abs(part.x.dot(part.y))<1e-9 && Math.abs(part.x.dot(part.z))<1e-9)
      assert.ok(part.z.dot(eye.clone().sub(part.at).normalize())>.97,'faces the wearer')
    }
    assert.ok(Math.abs(r.card.x.y)<.02,'level line '+r.card.x.y)
  }
})
test('wheels and card never overlap, however the hands are held',()=>{
  for(const low of [15,35,55])for(const far of [.38,.5,.65])for(let apart=-.1;apart<.7;apart+=.02){
    const r=settle(hands(apart,low,far)), s=r.scale, {left,right}=r.wheels
    // Compare what the eye sees: directions, not depth.
    const see=p=>{const v=p.clone().sub(eye).normalize(),z=-v.dot(r.card.z);return {x:v.dot(r.card.x)/z,y:v.dot(r.card.y)/z,d:p.distanceTo(eye)}}
    const a=see(left.at),b=see(right.at),c=see(r.card.at), radius=WHEEL*s/a.d
    assert.ok(b.x-a.x>2*radius*.97,'wheels '+[low,far,apart])
    const beside=c.x-a.x>radius*.97+CARD.w*s/2/c.d*.97, above=c.y-a.y>radius*.97+CARD.h*s/2/c.d*.97
    assert.ok(beside||above,'card '+[low,far,apart.toFixed(2)]+' '+r.raised)
  }
})
test('stretching moves only the straps',()=>{
  const narrow=settle(hands(.4,30)), wide=settle(hands(.6,30)), points=()=>Array.from({length:9},()=>new Vector3())
  assert.equal(narrow.raised,0)
  const span=r=>{const p=r.strap('left',points());return p[0].distanceTo(p[8])}
  assert.ok(span(wide)>span(narrow)+.05)
  assert.ok(Math.abs(narrow.card.at.x-wide.card.at.x)<1e-6)
})
test('a trembling hand leaves the letters still, a real move is followed, a lost hand waits',()=>{
  const f=new Follower(), p=new Vector3(0,0,0);f.step(p,.011)
  for(let i=0;i<300;i++)f.step(new Vector3(.0025*Math.sin(i),.0015*Math.cos(i*1.7),0),.011)
  assert.equal(f.at.length(),0)
  // A thumb gesture pulls the finger 8 mm for a fifth of a second.
  for(let i=0;i<18;i++)f.step(new Vector3(.008,0,0),.011)
  assert.ok(f.at.x<.0045,'gesture moved it '+f.at.x)
  for(let i=0;i<40;i++)f.step(new Vector3(.2,0,0),.011)
  assert.ok(f.at.x>.19,'followed to '+f.at.x)
  const r=settle(hands(.36,30)), before=r.wheels.left.at.clone(), h=hands(.36,30)
  r.update(eye,{left:null,right:h.right},.011)
  assert.ok(r.wheels.left.at.distanceTo(before)<1e-9)
  const one=new Rig();one.update(eye,{left:h.left,right:null},.011);assert.equal(one.ready,false)
})
